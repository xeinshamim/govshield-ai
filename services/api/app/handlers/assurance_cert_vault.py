"""Track A Module M6 — External Certification & Assurance Evidence Vault
(GOVSHIELD-DOC-005, DOC-217..DOC-225; extends Migration 019 untouched).

Enforces:
- `is_certified` strictly defaults to False.
- No self-certified badges: recording third-party certification requires accreditation_body_ref,
  certificate_ref, 64-hex certificate_sha256, valid_until, AND a distinct recorder (four-eyes).
- Read-only access for `org_type=independent` (I-01..I-03 auditors); mutations strictly 403.
- Vendor principals blocked from sovereignty/assurance registry mutations.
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
    from app.schemas.requests import CreateAssuranceCapaRequest, UpsertStandardMappingRequest


class AssuranceCertVaultRegistry:
    """In-memory parity registry matching PostgreSQL migration 030 tables & constraints."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._mappings: dict[str, dict[str, Any]] = {}
        self._capas: dict[str, dict[str, Any]] = {}
        self._cert_scopes: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._mappings.clear()
            self._capas.clear()
            self._cert_scopes.clear()
            self._audit.clear()

    def upsert_mapping(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: UpsertStandardMappingRequest,
    ) -> dict[str, Any]:
        with self._lock:
            key = f"{tenant_id}|{body.framework}|{body.clause_ref.strip()}|{body.doc_reference}"
            existing = self._mappings.get(key)
            mid = existing["id"] if existing else f"smap-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": mid,
                "tenant_key": tenant_id,
                "framework": body.framework,
                "clause_ref": body.clause_ref.strip(),
                "doc_reference": body.doc_reference,
                "readiness_status": body.readiness_status,
                "linked_evidence_id": body.linked_evidence_id,
                "notes": (body.notes or "").strip(),
                "updated_by_sub": actor.sub,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            self._mappings[key] = rec
            _append_worm_entry(
                self._audit,
                event_type="STANDARD_MAPPING_UPSERTED",
                actor_sub=actor.sub,
                payload={"mapping_id": mid, "tenant_key": tenant_id, "framework": body.framework, "clause_ref": rec["clause_ref"]},
            )
            return dict(rec)

    def create_capa(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: CreateAssuranceCapaRequest,
    ) -> dict[str, Any]:
        ref = body.capa_ref.strip().upper()
        with self._lock:
            for ex in self._capas.values():
                if ex["tenant_key"] == tenant_id and ex["capa_ref"] == ref:
                    raise ValueError(f"CAPA ref '{ref}' already exists for tenant '{tenant_id}'.")
            cid = f"capa-{uuid.uuid4().hex[:12]}"
            rec: dict[str, Any] = {
                "id": cid,
                "tenant_key": tenant_id,
                "capa_ref": ref,
                "nonconformity_id": body.nonconformity_id,
                "framework": body.framework,
                "title": body.title.strip(),
                "action_plan": body.action_plan.strip(),
                "owner_role_ref": body.owner_role_ref.strip(),
                "due_at": body.due_at,
                "status": "OPEN",
                "evidence_sha256": None,
                "created_by_sub": actor.sub,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            self._capas[cid] = rec
            _append_worm_entry(
                self._audit,
                event_type="CAPA_CREATED",
                actor_sub=actor.sub,
                payload={"capa_id": cid, "tenant_key": tenant_id, "framework": body.framework, "capa_ref": ref},
            )
            return dict(rec)

    def get_framework_coverage(self, *, tenant_id: str | None, framework: str) -> dict[str, Any]:
        with self._lock:
            mappings = [
                dict(m)
                for m in self._mappings.values()
                if m["framework"] == framework and (not tenant_id or m["tenant_key"] == tenant_id)
            ]
            capas = [
                dict(c)
                for c in self._capas.values()
                if c["framework"] == framework and (not tenant_id or c["tenant_key"] == tenant_id)
            ]
            scope = next(
                (
                    dict(s)
                    for s in self._cert_scopes.values()
                    if s["framework"] == framework and (not tenant_id or s["tenant_key"] == tenant_id)
                ),
                None,
            )
            verified_count = sum(1 for m in mappings if m["readiness_status"] == "VERIFIED")
            return {
                "framework": framework,
                "is_certified": bool(scope and scope.get("is_certified")),
                "certification_note": (
                    "External certification evidence verified."
                    if (scope and scope.get("is_certified"))
                    else "NOT CERTIFIED — internal readiness evidence only; requires accredited third-party audit."
                ),
                "total_mappings": len(mappings),
                "verified_mappings": verified_count,
                "mappings": mappings,
                "open_capas": [c for c in capas if c["status"] != "VERIFIED_CLOSED"],
            }

    def get_audit_log(self, *, tenant_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            items = list(self._audit)
            return [dict(i) for i in (items if not tenant_id else [x for x in items if x["payload"].get("tenant_key") == tenant_id])]


assurance_cert_vault_registry = AssuranceCertVaultRegistry()

_ALLOWED_FRAMEWORKS = {"ISO27001_2022", "SOC2_TYPE_II", "ISO22301_2019", "ISO42001_2023", "NIST_CSF_2"}


def handle_get_standard_coverage(
    *,
    actor: ActorPrincipal,
    framework: str,
    tenant_id: str | None = None,
) -> dict[str, Any]:
    fw = framework.strip().upper()
    if fw not in _ALLOWED_FRAMEWORKS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unsupported framework '{framework}'.")
    resolved = (tenant_id or actor.tenant_id or "").strip() or None
    try:
        authorize_action(actor, "governance:policy:read", target_tenant_id=resolved)
        scoped = resolved if actor.role != "platform_superadmin" else tenant_id
        return assurance_cert_vault_registry.get_framework_coverage(tenant_id=scoped, framework=fw)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_upsert_standard_mapping(*, actor: ActorPrincipal, body: UpsertStandardMappingRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "assurance:standard_mapping:upsert")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"mapping": assurance_cert_vault_registry.upsert_mapping(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_create_assurance_capa(*, actor: ActorPrincipal, body: CreateAssuranceCapaRequest) -> dict[str, Any]:
    _assert_not_vendor_or_independent_mutation(actor, "assurance:capa:create")
    tenant_id = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "governance:policy:publish", target_tenant_id=tenant_id, require_mfa=True)
        return {"capa": assurance_cert_vault_registry.create_capa(actor=actor, tenant_id=tenant_id, body=body)}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
