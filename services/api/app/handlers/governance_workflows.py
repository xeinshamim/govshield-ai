"""Track A National Governance Workflows: Cross-Agency Grants (CCR-03), Legal Holds (CCR-04),
and Governance Policies & Risk Acceptance (CCR-07).

All registries maintain append-only hash-chained WORM audit logs and enforce
strict RBAC + ABAC + 4-eyes separation of duties.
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
        HTTP_409_CONFLICT = 409

from app.core.security import ActorPrincipal, AuthorizationError, authorize_action

if TYPE_CHECKING:
    from app.schemas.requests import (
        AcceptRiskRequest,
        ApproveCrossAgencyGrantRequest,
        CreateCrossAgencyGrantRequest,
        LiftLegalHoldRequest,
        PlaceLegalHoldRequest,
        PublishGovernancePolicyRequest,
        RetentionPurgeCheckRequest,
        RevokeCrossAgencyGrantRequest,
    )


_GENESIS_HASH = "0" * 64


def _append_worm_entry(
    ledger: list[dict[str, Any]],
    *,
    event_type: str,
    actor_sub: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    prev_hash = ledger[-1]["entry_hash"] if ledger else _GENESIS_HASH
    occurred_at = datetime.now(timezone.utc).isoformat()
    base = {
        "id": f"worm-{uuid.uuid4().hex[:12]}",
        "event_type": event_type,
        "actor_sub": actor_sub,
        "occurred_at": occurred_at,
        "payload": payload,
        "prev_hash": prev_hash,
    }
    canonical = json.dumps(base, sort_keys=True, separators=(",", ":")).encode("utf-8")
    entry_hash = hashlib.sha256(canonical).hexdigest()
    entry = {**base, "entry_hash": entry_hash}
    ledger.append(entry)
    return entry


class CrossAgencyGrantRegistry:
    """Warrant / Crisis-Order backed temporary read-only cross-agency access grants (CCR-03 / AUTH-05)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._grants: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._grants.clear()
            self._audit.clear()

    def request_grant(
        self,
        *,
        actor: ActorPrincipal,
        body: CreateCrossAgencyGrantRequest,
    ) -> dict[str, Any]:
        source_tenant = (actor.tenant_id or "national-command").strip()
        target_tenant = body.target_tenant_id.strip()
        if source_tenant == target_tenant:
            raise ValueError("Cross-agency grant requires a target_tenant_id distinct from requesting tenant.")

        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(minutes=body.ttl_minutes)
        grant_id = f"xag-{uuid.uuid4().hex[:12]}"
        record: dict[str, Any] = {
            "id": grant_id,
            "requesting_tenant_id": source_tenant,
            "target_tenant_id": target_tenant,
            "grantee_sub": body.grantee_sub.strip(),
            "legal_authority_ref": body.legal_authority_ref.strip(),
            "crisis_incident_id": body.crisis_incident_id.strip() if body.crisis_incident_id else None,
            "justification": body.justification.strip(),
            "read_only": True,
            "status": "PENDING",
            "requested_by_sub": actor.sub,
            "approved_by_sub": None,
            "revoked_by_sub": None,
            "revoke_reason": None,
            "created_at": now.isoformat(),
            "approved_at": None,
            "expires_at": expires_at.isoformat(),
            "revoked_at": None,
        }
        with self._lock:
            self._grants[grant_id] = record
            _append_worm_entry(
                self._audit,
                event_type="CROSS_AGENCY_GRANT_REQUESTED",
                actor_sub=actor.sub,
                payload={
                    "grant_id": grant_id,
                    "source_tenant_id": source_tenant,
                    "target_tenant_id": target_tenant,
                    "grantee_sub": record["grantee_sub"],
                    "legal_authority_ref": record["legal_authority_ref"],
                },
            )
            return dict(record)

    def approve_grant(
        self,
        *,
        actor: ActorPrincipal,
        grant_id: str,
        body: ApproveCrossAgencyGrantRequest,
    ) -> dict[str, Any]:
        with self._lock:
            rec = self._grants.get(grant_id)
            if rec is None:
                raise KeyError(f"Cross-agency grant '{grant_id}' not found.")
            if rec["status"] != "PENDING":
                raise ValueError(f"Grant '{grant_id}' is in state '{rec['status']}' and cannot be approved.")
            if rec["requested_by_sub"] == actor.sub:
                raise ValueError("Four-eyes violation: requester cannot approve their own cross-agency grant.")
            now = datetime.now(timezone.utc)
            if datetime.fromisoformat(rec["expires_at"]) <= now:
                rec["status"] = "EXPIRED"
                raise ValueError(f"Grant '{grant_id}' has already expired.")
            rec["status"] = "APPROVED"
            rec["approved_by_sub"] = actor.sub
            rec["approved_at"] = now.isoformat()
            rec["approval_note"] = body.note.strip()
            _append_worm_entry(
                self._audit,
                event_type="CROSS_AGENCY_GRANT_APPROVED",
                actor_sub=actor.sub,
                payload={
                    "grant_id": grant_id,
                    "target_tenant_id": rec["target_tenant_id"],
                    "grantee_sub": rec["grantee_sub"],
                    "legal_authority_ref": rec["legal_authority_ref"],
                },
            )
            return dict(rec)

    def revoke_grant(
        self,
        *,
        actor: ActorPrincipal,
        grant_id: str,
        body: RevokeCrossAgencyGrantRequest,
    ) -> dict[str, Any]:
        with self._lock:
            rec = self._grants.get(grant_id)
            if rec is None:
                raise KeyError(f"Cross-agency grant '{grant_id}' not found.")
            rec["status"] = "REVOKED"
            rec["revoked_by_sub"] = actor.sub
            rec["revoked_at"] = datetime.now(timezone.utc).isoformat()
            rec["revoke_reason"] = body.reason.strip()
            _append_worm_entry(
                self._audit,
                event_type="CROSS_AGENCY_GRANT_REVOKED",
                actor_sub=actor.sub,
                payload={
                    "grant_id": grant_id,
                    "target_tenant_id": rec["target_tenant_id"],
                    "reason": rec["revoke_reason"],
                },
            )
            return dict(rec)

    def verify_active_grant(
        self,
        *,
        grantee_sub: str,
        source_tenant_id: str,
        target_tenant_id: str,
        resource_path: str,
    ) -> dict[str, Any] | None:
        now = datetime.now(timezone.utc)
        with self._lock:
            for rec in self._grants.values():
                if rec["grantee_sub"] != grantee_sub or rec["target_tenant_id"] != target_tenant_id:
                    continue
                if rec["status"] == "APPROVED":
                    if datetime.fromisoformat(rec["expires_at"]) <= now:
                        rec["status"] = "EXPIRED"
                        continue
                    _append_worm_entry(
                        self._audit,
                        event_type="GLOBAL_CROSS_TENANT_FANOUT",
                        actor_sub=grantee_sub,
                        payload={
                            "grant_id": rec["id"],
                            "source_tenant_id": source_tenant_id,
                            "target_tenant_id": target_tenant_id,
                            "resource_path": resource_path,
                            "legal_authority_ref": rec["legal_authority_ref"],
                        },
                    )
                    return dict(rec)
            return None

    def list_grants(self, *, target_tenant_id: str | None = None) -> list[dict[str, Any]]:
        now = datetime.now(timezone.utc)
        with self._lock:
            results: list[dict[str, Any]] = []
            for rec in self._grants.values():
                if rec["status"] == "APPROVED" and datetime.fromisoformat(rec["expires_at"]) <= now:
                    rec["status"] = "EXPIRED"
                if target_tenant_id and rec["target_tenant_id"] != target_tenant_id:
                    continue
                results.append(dict(rec))
            return results

    def list_audit_events(self) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(item) for item in self._audit]


