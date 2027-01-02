"""Phase 1 Existing Cybersecurity Core Hardening Handlers (Track A).

Promotes core SOC, Detection, and Forensic Custody verification workflows into
authoritative Track A FastAPI handlers with strict RBAC/ABAC, portal scoping,
idempotency, deterministic Sigma fixture testing, and WORM SHA-256 chaining:
  - GET  /api/v1/siem/shifts
  - POST /api/v1/siem/shifts/handover
  - POST /api/v1/rules/{rule_id}/validate
  - POST /api/v1/forensics/custody/verify-hash
"""
from __future__ import annotations

import hashlib
import hmac
import json
import threading
import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

try:
    from fastapi import Response
except ModuleNotFoundError:  # pragma: no cover - stdlib-only unittest environments
    class Response:  # type: ignore[no-redef]
        def __init__(self) -> None:
            self.headers: dict[str, str] = {}

from app.core.idempotency import IdempotencyConflictError, IdempotencyStore
from app.core.security import (
    ActorPrincipal,
    AuthorizationError,
    PortalId,
    authorize_action,
    authorize_portal_access,
)
from app.detection.engine import DetectionEngine, DetectionRule, _matches_clause
from app.handlers.board_governance import (
    HTTPException,
    _assert_not_vendor_or_independent_mutation,
    _resolve_tenant,
    status,
)
from app.handlers.governance_workflows import _append_worm_entry

if TYPE_CHECKING:
    from app.schemas.requests import (
        CreateShiftHandoverRequest,
        ValidateRuleFixturesRequest,
        VerifyCustodyHashRequest,
    )

GENESIS_HASH = "0" * 64


