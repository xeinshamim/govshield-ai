"""Track A Module M1 — Board Registry, DoA Thresholds & Executive Decision Log
(GOVSHIELD-DOC-089, DOC-090, DOC-091, DOC-263).

Enforces:
- Strict RBAC + MFA on every governance mutation.
- Independent assurance principals (`org_type=independent`) are strictly read-only.
- Vendor principals (`org_type=vendor`) cannot propose/ratify sovereign resolutions or
  authoritative DoA thresholds.
- Four-eyes separation of duties on board resolution ratification (`ratified_by != proposed_by`).
- Append-only SHA-256 hash-chained WORM audit log per operation.
"""
from __future__ import annotations

import threading
import uuid
from datetime import datetime, timezone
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
from app.handlers.governance_workflows import _append_worm_entry

if TYPE_CHECKING:
    from app.schemas.requests import (
        CreateBoardCommitteeRequest,
        CreateDoaThresholdRequest,
        LogExecutiveDecisionRequest,
        ProposeBoardResolutionRequest,
        RatifyBoardResolutionRequest,
    )


def _assert_not_vendor_or_independent_mutation(actor: ActorPrincipal, action_label: str) -> None:
    org_type = (getattr(actor, "org_type", "") or "").lower()
    if org_type == "independent":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Independent assurance principals are read-only and cannot perform '{action_label}'.",
        )
    if org_type == "vendor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Vendor principals cannot execute sovereign governance action '{action_label}'.",
        )


