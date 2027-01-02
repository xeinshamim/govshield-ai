from __future__ import annotations

import asyncio
import hmac
import json
import logging
import os
import pathlib
import re
import threading
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, StreamingResponse

from app.ai.kill_switch import ai_kill_switch_registry
from app.ai.service import SovereignAiAdvisor
from app.approvals.workflow import HumanApprovalRegistry, PostgresHumanApprovalRegistry
from app.core.config import PlatformSettings, load_settings
from app.core.idempotency import IdempotencyConflictError, IdempotencyStore
from app.core.oidc import (
    RevocationStoreUnavailableError,
    TokenVerificationError,
    configure_jti_revocation_redis,
    consume_jti_once,
    is_distributed_revocation_required,
    is_hs256_allowed,
    revoke_jti,
    revoke_sid,
    revoke_sub_before,
    validate_oidc_issuer_url,
    verify_oidc_jwt,
    verify_oidc_logout_token,
)
from app.core.rate_limit import SlidingWindowRateLimiter, extract_client_rate_limit_key
from app.core.security import (
    PORTAL_OWNED_MODULES,
    ActorPrincipal,
    AuthorizationError,
    PortalId,
    authorize_action,
    authorize_portal_access,
    portal_assignment_registry,
    resolve_authorized_navigation,
)
from app.detection.engine import DetectionEngine, load_rules_from_directory
from app.repositories.portal_assignments import PostgresPortalAssignmentStore
from app.repositories.storage import InMemorySovereignRepository, PostgresSovereignRepository
from app.repositories.telemetry_tier import build_telemetry_cold_tier_sink
from app.services.pipeline import EventValidationError, SovereignDefensePipeline
from app.workers.nats_consumer import NATSTelemetryConsumer
from app.handlers.ai_governance import (
    handle_create_export_watermark,
    handle_get_ai_audit_chain,
    handle_get_ai_finops_summary,
    handle_get_ai_kill_switch_status,
    handle_get_ai_reliability_metrics,
    handle_invalidate_tenant_ai_cache,
    handle_list_ai_model_cards,
    handle_list_ai_model_rollouts,
    handle_promote_ai_model_rollout,
    handle_rollback_ai_model_rollout,
    handle_update_global_ai_kill_switch,
    handle_update_scoped_ai_kill_switch,
)
from app.handlers.alerts_and_triage import (
    handle_analyze_alert,
    handle_get_alerts,
    handle_ingest_telemetry_event,
    handle_list_detection_rules,
    handle_triage_alert,
)
from app.handlers.approvals_and_compliance import (
    handle_create_approval_request,
    handle_decide_approval_request,
    handle_execute_approved_action,
    handle_get_iso27001_pack,
    handle_get_pilot_report,
    handle_verify_commercial_license,
)
from app.handlers.audit_and_merkle import (
    handle_get_audit_logs,
    handle_verify_worm_audit_chain,
    handle_verify_worm_merkle_proof,
)
from app.handlers.health_and_metrics import (
    handle_health,
    handle_prometheus_metrics,
    handle_readiness,
)
from app.handlers.portal_admin import (
    handle_assign_portal_access,
    handle_list_portal_assignments,
    handle_renew_portal_access,
    handle_revoke_portal_access,
)
from app.routers.national_governance import create_national_governance_router
from app.routers.soc_core_hardening import create_soc_core_hardening_router
from app.schemas.requests import (
    AiKillSwitchGlobalRequest,
    AiKillSwitchScopedRequest,
    AnalyzeAlertRequest,
    CreateApprovalRequestBody,
    CreateExportWatermarkRequest,
    DecideApprovalRequestBody,
    ExecuteApprovalRequestBody,
    PortalAssignmentRequest,
    PromoteRolloutRequest,
    RenewPortalAssignmentRequest,
    RevokePortalAssignmentRequest,
    RevokeTokenRequest,
    RollbackRolloutRequest,
    TriageAlertRequest,
    VerifyLicenseRequest,
    VerifyMerkleProofRequest,
)

logger = logging.getLogger("govshield.api")

settings: PlatformSettings = load_settings()
IS_TESTING = os.environ.get("GOVSHIELD_TESTING", "").strip().lower() in {"1", "true", "yes"}
REDIS_URL = os.environ.get("REDIS_URL", "").strip() or None
MAX_REQUEST_BODY_BYTES = max(
    16384, int(os.environ.get("GOVSHIELD_MAX_REQUEST_BODY_BYTES", str(256 * 1024)))
)

