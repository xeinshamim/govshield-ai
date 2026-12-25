from __future__ import annotations

import asyncio
import hmac
import json
import logging
import os
import pathlib
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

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
from app.ai.rollout import FALLBACK_DISCLOSURE_TEXT
from app.commercial.licensing import (
    InMemoryClockStateStore,
    JsonFileClockStateStore,
    RevocationList,
    parse_public_key_ring,
)
from app.commercial.watermarking import create_export_watermark_manifest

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

_API_REQUEST_COUNT = 0
_API_ERROR_COUNT = 0


# ---------------------------------------------------------------------------
# Strict Pydantic v2 Request Models (extra="forbid" blocks mass assignment)
# ---------------------------------------------------------------------------
class TriageAlertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    status: str = Field(..., min_length=1, max_length=40)
    note: str = Field(default="", max_length=500)


class AnalyzeAlertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)


class VerifyLicenseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    license_token: str = Field(..., min_length=16, max_length=8192)
    region: str | None = Field(default=None, min_length=2, max_length=40)


class CreateApprovalRequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    category: str = Field(..., min_length=1, max_length=64)
    action_name: str = Field(..., min_length=1, max_length=80)
    target_resource: str = Field(..., min_length=1, max_length=160)
    justification: str = Field(..., min_length=8, max_length=500)
    ttl_minutes: int = Field(default=120, ge=5, le=1440)


class DecideApprovalRequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    decision: str = Field(..., min_length=1, max_length=32)
    note: str = Field(default="", max_length=500)


class ExecuteApprovalRequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    expected_category: str = Field(..., min_length=1, max_length=64)


class RevokeTokenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    jti: str = Field(..., min_length=4, max_length=256)
    ttl_seconds: int = Field(default=3600, ge=60, le=604800)


class MerkleProofStep(BaseModel):
    model_config = ConfigDict(extra="forbid")
    position: Literal["left", "right"]
    hash: str = Field(..., pattern=r"^[0-9a-f]{64}$")


class VerifyMerkleProofRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    merkle_root: str = Field(..., pattern=r"^[0-9a-f]{64}$")
    leaf_record: dict[str, Any]
    proof: list[MerkleProofStep] = Field(default_factory=list, max_length=64)


class PortalAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_sub: str = Field(..., min_length=2, max_length=128)
    tenant_id: str = Field(..., min_length=1, max_length=128)
    portal_id: PortalId
    authorized_modules: list[str] = Field(..., min_length=1, max_length=20)
    scope_type: Literal["STANDARD", "TEMPORARY", "EMERGENCY"] = "STANDARD"
    reason: str = Field(..., min_length=6, max_length=400)
    ttl_minutes: int | None = Field(default=None, ge=15, le=43200)
    incident_ticket_ref: str | None = Field(default=None, max_length=80)


class RevokePortalAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(..., min_length=6, max_length=300)


class RenewPortalAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ttl_minutes: int = Field(..., ge=15, le=43200)
    reason: str = Field(..., min_length=6, max_length=300)


