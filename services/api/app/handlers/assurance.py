"""Track A Enterprise Assurance Vault Parity Handler (CCR-07 / Migration 019).

Provides Track A FastAPI parity for:
- Time-limited, strictly read-only external assessor grants (`soc.assurance_assessor_grants`)
- Independent VAPT findings & retest ledger (`soc.assurance_vapt_findings`) enforcing
  that `VERIFIED_CLOSED` requires a non-empty `remediation_evidence_id`.
- Hash-chained WORM assurance audit ledger.
"""
from __future__ import annotations

import hashlib
import json
import threading
import uuid
from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING, Any

try:
    from fastapi import HTTPException, status
except ModuleNotFoundError:  # pragma: no cover - stdlib-only unittest environments
    class HTTPException(Exception):  # type: ignore[no-redef]
        def __init__(self, status_code: int, detail: Any = None) -> None:
            super().__init__(str(detail))
            self.status_code = status_code
            self.detail = detail

    class status:  # type: ignore[no-redef]
        HTTP_400_BAD_REQUEST = 400
        HTTP_403_FORBIDDEN = 403
        HTTP_404_NOT_FOUND = 404

from app.core.security import ActorPrincipal, AuthorizationError, authorize_action

if TYPE_CHECKING:
    from app.schemas.requests import (
        CreateAssessorGrantRequest,
        CreateVaptFindingRequest,
        RevokeAssessorGrantRequest,
        UpdateVaptFindingRequest,
    )