# CRIT-08: Fail closed at startup if GOVSHIELD_DATABASE_URL is omitted outside explicit tests
if not settings.database_url and not IS_TESTING:
    raise RuntimeError(
        "GOVSHIELD_DATABASE_URL is required in production/runtime mode. "
        "Refusing to fall back to ephemeral InMemorySovereignRepository "
        "(set GOVSHIELD_TESTING=1 strictly for offline automated test suites)."
    )

# AUTH-P1-05 / Phase 0: Fail closed at startup if symmetric HS256 secret is configured outside tests
if not IS_TESTING and (
    settings.oidc_hs256_secret or os.environ.get("GOVSHIELD_OIDC_HS256_SECRET", "").strip()
):
    raise RuntimeError(
        "GOVSHIELD_OIDC_HS256_SECRET is strictly forbidden outside GOVSHIELD_TESTING=1. "
        "Configure asymmetric OIDC JWKS (GOVSHIELD_OIDC_JWKS_URL) in runtime/production."
    )

# Phase 4: Fail closed at startup if OIDC issuer uses plaintext HTTP in runtime/production
if not IS_TESTING:
    validate_oidc_issuer_url(settings.oidc_issuer)

RULES_DIR = pathlib.Path(__file__).resolve().parents[1] / "rules"
detection_engine = DetectionEngine(
    load_rules_from_directory(RULES_DIR),
    redis_url=REDIS_URL,
)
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
if settings.database_url:
    portal_assignment_registry.configure_store(
        PostgresPortalAssignmentStore(settings.database_url)
    )
from app.ai import (
    AiFinOpsMeteringService,
    HashChainedAiAuditLog,
    InferenceBackpressureController,
    ModelRolloutState,
    build_tenant_ai_cache,
    default_platform_model_cards,
)
from app.commercial.licensing import (
    InMemoryClockStateStore,
    JsonFileClockStateStore,
    RevocationList,
    parse_public_key_ring,
)

license_public_keys = parse_public_key_ring(settings.license_public_keys_json)
license_clock_store = (
    JsonFileClockStateStore(settings.clock_state_path)
    if settings.clock_state_path
    else InMemoryClockStateStore()
)
license_revocation_list = RevocationList(
    revoked_license_ids=settings.revoked_license_ids,
    revoked_key_ids=settings.revoked_license_key_ids,
)

ai_cache = build_tenant_ai_cache(redis_url=REDIS_URL)
ai_backpressure = InferenceBackpressureController()
ai_audit_log = HashChainedAiAuditLog()
ai_metering = AiFinOpsMeteringService()
ai_model_cards = default_platform_model_cards()
ai_model_rollouts: dict[str, ModelRolloutState] = {
    settings.ai_model: ModelRolloutState(
        model_id=settings.ai_model,
        baseline_version="v1.0",
        candidate_version="v1.1",
        stage="shadow",
    )
}

ai_advisor = SovereignAiAdvisor.from_settings(
    provider=settings.ai_provider,
    base_url=settings.ai_base_url,
    model_name=settings.ai_model,
    allowed_hosts=settings.ai_allowed_hosts,
    timeout_seconds=settings.ai_timeout_seconds,
    api_key=settings.ai_api_key,
    cache=ai_cache,
    backpressure=ai_backpressure,
    audit_log=ai_audit_log,
    metering=ai_metering,
)
cold_tier_sink = build_telemetry_cold_tier_sink()
pipeline = SovereignDefensePipeline(
    repository=repository,
    engine=detection_engine,
    ai_advisor=ai_advisor,
    license_verification_key=settings.license_verification_key,
    license_public_keys=license_public_keys,
    allow_legacy_gs1_license=settings.allow_legacy_gs1_license,
    license_clock_store=license_clock_store,
    license_revocation_list=license_revocation_list,
    approval_registry=approval_registry,
    cold_tier_sink=cold_tier_sink,
)
rate_limiter = SlidingWindowRateLimiter(
    max_requests=max(10, int(os.environ.get("GOVSHIELD_API_RATE_LIMIT_RPM", "240"))),
    window_seconds=60,
    redis_url=REDIS_URL,
)
idempotency_store = IdempotencyStore(redis_url=REDIS_URL)
_revocation_redis_ready = configure_jti_revocation_redis(REDIS_URL)
if not _revocation_redis_ready and is_distributed_revocation_required():
    raise RuntimeError(
        "REDIS_URL distributed revocation backend is required when GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION=true."
    )

