from __future__ import annotations

import hmac
import os
from datetime import datetime, timezone
from typing import Any, Callable

from fastapi import HTTPException, Response, status
from fastapi.responses import JSONResponse, PlainTextResponse

from app.core.config import PlatformSettings
from app.core.security import ActorPrincipal


def handle_health(
    *,
    settings: PlatformSettings,
    rules_loaded: int,
    telemetry_tier_mode: str,
) -> dict[str, Any]:
    return {
        "status": "ok",
        "service": settings.service_name,
        "version": settings.version,
        "deployment_profile": settings.deployment_profile,
        "region": settings.region,
        "rules_loaded": rules_loaded,
        "ai_provider": settings.ai_provider,
        "ai_model": (
            settings.ai_model
            if settings.ai_provider != "deterministic"
            else "govshield-rule-playbook-v1"
        ),
        "telemetry_tier_mode": telemetry_tier_mode,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


def handle_readiness(
    *,
    settings: PlatformSettings,
    db_ok: bool,
    redis_status: bool | None,
    cold_tier_status: bool | None,
    nats_consumer_enabled: bool,
    nats_ok: bool,
) -> JSONResponse:
    checks = {
        "database": "ok" if db_ok else "unreachable",
        "redis": "not_configured" if redis_status is None else ("ok" if redis_status else "degraded"),
        "cold_tier": (
            "disabled" if cold_tier_status is None else ("ok" if cold_tier_status else "degraded")
        ),
        "nats_consumer": (
            "disabled" if not nats_consumer_enabled else ("ok" if nats_ok else "disconnected")
        ),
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


def handle_prometheus_metrics(
    *,
    authorization: str | None,
    require_authenticated_actor_fn: Callable[[str | None], ActorPrincipal],
    api_request_count: int,
    api_error_count: int,
    rules_loaded: int,
    nats_consumer: Any,
    cold_tier_metrics: dict[str, int],
) -> Response:
    scrape_token = os.environ.get("GOVSHIELD_METRICS_SCRAPE_TOKEN", "").strip()
    authorized = False
    if scrape_token and authorization and authorization.startswith("Bearer "):
        provided = authorization.removeprefix("Bearer ").strip()
        if hmac.compare_digest(provided, scrape_token):
            authorized = True

    if not authorized:
        actor = require_authenticated_actor_fn(authorization)
        if actor.role != "platform_superadmin" or not actor.mfa_verified:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Metrics endpoint requires valid scrape token or MFA-verified platform_superadmin.",
            )

    cm = nats_consumer.metrics if nats_consumer is not None else None
    lines = [
        "# HELP govshield_api_requests_total Total HTTP requests handled by GovShield Core API",
        "# TYPE govshield_api_requests_total counter",
        f"govshield_api_requests_total {api_request_count}",
        "# HELP govshield_api_errors_5xx_total Total 5xx responses emitted by GovShield Core API",
        "# TYPE govshield_api_errors_5xx_total counter",
        f"govshield_api_errors_5xx_total {api_error_count}",
        "# HELP govshield_api_rules_loaded Number of loaded Sigma detection rules",
        "# TYPE govshield_api_rules_loaded gauge",
        f"govshield_api_rules_loaded {rules_loaded}",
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
        f"govshield_telemetry_cold_tier_written_total {cold_tier_metrics['written_total']}",
        "# HELP govshield_telemetry_cold_tier_errors_total Total ClickHouse cold-tier archival errors",
        "# TYPE govshield_telemetry_cold_tier_errors_total counter",
        f"govshield_telemetry_cold_tier_errors_total {cold_tier_metrics['errors_total']}",
    ]
    return PlainTextResponse(
        content="\n".join(lines) + "\n",
        media_type="text/plain; version=0.0.4; charset=utf-8",
    )
