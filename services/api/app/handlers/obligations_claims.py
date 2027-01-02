"""Track A Module M2 — Regulatory Obligations, Changes & DOC-259 Public Claims
Evidence Gate (GOVSHIELD-DOC-096, DOC-101, DOC-227, DOC-259).

Enforces:
- Strict RBAC + MFA + tenant scoping on mutations and reads.
- Vendor & independent read-only principals cannot approve/verify claims or record
  authoritative legal obligations.
- DOC-259 No-Overclaim Rule: a public claim CANNOT move to VERIFIED without a
  non-empty evidence_artifact_ref, a valid 64-hex SHA-256 evidence_sha256, and
  distinct-actor (four-eyes) verification.
- Append-only SHA-256 hash-chained WORM audit log per event.
"""
from __future__ import annotations

import threading
import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

from app.core.security import ActorPrincipal, AuthorizationError, authorize_action
from app.handlers.board_governance import (
    HTTPException,
    _assert_not_vendor_or_independent_mutation,
    _resolve_tenant,
    status,
)
from app.handlers.governance_workflows import _append_worm_entry

if TYPE_CHECKING:
    from app.schemas.requests import (
        LogRegulatoryChangeRequest,
        RecordLegalObligationRequest,
        SubmitPublicClaimRequest,
        VerifyPublicClaimRequest,
    )