_TRUSTED_PROXIES = frozenset(
    ip.strip()
    for ip in os.environ.get("GOVSHIELD_TRUSTED_PROXIES", "").split(",")
    if ip.strip()
)

nats_consumer: NATSTelemetryConsumer | None = None
_NATS_CONSUMER_ENABLED = (
    not IS_TESTING
    and os.environ.get("GOVSHIELD_ENABLE_NATS_CONSUMER", "true").strip().lower()
    not in {"0", "false", "no"}
    and bool(settings.nats_url.strip())
)

_METRICS_LOCK = threading.Lock()
_API_REQUEST_COUNT = 0
_API_ERROR_COUNT = 0
_W3C_TRACEPARENT_RE = re.compile(r"^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$")
_ZERO_TRACE_ID = "0" * 32
_ZERO_SPAN_ID = "0" * 16


def _is_valid_w3c_traceparent(value: str) -> bool:
    match = _W3C_TRACEPARENT_RE.match(value)
    if not match:
        return False
    return match.group(1) != _ZERO_TRACE_ID and match.group(2) != _ZERO_SPAN_ID


class _PayloadTooLargeError(Exception):
    """Internal sentinel raised when a streamed/chunked body exceeds MAX_REQUEST_BODY_BYTES."""


class BoundedBodySizeMiddleware:
    """Pure ASGI middleware capping streamed/chunked HTTP request bodies without mutating request._receive (F-14)."""

    def __init__(self, app_asgi: Any, max_bytes: int) -> None:
        self.app_asgi = app_asgi
        self.max_bytes = max_bytes

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope.get("type") != "http":
            await self.app_asgi(scope, receive, send)
            return

        bytes_received = 0

        async def _bounded_receive() -> dict[str, Any]:
            nonlocal bytes_received
            message = await receive()
            if message.get("type") == "http.request":
                chunk = message.get("body", b"") or b""
                bytes_received += len(chunk)
                if bytes_received > self.max_bytes:
                    raise _PayloadTooLargeError()
            return message

        try:
            await self.app_asgi(scope, _bounded_receive, send)
        except _PayloadTooLargeError:
            response = JSONResponse(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                content={"detail": f"Request body exceeds maximum size of {self.max_bytes} bytes."},
                headers={
                    "X-Content-Type-Options": "nosniff",
                    "X-Frame-Options": "DENY",
                    "Referrer-Policy": "no-referrer",
                    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
                    "Cross-Origin-Resource-Policy": "same-origin",
                    "X-Permitted-Cross-Domain-Policies": "none",
                    "Cache-Control": "no-store",
                },
            )
            await response(scope, receive, send)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global nats_consumer
    if _NATS_CONSUMER_ENABLED:
        nats_consumer = NATSTelemetryConsumer(
            pipeline=pipeline,
            nats_url=settings.nats_url,
        )
        try:
            await nats_consumer.start()
        except Exception as exc:
            logger.error("Failed to start NATS JetStream consumer at boot: %s", exc)
            if os.environ.get("GOVSHIELD_REQUIRE_NATS_AT_BOOT", "").strip().lower() in {"1", "true"}:
                raise
    try:
        yield
    finally:
        if nats_consumer is not None:
            await nats_consumer.stop()
        detection_engine.close()
        rate_limiter.close()
        idempotency_store.close()
        repository.close()
        approval_registry.close()


app = FastAPI(
    title="GovShield AI Core Control Plane API",
    version=settings.version,
    docs_url="/api/v1/docs" if not settings.is_airgapped else None,
    redoc_url=None,
    lifespan=lifespan,
)

# Explicit CORS allowlist (never wildcard with credentials)
_raw_cors = os.environ.get(
    "GOVSHIELD_CORS_ORIGINS",
    "https://console.govshield.local,http://localhost:3001",
)
_cors_origins = [
    origin.strip()
    for origin in _raw_cors.split(",")
    if origin.strip() and origin.strip() != "*"
]
if _cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "X-Request-Id",
            "Idempotency-Key",
            "traceparent",
        ],
    )

app.add_middleware(BoundedBodySizeMiddleware, max_bytes=MAX_REQUEST_BODY_BYTES)