class ForensicLegalHoldRegistry:
    """Automated legal_hold_active retention freeze & 4-eyes lift workflow (CCR-04 / AUTH-18)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._holds: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._holds.clear()
            self._audit.clear()

    def place_hold(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: PlaceLegalHoldRequest,
    ) -> dict[str, Any]:
        hold_id = f"lhold-{uuid.uuid4().hex[:12]}"
        now_iso = datetime.now(timezone.utc).isoformat()
        record: dict[str, Any] = {
            "id": hold_id,
            "tenant_id": tenant_id,
            "resource_type": body.resource_type,
            "resource_id": body.resource_id.strip(),
            "legal_authority_ref": body.legal_authority_ref.strip(),
            "reason": body.reason.strip(),
            "legal_hold_active": True,
            "placed_by_sub": actor.sub,
            "placed_at": now_iso,
            "lifted_by_sub": None,
            "lifted_at": None,
            "lift_reason": None,
        }
        with self._lock:
            self._holds[hold_id] = record
            _append_worm_entry(
                self._audit,
                event_type="LEGAL_HOLD_PLACED",
                actor_sub=actor.sub,
                payload={
                    "hold_id": hold_id,
                    "tenant_id": tenant_id,
                    "resource_type": record["resource_type"],
                    "resource_id": record["resource_id"],
                    "legal_authority_ref": record["legal_authority_ref"],
                },
            )
            return dict(record)

    def lift_hold(
        self,
        *,
        actor: ActorPrincipal,
        hold_id: str,
        body: LiftLegalHoldRequest,
    ) -> dict[str, Any]:
        with self._lock:
            rec = self._holds.get(hold_id)
            if rec is None:
                raise KeyError(f"Legal hold '{hold_id}' not found.")
            if not rec["legal_hold_active"]:
                raise ValueError(f"Legal hold '{hold_id}' is already lifted.")
            if rec["placed_by_sub"] == actor.sub:
                raise ValueError("Dual-control violation: the actor who placed a legal hold cannot lift it.")
            rec["legal_hold_active"] = False
            rec["lifted_by_sub"] = actor.sub
            rec["lifted_at"] = datetime.now(timezone.utc).isoformat()
            rec["lift_reason"] = body.lift_reason.strip()
            rec["lift_authority_ref"] = body.legal_authority_ref.strip()
            _append_worm_entry(
                self._audit,
                event_type="LEGAL_HOLD_LIFTED",
                actor_sub=actor.sub,
                payload={
                    "hold_id": hold_id,
                    "tenant_id": rec["tenant_id"],
                    "resource_type": rec["resource_type"],
                    "resource_id": rec["resource_id"],
                    "lift_authority_ref": rec["lift_authority_ref"],
                },
            )
            return dict(rec)

    def check_retention_purge(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        resource_type: str,
        resource_id: str,
    ) -> dict[str, Any]:
        with self._lock:
            blocking = [
                dict(rec)
                for rec in self._holds.values()
                if rec["tenant_id"] == tenant_id
                and rec["resource_type"] == resource_type
                and rec["resource_id"] == resource_id
                and rec["legal_hold_active"]
            ]
            if blocking:
                _append_worm_entry(
                    self._audit,
                    event_type="LEGAL_HOLD_PURGE_BLOCKED",
                    actor_sub=actor.sub,
                    payload={
                        "tenant_id": tenant_id,
                        "resource_type": resource_type,
                        "resource_id": resource_id,
                        "blocking_hold_ids": [h["id"] for h in blocking],
                    },
                )
            return {
                "tenant_id": tenant_id,
                "resource_type": resource_type,
                "resource_id": resource_id,
                "legal_hold_active": bool(blocking),
                "purge_allowed": not bool(blocking),
                "blocking_holds": blocking,
            }

    def list_holds(self, *, tenant_id: str | None = None, active_only: bool = False) -> list[dict[str, Any]]:
        with self._lock:
            results: list[dict[str, Any]] = []
            for rec in self._holds.values():
                if tenant_id and rec["tenant_id"] != tenant_id:
                    continue
                if active_only and not rec["legal_hold_active"]:
                    continue
                results.append(dict(rec))
            return results

    def list_audit_events(self) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(item) for item in self._audit]


class GovernancePolicyAndRiskRegistry:
    """Track A Governance Policy & Residual Risk Acceptance Registry (CCR-07)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._policies: dict[str, dict[str, Any]] = {}
        self._risk_acceptances: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._policies.clear()
            self._risk_acceptances.clear()
            self._audit.clear()

    def publish_policy(
        self,
        *,
        actor: ActorPrincipal,
        body: PublishGovernancePolicyRequest,
    ) -> dict[str, Any]:
        policy_id = f"pol-{uuid.uuid4().hex[:12]}"
        now_iso = datetime.now(timezone.utc).isoformat()
        record = {
            "id": policy_id,
            "policy_key": body.policy_key.strip(),
            "title": body.title.strip(),
            "version": body.version.strip(),
            "scope": body.scope,
            "summary": body.summary.strip(),
            "content_sha256": body.content_sha256,
            "approval_id": body.approval_id,
            "published_by_sub": actor.sub,
            "published_by_governance_role": actor.governance_role,
            "published_at": now_iso,
            "status": "ACTIVE",
        }
        with self._lock:
            self._policies[policy_id] = record
            _append_worm_entry(
                self._audit,
                event_type="GOVERNANCE_POLICY_PUBLISHED",
                actor_sub=actor.sub,
                payload={"policy_id": policy_id, "policy_key": record["policy_key"], "version": record["version"]},
            )
            return dict(record)

    def list_policies(self) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(p) for p in self._policies.values()]

    def accept_risk(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        risk_id: str,
        body: AcceptRiskRequest,
    ) -> dict[str, Any]:
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(days=body.expires_days)
        record = {
            "risk_id": risk_id,
            "tenant_id": tenant_id,
            "risk_title": body.risk_title.strip(),
            "severity": body.severity,
            "justification": body.justification.strip(),
            "compensating_controls": [c.strip() for c in body.compensating_controls if c.strip()],
            "accepted_by_sub": actor.sub,
            "accepted_by_role": actor.role,
            "accepted_by_governance_role": actor.governance_role,
            "accepted_at": now.isoformat(),
            "expires_at": expires_at.isoformat(),
            "status": "ACCEPTED",
        }
        with self._lock:
            self._risk_acceptances[f"{tenant_id}:{risk_id}"] = record
            _append_worm_entry(
                self._audit,
                event_type="GOVERNANCE_RISK_ACCEPTED",
                actor_sub=actor.sub,
                payload={"tenant_id": tenant_id, "risk_id": risk_id, "severity": body.severity},
            )
            return dict(record)

    def list_risk_acceptances(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            results = []
            for rec in self._risk_acceptances.values():
                if tenant_id and rec["tenant_id"] != tenant_id:
                    continue
                results.append(dict(rec))
            return results


cross_agency_grant_registry = CrossAgencyGrantRegistry()
forensic_legal_hold_registry = ForensicLegalHoldRegistry()
governance_policy_registry = GovernancePolicyAndRiskRegistry()


# ---------------------------------------------------------------------------
# FastAPI Handler Functions
# ---------------------------------------------------------------------------
def handle_request_cross_agency_grant(
    *,
    actor: ActorPrincipal,
    body: CreateCrossAgencyGrantRequest,
) -> dict[str, Any]:
    try:
        authorize_action(
            actor,
            "cross_agency:authorize",
            require_mfa=True,
            min_clearance="RESTRICTED",
        )
        grant = cross_agency_grant_registry.request_grant(actor=actor, body=body)
        return {"grant": grant}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_approve_cross_agency_grant(
    *,
    actor: ActorPrincipal,
    grant_id: str,
    body: ApproveCrossAgencyGrantRequest,
) -> dict[str, Any]:
    try:
        authorize_action(
            actor,
            "cross_agency:approve",
            require_mfa=True,
            min_clearance="SECRET",
        )
        grant = cross_agency_grant_registry.approve_grant(actor=actor, grant_id=grant_id, body=body)
        return {"grant": grant}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_revoke_cross_agency_grant(
    *,
    actor: ActorPrincipal,
    grant_id: str,
    body: RevokeCrossAgencyGrantRequest,
) -> dict[str, Any]:
    try:
        authorize_action(
            actor,
            "cross_agency:approve",
            require_mfa=True,
        )
        grant = cross_agency_grant_registry.revoke_grant(actor=actor, grant_id=grant_id, body=body)
        return {"grant": grant}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


def handle_list_cross_agency_grants(
    *,
    actor: ActorPrincipal,
    target_tenant_id: str | None = None,
) -> dict[str, Any]:
    try:
        authorize_action(actor, "cross_agency:read", target_tenant_id=target_tenant_id)
        return {
            "grants": cross_agency_grant_registry.list_grants(target_tenant_id=target_tenant_id),
            "audit_events": cross_agency_grant_registry.list_audit_events(),
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_place_legal_hold(
    *,
    actor: ActorPrincipal,
    body: PlaceLegalHoldRequest,
) -> dict[str, Any]:
    tenant_id = (body.tenant_id or actor.tenant_id or "").strip()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tenant_id is required.")
    try:
        authorize_action(
            actor,
            "forensics:legal_hold:create",
            target_tenant_id=tenant_id,
            require_mfa=True,
        )
        hold = forensic_legal_hold_registry.place_hold(actor=actor, tenant_id=tenant_id, body=body)
        return {"legal_hold": hold}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_lift_legal_hold(
    *,
    actor: ActorPrincipal,
    hold_id: str,
    body: LiftLegalHoldRequest,
) -> dict[str, Any]:
    try:
        authorize_action(
            actor,
            "forensics:legal_hold:lift",
            require_mfa=True,
        )
        hold = forensic_legal_hold_registry.lift_hold(actor=actor, hold_id=hold_id, body=body)
        return {"legal_hold": hold}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_list_legal_holds(
    *,
    actor: ActorPrincipal,
    tenant_id: str | None = None,
    active_only: bool = False,
) -> dict[str, Any]:
    resolved_tenant = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "forensics:legal_hold:read", target_tenant_id=resolved_tenant)
        return {
            "legal_holds": forensic_legal_hold_registry.list_holds(
                tenant_id=resolved_tenant if actor.role != "platform_superadmin" else tenant_id,
                active_only=active_only,
            ),
            "audit_events": forensic_legal_hold_registry.list_audit_events(),
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_check_retention_purge(
    *,
    actor: ActorPrincipal,
    body: RetentionPurgeCheckRequest,
) -> dict[str, Any]:
    tenant_id = (body.tenant_id or actor.tenant_id or "").strip()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tenant_id is required.")
    try:
        authorize_action(actor, "forensics:legal_hold:read", target_tenant_id=tenant_id)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    result = forensic_legal_hold_registry.check_retention_purge(
        actor=actor,
        tenant_id=tenant_id,
        resource_type=body.resource_type,
        resource_id=body.resource_id.strip(),
    )
    if not result["purge_allowed"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": "LEGAL_HOLD_ACTIVE",
                "message": "Retention or archive purge is blocked by an active legal hold.",
                "blocking_holds": result["blocking_holds"],
            },
        )
    return result


def handle_publish_governance_policy(
    *,
    actor: ActorPrincipal,
    body: PublishGovernancePolicyRequest,
) -> dict[str, Any]:
    try:
        authorize_action(
            actor,
            "governance:policy:publish",
            require_mfa=True,
        )
        policy = governance_policy_registry.publish_policy(actor=actor, body=body)
        return {"policy": policy}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_list_governance_policies(*, actor: ActorPrincipal) -> dict[str, Any]:
    try:
        authorize_action(actor, "governance:policy:read")
        return {"policies": governance_policy_registry.list_policies()}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_accept_governance_risk(
    *,
    actor: ActorPrincipal,
    risk_id: str,
    body: AcceptRiskRequest,
) -> dict[str, Any]:
    tenant_id = (body.tenant_id or actor.tenant_id or "").strip()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tenant_id is required.")
    try:
        authorize_action(
            actor,
            "governance:risk:accept",
            target_tenant_id=tenant_id,
            require_mfa=True,
        )
        acceptance = governance_policy_registry.accept_risk(
            actor=actor,
            tenant_id=tenant_id,
            risk_id=risk_id,
            body=body,
        )
        return {"risk_acceptance": acceptance}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_list_governance_risks(
    *,
    actor: ActorPrincipal,
    tenant_id: str | None = None,
) -> dict[str, Any]:
    resolved_tenant = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved_tenant)
        return {
            "risk_acceptances": governance_policy_registry.list_risk_acceptances(
                tenant_id=resolved_tenant if actor.role != "platform_superadmin" else tenant_id,
            )
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
