"""Phase 1 Existing Cybersecurity Core Hardening FastAPI Router.

Registers Track A authoritative endpoints for:
  - GET  /api/v1/siem/shifts
  - POST /api/v1/siem/shifts/handover
  - POST /api/v1/rules/{rule_id}/validate
  - POST /api/v1/forensics/custody/verify-hash

Keeps services/api/app/main.py modular and within the Architecture Excellence line ceiling.
"""
from __future__ import annotations

from typing import Any, Callable

from fastapi import APIRouter, Depends, Header, Query, Response, status

from app.core.idempotency import IdempotencyStore
from app.core.security import ActorPrincipal
from app.detection.engine import DetectionEngine
from app.handlers.soc_core_hardening import (
    handle_create_shift_handover,
    handle_list_shift_handovers,
    handle_validate_rule_fixtures,
    handle_verify_custody_hash,
)
from app.schemas.requests import (
    CreateShiftHandoverRequest,
    ValidateRuleFixturesRequest,
    VerifyCustodyHashRequest,
)


def create_soc_core_hardening_router(
    require_authenticated_actor: Callable[..., ActorPrincipal],
    *,
    detection_engine: DetectionEngine,
    idempotency_store: IdempotencyStore,
) -> APIRouter:
    router = APIRouter()

    @router.get("/api/v1/siem/shifts")
    def list_soc_shift_handovers(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_shift_handovers(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/siem/shifts/handover", status_code=status.HTTP_201_CREATED)
    def create_soc_shift_handover(
        body: CreateShiftHandoverRequest,
        response: Response,
        idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_create_shift_handover(
            actor=actor,
            body=body,
            idempotency_store=idempotency_store,
            response=response,
            idempotency_key=idempotency_key,
        )

    @router.post("/api/v1/rules/{rule_id}/validate")
    def validate_detection_rule_fixtures(
        rule_id: str,
        body: ValidateRuleFixturesRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_validate_rule_fixtures(
            actor=actor,
            detection_engine=detection_engine,
            rule_id=rule_id,
            body=body,
        )

    @router.post("/api/v1/forensics/custody/verify-hash")
    def verify_forensic_custody_digest(
        body: VerifyCustodyHashRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_verify_custody_hash(actor=actor, body=body)

    return router