def _extract_rate_limit_key(
    request: Request,
    trusted_proxies: frozenset[str] | None = None,
) -> str:
    peer = request.client.host if request.client else "unknown"
    allowed_proxies = _TRUSTED_PROXIES if trusted_proxies is None else trusted_proxies
    return extract_client_rate_limit_key(
        peer_host=peer,
        x_forwarded_for=request.headers.get("x-forwarded-for", ""),
        trusted_proxies=allowed_proxies,
    )


_EXEMPT_RATE_LIMIT_PATHS = frozenset({"/api/v1/health", "/api/v1/livez", "/api/v1/readyz"})


@app.middleware("http")
async def security_headers_and_rate_limit_middleware(request: Request, call_next: Any):
    global _API_REQUEST_COUNT, _API_ERROR_COUNT
    with _METRICS_LOCK:
        _API_REQUEST_COUNT += 1

    # Enforce Content-Length ceiling early (chunked bodies are enforced by BoundedBodySizeMiddleware)
    content_length = request.headers.get("content-length")
    if content_length is not None:
        try:
            if int(content_length) > MAX_REQUEST_BODY_BYTES:
                return JSONResponse(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    content={"detail": f"Request body exceeds maximum size of {MAX_REQUEST_BODY_BYTES} bytes."},
                )
        except ValueError:
            return JSONResponse(
                status_code=status.HTTP_400_BAD_REQUEST,
                content={"detail": "Invalid Content-Length header."},
            )

    if request.url.path not in _EXEMPT_RATE_LIMIT_PATHS:
        rl_key = _extract_rate_limit_key(request)
        decision = rate_limiter.check(rl_key)
        if not decision.allowed:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "API rate limit exceeded. Retry later."},
                headers={
                    "Retry-After": str(decision.retry_after_seconds),
                    "X-RateLimit-Limit": str(decision.limit),
                    "X-RateLimit-Remaining": "0",
                    "X-Content-Type-Options": "nosniff",
                    "X-Frame-Options": "DENY",
                    "Referrer-Policy": "no-referrer",
                    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
                    "Cross-Origin-Resource-Policy": "same-origin",
                    "X-Permitted-Cross-Domain-Policies": "none",
                    "Cache-Control": "no-store",
                    **({} if IS_TESTING else {"Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload"}),
                },
            )
    else:
        decision = None

    incoming_tp = (request.headers.get("traceparent") or "").strip()
    if _is_valid_w3c_traceparent(incoming_tp):
        traceparent = incoming_tp
    else:
        traceparent = f"00-{uuid.uuid4().hex}-{uuid.uuid4().hex[:16]}-01"
    request_id = (request.headers.get("x-request-id") or "").strip() or str(uuid.uuid4())

    response = await call_next(request)
    if response.status_code >= 500:
        with _METRICS_LOCK:
            _API_ERROR_COUNT += 1
    response.headers["traceparent"] = traceparent
    response.headers["X-Request-Id"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cross-Origin-Resource-Policy"] = "same-origin"
    response.headers["X-Permitted-Cross-Domain-Policies"] = "none"
    response.headers["Cache-Control"] = "no-store"
    if not IS_TESTING:
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
    if decision is not None:
        response.headers["X-RateLimit-Limit"] = str(decision.limit)
        response.headers["X-RateLimit-Remaining"] = str(decision.remaining)
    return response


def _resolve_oidc_verification_params() -> tuple[str, str | None, bool]:
    jwks_url = (
        os.environ.get("GOVSHIELD_OIDC_JWKS_URL", "").strip()
        or (settings.oidc_jwks_url or "")
        or f"{settings.oidc_issuer.rstrip('/')}/protocol/openid-connect/certs"
    )
    allow_hs256 = is_hs256_allowed()
    hs256_secret = (
        (os.environ.get("GOVSHIELD_OIDC_HS256_SECRET", "").strip() or settings.oidc_hs256_secret)
        if allow_hs256
        else None
    )
    return jwks_url, hs256_secret, allow_hs256


def require_authenticated_actor(
    authorization: str | None = Header(default=None),
) -> ActorPrincipal:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Bearer authentication token.",
            headers={"WWW-Authenticate": 'Bearer realm="govshield"'},
        )

    token = authorization.removeprefix("Bearer ").strip()
    jwks_url, hs256_secret, allow_hs256 = _resolve_oidc_verification_params()

    try:
        return verify_oidc_jwt(
            token=token,
            expected_issuer=settings.oidc_issuer,
            expected_audience=settings.oidc_audience,
            hs256_secret=hs256_secret,
            jwks_url=jwks_url,
            allow_hs256=allow_hs256,
        )
    except RevocationStoreUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Distributed session revocation store is temporarily unavailable.",
        ) from exc
    except TokenVerificationError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": 'Bearer realm="govshield", error="invalid_token"'},
        ) from exc


