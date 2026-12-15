from __future__ import annotations

import os
import pathlib
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse

from app.ai.service import SovereignAiAdvisor
from app.approvals.workflow import HumanApprovalRegistry, PostgresHumanApprovalRegistry
from app.core.config import PlatformSettings, load_settings
from app.core.oidc import TokenVerificationError, verify_oidc_jwt
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import ActorPrincipal, AuthorizationError, authorize_action
from app.detection.engine import DetectionEngine, load_rules_from_directory
from app.repositories.storage import InMemorySovereignRepository, PostgresSovereignRepository
from app.services.pipeline import EventValidationError, SovereignDefensePipeline

settings: PlatformSettings = load_settings()

RULES_DIR = pathlib.Path(__file__).resolve().parents[1] / "rules"
detection_engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
repository = (
    PostgresSovereignRepository(settings.database_url)
    if settings.database_url
    else InMemorySovereignRepository()
)
approval_registry = (
    PostgresHumanApprovalRegistry(settings.database_url)
    if settings.database_url
    else HumanApprovalRegistry()
)
ai_advisor = SovereignAiAdvisor.from_settings(
    provider=settings.ai_provider,
    base_url=settings.ai_base_url,
    model_name=settings.ai_model,
    allowed_hosts=settings.ai_allowed_hosts,
    timeout_seconds=settings.ai_timeout_seconds,
    api_key=settings.ai_api_key,
)
pipeline = SovereignDefensePipeline(
    repository=repository,
    engine=detection_engine,
    ai_advisor=ai_advisor,
    license_verification_key=settings.license_verification_key,
    approval_registry=approval_registry,
)
rate_limiter = SlidingWindowRateLimiter(
    max_requests=max(10, int(os.environ.get("GOVSHIELD_API_RATE_LIMIT_RPM", "240"))),
    window_seconds=60,
)

app = FastAPI(
    title="GovShield AI Core Control Plane API",
    version=settings.version,
    docs_url="/api/v1/docs" if not settings.is_airgapped else None,
    redoc_url=None,
)


@app.middleware("http")
async def security_headers_and_rate_limit_middleware(request: Request, call_next: Any):
    if request.url.path != "/api/v1/health":
        client_host = request.client.host if request.client else "unknown"
        decision = rate_limiter.check(client_host)
        if not decision.allowed:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "API rate limit exceeded. Retry later."},
                headers={
                    "Retry-After": str(decision.retry_after_seconds),
                    "X-RateLimit-Limit": str(decision.limit),
                    "X-RateLimit-Remaining": "0",
                    "X-Content-Type-Options": "nosniff",
                    "Referrer-Policy": "no-referrer",
                    "Cache-Control": "no-store",
                },
            )
    else:
        decision = None

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    if decision is not None:
        response.headers["X-RateLimit-Limit"] = str(decision.limit)
        response.headers["X-RateLimit-Remaining"] = str(decision.remaining)
    return response


def require_authenticated_actor(
    authorization: str | None = Header(default=None),
) -> ActorPrincipal:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Bearer authentication token.",
        )

    token = authorization.removeprefix("Bearer ").strip()
    jwks_url = (
        os.environ.get("GOVSHIELD_OIDC_JWKS_URL", "").strip()
        or f"{settings.oidc_issuer.rstrip('/')}/protocol/openid-connect/certs"
    )
    hs256_secret = os.environ.get("GOVSHIELD_OIDC_HS256_SECRET") or None

    try:
        return verify_oidc_jwt(
            token=token,
            expected_issuer=settings.oidc_issuer,
            expected_audience=settings.oidc_audience,
            hs256_secret=hs256_secret,
            jwks_url=jwks_url,
        )
    except TokenVerificationError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc


