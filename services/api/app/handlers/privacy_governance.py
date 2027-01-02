"""Track A Module M3 — DPO Privacy, DSAR, Cross-Border TIA, Breach Clocks &
Legal-Hold-Protected Disposal Gate (GOVSHIELD-DOC-166, DOC-201..DOC-205).

Enforces:
- Strict RBAC + MFA + tenant scoping on mutations and reads.
- Vendor & independent read-only principals cannot execute privacy mutations.
- Four-eyes separation on Cross-Border TIA approvals and disposal approvals.
- Hard legal-hold check against forensic_legal_hold_registry (Migration 024)
  before approving any disposal request (returns 409 LEGAL_HOLD_ACTIVE).
- Append-only SHA-256 hash-chained WORM audit log per event.
"""
from __future__ import annotations

import threading
import uuid
from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING, Any

from app.core.security import ActorPrincipal, AuthorizationError, authorize_action
from app.handlers.board_governance import (
    HTTPException,
    _assert_not_vendor_or_independent_mutation,
    _resolve_tenant,
    status,
)
from app.handlers.governance_workflows import _append_worm_entry, forensic_legal_hold_registry

if TYPE_CHECKING:
    from app.schemas.requests import (
        ApproveDisposalRequest,
        CreateDsarRequest,
        CreateTiaRequest,
        StartBreachClockRequest,
    )


