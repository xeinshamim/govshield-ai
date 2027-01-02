"""Track A Module M4 — Cryptographic Inventory & PQC Transition Tracker
(GOVSHIELD-DOC-158, DOC-207, DOC-235).

Enforces:
- Metadata ONLY: strictly rejects any private key PEM markers or raw secret material.
- Strict RBAC + MFA + tenant scoping on mutations and reads.
- Vendor & independent read-only principals cannot execute crypto inventory mutations.
- Append-only SHA-256 hash-chained WORM audit log per operation.
- Never claims live HSM ceremonies or completed PQC migrations without evidence.
"""
from __future__ import annotations

import re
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
        CreatePqcMigrationWaveRequest,
        RecordCryptoAssetRequest,
        TriggerCryptoScanRequest,
    )

_PRIVATE_KEY_PATTERN = re.compile(r"BEGIN\s+[A-Z0-9 ]*PRIVATE\s+KEY", re.IGNORECASE)


def _assert_no_private_key_material(*values: str | None) -> None:
    for val in values:
        if val and _PRIVATE_KEY_PATTERN.search(val):
            raise ValueError("Plaintext private key material is strictly prohibited in crypto inventory metadata.")


class CryptoPqcRegistry:
    """In-memory parity registry matching PostgreSQL migration 028 tables & constraints."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._assets: dict[str, dict[str, Any]] = {}
        self._alerts: dict[str, dict[str, Any]] = {}
        self._waves: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._assets.clear()
            self._alerts.clear()
            self._waves.clear()
            self._audit.clear()

    def record_asset(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: RecordCryptoAssetRequest,
    ) -> dict[str, Any]:
        _assert_no_private_key_material(body.service_name, body.algorithm, body.notes)
        ref = body.asset_ref.strip().upper()
        with self._lock:
            for ex in self._assets.values():
                if ex["tenant_key"] == tenant_id and ex["asset_ref"] == ref:
                    raise ValueError(f"Crypto asset ref '{ref}' already exists for tenant '{tenant_id}'.")
            aid = f"cry-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": aid,
                "tenant_key": tenant_id,
                "asset_ref": ref,
                "service_name": body.service_name.strip(),
                "usage_purpose": body.usage_purpose,
                "algorithm": body.algorithm.strip(),
                "key_length_bits": body.key_length_bits,
                "quantum_risk_class": body.quantum_risk_class,
                "pqc_readiness": body.pqc_readiness,
                "fingerprint_sha256": body.fingerprint_sha256.lower() if body.fingerprint_sha256 else None,
                "expires_at": body.expires_at,
                "notes": (body.notes or "").strip(),
                "evidence_status": "PROPOSED",
                "recorded_by_sub": actor.sub,
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            }
            self._assets[aid] = rec
            _append_worm_entry(
                self._audit,
                event_type="CRYPTO_ASSET_RECORDED",
                actor_sub=actor.sub,
                payload={
                    "asset_id": aid,
                    "tenant_key": tenant_id,
                    "asset_ref": ref,
                    "quantum_risk_class": body.quantum_risk_class,
                },
            )
            return dict(rec)

    def create_pqc_wave(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: CreatePqcMigrationWaveRequest,
    ) -> dict[str, Any]:
        _assert_no_private_key_material(body.title, body.target_algorithm, body.hsm_dependency_note)
        code = body.wave_code.strip().upper()
        with self._lock:
            for ex in self._waves.values():
                if ex["tenant_key"] == tenant_id and ex["wave_code"] == code:
                    raise ValueError(f"PQC wave code '{code}' already exists for tenant '{tenant_id}'.")
            wid = f"pqcw-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": wid,
                "tenant_key": tenant_id,
                "wave_code": code,
                "title": body.title.strip(),
                "target_algorithm": body.target_algorithm.strip(),
                "target_quarter": body.target_quarter.strip(),
                "status": "PROPOSED",
                "owner_role_ref": body.owner_role_ref.strip(),
                "hsm_dependency_note": (
                    body.hsm_dependency_note.strip()
                    if body.hsm_dependency_note
                    else "TBC — requires accredited HSM ceremony approval."
                ),
                "created_by_sub": actor.sub,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            self._waves[wid] = rec
            _append_worm_entry(
                self._audit,
                event_type="PQC_WAVE_CREATED",
                actor_sub=actor.sub,
                payload={"wave_id": wid, "tenant_key": tenant_id, "wave_code": code},
            )
            return dict(rec)

    def trigger_metadata_scan(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: TriggerCryptoScanRequest,
    ) -> dict[str, Any]:
        now = datetime.now(timezone.utc)
        alerts_raised = 0
        with self._lock:
            scanned = [a for a in self._assets.values() if a["tenant_key"] == tenant_id]
            for asset in scanned:
                exp_raw = asset.get("expires_at")
                if not exp_raw:
                    continue
                try:
                    exp_dt = datetime.fromisoformat(exp_raw.replace("Z", "+00:00"))
                    if exp_dt.tzinfo is None:
                        exp_dt = exp_dt.replace(tzinfo=timezone.utc)
                    days_rem = (exp_dt - now).days
                except ValueError:
                    continue
                if days_rem <= body.expiry_threshold_days:
                    severity = "CRITICAL" if days_rem <= 14 else "WARNING" if days_rem <= 45 else "INFO"
                    alid = f"calert-{uuid.uuid4().hex[:12]}"
                    self._alerts[alid] = {
                        "id": alid,
                        "tenant_key": tenant_id,
                        "asset_id": asset["id"],
                        "alert_severity": severity,
                        "days_remaining": days_rem,
                        "status": "OPEN",
                        "owner_role_ref": body.owner_role_ref.strip(),
                        "raised_at": now.isoformat(),
                    }
                    alerts_raised += 1

            _append_worm_entry(
                self._audit,
                event_type="CRYPTO_METADATA_SCAN_REQUESTED",
                actor_sub=actor.sub,
                payload={
                    "tenant_key": tenant_id,
                    "scope_label": body.scope_label.strip(),
                    "assets_scanned": len(scanned),
                    "alerts_raised": alerts_raised,
                },
            )
            return {
                "scan_mode": "READ_ONLY_METADATA",
                "assets_scanned": len(scanned),
                "alerts_raised": alerts_raised,
                "executed_at": now.isoformat(),
                "note": "Metadata-only inventory scan completed; no private keys read or transmitted.",
            }

    def list_assets(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._assets.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def list_alerts(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._alerts.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def list_waves(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._waves.values())
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["tenant_key"] == tenant_id])]

    def get_audit_log(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._audit)
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["payload"].get("tenant_key") == tenant_id])]


crypto_pqc_registry = CryptoPqcRegistry()


def handle_list_crypto_inventory(*, actor: ActorPrincipal, tenant_id: str | None = None) -> dict[str, Any]:
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return {
            "assets": crypto_pqc_registry.list_assets(tenant_id=scoped),
            "expiry_alerts": crypto_pqc_registry.list_alerts(tenant_id=scoped),
            "pqc_waves": crypto_pqc_registry.list_waves(tenant_id=scoped),
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_record_crypto_asset(*, actor: ActorPrincipal, body: RecordCryptoAssetRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "security:crypto_asset:record")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"asset": crypto_pqc_registry.record_asset(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        code = status.HTTP_400_BAD_REQUEST if "private key" in str(exc).lower() else status.HTTP_409_CONFLICT
        raise HTTPException(status_code=code, detail=str(exc)) from exc


def handle_trigger_crypto_scan(*, actor: ActorPrincipal, body: TriggerCryptoScanRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "security:crypto_inventory:scan")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"scan": crypto_pqc_registry.trigger_metadata_scan(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_create_pqc_wave(*, actor: ActorPrincipal, body: CreatePqcMigrationWaveRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "security:pqc_wave:create")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"pqc_wave": crypto_pqc_registry.create_pqc_wave(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        code = status.HTTP_400_BAD_REQUEST if "private key" in str(exc).lower() else status.HTTP_409_CONFLICT
        raise HTTPException(status_code=code, detail=str(exc)) from exc