@app.get("/api/v1/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": settings.service_name,
        "version": settings.version,
        "deployment_profile": settings.deployment_profile,
        "region": settings.region,
        "rules_loaded": len(detection_engine.rules),
        "ai_provider": settings.ai_provider,
        "ai_model": settings.ai_model if settings.ai_provider != "deterministic" else "govshield-rule-playbook-v1",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/v1/rules")
def list_detection_rules(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_action(actor, "alerts:read", target_tenant_id=actor.tenant_id)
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


@app.post("/api/v1/events/ingest")
def ingest_telemetry_event(
    body: dict[str, Any],
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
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


@app.get("/api/v1/alerts")
def get_alerts(
    tenant_id: str = Query(...),
    status_filter: str | None = Query(default=None, alias="status"),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        alerts = pipeline.list_alerts(actor, tenant_id=tenant_id, status_filter=status_filter)
        return {"count": len(alerts), "alerts": alerts}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@app.patch("/api/v1/alerts/{alert_id}/triage")
def triage_alert(
    alert_id: str,
    body: dict[str, Any],
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = str(body.get("tenant_id") or actor.tenant_id or "")
    new_status = str(body.get("status") or "")
    note = str(body.get("note") or "")
    try:
        return pipeline.triage_alert(
            actor=actor,
            tenant_id=tenant_id,
            alert_id=alert_id,
            new_status=new_status,
            note=note,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/v1/alerts/{alert_id}/analyze")
def analyze_alert_forensics(
    alert_id: str,
    body: dict[str, Any],
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = str(body.get("tenant_id") or actor.tenant_id or "")
    try:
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


@app.get("/api/v1/audit/logs")
def get_audit_logs(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        entries = pipeline.list_audit_logs(actor, tenant_id=tenant_id)
        return {"count": len(entries), "entries": entries}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@app.get("/api/v1/audit/verify-chain")
def verify_worm_audit_chain(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        return pipeline.verify_tenant_audit_chain(actor, tenant_id=tenant_id)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@app.get("/api/v1/pilots/report")
def get_pilot_executive_report(
    tenant_id: str = Query(...),
    track: str = Query(default="bank_revenue_track"),
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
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


@app.get("/api/v1/compliance/iso27001")
def get_iso27001_evidence_pack(
    tenant_id: str = Query(...),
    region: str = Query(default=settings.region),
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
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


@app.post("/api/v1/licensing/verify")
def verify_commercial_license(
    body: dict[str, Any],
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = str(body.get("tenant_id") or actor.tenant_id or "")
    license_token = str(body.get("license_token") or "")
    region = str(body.get("region") or settings.region)
    try:
        return pipeline.verify_tenant_license(
            actor=actor,
            tenant_id=tenant_id,
            license_token=license_token,
            deployment_profile=settings.deployment_profile,
            region=region,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/v1/approvals/requests")
def create_human_approval_request(
    body: dict[str, Any],
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = str(body.get("tenant_id") or actor.tenant_id or "")
    category = str(body.get("category") or "")
    action_name = str(body.get("action_name") or "")
    target_resource = str(body.get("target_resource") or "")
    justification = str(body.get("justification") or "")
    try:
        ttl_minutes = int(body.get("ttl_minutes", 120))
        return pipeline.request_human_approval(
            actor=actor,
            tenant_id=tenant_id,
            category=category,
            action_name=action_name,
            target_resource=target_resource,
            justification=justification,
            ttl_minutes=ttl_minutes,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/v1/approvals/{approval_id}/decide")
def decide_human_approval_request(
    approval_id: str,
    body: dict[str, Any],
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = str(body.get("tenant_id") or actor.tenant_id or "")
    decision = str(body.get("decision") or "")
    note = str(body.get("note") or "")
    try:
        return pipeline.decide_human_approval(
            actor=actor,
            tenant_id=tenant_id,
            approval_id=approval_id,
            decision=decision,
            note=note,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/v1/approvals/{approval_id}/execute")
def execute_human_approved_action(
    approval_id: str,
    body: dict[str, Any],
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = str(body.get("tenant_id") or actor.tenant_id or "")
    expected_category = str(body.get("expected_category") or "")
    try:
        return pipeline.execute_approved_action(
            actor=actor,
            tenant_id=tenant_id,
            approval_id=approval_id,
            expected_category=expected_category,
            request_id=x_request_id or str(uuid.uuid4()),
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

