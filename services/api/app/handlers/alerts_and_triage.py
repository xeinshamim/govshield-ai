from __future__ import annotations

import uuid
from typing import Any

from fastapi import HTTPException, Response, status
from fastapi.responses import JSONResponse

from app.core.idempotency import IdempotencyConflictError, IdempotencyStore
from app.core.security import (
    ActorPrincipal,
    AuthorizationError,
    authorize_action,
    authorize_portal_access,
)
from app.detection.engine import DetectionEngine
from app.schemas.requests import AnalyzeAlertRequest, TriageAlertRequest
from app.services.pipeline import EventValidationError, SovereignDefensePipeline


def handle_list_detection_rules(
    *,
    actor: ActorPrincipal,
    detection_engine: DetectionEngine,
) -> dict[str, Any]:
    try:
        authorize_action(actor, "alerts:read", target_tenant_id=actor.tenant_id)
        authorize_portal_access(
            actor,
            [("rules", "rules"), ("rules", None), ("soc", None), ("executive", None), ("command", None)],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    return {
        "count": len(detection_engine.rules),
        "rules": [
            {
                "rule_id": r.rule_id,
                "version": r.version,
                "title_bn": r.title_bn,
                "title_en": r.title_en,
                "severity": r.severity,
                "event_type": r.event_type,
                "mitre_techniques": list(r.mitre_techniques),
                "enabled": r.enabled,
            }
            for r in detection_engine.rules
        ],
    }


def handle_ingest_telemetry_event(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    body: dict[str, Any],
    x_request_id: str | None,
) -> JSONResponse:
    try:
        outcome = pipeline.ingest_event(
            actor=actor,
            raw_event=body,
            request_id=x_request_id or str(uuid.uuid4()),
        )
        return JSONResponse(status_code=status.HTTP_202_ACCEPTED, content=outcome)
    except EventValidationError as exc:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"accepted": False, "errors": exc.errors},
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_get_alerts(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    tenant_id: str,
    status_filter: str | None,
    limit: int,
    offset: int,
) -> dict[str, Any]:
    try:
        authorize_portal_access(
            actor,
            [("soc", "siem"), ("soc", None), ("executive", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        rows = pipeline.list_alerts(
            actor,
            tenant_id=tenant_id,
            status_filter=status_filter,
            limit=min(500, limit + 1) if limit < 500 else 500,
            offset=offset,
        )
        if limit < 500:
            has_more = len(rows) > limit
            alerts = rows[:limit]
        else:
            has_more = len(rows) == 500
            alerts = rows
        return {
            "count": len(alerts),
            "limit": limit,
            "offset": offset,
            "has_more": has_more,
            "alerts": alerts,
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_triage_alert(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    idempotency_store: IdempotencyStore,
    alert_id: str,
    body: TriageAlertRequest,
    response: Response,
    x_request_id: str | None,
    idempotency_key: str | None,
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    payload_obj = {"alert_id": alert_id, **body.model_dump()}
    path = f"/api/v1/alerts/{alert_id}/triage"
    try:
        authorize_portal_access(
            actor,
            [("soc", "siem"), ("soc", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        cached = idempotency_store.lookup(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            method="PATCH",
            path=path,
            idempotency_key=idempotency_key,
            payload=payload_obj,
        )
        if cached is not None:
            response.headers["X-Idempotency-Replay"] = "true"
            return cached.body
        result = pipeline.triage_alert(
            actor=actor,
            tenant_id=tenant_id,
            alert_id=alert_id,
            new_status=body.status,
            note=body.note,
            request_id=x_request_id or str(uuid.uuid4()),
        )
        idempotency_store.record(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            method="PATCH",
            path=path,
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
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_analyze_alert(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    alert_id: str,
    body: AnalyzeAlertRequest,
    x_request_id: str | None,
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    try:
        authorize_portal_access(
            actor,
            [("forensics", "forensic_custody"), ("soc", "siem"), ("soc", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.analyze_alert(
            actor=actor,
            tenant_id=tenant_id,
            alert_id=alert_id,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
