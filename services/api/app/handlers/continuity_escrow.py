"""Track A Module M5 — Source/IP Escrow Verification & Continuity Vault
(GOVSHIELD-DOC-162, DOC-271, DOC-273).

Enforces:
- Stores SHA-256 manifests, release SHAs, receipts & drill evidence ONLY (zero plaintext keys).
- Four-eyes verification on escrow deposits (`verified_by_sub != deposited_by_sub`).
- `VERIFIED` escrow deposit requires a receipt_ref.
- `PASSED` restore drill requires evidence_artifact_ref + evidence_sha256.
- Strict RBAC + MFA + tenant scoping; vendor/independent mutations blocked.
- Append-only SHA-256 hash-chained WORM audit trail.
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
        RecordEscrowDepositRequest,
        RecordRestoreDrillRequest,
        VerifyEscrowDepositRequest,
    )


class ContinuityEscrowRegistry:
    """In-memory parity registry matching PostgreSQL migration 029 tables & constraints."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._deposits: dict[str, dict[str, Any]] = {}
        self._drills: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._deposits.clear()
            self._drills.clear()
            self._audit.clear()

    def record_deposit(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: RecordEscrowDepositRequest,
    ) -> dict[str, Any]:
        ref = body.deposit_ref.strip().upper()
        with self._lock:
            for ex in self._deposits.values():
                if ex["tenant_key"] == tenant_id and ex["deposit_ref"] == ref:
                    raise ValueError(f"Escrow deposit ref '{ref}' already exists for tenant '{tenant_id}'.")
            did = f"esc-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": did,
                "tenant_key": tenant_id,
                "deposit_ref": ref,
                "custodian_org": body.custodian_org.strip(),
                "release_git_sha": body.release_git_sha.lower(),
                "manifest_sha256": body.manifest_sha256.lower(),
                "receipt_ref": body.receipt_ref.strip() if body.receipt_ref else None,
                "status": "PENDING_VERIFICATION",
                "deposited_by_sub": actor.sub,
                "deposited_at": datetime.now(timezone.utc).isoformat(),
                "verified_by_sub": None,
                "verified_at": None,
                "verification_note": None,
            }
            self._deposits[did] = rec
            _append_worm_entry(
                self._audit,
                event_type="ESCROW_DEPOSIT_RECORDED",
                actor_sub=actor.sub,
                payload={"deposit_id": did, "tenant_key": tenant_id, "deposit_ref": ref},
            )
            return dict(rec)

    def verify_deposit(
        self,
        *,
        actor: ActorPrincipal,
        deposit_id: str,
        body: VerifyEscrowDepositRequest,
    ) -> dict[str, Any]:
        with self._lock:
            rec = self._deposits.get(deposit_id)
            if rec is None:
                raise KeyError(f"Escrow deposit '{deposit_id}' not found.")
            if rec["status"] != "PENDING_VERIFICATION":
                raise ValueError(f"Escrow deposit '{deposit_id}' is '{rec['status']}' and cannot be verified again.")
            if rec["deposited_by_sub"] == actor.sub:
                raise PermissionError("Four-eyes violation: depositor cannot independently verify their own escrow deposit.")
            decision = body.decision.upper()
            receipt = (body.receipt_ref or rec.get("receipt_ref") or "").strip() or None
            if decision == "VERIFY" and not receipt:
                raise ValueError("Escrow deposit verification requires a non-empty custodian receipt_ref.")
            rec["status"] = "VERIFIED" if decision == "VERIFY" else "REJECTED"
            rec["receipt_ref"] = receipt
            rec["verified_by_sub"] = actor.sub
            rec["verified_at"] = datetime.now(timezone.utc).isoformat()
            rec["verification_note"] = body.note.strip()
            event_type = "ESCROW_DEPOSIT_VERIFIED" if rec["status"] == "VERIFIED" else "ESCROW_DEPOSIT_REJECTED"
            _append_worm_entry(
                self._audit,
                event_type=event_type,
                actor_sub=actor.sub,
                payload={"deposit_id": deposit_id, "tenant_key": rec["tenant_key"], "status": rec["status"]},
            )
            return dict(rec)

    def record_restore_drill(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: RecordRestoreDrillRequest,
    ) -> dict[str, Any]:
        ref = body.drill_ref.strip().upper()
        if body.outcome == "PASSED" and (not body.evidence_artifact_ref or not body.evidence_sha256):
            raise ValueError("PASSED restore drill requires both evidence_artifact_ref and evidence_sha256.")
        with self._lock:
            if body.escrow_deposit_id and body.escrow_deposit_id not in self._deposits:
                raise KeyError(f"Escrow deposit '{body.escrow_deposit_id}' not found.")
            for ex in self._drills.values():
                if ex["tenant_key"] == tenant_id and ex["drill_ref"] == ref:
                    raise ValueError(f"Restore drill ref '{ref}' already exists for tenant '{tenant_id}'.")
            drid = f"drl-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": drid,
                "tenant_key": tenant_id,
                "drill_ref": ref,
                "escrow_deposit_id": body.escrow_deposit_id,
                "drill_scope": body.drill_scope,
                "outcome": body.outcome,
                "observed_rto_minutes": body.observed_rto_minutes,
                "observed_rpo_minutes": body.observed_rpo_minutes,
                "evidence_artifact_ref": body.evidence_artifact_ref.strip() if body.evidence_artifact_ref else None,
                "evidence_sha256": body.evidence_sha256.lower() if body.evidence_sha256 else None,
                "summary": body.summary.strip(),
                "recorded_by_sub": actor.sub,
                "executed_at": datetime.now(timezone.utc).isoformat(),
            }
            self._drills[drid] = rec
            _append_worm_entry(
                self._audit,
                event_type="RESTORE_DRILL_RECORDED",
                actor_sub=actor.sub,
                payload={"drill_id": drid, "tenant_key": tenant_id, "outcome": body.outcome},
            )
            return dict(rec)

    def list_deposits(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._deposits.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def list_drills(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._drills.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def get_audit_log(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._audit)
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["payload"].get("tenant_key") == tenant_id])]


continuity_escrow_registry = ContinuityEscrowRegistry()


def handle_list_escrow_deposits(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {
            "escrow_deposits": continuity_escrow_registry.list_deposits(tenant_id=scoped),
            "restore_drills": continuity_escrow_registry.list_drills(tenant_id=scoped),
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_record_escrow_deposit(*, actor: ActorPrincipal, body: RecordEscrowDepositRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "continuity:escrow:deposit")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"escrow_deposit": continuity_escrow_registry.record_deposit(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_verify_escrow_deposit(
    *,
    actor: ActorPrincipal,
    deposit_id: str,
    body: VerifyEscrowDepositRequest,
) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "continuity:escrow:verify")
    existing = next((d for d in continuity_escrow_registry.list_deposits() if d["id"] == deposit_id), None)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Escrow deposit '{deposit_id}' not found.")
    try:
        authorize_action(
            actor,
            "governance:policy:publish",
            target_tenant_id=existing["tenant_key"],
            require_mfa=True,
        )
        return {
            "escrow_deposit": continuity_escrow_registry.verify_deposit(
                actor=actor, deposit_id=deposit_id, body=body
            )
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_record_restore_drill(*, actor: ActorPrincipal, body: RecordRestoreDrillRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "continuity:restore_drill:record")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"restore_drill": continuity_escrow_registry.record_restore_drill(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        code = status.HTTP_400_BAD_REQUEST if "evidence" in str(exc).lower() else status.HTTP_409_CONFLICT
        raise HTTPException(status_code=code, detail=str(exc)) from exc