class AssuranceVaultRegistry:
    """Thread-safe Assurance Vault registry mirroring Migration 019 invariants."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._grants: dict[str, dict[str, Any]] = {}
        self._findings: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._grants.clear()
            self._findings.clear()
            self._audit.clear()

    def _append_audit(self, event_type: str, actor_sub: str, tenant_id: str, target_id: str, detail: str) -> None:
        prev_hash = self._audit[-1]["entry_hash"] if self._audit else ("0" * 64)
        base = {
            "id": f"asraud-{uuid.uuid4().hex[:10]}",
            "tenant_id": tenant_id,
            "occurred_at": datetime.now(timezone.utc).isoformat(),
            "event_type": event_type,
            "actor_sub": actor_sub,
            "target_id": target_id,
            "detail": detail,
            "prev_hash": prev_hash,
        }
        entry_hash = hashlib.sha256(
            json.dumps(base, sort_keys=True, separators=(",", ":")).encode("utf-8")
        ).hexdigest()
        self._audit.append({**base, "entry_hash": entry_hash})

    def create_assessor_grant(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: CreateAssessorGrantRequest,
    ) -> dict[str, Any]:
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(hours=body.ttl_hours)
        grant_id = f"asrg-{uuid.uuid4().hex[:12]}"
        record = {
            "id": grant_id,
            "tenant_id": tenant_id,
            "assessor_uid": body.assessor_uid.strip(),
            "assessor_email": body.assessor_email.strip().lower(),
            "assessor_org": body.assessor_org.strip(),
            "allowed_frameworks": list(dict.fromkeys(body.allowed_frameworks)),
            "read_only": True,  # Strictly read-only per Migration 019 CHECK (read_only = TRUE)
            "status": "ACTIVE",
            "granted_by_sub": actor.sub,
            "reason": body.reason.strip(),
            "granted_at": now.isoformat(),
            "expires_at": expires_at.isoformat(),
            "revoked_by_sub": None,
            "revoked_at": None,
            "revoke_reason": None,
        }
        with self._lock:
            self._grants[grant_id] = record
            self._append_audit(
                "ASSESSOR_GRANT_CREATED",
                actor.sub,
                tenant_id,
                grant_id,
                f"Read-only assessor grant issued to {record['assessor_uid']} ({record['assessor_org']}).",
            )
            return dict(record)

    def revoke_assessor_grant(
        self,
        *,
        actor: ActorPrincipal,
        grant_id: str,
        body: RevokeAssessorGrantRequest,
    ) -> dict[str, Any]:
        with self._lock:
            rec = self._grants.get(grant_id)
            if rec is None:
                raise KeyError(f"Assessor grant '{grant_id}' not found.")
            rec["status"] = "REVOKED"
            rec["revoked_by_sub"] = actor.sub
            rec["revoked_at"] = datetime.now(timezone.utc).isoformat()
            rec["revoke_reason"] = body.reason.strip()
            self._append_audit(
                "ASSESSOR_GRANT_REVOKED",
                actor.sub,
                rec["tenant_id"],
                grant_id,
                rec["revoke_reason"],
            )
            return dict(rec)

    def list_assessor_grants(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        now = datetime.now(timezone.utc)
        with self._lock:
            results = []
            for rec in self._grants.values():
                if rec["status"] == "ACTIVE" and datetime.fromisoformat(rec["expires_at"]) <= now:
                    rec["status"] = "EXPIRED"
                if tenant_id and rec["tenant_id"] != tenant_id:
                    continue
                results.append(dict(rec))
            return results

    def create_vapt_finding(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: CreateVaptFindingRequest,
    ) -> dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        finding_id = f"vapt-{uuid.uuid4().hex[:12]}"
        record = {
            "id": finding_id,
            "tenant_id": tenant_id,
            "assessor_reference": body.assessor_reference.strip(),
            "title": body.title.strip(),
            "severity": body.severity,
            "affected_scope": body.affected_scope.strip(),
            "status": "OPEN",
            "remediation_notes": body.remediation_notes.strip(),
            "remediation_evidence_id": None,
            "retest_verified_by": None,
            "retest_verified_at": None,
            "created_by_sub": actor.sub,
            "created_at": now_iso,
            "updated_at": now_iso,
        }
        with self._lock:
            self._findings[finding_id] = record
            self._append_audit(
                "VAPT_FINDING_RECORDED",
                actor.sub,
                tenant_id,
                finding_id,
                f"Recorded {body.severity} VAPT finding ({record['assessor_reference']}).",
            )
            return dict(record)

    def update_vapt_finding(
        self,
        *,
        actor: ActorPrincipal,
        finding_id: str,
        body: UpdateVaptFindingRequest,
    ) -> dict[str, Any]:
        with self._lock:
            rec = self._findings.get(finding_id)
            if rec is None:
                raise KeyError(f"VAPT finding '{finding_id}' not found.")
            if body.status == "VERIFIED_CLOSED" and not (body.remediation_evidence_id or rec["remediation_evidence_id"]):
                raise ValueError(
                    "Migration 019 invariant: VAPT finding cannot transition to VERIFIED_CLOSED without remediation_evidence_id."
                )
            now_iso = datetime.now(timezone.utc).isoformat()
            rec["status"] = body.status
            if body.remediation_notes:
                rec["remediation_notes"] = body.remediation_notes.strip()
            if body.remediation_evidence_id:
                rec["remediation_evidence_id"] = body.remediation_evidence_id.strip()
            if body.status == "VERIFIED_CLOSED":
                rec["retest_verified_by"] = (body.retest_verified_by or actor.sub).strip()
                rec["retest_verified_at"] = now_iso
            rec["updated_at"] = now_iso
            self._append_audit(
                "VAPT_FINDING_UPDATED",
                actor.sub,
                rec["tenant_id"],
                finding_id,
                f"Transitioned VAPT finding to {body.status}.",
            )
            return dict(rec)

    def get_vapt_finding(self, finding_id: str) -> dict[str, Any] | None:
        with self._lock:
            rec = self._findings.get(finding_id)
            return dict(rec) if rec is not None else None

    def list_vapt_findings(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            results = []
            for rec in self._findings.values():
                if tenant_id and rec["tenant_id"] != tenant_id:
                    continue
                results.append(dict(rec))
            return results

    def list_audit_events(self) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(item) for item in self._audit]


assurance_vault_registry = AssuranceVaultRegistry()


def handle_create_assessor_grant(
    *,
    actor: ActorPrincipal,
    body: CreateAssessorGrantRequest,
) -> dict[str, Any]:
    tenant_id = (body.tenant_id or actor.tenant_id or "").strip()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tenant_id is required.")
    try:
        authorize_action(
            actor,
            "assurance:grant:manage",
            target_tenant_id=tenant_id,
            require_mfa=True,
        )
        grant = assurance_vault_registry.create_assessor_grant(actor=actor, tenant_id=tenant_id, body=body)
        return {"assessor_grant": grant}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_list_assessor_grants(
    *,
    actor: ActorPrincipal,
    tenant_id: str | None = None,
) -> dict[str, Any]:
    resolved_tenant = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "assurance:read", target_tenant_id=resolved_tenant)
        return {
            "assessor_grants": assurance_vault_registry.list_assessor_grants(
                tenant_id=resolved_tenant if actor.role != "platform_superadmin" else tenant_id,
            ),
            "audit_events": assurance_vault_registry.list_audit_events(),
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_revoke_assessor_grant(
    *,
    actor: ActorPrincipal,
    grant_id: str,
    body: RevokeAssessorGrantRequest,
) -> dict[str, Any]:
    try:
        authorize_action(actor, "assurance:grant:manage", require_mfa=True)
        grant = assurance_vault_registry.revoke_assessor_grant(actor=actor, grant_id=grant_id, body=body)
        return {"assessor_grant": grant}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


def handle_create_vapt_finding(
    *,
    actor: ActorPrincipal,
    body: CreateVaptFindingRequest,
) -> dict[str, Any]:
    tenant_id = (body.tenant_id or actor.tenant_id or "").strip()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tenant_id is required.")
    try:
        authorize_action(actor, "assurance:vapt:manage", target_tenant_id=tenant_id)
        finding = assurance_vault_registry.create_vapt_finding(actor=actor, tenant_id=tenant_id, body=body)
        return {"finding": finding}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_update_vapt_finding(
    *,
    actor: ActorPrincipal,
    finding_id: str,
    body: UpdateVaptFindingRequest,
) -> dict[str, Any]:
    existing = assurance_vault_registry.get_vapt_finding(finding_id)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"VAPT finding '{finding_id}' not found.")
    try:
        authorize_action(actor, "assurance:vapt:manage", target_tenant_id=existing["tenant_id"])
        finding = assurance_vault_registry.update_vapt_finding(actor=actor, finding_id=finding_id, body=body)
        return {"finding": finding}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_list_vapt_findings(
    *,
    actor: ActorPrincipal,
    tenant_id: str | None = None,
) -> dict[str, Any]:
    resolved_tenant = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "assurance:read", target_tenant_id=resolved_tenant)
        return {
            "findings": assurance_vault_registry.list_vapt_findings(
                tenant_id=resolved_tenant if actor.role != "platform_superadmin" else tenant_id,
            )
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