class ObligationsClaimsRegistry:
    """In-memory parity registry matching PostgreSQL migration 026 tables & constraints."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._obligations: dict[str, dict[str, Any]] = {}
        self._changes: dict[str, dict[str, Any]] = {}
        self._claims: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._obligations.clear()
            self._changes.clear()
            self._claims.clear()
            self._audit.clear()

    def record_obligation(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: RecordLegalObligationRequest,
    ) -> dict[str, Any]:
        code = body.obligation_code.strip().upper()
        with self._lock:
            for ex in self._obligations.values():
                if ex["tenant_key"] == tenant_id and ex["obligation_code"] == code:
                    raise ValueError(f"Obligation code '{code}' already exists for tenant '{tenant_id}'.")
            oid = f"obl-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": oid,
                "tenant_key": tenant_id,
                "obligation_code": code,
                "jurisdiction": body.jurisdiction.strip(),
                "source_authority": body.source_authority.strip(),
                "title": body.title.strip(),
                "obligation_type": body.obligation_type,
                "owner_role_ref": body.owner_role_ref.strip(),
                "evidence_status": body.evidence_status,
                "legal_counsel_verified": bool(body.legal_counsel_verified),
                "review_due_at": body.review_due_at,
                "recorded_by_sub": actor.sub,
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            }
            self._obligations[oid] = rec
            _append_worm_entry(
                self._audit,
                event_type="OBLIGATION_RECORDED",
                actor_sub=actor.sub,
                payload={"obligation_id": oid, "tenant_key": tenant_id, "obligation_code": code},
            )
            return dict(rec)

    def log_regulatory_change(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: LogRegulatoryChangeRequest,
    ) -> dict[str, Any]:
        ref = body.change_ref.strip().upper()
        with self._lock:
            if body.obligation_id and body.obligation_id not in self._obligations:
                raise KeyError(f"Obligation '{body.obligation_id}' not found.")
            for ex in self._changes.values():
                if ex["tenant_key"] == tenant_id and ex["change_ref"] == ref:
                    raise ValueError(f"Regulatory change ref '{ref}' already exists for tenant '{tenant_id}'.")
            cid = f"regc-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": cid,
                "tenant_key": tenant_id,
                "obligation_id": body.obligation_id,
                "change_ref": ref,
                "summary": body.summary.strip(),
                "impact_level": body.impact_level,
                "status": body.status,
                "effective_date": body.effective_date,
                "recorded_by_sub": actor.sub,
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            }
            self._changes[cid] = rec
            _append_worm_entry(
                self._audit,
                event_type="REGULATORY_CHANGE_LOGGED",
                actor_sub=actor.sub,
                payload={"change_id": cid, "tenant_key": tenant_id, "change_ref": ref},
            )
            return dict(rec)

    def submit_public_claim(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: SubmitPublicClaimRequest,
    ) -> dict[str, Any]:
        ref = body.claim_ref.strip().upper()
        with self._lock:
            for ex in self._claims.values():
                if ex["tenant_key"] == tenant_id and ex["claim_ref"] == ref:
                    raise ValueError(f"Public claim ref '{ref}' already exists for tenant '{tenant_id}'.")
            clid = f"clm-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": clid,
                "tenant_key": tenant_id,
                "claim_ref": ref,
                "channel": body.channel,
                "claim_statement": body.claim_statement.strip(),
                "status": "PROPOSED",
                "evidence_artifact_ref": body.evidence_artifact_ref.strip() if body.evidence_artifact_ref else None,
                "evidence_sha256": body.evidence_sha256.lower() if body.evidence_sha256 else None,
                "submitted_by_sub": actor.sub,
                "submitted_at": datetime.now(timezone.utc).isoformat(),
                "verified_by_sub": None,
                "verified_at": None,
                "verification_note": None,
            }
            self._claims[clid] = rec
            _append_worm_entry(
                self._audit,
                event_type="PUBLIC_CLAIM_SUBMITTED",
                actor_sub=actor.sub,
                payload={"claim_id": clid, "tenant_key": tenant_id, "claim_ref": ref, "channel": body.channel},
            )
            return dict(rec)

    def verify_public_claim(
        self,
        *,
        actor: ActorPrincipal,
        claim_id: str,
        body: VerifyPublicClaimRequest,
    ) -> dict[str, Any]:
        decision = body.decision.upper()
        with self._lock:
            rec = self._claims.get(claim_id)
            if rec is None:
                raise KeyError(f"Public claim '{claim_id}' not found.")
            if rec["submitted_by_sub"] == actor.sub:
                raise PermissionError("Four-eyes violation: submitter cannot verify their own public claim.")
            if decision == "VERIFY":
                if rec["status"] != "PROPOSED":
                    raise ValueError(f"Claim '{claim_id}' is '{rec['status']}' and cannot be verified.")
                ev_ref = (body.evidence_artifact_ref or rec.get("evidence_artifact_ref") or "").strip()
                ev_sha = (body.evidence_sha256 or rec.get("evidence_sha256") or "").strip().lower()
                if not ev_ref or len(ev_sha) != 64:
                    raise ValueError(
                        "DOC-259 No-Overclaim Gate: VERIFIED status requires both evidence_artifact_ref "
                        "and a 64-character SHA-256 evidence_sha256."
                    )
                rec["evidence_artifact_ref"] = ev_ref
                rec["evidence_sha256"] = ev_sha
                rec["status"] = "VERIFIED"
                event_type = "PUBLIC_CLAIM_VERIFIED"
            elif decision == "REJECT":
                if rec["status"] != "PROPOSED":
                    raise ValueError(f"Claim '{claim_id}' is '{rec['status']}' and cannot be rejected.")
                rec["status"] = "REJECTED"
                event_type = "PUBLIC_CLAIM_REJECTED"
            else:
                if rec["status"] not in ("PROPOSED", "VERIFIED"):
                    raise ValueError(f"Claim '{claim_id}' is '{rec['status']}' and cannot be retracted.")
                rec["status"] = "RETRACTED"
                event_type = "PUBLIC_CLAIM_RETRACTED"

            rec["verified_by_sub"] = actor.sub
            rec["verified_at"] = datetime.now(timezone.utc).isoformat()
            rec["verification_note"] = body.note.strip()
            _append_worm_entry(
                self._audit,
                event_type=event_type,
                actor_sub=actor.sub,
                payload={
                    "claim_id": claim_id,
                    "tenant_key": rec["tenant_key"],
                    "status": rec["status"],
                },
            )
            return dict(rec)

    def list_obligations(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._obligations.values())
            if tenant_id:
                items = [i for i in items if i["tenant_key"] == tenant_id]
            return [dict(i) for i in items]

    def list_regulatory_changes(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._changes.values())
            if tenant_id:
                items = [i for i in items if i["tenant_key"] == tenant_id]
            return [dict(i) for i in items]

    def list_public_claims(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._claims.values())
            if tenant_id:
                items = [i for i in items if i["tenant_key"] == tenant_id]
            return [dict(i) for i in items]

    def get_audit_log(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._audit)
            if tenant_id:
                items = [i for i in items if i["payload"].get("tenant_key") == tenant_id]
            return [dict(i) for i in items]


obligations_claims_registry = ObligationsClaimsRegistry()


def handle_list_legal_obligations(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"obligations": obligations_claims_registry.list_obligations(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_record_legal_obligation(*, actor: ActorPrincipal, body: RecordLegalObligationRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "governance:obligation:record")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"obligation": obligations_claims_registry.record_obligation(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_list_regulatory_changes(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"regulatory_changes": obligations_claims_registry.list_regulatory_changes(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_log_regulatory_change(*, actor: ActorPrincipal, body: LogRegulatoryChangeRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "governance:regulatory_change:log")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {
            "regulatory_change": obligations_claims_registry.log_regulatory_change(
                actor=actor, tenant_id=tenant_id, body=body
            )
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_list_public_claims(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"public_claims": obligations_claims_registry.list_public_claims(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_submit_public_claim(*, actor: ActorPrincipal, body: SubmitPublicClaimRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "governance:public_claim:submit")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"public_claim": obligations_claims_registry.submit_public_claim(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_verify_public_claim(
    *,
    actor: ActorPrincipal,
    claim_id: str,
    body: VerifyPublicClaimRequest,
) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "governance:public_claim:verify")
    existing = next((c for c in obligations_claims_registry.list_public_claims() if c["id"] == claim_id), None)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Public claim '{claim_id}' not found.")
    try:
        authorize_action(
            actor,
            "governance:policy:publish",
            target_tenant_id=existing["tenant_key"],
            require_mfa=True,
        )
        return {"public_claim": obligations_claims_registry.verify_public_claim(actor=actor, claim_id=claim_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