class SocShiftHandoverRegistry:
    """Thread-safe tenant-isolated SOC shift handover & WORM audit store (Migration 032 parity)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._handovers_by_tenant: dict[str, list[dict[str, Any]]] = {}
        self._audit_by_tenant: dict[str, list[dict[str, Any]]] = {}

    def reset(self) -> None:
        with self._lock:
            self._handovers_by_tenant.clear()
            self._audit_by_tenant.clear()

    def list_handovers(self, tenant_id: str) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(item) for item in self._handovers_by_tenant.get(tenant_id, [])]

    def record_handover(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: CreateShiftHandoverRequest,
    ) -> dict[str, Any]:
        with self._lock:
            handovers = self._handovers_by_tenant.setdefault(tenant_id, [])
            audit_chain = self._audit_by_tenant.setdefault(tenant_id, [])
            prev_hash = handovers[0]["entry_hash"] if handovers else GENESIS_HASH
            recorded_at = datetime.now(timezone.utc).isoformat()
            handover_id = f"sh-{uuid.uuid4().hex[:12]}"
            canonical_payload = {
                "id": handover_id,
                "tenant_id": tenant_id,
                "shift_code": body.shift_code.strip(),
                "outgoing_operator": actor.sub,
                "incoming_analyst": body.incoming_analyst.strip(),
                "open_critical_count": int(body.open_critical_count),
                "open_high_count": int(body.open_high_count),
                "handover_notes": body.handover_notes.strip(),
                "recorded_at": recorded_at,
                "prev_hash": prev_hash,
            }
            entry_hash = hashlib.sha256(
                json.dumps(canonical_payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
            ).hexdigest()
            record: dict[str, Any] = {
                **canonical_payload,
                "entry_hash": entry_hash,
            }
            handovers.insert(0, record)
            if len(handovers) > 200:
                del handovers[200:]

            _append_worm_entry(
                audit_chain,
                event_type="SHIFT_HANDOVER_RECORDED",
                actor_sub=actor.sub,
                payload={
                    "handover_id": handover_id,
                    "tenant_key": tenant_id,
                    "shift_code": record["shift_code"],
                    "incoming_analyst": record["incoming_analyst"],
                },
            )
            return dict(record)


shift_handover_registry = SocShiftHandoverRegistry()

SOC_SHIFT_PORTAL_REQS: list[tuple[PortalId, str | None]] = [
    ("soc", "siem"),
    ("soc", "alerts"),
    ("soc", None),
    ("command", None),
]

RULE_VALIDATE_PORTAL_REQS: list[tuple[PortalId, str | None]] = [
    ("rules", "rules"),
    ("rules", "detections"),
    ("rules", None),
    ("soc", None),
    ("command", None),
]

FORENSIC_CUSTODY_PORTAL_REQS: list[tuple[PortalId, str | None]] = [
    ("forensics", "audit"),
    ("forensics", "forensic_custody"),
    ("forensics", None),
    ("command", None),
]


def _evaluate_rule_against_event(rule: DetectionRule, event: dict[str, Any]) -> dict[str, Any]:
    event_type = str(event.get("event_type", "")).strip()
    event_type_match = event_type == rule.event_type
    selection_match = event_type_match and _matches_clause(event, rule.selection)
    excluded = bool(rule.exclude) and _matches_clause(event, rule.exclude)
    matched = bool(selection_match and not excluded)
    return {
        "matched": matched,
        "event_type_match": event_type_match,
        "selection_match": selection_match,
        "excluded": excluded,
    }


def handle_list_shift_handovers(
    *,
    actor: ActorPrincipal,
    tenant_id: str | None,
) -> dict[str, Any]:
    resolved_tenant = _resolve_tenant(actor, tenant_id)
    try:
        authorize_action(actor, "alerts:read", target_tenant_id=resolved_tenant)
        authorize_portal_access(actor, SOC_SHIFT_PORTAL_REQS, target_tenant_id=resolved_tenant)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    items = shift_handover_registry.list_handovers(resolved_tenant)
    return {
        "provenance": "REAL",
        "authoritative_runtime": "track-a-fastapi",
        "tenant_id": resolved_tenant,
        "count": len(items),
        "handovers": items,
    }


def handle_create_shift_handover(
    *,
    actor: ActorPrincipal,
    body: CreateShiftHandoverRequest,
    idempotency_store: IdempotencyStore,
    response: Response | None = None,
    idempotency_key: str | None = None,
) -> dict[str, Any]:
    resolved_tenant = _resolve_tenant(actor, body.tenant_id)
    try:
        _assert_not_vendor_or_independent_mutation(actor, "SOC shift handover")
        authorize_action(actor, "alerts:triage", target_tenant_id=resolved_tenant)
        authorize_portal_access(actor, SOC_SHIFT_PORTAL_REQS, target_tenant_id=resolved_tenant)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    path = "/api/v1/siem/shifts/handover"
    payload_obj = (
        body.model_dump()
        if hasattr(body, "model_dump")
        else dict(body)
        if isinstance(body, dict)
        else dict(vars(body))
    )
    try:
        cached = idempotency_store.lookup(
            tenant_id=resolved_tenant,
            actor_sub=actor.sub,
            method="POST",
            path=path,
            idempotency_key=idempotency_key,
            payload=payload_obj,
        )
    except IdempotencyConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    if cached is not None:
        if response is not None:
            response.headers["X-Idempotency-Replay"] = "true"
        return cached.body

    handover = shift_handover_registry.record_handover(
        actor=actor,
        tenant_id=resolved_tenant,
        body=body,
    )
    result = {
        "provenance": "REAL",
        "authoritative_runtime": "track-a-fastapi",
        "tenant_id": resolved_tenant,
        "handover": handover,
    }
    idempotency_store.record(
        tenant_id=resolved_tenant,
        actor_sub=actor.sub,
        method="POST",
        path=path,
        idempotency_key=idempotency_key,
        payload=payload_obj,
        status_code=201,
        body=result,
    )
    return result


def handle_validate_rule_fixtures(
    *,
    actor: ActorPrincipal,
    detection_engine: DetectionEngine,
    rule_id: str,
    body: ValidateRuleFixturesRequest,
) -> dict[str, Any]:
    resolved_tenant = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "rules:manage", target_tenant_id=resolved_tenant)
        authorize_portal_access(actor, RULE_VALIDATE_PORTAL_REQS, target_tenant_id=resolved_tenant)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    rule = next((r for r in detection_engine.rules if r.rule_id == rule_id), None)
    if rule is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Detection rule '{rule_id}' not found in authoritative rule catalog.",
        )

    pos_eval = _evaluate_rule_against_event(rule, body.positive_event)
    neg_eval = (
        _evaluate_rule_against_event(rule, body.negative_event)
        if body.negative_event is not None
        else None
    )
    positive_passed = pos_eval["matched"] is True
    negative_passed = neg_eval is None or neg_eval["matched"] is False
    overall_passed = bool(positive_passed and negative_passed)

    return {
        "provenance": "REAL",
        "rule_id": rule.rule_id,
        "version": rule.version,
        "severity": rule.severity,
        "event_type": rule.event_type,
        "validated": overall_passed,
        "positive_fixture": {**pos_eval, "expected": True, "passed": positive_passed},
        "negative_fixture": (
            {**neg_eval, "expected": False, "passed": negative_passed}
            if neg_eval is not None
            else None
        ),
        "validated_by": actor.sub,
        "validated_at": datetime.now(timezone.utc).isoformat(),
    }


def handle_verify_custody_hash(
    *,
    actor: ActorPrincipal,
    body: VerifyCustodyHashRequest,
) -> dict[str, Any]:
    resolved_tenant = _resolve_tenant(actor, body.tenant_id)
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=resolved_tenant)
        authorize_portal_access(
            actor,
            FORENSIC_CUSTODY_PORTAL_REQS,
            target_tenant_id=resolved_tenant,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    computed_sha256 = hashlib.sha256(body.payload_utf8.encode("utf-8")).hexdigest()
    expected = body.expected_sha256.lower()
    digest_valid = hmac.compare_digest(computed_sha256, expected)

    custody_link_hash: str | None = None
    if body.prev_custody_hash:
        link_material = f"{body.prev_custody_hash.lower()}:{body.evidence_id}:{computed_sha256}"
        custody_link_hash = hashlib.sha256(link_material.encode("utf-8")).hexdigest()

    return {
        "provenance": "REAL",
        "tenant_id": resolved_tenant,
        "evidence_id": body.evidence_id,
        "computed_sha256": computed_sha256,
        "expected_sha256": expected,
        "digest_valid": digest_valid,
        "prev_custody_hash": body.prev_custody_hash.lower() if body.prev_custody_hash else None,
        "custody_link_hash": custody_link_hash,
        "verified_by": actor.sub,
        "verified_at": datetime.now(timezone.utc).isoformat(),
    }