@app.get("/api/v1/me")
def get_authenticated_identity(
    tenant_id: str | None = Query(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    navigation = resolve_authorized_navigation(actor, target_tenant_id=tenant_id)
    return {
        "provenance": "REAL",
        "navigation": navigation,
        "identity": {
            "sub": actor.sub,
            "role": actor.role,
            "governance_role": actor.governance_role,
            "org_type": actor.org_type,
            "clearance_tier": actor.clearance_tier,
            "sovereign_enclave": actor.sovereign_enclave,
            "mfa_verified": actor.mfa_verified,
            "is_platform_admin": navigation["is_platform_admin"],
            "tenant_id": navigation["tenant_id"],
            "assigned_portals": navigation["assigned_portals"],
            "default_portal": navigation["default_portal"],
            "authorized_modules": navigation["authorized_modules"],
            "module_grants": navigation["module_grants"],
            "assignments": navigation["assignments"],
            "assignment_source": navigation["assignment_source"],
        },
    }


@app.get("/api/v1/navigation")
def get_assigned_portal_navigation(
    tenant_id: str | None = Query(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return resolve_authorized_navigation(actor, target_tenant_id=tenant_id)


@app.get("/api/v1/admin/portal-assignments")
def list_portal_assignments(
    sub: str | None = Query(default=None),
    tenant_id: str | None = Query(default=None),
    portal_id: PortalId | None = Query(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_list_portal_assignments(
        actor=actor,
        sub=sub,
        tenant_id=tenant_id,
        portal_id=portal_id,
    )


@app.post("/api/v1/admin/portal-assignments", status_code=status.HTTP_201_CREATED)
def assign_portal_access_endpoint(
    body: PortalAssignmentRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_assign_portal_access(actor=actor, body=body)


@app.post("/api/v1/admin/portal-assignments/{assignment_id}/revoke")
def revoke_portal_access_endpoint(
    assignment_id: str,
    body: RevokePortalAssignmentRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_revoke_portal_access(
        actor=actor,
        assignment_id=assignment_id,
        body=body,
    )


@app.post("/api/v1/admin/portal-assignments/{assignment_id}/renew")
def renew_portal_access_endpoint(
    assignment_id: str,
    body: RenewPortalAssignmentRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_renew_portal_access(
        actor=actor,
        assignment_id=assignment_id,
        body=body,
    )


@app.get("/api/v1/health")
@app.get("/api/v1/livez")
def health() -> dict[str, Any]:
    return handle_health(
        settings=settings,
        rules_loaded=len(detection_engine.rules),
        telemetry_tier_mode=cold_tier_sink.mode,
    )


@app.get("/api/v1/readyz")
def readiness() -> JSONResponse:
    return handle_readiness(
        settings=settings,
        db_ok=repository.ping(),
        redis_status=rate_limiter.ping_redis(),
        cold_tier_status=cold_tier_sink.ping(),
        nats_consumer_enabled=_NATS_CONSUMER_ENABLED,
        nats_ok=True if not _NATS_CONSUMER_ENABLED else bool(nats_consumer and nats_consumer.is_connected()),
    )


@app.get("/api/v1/metrics", response_class=PlainTextResponse)
def prometheus_metrics(authorization: str | None = Header(default=None)) -> Response:
    return handle_prometheus_metrics(
        authorization=authorization,
        require_authenticated_actor_fn=require_authenticated_actor,
        api_request_count=_API_REQUEST_COUNT,
        api_error_count=_API_ERROR_COUNT,
        rules_loaded=len(detection_engine.rules),
        nats_consumer=nats_consumer,
        cold_tier_metrics=cold_tier_sink.metrics_snapshot(),
    )


@app.get("/api/v1/rules")
def list_detection_rules(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_list_detection_rules(actor=actor, detection_engine=detection_engine)


@app.post("/api/v1/events/ingest")
def ingest_telemetry_event(
    body: dict[str, Any],
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> JSONResponse:
    return handle_ingest_telemetry_event(
        actor=actor,
        pipeline=pipeline,
        body=body,
        x_request_id=x_request_id,
    )


@app.get("/api/v1/alerts")
def get_alerts(
    tenant_id: str = Query(...),
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_get_alerts(
        actor=actor,
        pipeline=pipeline,
        tenant_id=tenant_id,
        status_filter=status_filter,
        limit=limit,
        offset=offset,
    )


@app.patch("/api/v1/alerts/{alert_id}/triage")
def triage_alert(
    alert_id: str,
    body: TriageAlertRequest,
    response: Response,
    x_request_id: str | None = Header(default=None),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_triage_alert(
        actor=actor,
        pipeline=pipeline,
        idempotency_store=idempotency_store,
        alert_id=alert_id,
        body=body,
        response=response,
        x_request_id=x_request_id,
        idempotency_key=idempotency_key,
    )


@app.get("/api/v1/events/stream")
async def stream_tenant_security_events(
    tenant_id: str = Query(...),
    max_events: int = Query(default=0, ge=0, le=50),
    poll_interval_ms: int = Query(default=5000, ge=50, le=30000),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> StreamingResponse:
    """
    Authenticated, tenant-isolated Server-Sent Events (SSE) stream for live SOC alerts (Phase 3).
    Authorization is verified strictly up-front; cross-tenant subscriptions are denied with HTTP 403.
    """
    sse_portal_reqs: list[tuple[PortalId, str | None]] = [
        ("soc", "siem"),
        ("soc", "alerts"),
        ("command", None),
    ]
    try:
        authorize_action(actor, "alerts:read", target_tenant_id=tenant_id)
        authorize_portal_access(actor, sse_portal_reqs, target_tenant_id=tenant_id)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    async def event_generator():
        emitted = 0
        while True:
            try:
                authorize_portal_access(actor, sse_portal_reqs, target_tenant_id=tenant_id)
            except AuthorizationError:
                term = json.dumps(
                    {
                        "reason": "portal_assignment_revoked_or_expired",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    }
                )
                yield f"event: authorization_revoked\ndata: {term}\n\n"
                break
            alerts = pipeline.list_alerts(actor, tenant_id=tenant_id, limit=20, offset=0)
            payload = json.dumps(
                {
                    "tenant_id": tenant_id,
                    "alert_count": len(alerts),
                    "open_alerts": [a for a in alerts if a.get("status") == "open"][:10],
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
                default=str,
            )
            yield f"event: snapshot\ndata: {payload}\n\n"
            emitted += 1
            if max_events > 0 and emitted >= max_events:
                break
            await asyncio.sleep(poll_interval_ms / 1000.0)
            heartbeat = json.dumps({"timestamp": datetime.now(timezone.utc).isoformat()})
            yield f"event: heartbeat\ndata: {heartbeat}\n\n"
            emitted += 1
            if max_events > 0 and emitted >= max_events:
                break

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/v1/alerts/{alert_id}/analyze")
def analyze_alert_forensics(
    alert_id: str,
    body: AnalyzeAlertRequest,
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_analyze_alert(
        actor=actor,
        pipeline=pipeline,
        alert_id=alert_id,
        body=body,
        x_request_id=x_request_id,
    )


@app.get("/api/v1/audit/logs")
def get_audit_logs(
    tenant_id: str = Query(...),
    limit: int = Query(default=100, ge=1, le=500),
    after_id: int = Query(default=0, ge=0),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_get_audit_logs(
        actor=actor,
        pipeline=pipeline,
        tenant_id=tenant_id,
        limit=limit,
        after_id=after_id,
    )


@app.get("/api/v1/audit/verify-chain")
def verify_worm_audit_chain(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_verify_worm_audit_chain(
        actor=actor,
        pipeline=pipeline,
        tenant_id=tenant_id,
    )


@app.post("/api/v1/audit/merkle/verify")
def verify_worm_merkle_proof(
    body: VerifyMerkleProofRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_verify_worm_merkle_proof(
        actor=actor,
        pipeline=pipeline,
        body=body,
    )


@app.get("/api/v1/pilots/report")
def get_pilot_executive_report(
    tenant_id: str = Query(...),
    track: str = Query(default="bank_revenue_track"),
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_get_pilot_report(
        actor=actor,
        pipeline=pipeline,
        settings=settings,
        tenant_id=tenant_id,
        track=track,
        x_request_id=x_request_id,
    )


@app.get("/api/v1/compliance/iso27001")
def get_iso27001_evidence_pack(
    tenant_id: str = Query(...),
    region: str = Query(default=settings.region),
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_get_iso27001_pack(
        actor=actor,
        pipeline=pipeline,
        settings=settings,
        tenant_id=tenant_id,
        region=region,
        x_request_id=x_request_id,
    )


@app.post("/api/v1/licensing/verify")
def verify_commercial_license(
    body: VerifyLicenseRequest,
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_verify_commercial_license(
        actor=actor,
        pipeline=pipeline,
        settings=settings,
        body=body,
        x_request_id=x_request_id,
    )


@app.post("/api/v1/approvals/requests")
def create_human_approval_request(
    body: CreateApprovalRequestBody,
    response: Response,
    x_request_id: str | None = Header(default=None),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_create_approval_request(
        actor=actor,
        pipeline=pipeline,
        idempotency_store=idempotency_store,
        body=body,
        response=response,
        x_request_id=x_request_id,
        idempotency_key=idempotency_key,
    )


@app.post("/api/v1/approvals/{approval_id}/decide")
def decide_human_approval_request(
    approval_id: str,
    body: DecideApprovalRequestBody,
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_decide_approval_request(
        actor=actor,
        pipeline=pipeline,
        approval_id=approval_id,
        body=body,
        x_request_id=x_request_id,
    )


@app.post("/api/v1/approvals/{approval_id}/execute")
def execute_human_approved_action(
    approval_id: str,
    body: ExecuteApprovalRequestBody,
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_execute_approved_action(
        actor=actor,
        pipeline=pipeline,
        approval_id=approval_id,
        body=body,
        x_request_id=x_request_id,
    )


@app.post("/api/v1/auth/revoke")
def revoke_access_token(
    body: RevokeTokenRequest,
    authorization: str | None = Header(default=None),
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    """
    Revoke a JWT ID (jti) across all API replicas (Redis-backed when REDIS_URL is set)
    (MED-01).
    - MFA-verified platform_superadmin may revoke any JTI (incident containment / break-glass).
    - Any authenticated principal may self-revoke the JTI of their own verified Bearer token.
    """
    is_superadmin = actor.role == "platform_superadmin" and actor.mfa_verified
    is_self_revoke = bool(
        actor.jti and hmac.compare_digest(actor.jti.strip(), body.jti.strip())
    )

    if not is_superadmin and not is_self_revoke:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Token revocation requires MFA-verified platform_superadmin or self-matching JTI.",
        )

    try:
        revoke_jti(body.jti, ttl_seconds=body.ttl_seconds)
    except RevocationStoreUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Distributed token revocation store is unavailable.",
        ) from exc

    audit_recorded = False
    if actor.tenant_id:
        try:
            repository.append_audit_log(
                tenant_id=actor.tenant_id,
                actor_sub=actor.sub,
                actor_role=actor.role,
                action="auth.jti.revoked",
                resource_type="oidc_token",
                resource_id=body.jti,
                request_id=x_request_id or str(uuid.uuid4()),
                metadata={
                    "ttl_seconds": body.ttl_seconds,
                    "self_revoke": is_self_revoke,
                },
            )
            audit_recorded = True
        except Exception:
            audit_recorded = False

    return {
        "revoked": True,
        "jti": body.jti.strip(),
        "ttl_seconds": body.ttl_seconds,
        "audit_recorded": audit_recorded,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/v1/auth/backchannel-logout")
async def oidc_backchannel_logout(request: Request) -> JSONResponse:
    """
    OpenID Connect Back-Channel Logout 1.0 receiver (AUTH-P0-02).
    Accepts application/x-www-form-urlencoded `logout_token=<jwt>` signed by the
    configured Keycloak OIDC issuer, verifies cryptographic signature and logout
    claims against allowed back-channel audiences (e.g., govshield-console, govshield-api),
    rejects replay via logout-token `jti`, and revokes `sid`/`sub`/`jti` across replicas via Redis.
    """
    from urllib.parse import parse_qs

    raw_body = await request.body()
    try:
        form = parse_qs(raw_body.decode("utf-8"), keep_blank_values=False)
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid form encoding for logout_token.",
        ) from exc

    logout_tokens = form.get("logout_token") or []
    if len(logout_tokens) != 1 or not logout_tokens[0].strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Exactly one non-empty logout_token form field is required.",
        )

    jwks_url, hs256_secret, allow_hs256 = _resolve_oidc_verification_params()
    try:
        verified = verify_oidc_logout_token(
            logout_token=logout_tokens[0].strip(),
            expected_issuer=settings.oidc_issuer,
            expected_audience=settings.oidc_backchannel_audiences,
            hs256_secret=hs256_secret,
            jwks_url=jwks_url,
            allow_hs256=allow_hs256,
        )
    except TokenVerificationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    sid = verified.get("sid")
    sub = verified.get("sub")
    jti = verified.get("jti")
    sub_revoked = False
    try:
        if jti and not consume_jti_once(jti, ttl_seconds=86400):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="logout_token jti has already been consumed (replay rejected).",
            )
        if sid:
            revoke_sid(sid, ttl_seconds=86400)
        elif sub:
            revoke_sub_before(sub, ttl_seconds=86400)
            sub_revoked = True
    except RevocationStoreUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Distributed session revocation store is unavailable.",
        ) from exc

    return JSONResponse(
        status_code=status.HTTP_200_OK,
        headers={"Cache-Control": "no-store"},
        content={
            "status": "revoked",
            "sid_revoked": bool(sid),
            "sub_revoked": sub_revoked,
            "jti_revoked": bool(jti),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


@app.get("/api/v1/ai/kill-switch/status")
def get_ai_kill_switch_status(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    """Assigned portal actors can inspect AI kill switch status; full audit logs require Command/Executive Admin."""
    return handle_get_ai_kill_switch_status(actor=actor)


@app.post("/api/v1/ai/kill-switch/global")
def update_global_ai_kill_switch(
    body: AiKillSwitchGlobalRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_update_global_ai_kill_switch(actor=actor, body=body)


@app.post("/api/v1/ai/kill-switch/scoped")
def update_scoped_ai_kill_switch(
    body: AiKillSwitchScopedRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_update_scoped_ai_kill_switch(actor=actor, body=body)


# ---------------------------------------------------------------------------
# Phase 3–7 Enterprise AI Governance, FinOps, Rollout & Watermark APIs
# ---------------------------------------------------------------------------
@app.get("/api/v1/ai/model-cards")
def list_ai_model_cards(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_list_ai_model_cards(actor=actor, ai_model_cards=ai_model_cards)


@app.get("/api/v1/ai/rollouts")
def list_ai_model_rollouts(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_list_ai_model_rollouts(actor=actor, ai_model_rollouts=ai_model_rollouts)


@app.post("/api/v1/ai/rollouts/promote")
def promote_ai_model_rollout(
    body: PromoteRolloutRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_promote_ai_model_rollout(
        actor=actor,
        body=body,
        ai_model_rollouts=ai_model_rollouts,
    )


@app.post("/api/v1/ai/rollouts/rollback")
def rollback_ai_model_rollout(
    body: RollbackRolloutRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_rollback_ai_model_rollout(
        actor=actor,
        body=body,
        ai_model_rollouts=ai_model_rollouts,
    )


@app.get("/api/v1/ai/audit/chain")
def get_ai_inference_audit_chain(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_get_ai_audit_chain(
        actor=actor,
        tenant_id=tenant_id,
        ai_audit_log=ai_audit_log,
    )


@app.get("/api/v1/ai/finops/summary")
def get_ai_finops_summary(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_get_ai_finops_summary(
        actor=actor,
        tenant_id=tenant_id,
        ai_metering=ai_metering,
    )


@app.get("/api/v1/ai/reliability/metrics")
def get_ai_reliability_metrics(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_get_ai_reliability_metrics(
        actor=actor,
        settings=settings,
        ai_backpressure=ai_backpressure,
    )


@app.post("/api/v1/ai/cache/invalidate")
def invalidate_tenant_ai_cache(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_invalidate_tenant_ai_cache(
        actor=actor,
        tenant_id=tenant_id,
        ai_cache=ai_cache,
    )


@app.post("/api/v1/exports/watermark")
def create_tenant_export_watermark(
    body: CreateExportWatermarkRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    return handle_create_export_watermark(
        actor=actor,
        body=body,
        settings=settings,
    )


app.include_router(
    create_soc_core_hardening_router(
        require_authenticated_actor,
        detection_engine=detection_engine,
        idempotency_store=idempotency_store,
    )
)
app.include_router(create_national_governance_router(require_authenticated_actor))