class BoardGovernanceRegistry:
    """In-memory parity registry matching PostgreSQL migration 025 tables & constraints."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._committees: dict[str, dict[str, Any]] = {}
        self._resolutions: dict[str, dict[str, Any]] = {}
        self._doa_thresholds: dict[str, dict[str, Any]] = {}
        self._decisions: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._committees.clear()
            self._resolutions.clear()
            self._doa_thresholds.clear()
            self._decisions.clear()
            self._audit.clear()

    def create_committee(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: CreateBoardCommitteeRequest,
    ) -> dict[str, Any]:
        code = body.committee_code.strip().upper()
        with self._lock:
            for existing in self._committees.values():
                if existing["tenant_key"] == tenant_id and existing["committee_code"] == code:
                    raise ValueError(f"Committee code '{code}' already exists for tenant '{tenant_id}'.")
            cid = f"bcom-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": cid,
                "tenant_key": tenant_id,
                "committee_code": code,
                "name": body.name.strip(),
                "mandate_summary": body.mandate_summary.strip(),
                "quorum_required": body.quorum_required,
                "chair_role_ref": body.chair_role_ref.strip(),
                "independent_majority_required": body.independent_majority_required,
                "evidence_status": "PROPOSED",
                "active": True,
                "created_by_sub": actor.sub,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            self._committees[cid] = rec
            _append_worm_entry(
                self._audit,
                event_type="BOARD_COMMITTEE_CREATED",
                actor_sub=actor.sub,
                payload={"committee_id": cid, "tenant_key": tenant_id, "committee_code": code},
            )
            return dict(rec)

    def propose_resolution(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: ProposeBoardResolutionRequest,
    ) -> dict[str, Any]:
        ref = body.resolution_ref.strip().upper()
        with self._lock:
            if body.committee_id and body.committee_id not in self._committees:
                raise KeyError(f"Board committee '{body.committee_id}' not found.")
            for existing in self._resolutions.values():
                if existing["tenant_key"] == tenant_id and existing["resolution_ref"] == ref:
                    raise ValueError(f"Resolution ref '{ref}' already exists for tenant '{tenant_id}'.")
            rid = f"bres-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": rid,
                "tenant_key": tenant_id,
                "committee_id": body.committee_id,
                "resolution_ref": ref,
                "title": body.title.strip(),
                "summary": body.summary.strip(),
                "document_sha256": body.document_sha256.lower(),
                "status": "PROPOSED",
                "proposed_by_sub": actor.sub,
                "proposed_at": datetime.now(timezone.utc).isoformat(),
                "ratified_by_sub": None,
                "ratified_at": None,
                "ratification_note": None,
            }
            self._resolutions[rid] = rec
            _append_worm_entry(
                self._audit,
                event_type="BOARD_RESOLUTION_PROPOSED",
                actor_sub=actor.sub,
                payload={"resolution_id": rid, "tenant_key": tenant_id, "resolution_ref": ref},
            )
            return dict(rec)

    def ratify_resolution(
        self,
        *,
        actor: ActorPrincipal,
        resolution_id: str,
        body: RatifyBoardResolutionRequest,
    ) -> dict[str, Any]:
        with self._lock:
            rec = self._resolutions.get(resolution_id)
            if rec is None:
                raise KeyError(f"Board resolution '{resolution_id}' not found.")
            if rec["status"] != "PROPOSED":
                raise ValueError(f"Resolution '{resolution_id}' is '{rec['status']}' and cannot be decided again.")
            if rec["proposed_by_sub"] == actor.sub:
                raise PermissionError("Four-eyes violation: proposer cannot ratify or reject their own board resolution.")
            decision = body.decision.upper()
            rec["status"] = "RATIFIED" if decision == "RATIFY" else "REJECTED"
            rec["ratified_by_sub"] = actor.sub
            rec["ratified_at"] = datetime.now(timezone.utc).isoformat()
            rec["ratification_note"] = body.note.strip()
            event_type = "BOARD_RESOLUTION_RATIFIED" if rec["status"] == "RATIFIED" else "BOARD_RESOLUTION_REJECTED"
            _append_worm_entry(
                self._audit,
                event_type=event_type,
                actor_sub=actor.sub,
                payload={
                    "resolution_id": resolution_id,
                    "tenant_key": rec["tenant_key"],
                    "status": rec["status"],
                },
            )
            return dict(rec)

    def record_doa_threshold(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: CreateDoaThresholdRequest,
    ) -> dict[str, Any]:
        if body.max_amount is not None and body.max_amount < body.min_amount:
            raise ValueError("max_amount must be greater than or equal to min_amount.")
        tid = f"doa-{uuid.uuid4().hex[:12]}"
        rec: dict[str, Any] = {
            "id": tid,
            "tenant_key": tenant_id,
            "domain_key": body.domain_key,
            "action_label": body.action_label.strip(),
            "currency": body.currency.upper(),
            "min_amount": float(body.min_amount),
            "max_amount": float(body.max_amount) if body.max_amount is not None else None,
            "approving_authority_ref": body.approving_authority_ref.strip(),
            "dual_control_required": body.dual_control_required,
            "non_delegable_sovereign": body.non_delegable_sovereign,
            "evidence_status": "TBC",
            "created_by_sub": actor.sub,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        with self._lock:
            self._doa_thresholds[tid] = rec
            _append_worm_entry(
                self._audit,
                event_type="DOA_THRESHOLD_RECORDED",
                actor_sub=actor.sub,
                payload={"doa_id": tid, "tenant_key": tenant_id, "domain_key": body.domain_key},
            )
            return dict(rec)

    def log_decision(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: LogExecutiveDecisionRequest,
    ) -> dict[str, Any]:
        ref = body.decision_ref.strip().upper()
        with self._lock:
            if body.resolution_id and body.resolution_id not in self._resolutions:
                raise KeyError(f"Board resolution '{body.resolution_id}' not found.")
            for existing in self._decisions.values():
                if existing["tenant_key"] == tenant_id and existing["decision_ref"] == ref:
                    raise ValueError(f"Decision ref '{ref}' already exists for tenant '{tenant_id}'.")
            did = f"dec-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": did,
                "tenant_key": tenant_id,
                "decision_ref": ref,
                "doc_reference": body.doc_reference,
                "title": body.title.strip(),
                "rationale": body.rationale.strip(),
                "accountable_owner_ref": body.accountable_owner_ref.strip(),
                "status": body.status,
                "resolution_id": body.resolution_id,
                "recorded_by_sub": actor.sub,
                "recorded_at": datetime.now(timezone.utc).isoformat(),
                "review_due_at": body.review_due_at,
            }
            self._decisions[did] = rec
            _append_worm_entry(
                self._audit,
                event_type="EXECUTIVE_DECISION_LOGGED",
                actor_sub=actor.sub,
                payload={
                    "decision_id": did,
                    "tenant_key": tenant_id,
                    "decision_ref": ref,
                    "doc_reference": body.doc_reference,
                },
            )
            return dict(rec)

    def list_committees(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._committees.values())
            if tenant_id:
                items = [i for i in items if i["tenant_key"] == tenant_id]
            return [dict(i) for i in items]

    def list_resolutions(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._resolutions.values())
            if tenant_id:
                items = [i for i in items if i["tenant_key"] == tenant_id]
            return [dict(i) for i in items]

    def list_doa_thresholds(self, *, tenant_id: str | None = None, domain_key: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._doa_thresholds.values())
            if tenant_id:
                items = [i for i in items if i["tenant_key"] == tenant_id]
            if domain_key:
                items = [i for i in items if i["domain_key"] == domain_key]
            return [dict(i) for i in items]

    def list_decisions(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._decisions.values())
            if tenant_id:
                items = [i for i in items if i["tenant_key"] == tenant_id]
            return [dict(i) for i in items]

    def get_audit_log(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._audit)
            if tenant_id:
                items = [i for i in items if i["payload"].get("tenant_key") == tenant_id]
            return [dict(i) for i in items]


board_governance_registry = BoardGovernanceRegistry()


def _resolve_tenant(actor: ActorPrincipal, requested: str | None) -> str:
    tenant_id = (requested or actor.tenant_id or "").strip()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tenant_id is required.")
    return tenant_id


def handle_list_board_committees(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"committees": board_governance_registry.list_committees(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_create_board_committee(*, actor: ActorPrincipal, body: CreateBoardCommitteeRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "board:committee:create")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        rec = board_governance_registry.create_committee(actor=actor, tenant_id=tenant_id, body=body)
        return {"committee": rec}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_list_board_resolutions(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"resolutions": board_governance_registry.list_resolutions(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_propose_board_resolution(*, actor: ActorPrincipal, body: ProposeBoardResolutionRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "board:resolution:propose")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        rec = board_governance_registry.propose_resolution(actor=actor, tenant_id=tenant_id, body=body)
        return {"resolution": rec}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_ratify_board_resolution(
    *,
    actor: ActorPrincipal,
    resolution_id: str,
    body: RatifyBoardResolutionRequest,
) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "board:resolution:ratify")
    existing = next((r for r in board_governance_registry.list_resolutions() if r["id"] == resolution_id), None)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Board resolution '{resolution_id}' not found.")
    try:
        authorize_action(
            actor,
            "governance:policy:publish",
            target_tenant_id=existing["tenant_key"],
            require_mfa=True,
        )
        rec = board_governance_registry.ratify_resolution(actor=actor, resolution_id=resolution_id, body=body)
        return {"resolution": rec}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_list_doa_thresholds(
    *,
    actor: ActorPrincipal,
    tenant_id: str | None = None,
    domain_key: str | None = None,
) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {
            "doa_thresholds": board_governance_registry.list_doa_thresholds(
                tenant_id=scoped,
                domain_key=domain_key,
            )
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_record_doa_threshold(*, actor: ActorPrincipal, body: CreateDoaThresholdRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "doa:threshold:record")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        rec = board_governance_registry.record_doa_threshold(actor=actor, tenant_id=tenant_id, body=body)
        return {"doa_threshold": rec}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_list_executive_decisions(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {"decisions": board_governance_registry.list_decisions(tenant_id=scoped)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_log_executive_decision(*, actor: ActorPrincipal, body: LogExecutiveDecisionRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "governance:decision:log")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        rec = board_governance_registry.log_decision(actor=actor, tenant_id=tenant_id, body=body)
        return {"decision": rec}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