class _PayloadTooLargeError(Exception):
    """Internal sentinel raised when a streamed/chunked body exceeds MAX_REQUEST_BODY_BYTES."""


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
    _API_REQUEST_COUNT += 1

    # Enforce strict request body size ceiling (256 KiB default) for both Content-Length
    # and Transfer-Encoding: chunked streaming bodies (HIGH-04).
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

    original_receive = request._receive
    bytes_received = 0

    async def _bounded_receive() -> dict[str, Any]:
        nonlocal bytes_received
        message = await original_receive()
        if message.get("type") == "http.request":
            chunk = message.get("body", b"") or b""
            bytes_received += len(chunk)
            if bytes_received > MAX_REQUEST_BODY_BYTES:
                raise _PayloadTooLargeError()
        return message

    request._receive = _bounded_receive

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
    if len(incoming_tp) == 55 and incoming_tp.startswith("00-"):
        traceparent = incoming_tp
    else:
        traceparent = f"00-{uuid.uuid4().hex}-{uuid.uuid4().hex[:16]}-01"
    request_id = (request.headers.get("x-request-id") or "").strip() or str(uuid.uuid4())

    try:
        response = await call_next(request)
    except _PayloadTooLargeError:
        return JSONResponse(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            content={"detail": f"Request body exceeds maximum size of {MAX_REQUEST_BODY_BYTES} bytes."},
            headers={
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
    if response.status_code >= 500:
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
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Portal assignment administration requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(
            actor,
            [("command", None), ("executive", "platform_admin")],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {
        "portal_catalog": {k: list(v) for k, v in PORTAL_OWNED_MODULES.items()},
        "assignments": portal_assignment_registry.list_assignments(
            sub=sub,
            tenant_id=tenant_id,
            portal_id=portal_id,
        ),
        "audit_events": portal_assignment_registry.list_audit_events(),
    }


@app.post("/api/v1/admin/portal-assignments", status_code=status.HTTP_201_CREATED)
def assign_portal_access_endpoint(
    body: PortalAssignmentRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Portal assignment administration requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(
            actor,
            [("command", None), ("executive", "platform_admin")],
            target_tenant_id=body.tenant_id if body.tenant_id != "*" else None,
        )
        rec = portal_assignment_registry.assign(
            target_sub=body.target_sub,
            tenant_id=body.tenant_id,
            portal_id=body.portal_id,
            authorized_modules=body.authorized_modules,
            scope_type=body.scope_type,
            granted_by_sub=actor.sub,
            reason=body.reason,
            ttl_minutes=body.ttl_minutes,
            incident_ticket_ref=body.incident_ticket_ref,
        )
        return {"assignment": rec.to_dict()}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/v1/admin/portal-assignments/{assignment_id}/revoke")
def revoke_portal_access_endpoint(
    assignment_id: str,
    body: RevokePortalAssignmentRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Portal assignment revocation requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(actor, [("command", None), ("executive", "platform_admin")])
        rec = portal_assignment_registry.revoke(
            assignment_id=assignment_id,
            revoked_by_sub=actor.sub,
            reason=body.reason,
        )
        return {"assignment": rec.to_dict()}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@app.post("/api/v1/admin/portal-assignments/{assignment_id}/renew")
def renew_portal_access_endpoint(
    assignment_id: str,
    body: RenewPortalAssignmentRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Portal assignment renewal requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(actor, [("command", None), ("executive", "platform_admin")])
        rec = portal_assignment_registry.renew(
            assignment_id=assignment_id,
            renewed_by_sub=actor.sub,
            ttl_minutes=body.ttl_minutes,
            reason=body.reason,
        )
        return {"assignment": rec.to_dict()}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.get("/api/v1/health")
@app.get("/api/v1/livez")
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
        "telemetry_tier_mode": cold_tier_sink.mode,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/v1/readyz")
def readiness() -> JSONResponse:
    db_ok = repository.ping()
    redis_status = rate_limiter.ping_redis()
    cold_tier_status = cold_tier_sink.ping()
    nats_ok = True if not _NATS_CONSUMER_ENABLED else bool(nats_consumer and nats_consumer.is_connected())

    checks = {
        "database": "ok" if db_ok else "unreachable",
        "redis": "not_configured" if redis_status is None else ("ok" if redis_status else "degraded"),
        "cold_tier": "disabled" if cold_tier_status is None else ("ok" if cold_tier_status else "degraded"),
        "nats_consumer": "disabled" if not _NATS_CONSUMER_ENABLED else ("ok" if nats_ok else "disconnected"),
    }
    ready = db_ok and (redis_status is not False) and nats_ok
    return JSONResponse(
        status_code=status.HTTP_200_OK if ready else status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "status": "ready" if ready else "not_ready",
            "service": settings.service_name,
            "checks": checks,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


@app.get("/api/v1/metrics", response_class=PlainTextResponse)
def prometheus_metrics(authorization: str | None = Header(default=None)) -> Response:
    scrape_token = os.environ.get("GOVSHIELD_METRICS_SCRAPE_TOKEN", "").strip()
    authorized = False
    if scrape_token and authorization and authorization.startswith("Bearer "):
        provided = authorization.removeprefix("Bearer ").strip()
        if hmac.compare_digest(provided, scrape_token):
            authorized = True

    if not authorized:
        actor = require_authenticated_actor(authorization)
        if actor.role != "platform_superadmin" or not actor.mfa_verified:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Metrics endpoint requires valid scrape token or MFA-verified platform_superadmin.",
            )

    cm = nats_consumer.metrics if nats_consumer is not None else None
    lines = [
        "# HELP govshield_api_requests_total Total HTTP requests handled by GovShield Core API",
        "# TYPE govshield_api_requests_total counter",
        f"govshield_api_requests_total {_API_REQUEST_COUNT}",
        "# HELP govshield_api_errors_5xx_total Total 5xx responses emitted by GovShield Core API",
        "# TYPE govshield_api_errors_5xx_total counter",
        f"govshield_api_errors_5xx_total {_API_ERROR_COUNT}",
        "# HELP govshield_api_rules_loaded Number of loaded Sigma detection rules",
        "# TYPE govshield_api_rules_loaded gauge",
        f"govshield_api_rules_loaded {len(detection_engine.rules)}",
        "# HELP govshield_nats_consumer_connected Whether durable NATS JetStream consumer is connected",
        "# TYPE govshield_nats_consumer_connected gauge",
        f"govshield_nats_consumer_connected {1 if (nats_consumer and nats_consumer.is_connected()) else 0}",
        "# HELP govshield_nats_consumer_processed_total Telemetry events processed from NATS JetStream",
        "# TYPE govshield_nats_consumer_processed_total counter",
        f"govshield_nats_consumer_processed_total {cm.processed_total if cm else 0}",
        "# HELP govshield_nats_consumer_alerts_generated_total Alerts emitted from NATS JetStream telemetry",
        "# TYPE govshield_nats_consumer_alerts_generated_total counter",
        f"govshield_nats_consumer_alerts_generated_total {cm.alerts_generated_total if cm else 0}",
        "# HELP govshield_nats_consumer_terminated_total Malformed/unauthorized telemetry messages terminated",
        "# TYPE govshield_nats_consumer_terminated_total counter",
        f"govshield_nats_consumer_terminated_total {cm.terminated_invalid_total if cm else 0}",
        "# HELP govshield_nats_consumer_retried_total Transiently failed telemetry messages NAKed for retry",
        "# TYPE govshield_nats_consumer_retried_total counter",
        f"govshield_nats_consumer_retried_total {cm.retried_transient_total if cm else 0}",
        "# HELP govshield_telemetry_cold_tier_written_total Total EventV0 records archived to ClickHouse cold tier",
        "# TYPE govshield_telemetry_cold_tier_written_total counter",
        f"govshield_telemetry_cold_tier_written_total {cold_tier_sink.metrics_snapshot()['written_total']}",
        "# HELP govshield_telemetry_cold_tier_errors_total Total ClickHouse cold-tier archival errors",
        "# TYPE govshield_telemetry_cold_tier_errors_total counter",
        f"govshield_telemetry_cold_tier_errors_total {cold_tier_sink.metrics_snapshot()['errors_total']}",
    ]
    return PlainTextResponse(
        content="\n".join(lines) + "\n",
        media_type="text/plain; version=0.0.4; charset=utf-8",
    )


@app.get("/api/v1/rules")
def list_detection_rules(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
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
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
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


@app.patch("/api/v1/alerts/{alert_id}/triage")
def triage_alert(
    alert_id: str,
    body: TriageAlertRequest,
    response: Response,
    x_request_id: str | None = Header(default=None),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    payload_obj = {"alert_id": alert_id, **body.model_dump()}
    path = f"/api/v1/alerts/{alert_id}/triage"
    try:
        authorize_portal_access(actor, [("soc", "siem"), ("soc", None), ("command", None)], target_tenant_id=tenant_id)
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


@app.get("/api/v1/audit/logs")
def get_audit_logs(
    tenant_id: str = Query(...),
    limit: int = Query(default=100, ge=1, le=500),
    after_id: int = Query(default=0, ge=0),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_portal_access(
            actor,
            [("forensics", "audit"), ("forensics", None), ("executive", "compliance"), ("command", None)],
            target_tenant_id=tenant_id,
        )
        rows = pipeline.list_audit_logs(
            actor,
            tenant_id=tenant_id,
            limit=min(500, limit + 1) if limit < 500 else 500,
            after_id=after_id,
        )
        if limit < 500:
            has_more = len(rows) > limit
            entries = rows[:limit]
        else:
            has_more = len(rows) == 500
            entries = rows
        next_after_id = int(entries[-1]["id"]) if entries and "id" in entries[-1] else after_id
        return {
            "count": len(entries),
            "limit": limit,
            "after_id": after_id,
            "next_after_id": next_after_id,
            "has_more": has_more,
            "entries": entries,
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@app.get("/api/v1/audit/verify-chain")
def verify_worm_audit_chain(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_portal_access(
            actor,
            [("forensics", "audit"), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.verify_tenant_audit_chain(actor, tenant_id=tenant_id)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@app.post("/api/v1/audit/merkle/verify")
def verify_worm_merkle_proof(
    body: VerifyMerkleProofRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    try:
        authorize_portal_access(
            actor,
            [("forensics", "audit"), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.verify_merkle_inclusion(
            actor=actor,
            tenant_id=tenant_id,
            merkle_root=body.merkle_root,
            leaf_record=body.leaf_record,
            proof=[step.model_dump() for step in body.proof],
        )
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


@app.get("/api/v1/compliance/iso27001")
def get_iso27001_evidence_pack(
    tenant_id: str = Query(...),
    region: str = Query(default=settings.region),
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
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


@app.post("/api/v1/licensing/verify")
def verify_commercial_license(
    body: VerifyLicenseRequest,
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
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


@app.post("/api/v1/approvals/requests")
def create_human_approval_request(
    body: CreateApprovalRequestBody,
    response: Response,
    x_request_id: str | None = Header(default=None),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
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
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/v1/approvals/{approval_id}/decide")
def decide_human_approval_request(
    approval_id: str,
    body: DecideApprovalRequestBody,
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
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


@app.post("/api/v1/approvals/{approval_id}/execute")
def execute_human_approved_action(
    approval_id: str,
    body: ExecuteApprovalRequestBody,
    x_request_id: str | None = Header(default=None),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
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


class AiKillSwitchGlobalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    disabled: bool
    reason: str = Field(..., min_length=8, max_length=500)
    approval_id: str | None = Field(default=None, max_length=128)
    break_glass: bool = False


class AiKillSwitchScopedRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scope: Literal["EXTERNAL_EGRESS", "MODEL", "FEATURE", "AGENCY"]
    target: str = Field(..., min_length=1, max_length=128)
    disabled: bool
    reason: str = Field(..., min_length=8, max_length=500)
    approved_alternative_model: str | None = Field(default=None, max_length=128)


@app.get("/api/v1/ai/kill-switch/status")
def get_ai_kill_switch_status(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    """Assigned portal actors can inspect AI kill switch status; full audit logs require Command/Executive Admin."""
    try:
        resolved = authorize_portal_access(
            actor,
            [
                ("soc", None),
                ("forensics", None),
                ("rules", None),
                ("executive", None),
                ("command", None),
            ],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    assigned_portals = set(resolved["assigned_portals"])
    exec_mods = set(resolved["authorized_modules"].get("executive", []))
    can_inspect_audit = "command" in assigned_portals or "platform_admin" in exec_mods
    snapshot = ai_kill_switch_registry.snapshot()
    if not can_inspect_audit:
        snapshot = {
            **snapshot,
            "audit_log": [],
            "notifications": [],
        }
    return {
        "viewer_role": actor.role,
        "redacted_audit_details": not can_inspect_audit,
        "state": snapshot,
    }


@app.post("/api/v1/ai/kill-switch/global")
def update_global_ai_kill_switch(
    body: AiKillSwitchGlobalRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Global AI Emergency Kill Switch requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(actor, [("command", None), ("executive", "platform_admin")])
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    if body.disabled and not body.break_glass and not body.approval_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Global AI shutdown requires a verified dual-control approval_id or explicit break_glass=true.",
        )
    try:
        state = ai_kill_switch_registry.set_global_shutdown(
            disabled=body.disabled,
            actor_sub=actor.sub,
            reason=body.reason,
            approval_id=body.approval_id,
            break_glass=body.break_glass,
        )
        return {"updated": True, "state": state}
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/v1/ai/kill-switch/scoped")
def update_scoped_ai_kill_switch(
    body: AiKillSwitchScopedRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    is_national = actor.role == "platform_superadmin" and actor.mfa_verified
    is_governance = actor.role in ("platform_superadmin", "soc_lead") and actor.mfa_verified
    is_tenant_admin = actor.role == "tenant_admin" and actor.mfa_verified

    if body.scope == "EXTERNAL_EGRESS" and not is_national:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="External AI egress controls require MFA-verified platform_superadmin.",
        )
    if body.scope in ("MODEL", "FEATURE") and not is_governance:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Model and feature AI isolation require MFA-verified platform_superadmin or soc_lead.",
        )
    if body.scope == "AGENCY":
        if not is_national and not (is_tenant_admin and actor.tenant_id == body.target.strip()):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tenant administrators (MFA verified) may only restrict AI access for their own assigned agency.",
            )

    try:
        authorize_portal_access(
            actor,
            [("command", None), ("soc", None), ("executive", None)],
            target_tenant_id=body.target.strip() if body.scope == "AGENCY" else actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    try:
        state = ai_kill_switch_registry.set_scoped_control(
            scope=body.scope,
            target=body.target,
            disabled=body.disabled,
            actor_sub=actor.sub,
            reason=body.reason,
            is_national_admin=is_national,
            approved_alternative_model=body.approved_alternative_model,
        )
        return {"updated": True, "state": state}
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# Phase 3–7 Enterprise AI Governance, FinOps, Rollout & Watermark APIs
# ---------------------------------------------------------------------------
class PromoteRolloutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    model_id: str = Field(..., min_length=1, max_length=128)
    target_stage: Literal["canary_5", "canary_25", "canary_100"]
    deterministic_eval_pass_rate: float = Field(..., ge=0.0, le=1.0)


class RollbackRolloutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    model_id: str = Field(..., min_length=1, max_length=128)
    reason: str = Field(..., min_length=4, max_length=300)


class CreateExportWatermarkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    artifact_label: str = Field(..., min_length=2, max_length=128)
    artifact_content_utf8: str = Field(..., min_length=1, max_length=65536)
    build_id: str = Field(default="build-local", min_length=2, max_length=128)


@app.get("/api/v1/ai/model-cards")
def list_ai_model_cards(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_action(actor, "alerts:read", target_tenant_id=actor.tenant_id)
        authorize_portal_access(
            actor,
            [
                ("soc", None),
                ("forensics", None),
                ("rules", None),
                ("executive", None),
                ("command", None),
            ],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {
        "count": len(ai_model_cards),
        "fallback_disclosure": FALLBACK_DISCLOSURE_TEXT,
        "yara_implemented": False,
        "model_cards": [card.to_dict() for card in ai_model_cards.values()],
    }


@app.get("/api/v1/ai/rollouts")
def list_ai_model_rollouts(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_action(actor, "alerts:read", target_tenant_id=actor.tenant_id)
        authorize_portal_access(
            actor,
            [
                ("soc", None),
                ("forensics", None),
                ("rules", None),
                ("executive", None),
                ("command", None),
            ],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {
        "count": len(ai_model_rollouts),
        "rollouts": [r.to_dict() for r in ai_model_rollouts.values()],
    }


@app.post("/api/v1/ai/rollouts/promote")
def promote_ai_model_rollout(
    body: PromoteRolloutRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Model rollout promotion requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(actor, [("command", None), ("executive", "platform_admin")])
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    rollout = ai_model_rollouts.get(body.model_id)
    if rollout is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Model rollout not found.")
    try:
        rollout.promote(
            target_stage=body.target_stage,
            approver_sub=actor.sub,
            deterministic_eval_pass_rate=body.deterministic_eval_pass_rate,
        )
        return {"updated": True, "rollout": rollout.to_dict()}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/v1/ai/rollouts/rollback")
def rollback_ai_model_rollout(
    body: RollbackRolloutRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    if actor.role not in ("platform_superadmin", "soc_lead") or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Model rollout rollback requires MFA-verified platform_superadmin or soc_lead.",
        )
    try:
        authorize_portal_access(
            actor,
            [("command", None), ("soc", None), ("rules", None), ("executive", "platform_admin")],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    rollout = ai_model_rollouts.get(body.model_id)
    if rollout is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Model rollout not found.")
    rollout.rollback(reason=body.reason, actor_sub=actor.sub)
    return {"updated": True, "rollout": rollout.to_dict()}


@app.get("/api/v1/ai/audit/chain")
def get_ai_inference_audit_chain(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        authorize_portal_access(
            actor,
            [("forensics", "audit"), ("executive", "compliance"), ("command", None)],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    entries = ai_audit_log.list_for_tenant(tenant_id)
    return {
        "tenant_id": tenant_id,
        "count": len(entries),
        "chain_valid": ai_audit_log.verify_tenant_chain(tenant_id),
        "merkle_root": ai_audit_log.merkle_root_for_tenant(tenant_id),
        "entries": entries,
    }


@app.get("/api/v1/ai/finops/summary")
def get_ai_finops_summary(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        authorize_portal_access(
            actor,
            [("command", None), ("executive", None)],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return ai_metering.summarize_tenant(tenant_id)


@app.get("/api/v1/ai/reliability/metrics")
def get_ai_reliability_metrics(
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=actor.tenant_id)
        authorize_portal_access(
            actor,
            [("command", None), ("executive", None)],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {
        "service": settings.service_name,
        "metrics": ai_backpressure.metrics_snapshot(),
    }


@app.post("/api/v1/ai/cache/invalidate")
def invalidate_tenant_ai_cache(
    tenant_id: str = Query(...),
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    try:
        authorize_action(actor, "rules:manage", target_tenant_id=tenant_id)
        authorize_portal_access(
            actor,
            [("rules", None), ("soc", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    deleted = ai_cache.invalidate_tenant(tenant_id)
    return {"tenant_id": tenant_id, "invalidated_entries": deleted}


@app.post("/api/v1/exports/watermark")
def create_tenant_export_watermark(
    body: CreateExportWatermarkRequest,
    actor: ActorPrincipal = Depends(require_authenticated_actor),
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        authorize_portal_access(
            actor,
            [("forensics", None), ("executive", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    signing_key = settings.export_watermark_key or os.environ.get("GOVSHIELD_EXPORT_WATERMARK_KEY")
    if not signing_key or len(signing_key) < 16:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Dedicated export watermark signing key (GOVSHIELD_EXPORT_WATERMARK_KEY) is not configured.",
        )
    manifest = create_export_watermark_manifest(
        raw_artifact_bytes=body.artifact_content_utf8.encode("utf-8"),
        tenant_id=tenant_id,
        build_id=body.build_id,
        product_version=settings.version,
        artifact_label=body.artifact_label,
        signing_key_id=settings.export_watermark_kid,
        hmac_signing_key=signing_key,
    )
    return {"manifest": manifest.to_dict()}


