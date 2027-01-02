"""Track A Module M7 — ERP / Finance / HRIS Integration Adapter & Minimal Ledgers
(GOVSHIELD-DOC-111..133, DOC-187..192).

Enforces:
- Strict data minimization: workforce clearance sync stores ONLY pseudonymous
  `person_ref`, `clearance_active` bool, `clearance_tier`, expiry, and HRIS source ref
  (no salaries, NIDs, bank accounts, or sensitive HR PII).
- Honest provenance: snapshots default to `UNVERIFIED` / `TBC` until connected to a
  signed sovereign ERP/HRIS feed.
- Strict RBAC + MFA + tenant scoping; vendor & independent mutations blocked.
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
        RecordBudgetVarianceRequest,
        RecordInsurancePolicyRequest,
        SyncWorkforceClearanceRequest,
    )


class ErpHrAdapterRegistry:
    """In-memory parity registry matching PostgreSQL migration 031 tables & constraints."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._budgets: dict[str, dict[str, Any]] = {}
        self._policies: dict[str, dict[str, Any]] = {}
        self._clearances: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._budgets.clear()
            self._policies.clear()
            self._clearances.clear()
            self._audit.clear()

    def record_budget_variance(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: RecordBudgetVarianceRequest,
    ) -> dict[str, Any]:
        ref = body.snapshot_ref.strip().upper()
        with self._lock:
            for ex in self._budgets.values():
                if ex["tenant_key"] == tenant_id and ex["snapshot_ref"] == ref:
                    raise ValueError(f"Budget snapshot ref '{ref}' already exists for tenant '{tenant_id}'.")
            bid = f"bvar-{uuid.uuid4().hex[:12]}"
            variance = round(float(body.actual_amount) - float(body.budgeted_amount), 2)
            rec: dict[str, Any] = {
                "id": bid,
                "tenant_key": tenant_id,
                "snapshot_ref": ref,
                "fiscal_period": body.fiscal_period.strip(),
                "cost_center_code": body.cost_center_code.strip().upper(),
                "currency": body.currency.upper(),
                "budgeted_amount": float(body.budgeted_amount),
                "actual_amount": float(body.actual_amount),
                "variance_amount": variance,
                "source_erp_ref": (body.source_erp_ref or "UNVERIFIED_EXTERNAL_ERP").strip(),
                "evidence_status": "UNVERIFIED",
                "synced_by_sub": actor.sub,
                "synced_at": datetime.now(timezone.utc).isoformat(),
            }
            self._budgets[bid] = rec
            _append_worm_entry(
                self._audit,
                event_type="BUDGET_SNAPSHOT_RECORDED",
                actor_sub=actor.sub,
                payload={"snapshot_id": bid, "tenant_key": tenant_id, "snapshot_ref": ref},
            )
            return dict(rec)

    def record_insurance_policy(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: RecordInsurancePolicyRequest,
    ) -> dict[str, Any]:
        ref = body.policy_ref.strip().upper()
        with self._lock:
            for ex in self._policies.values():
                if ex["tenant_key"] == tenant_id and ex["policy_ref"] == ref:
                    raise ValueError(f"Insurance policy ref '{ref}' already exists for tenant '{tenant_id}'.")
            pid = f"ins-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": pid,
                "tenant_key": tenant_id,
                "policy_ref": ref,
                "policy_type": body.policy_type,
                "insurer_name": body.insurer_name.strip(),
                "coverage_currency": body.coverage_currency.upper(),
                "coverage_limit_amount": float(body.coverage_limit_amount) if body.coverage_limit_amount is not None else None,
                "valid_until": body.valid_until,
                "evidence_status": "TBC",
                "recorded_by_sub": actor.sub,
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            }
            self._policies[pid] = rec
            _append_worm_entry(
                self._audit,
                event_type="INSURANCE_POLICY_RECORDED",
                actor_sub=actor.sub,
                payload={"policy_id": pid, "tenant_key": tenant_id, "policy_ref": ref},
            )
            return dict(rec)

    def sync_workforce_clearance(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: SyncWorkforceClearanceRequest,
    ) -> dict[str, Any]:
        pref = body.person_ref.strip().upper()
        with self._lock:
            key = f"{tenant_id}|{pref}"
            existing = self._clearances.get(key)
            cid = existing["id"] if existing else f"clr-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": cid,
                "tenant_key": tenant_id,
                "person_ref": pref,
                "clearance_active": bool(body.clearance_active),
                "clearance_tier": body.clearance_tier,
                "vetting_expires_at": body.vetting_expires_at,
                "source_hris_ref": (body.source_hris_ref or "TBC_EXTERNAL_HRIS").strip(),
                "synced_by_sub": actor.sub,
                "synced_at": datetime.now(timezone.utc).isoformat(),
            }
            self._clearances[key] = rec
            _append_worm_entry(
                self._audit,
                event_type="CLEARANCE_STATUS_SYNCED",
                actor_sub=actor.sub,
                payload={"clearance_id": cid, "tenant_key": tenant_id, "person_ref": pref, "tier": body.clearance_tier},
            )
            return dict(rec)

    def list_budgets(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._budgets.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def list_policies(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._policies.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def list_clearances(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._clearances.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def get_audit_log(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._audit)
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["payload"].get("tenant_key") == tenant_id])]


erp_hr_adapter_registry = ErpHrAdapterRegistry()


def handle_list_erp_hr_summary(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {
            "budget_snapshots": erp_hr_adapter_registry.list_budgets(tenant_id=scoped),
            "insurance_policies": erp_hr_adapter_registry.list_policies(tenant_id=scoped),
            "clearance_records": erp_hr_adapter_registry.list_clearances(tenant_id=scoped),
            "integration_note": "Read-only adapter stubs; connect approved sovereign ERP/HRIS via OIDC + signed webhooks.",
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_record_budget_variance(*, actor: ActorPrincipal, body: RecordBudgetVarianceRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "integrations:budget_variance:record")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"budget_snapshot": erp_hr_adapter_registry.record_budget_variance(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_record_insurance_policy(*, actor: ActorPrincipal, body: RecordInsurancePolicyRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "integrations:insurance_policy:record")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"insurance_policy": erp_hr_adapter_registry.record_insurance_policy(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


def handle_sync_workforce_clearance(*, actor: ActorPrincipal, body: SyncWorkforceClearanceRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "integrations:workforce_clearance:sync")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"clearance_record": erp_hr_adapter_registry.sync_workforce_clearance(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
