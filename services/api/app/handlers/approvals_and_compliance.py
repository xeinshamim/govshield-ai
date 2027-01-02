from __future__ import annotations

import os
import uuid
from typing import Any

from fastapi import HTTPException, Response, status

from app.core.config import PlatformSettings
from app.core.idempotency import IdempotencyConflictError, IdempotencyStore
from app.core.itsm import ItsmValidationError, validate_itsm_ticket
from app.core.security import ActorPrincipal, AuthorizationError, authorize_portal_access
from app.schemas.requests import (
    CreateApprovalRequestBody,
    DecideApprovalRequestBody,
    ExecuteApprovalRequestBody,
    VerifyLicenseRequest,
)
from app.services.pipeline import SovereignDefensePipeline


def handle_get_pilot_report(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    settings: PlatformSettings,
    tenant_id: str,
    track: str,
    x_request_id: str | None,
) -> dict[str, Any]:
    try:
        authorize_portal_access(
            actor,
            [("executive", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.generate_pilot_report(
            actor=actor,
            tenant_id=tenant_id,
            track=track,
            deployment_profile=settings.deployment_profile,
            ai_provider=settings.ai_provider,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_get_iso27001_pack(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    settings: PlatformSettings,
    tenant_id: str,
    region: str,
    x_request_id: str | None,
) -> dict[str, Any]:
    try:
        authorize_portal_access(
            actor,
            [("executive", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.generate_iso27001_evidence_pack(
            actor=actor,
            tenant_id=tenant_id,
            region=region,
            deployment_profile=settings.deployment_profile,
            ai_provider=settings.ai_provider,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_verify_commercial_license(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    settings: PlatformSettings,
    body: VerifyLicenseRequest,
    x_request_id: str | None,
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    region = body.region or settings.region
    try:
        authorize_portal_access(
            actor,
            [("executive", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.verify_tenant_license(
            actor=actor,
            tenant_id=tenant_id,
            license_token=body.license_token,
            deployment_profile=settings.deployment_profile,
            region=region,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_create_approval_request(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    idempotency_store: IdempotencyStore,
    body: CreateApprovalRequestBody,
    response: Response,
    x_request_id: str | None,
    idempotency_key: str | None,
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    payload_obj = body.model_dump()
    try:
        authorize_portal_access(
            actor,
            [("soc", "approvals"), ("soc", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        cached = idempotency_store.lookup(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            method="POST",
            path="/api/v1/approvals/requests",
            idempotency_key=idempotency_key,
            payload=payload_obj,
        )
        if cached is not None:
            response.headers["X-Idempotency-Replay"] = "true"
            return cached.body
        itsm_result = None
        if body.category == "production_deploy":
            itsm_configured = bool(os.environ.get("GOVSHIELD_ITSM_WEBHOOK_URL", "").strip()) or (
                os.environ.get("GOVSHIELD_ITSM_REQUIRE_WEBHOOK", "").strip().lower() in {"1", "true", "yes"}
            )
            if body.change_ticket_ref or itsm_configured:
                itsm_result = validate_itsm_ticket(
                    ticket_ref=body.change_ticket_ref,
                    workflow_type="cab_production_deploy",
                    actor_sub=actor.sub,
                    tenant_id=tenant_id,
                    require_ticket_ref=itsm_configured,
                )
        result = pipeline.request_human_approval(
            actor=actor,
            tenant_id=tenant_id,
            category=body.category,
            action_name=body.action_name,
            target_resource=body.target_resource,
            justification=body.justification,
            ttl_minutes=body.ttl_minutes,
            request_id=x_request_id or str(uuid.uuid4()),
        )
        if itsm_result is not None and isinstance(result, dict):
            result = {
                **result,
                "itsm_validation": {
                    "ticket_ref": itsm_result.ticket_ref,
                    "verified_via": itsm_result.verified_via,
                    "status": itsm_result.status,
                    "checked_at": itsm_result.checked_at,
                },
            }
        idempotency_store.record(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            method="POST",
            path="/api/v1/approvals/requests",
            idempotency_key=idempotency_key,
            payload=payload_obj,
            status_code=status.HTTP_200_OK,
            body=result,
        )
        return result
    except IdempotencyConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except (ItsmValidationError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_decide_approval_request(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    approval_id: str,
    body: DecideApprovalRequestBody,
    x_request_id: str | None,
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    try:
        authorize_portal_access(
            actor,
            [("soc", "approvals"), ("soc", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.decide_human_approval(
            actor=actor,
            tenant_id=tenant_id,
            approval_id=approval_id,
            decision=body.decision,
            note=body.note,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_execute_approved_action(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    approval_id: str,
    body: ExecuteApprovalRequestBody,
    x_request_id: str | None,
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    try:
        authorize_portal_access(
            actor,
            [("soc", "approvals"), ("soc", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.execute_approved_action(
            actor=actor,
            tenant_id=tenant_id,
            approval_id=approval_id,
            expected_category=body.expected_category,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