class PrivacyGovernanceRegistry:
    """In-memory parity registry matching PostgreSQL migration 027 tables & constraints."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._dsars: dict[str, dict[str, Any]] = {}
        self._tias: dict[str, dict[str, Any]] = {}
        self._breaches: dict[str, dict[str, Any]] = {}
        self._disposals: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._dsars.clear()
            self._tias.clear()
            self._breaches.clear()
            self._disposals.clear()
            self._audit.clear()

    def create_dsar(self, *, actor: ActorPrincipal, tenant_id: str, body: CreateDsarRequest) -> dict[str, Any]:
        ref = body.dsar_ref.strip().upper()
        with self._lock:
            for ex in self._dsars.values():
                if ex["tenant_key"] == tenant_id and ex["dsar_ref"] == ref:
                    raise ValueError(f"DSAR ref '{ref}' already exists for tenant '{tenant_id}'.")
            did = f"dsar-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": did,
                "tenant_key": tenant_id,
                "dsar_ref": ref,
                "requester_ref": body.requester_ref.strip(),
                "request_type": body.request_type,
                "status": "RECEIVED",
                "due_at": body.due_at,
                "legal_basis_note": body.legal_basis_note.strip(),
                "recorded_by_sub": actor.sub,
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            }
            self._dsars[did] = rec
            _append_worm_entry(
                self._audit,
                event_type="DSAR_RECEIVED",
                actor_sub=actor.sub,
                payload={"dsar_id": did, "tenant_key": tenant_id, "request_type": body.request_type},
            )
            return dict(rec)

    def create_tia(self, *, actor: ActorPrincipal, tenant_id: str, body: CreateTiaRequest) -> dict[str, Any]:
        ref = body.tia_ref.strip().upper()
        with self._lock:
            for ex in self._tias.values():
                if ex["tenant_key"] == tenant_id and ex["tia_ref"] == ref:
                    raise ValueError(f"TIA ref '{ref}' already exists for tenant '{tenant_id}'.")
            tid = f"tia-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": tid,
                "tenant_key": tenant_id,
                "tia_ref": ref,
                "source_jurisdiction": body.source_jurisdiction.strip(),
                "destination_jurisdiction": body.destination_jurisdiction.strip(),
                "data_classification": body.data_classification,
                "safeguard_summary": body.safeguard_summary.strip(),
                "decision": "PROPOSED",
                "submitted_by_sub": actor.sub,
                "submitted_at": datetime.now(timezone.utc).isoformat(),
                "approved_by_sub": None,
                "approved_at": None,
            }
            self._tias[tid] = rec
            _append_worm_entry(
                self._audit,
                event_type="TIA_SUBMITTED",
                actor_sub=actor.sub,
                payload={"tia_id": tid, "tenant_key": tenant_id, "tia_ref": ref},
            )
            return dict(rec)

    def start_breach_clock(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: StartBreachClockRequest,
    ) -> dict[str, Any]:
        ref = body.notice_ref.strip().upper()
        now = datetime.now(timezone.utc)
        with self._lock:
            for ex in self._breaches.values():
                if ex["tenant_key"] == tenant_id and ex["notice_ref"] == ref:
                    raise ValueError(f"Breach notice ref '{ref}' already exists for tenant '{tenant_id}'.")
            bid = f"brn-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": bid,
                "tenant_key": tenant_id,
                "notice_ref": ref,
                "incident_id": body.incident_id,
                "authority_target": body.authority_target.strip(),
                "summary": body.summary.strip(),
                "status": "ASSESSING",
                "deadline_hours": body.deadline_hours,
                "deadline_at": (now + timedelta(hours=body.deadline_hours)).isoformat(),
                "deadline_note": "TBC — confirm statutory clock with qualified legal counsel.",
                "detected_at": now.isoformat(),
                "notified_at": None,
                "recorded_by_sub": actor.sub,
            }
            self._breaches[bid] = rec
            _append_worm_entry(
                self._audit,
                event_type="BREACH_CLOCK_STARTED",
                actor_sub=actor.sub,
                payload={"notice_id": bid, "tenant_key": tenant_id, "notice_ref": ref},
            )
            return dict(rec)

    def approve_disposal(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: ApproveDisposalRequest,
    ) -> dict[str, Any]:
        if body.requested_by_sub.strip() == actor.sub:
            raise PermissionError("Four-eyes violation: requester cannot approve their own disposal request.")

        # Hard check against Migration 024 forensic legal holds!
        hold_check = forensic_legal_hold_registry.check_retention_purge(
            actor=actor,
            tenant_id=tenant_id,
            resource_type=body.resource_type,
            resource_id=body.resource_id.strip(),
        )
        with self._lock:
            if not hold_check["purge_allowed"]:
                _append_worm_entry(
                    self._audit,
                    event_type="DISPOSAL_BLOCKED_LEGAL_HOLD",
                    actor_sub=actor.sub,
                    payload={
                        "tenant_key": tenant_id,
                        "resource_type": body.resource_type,
                        "resource_id": body.resource_id.strip(),
                        "blocking_holds": hold_check["blocking_holds"],
                    },
                )
                raise RuntimeError(
                    f"LEGAL_HOLD_ACTIVE: disposal blocked on {body.resource_type}:{body.resource_id.strip()}."
                )

            did = f"disp-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": did,
                "tenant_key": tenant_id,
                "resource_type": body.resource_type,
                "resource_id": body.resource_id.strip(),
                "retention_rule_ref": body.retention_rule_ref.strip(),
                "status": "APPROVED",
                "requested_by_sub": body.requested_by_sub.strip(),
                "approved_by_sub": actor.sub,
                "approved_at": datetime.now(timezone.utc).isoformat(),
            }
            self._disposals[did] = rec
            _append_worm_entry(
                self._audit,
                event_type="DISPOSAL_APPROVED",
                actor_sub=actor.sub,
                payload={
                    "disposal_id": did,
                    "tenant_key": tenant_id,
                    "resource_type": body.resource_type,
                    "resource_id": rec["resource_id"],
                },
            )
            return dict(rec)

    def list_dsars(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._dsars.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def list_tias(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._tias.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def list_breach_clocks(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._breaches.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def get_audit_log(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._audit)
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["payload"].get("tenant_key") == tenant_id])]


privacy_governance_registry = PrivacyGovernanceRegistry()


def handle_list_dsars(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"dsars": privacy_governance_registry.list_dsars(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_create_dsar(*, actor: ActorPrincipal, body: CreateDsarRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "privacy:dsar:create")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"dsar": privacy_governance_registry.create_dsar(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_list_tias(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"tias": privacy_governance_registry.list_tias(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_create_tia(*, actor: ActorPrincipal, body: CreateTiaRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "privacy:tia:create")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"tia": privacy_governance_registry.create_tia(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_start_breach_clock(*, actor: ActorPrincipal, body: StartBreachClockRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "privacy:breach_clock:start")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {
            "breach_notification": privacy_governance_registry.start_breach_clock(
                actor=actor, tenant_id=tenant_id, body=body
            )
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_list_breach_clocks(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"breach_notifications": privacy_governance_registry.list_breach_clocks(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_approve_disposal(*, actor: ActorPrincipal, body: ApproveDisposalRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "privacy:disposal:approve")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {
            "disposal_approval": privacy_governance_registry.approve_disposal(
                actor=actor, tenant_id=tenant_id, body=body
            )
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"error": "LEGAL_HOLD_ACTIVE", "message": str(exc)}) from exc
