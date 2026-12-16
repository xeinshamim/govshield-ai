"""
GovShield AI — Sovereign ClickHouse Warm/Cold Telemetry Tier (ADR-009 Phase 2C Part 2).

Offloads high-cardinality archival OCSF EventV0 streams into a columnar
ReplicatedMergeTree store while keeping hot multi-tenant RBAC, alerts,
case dossiers, and WORM hash-chain metadata isolated in PostgreSQL 16 + RLS.
"""
from __future__ import annotations

import ipaddress
import json
import logging
import os
import re
import ssl
import threading
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Protocol

from app.schemas.events import UUID_RE, VALID_EVENT_TYPES

logger = logging.getLogger("govshield.telemetry_tier")

VALID_TELEMETRY_TIER_MODES = frozenset({"postgres_only", "dual_write", "clickhouse_cold"})
DEFAULT_CLICKHOUSE_ALLOWED_HOSTS = frozenset(
    {"127.0.0.1", "localhost", "clickhouse", "govshield-clickhouse"}
)
_SAFE_IDENT_RE = re.compile(r"^[a-zA-Z_][a-zA-Z0-9_]{0,63}$")
_MAX_CLICKHOUSE_RESPONSE_BYTES = 256 * 1024


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req: Any, fp: Any, code: int, msg: str, headers: Any, newurl: str) -> None:
        raise urllib.error.HTTPError(
            req.full_url,
            code,
            f"HTTP {code} redirects are forbidden for sovereign ClickHouse telemetry endpoints",
            headers,
            fp,
        )


def _validate_clickhouse_url(
    endpoint_url: str,
    allowed_hosts: frozenset[str],
    *,
    require_tls: bool,
) -> urllib.parse.ParseResult:
    parsed = urllib.parse.urlparse((endpoint_url or "").strip())
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("ClickHouse URL must use http:// or https://.")
    if require_tls and parsed.scheme != "https":
        raise ValueError("ClickHouse endpoint must use https:// when TLS is required.")
    if parsed.username or parsed.password:
        raise ValueError("ClickHouse URL must not embed credentials; pass auth headers securely.")
    host = (parsed.hostname or "").strip().lower()
    if not host:
        raise ValueError("ClickHouse URL must specify a hostname.")
    if host not in allowed_hosts:
        raise ValueError(
            f"ClickHouse host '{host}' is not in GOVSHIELD_CLICKHOUSE_ALLOWED_HOSTS."
        )
    try:
        ip_obj = ipaddress.ip_address(host)
        if ip_obj.is_link_local or ip_obj.is_multicast:
            raise ValueError(f"Forbidden link-local/multicast ClickHouse host: {host}")
    except ValueError as exc:
        if "Forbidden link-local" in str(exc):
            raise
    return parsed


def event_to_clickhouse_row(tenant_id: str, event: dict[str, Any]) -> dict[str, Any]:
    """Serialize a canonical EventV0 record into govshield_telemetry.events_raw JSONEachRow."""
    if not UUID_RE.match(tenant_id):
        raise ValueError("Invalid tenant_id for ClickHouse serialization.")
    host = event.get("host") if isinstance(event.get("host"), dict) else {}
    payload = event.get("payload") if isinstance(event.get("payload"), dict) else {}
    occurred = str(event.get("occurred_at") or datetime.now(timezone.utc).isoformat())
    return {
        "tenant_id": tenant_id,
        "event_id": str(event["event_id"]),
        "agent_id": str(event["agent_id"]),
        "schema_version": str(event.get("schema_version", "0.1.0")),
        "event_type": str(event["event_type"]),
        "severity_hint": str(event.get("severity_hint", "info")),
        "host_name": str(host.get("hostname", "")),
        "host_os": str(host.get("os", "")),
        "host_arch": str(host.get("arch", "")),
        "occurred_at": occurred.replace("Z", "+00:00"),
        "payload_json": json.dumps(payload, separators=(",", ":"), sort_keys=True),
        "traceparent": str(event.get("traceparent", ""))[:128],
    }


def build_tenant_select_params(
    tenant_id: str,
    *,
    database: str = "govshield_telemetry",
    table: str = "events_raw",
    event_type: str | None = None,
    limit: int = 100,
) -> tuple[str, dict[str, str]]:
    """
    Construct a parameterized ClickHouse HTTP SELECT statement bound strictly to tenant_id.
    Uses ClickHouse native HTTP query parameters ({param:Type}) — never interpolates user input.
    """
    if not UUID_RE.match(tenant_id):
        raise ValueError("tenant_id must be a valid UUID.")
    if not _SAFE_IDENT_RE.match(database) or not _SAFE_IDENT_RE.match(table):
        raise ValueError("Invalid ClickHouse database or table identifier.")
    if event_type is not None and event_type not in VALID_EVENT_TYPES:
        raise ValueError("Invalid event_type filter for ClickHouse query.")

    safe_limit = max(1, min(int(limit), 1000))
    clauses = ["tenant_id = {tenant_id:UUID}"]
    params: dict[str, str] = {
        "param_tenant_id": tenant_id,
        "param_limit": str(safe_limit),
        "SQL_govshield_tenant_id": tenant_id,
    }
    if event_type is not None:
        clauses.append("event_type = {event_type:String}")
        params["param_event_type"] = event_type

    sql = (
        f"SELECT event_id, tenant_id, agent_id, event_type, severity_hint, "
        f"host_name, host_os, occurred_at, payload_json "
        f"FROM {database}.{table} "
        f"WHERE {' AND '.join(clauses)} "
        f"ORDER BY occurred_at DESC "
        f"LIMIT {{limit:UInt32}} "
        f"FORMAT JSONEachRow"
    )
    return sql, params


class TelemetryColdTierSink(Protocol):
    @property
    def mode(self) -> str: ...

    def write_events_batch(self, tenant_id: str, events: list[dict[str, Any]]) -> int: ...

    def ping(self) -> bool | None: ...

    def metrics_snapshot(self) -> dict[str, int]: ...


class NoopTelemetryColdTier:
    mode = "postgres_only"

    def write_events_batch(self, tenant_id: str, events: list[dict[str, Any]]) -> int:
        return 0

    def ping(self) -> bool | None:
        return None

    def metrics_snapshot(self) -> dict[str, int]:
        return {"written_total": 0, "errors_total": 0}


class InMemoryClickHouseSink:
    """Deterministic tenant-isolated ClickHouse cold-tier double for integration tests."""

    def __init__(self, mode: str = "dual_write") -> None:
        if mode not in VALID_TELEMETRY_TIER_MODES:
            raise ValueError(f"Unsupported telemetry tier mode: {mode}")
        self.mode = mode
        self._lock = threading.Lock()
        self._rows: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)
        self._written_total = 0
        self._errors_total = 0

    def write_events_batch(self, tenant_id: str, events: list[dict[str, Any]]) -> int:
        if not events:
            return 0
        serialized = [event_to_clickhouse_row(tenant_id, ev) for ev in events]
        with self._lock:
            bucket = self._rows[tenant_id]
            for row in serialized:
                bucket[row["event_id"]] = row
            self._written_total += len(serialized)
        return len(serialized)

    def query_tenant_rows(self, tenant_id: str, event_type: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
        build_tenant_select_params(tenant_id, event_type=event_type, limit=limit)
        with self._lock:
            rows = list(self._rows[tenant_id].values())
        if event_type is not None:
            rows = [r for r in rows if r["event_type"] == event_type]
        rows.sort(key=lambda r: r["occurred_at"], reverse=True)
        return rows[: max(1, min(int(limit), 1000))]

    def ping(self) -> bool | None:
        return True

    def metrics_snapshot(self) -> dict[str, int]:
        with self._lock:
            return {
                "written_total": self._written_total,
                "errors_total": self._errors_total,
            }


class ClickHouseHttpTelemetrySink:
    """SSRF-guarded ClickHouse HTTP JSONEachRow archival sink with strict TLS verification."""

    def __init__(
        self,
        endpoint_url: str,
        *,
        mode: str = "dual_write",
        database: str = "govshield_telemetry",
        table: str = "events_raw",
        allowed_hosts: frozenset[str] = DEFAULT_CLICKHOUSE_ALLOWED_HOSTS,
        require_tls: bool = True,
        timeout_seconds: float = 5.0,
        username: str | None = None,
        password: str | None = None,
        ca_file: str | None = None,
    ) -> None:
        if mode not in VALID_TELEMETRY_TIER_MODES or mode == "postgres_only":
            raise ValueError("ClickHouseHttpTelemetrySink requires dual_write or clickhouse_cold mode.")
        if not _SAFE_IDENT_RE.match(database) or not _SAFE_IDENT_RE.match(table):
            raise ValueError("Invalid ClickHouse database or table identifier.")

        _validate_clickhouse_url(endpoint_url, allowed_hosts, require_tls=require_tls)
        self.mode = mode
        self._base_url = endpoint_url.rstrip("/")
        self._database = database
        self._table = table
        self._timeout_seconds = max(1.0, min(float(timeout_seconds), 30.0))
        self._username = username
        self._password = password
        self._ssl_ctx = ssl.create_default_context(cafile=ca_file) if ca_file else ssl.create_default_context()
        self._opener = urllib.request.build_opener(
            _NoRedirectHandler(),
            urllib.request.HTTPSHandler(context=self._ssl_ctx),
        )
        self._lock = threading.Lock()
        self._written_total = 0
        self._errors_total = 0

    def _build_headers(self) -> dict[str, str]:
        headers = {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Accept": "application/json",
        }
        if self._username:
            headers["X-ClickHouse-User"] = self._username
        if self._password:
            headers["X-ClickHouse-Key"] = self._password
        return headers

    def write_events_batch(self, tenant_id: str, events: list[dict[str, Any]]) -> int:
        if not events:
            return 0
        ndjson_lines = [
            json.dumps(event_to_clickhouse_row(tenant_id, ev), separators=(",", ":"))
            for ev in events
        ]
        body = ("\n".join(ndjson_lines) + "\n").encode("utf-8")
        query = urllib.parse.urlencode(
            {"query": f"INSERT INTO {self._database}.{self._table} FORMAT JSONEachRow"}
        )
        req = urllib.request.Request(
            f"{self._base_url}/?{query}",
            data=body,
            headers=self._build_headers(),
            method="POST",
        )
        try:
            with self._opener.open(req, timeout=self._timeout_seconds) as resp:
                _ = resp.read(_MAX_CLICKHOUSE_RESPONSE_BYTES)
                if resp.status < 200 or resp.status >= 300:
                    raise RuntimeError(f"ClickHouse returned unexpected HTTP {resp.status}")
        except Exception:
            with self._lock:
                self._errors_total += 1
            raise

        with self._lock:
            self._written_total += len(events)
        return len(events)

    def ping(self) -> bool | None:
        query = urllib.parse.urlencode({"query": "SELECT 1"})
        req = urllib.request.Request(
            f"{self._base_url}/?{query}",
            headers=self._build_headers(),
            method="GET",
        )
        try:
            with self._opener.open(req, timeout=self._timeout_seconds) as resp:
                payload = resp.read(256).decode("utf-8", errors="ignore").strip()
                return resp.status == 200 and payload.startswith("1")
        except Exception:
            return False

    def metrics_snapshot(self) -> dict[str, int]:
        with self._lock:
            return {
                "written_total": self._written_total,
                "errors_total": self._errors_total,
            }


def build_telemetry_cold_tier_sink(env: dict[str, str] | None = None) -> TelemetryColdTierSink:
    source = env if env is not None else os.environ
    mode = source.get("GOVSHIELD_TELEMETRY_TIER_MODE", "postgres_only").strip().lower()
    if mode not in VALID_TELEMETRY_TIER_MODES:
        raise ValueError(
            f"Unsupported GOVSHIELD_TELEMETRY_TIER_MODE '{mode}'. Expected one of: postgres_only, dual_write, clickhouse_cold."
        )
    if mode == "postgres_only":
        return NoopTelemetryColdTier()

    endpoint = source.get("GOVSHIELD_CLICKHOUSE_URL", "").strip()
    if not endpoint:
        raise ValueError(
            "GOVSHIELD_CLICKHOUSE_URL is required when GOVSHIELD_TELEMETRY_TIER_MODE is not postgres_only."
        )

    profile = source.get("GOVSHIELD_DEPLOYMENT_PROFILE", "connected").strip().lower()
    raw_hosts = source.get("GOVSHIELD_CLICKHOUSE_ALLOWED_HOSTS", "")
    allowed_hosts = (
        frozenset(h.strip().lower() for h in raw_hosts.split(",") if h.strip())
        if raw_hosts.strip()
        else DEFAULT_CLICKHOUSE_ALLOWED_HOSTS
    )
    require_tls = profile == "airgapped" or source.get("GOVSHIELD_CLICKHOUSE_REQUIRE_TLS", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }
    return ClickHouseHttpTelemetrySink(
        endpoint_url=endpoint,
        mode=mode,
        database=source.get("GOVSHIELD_CLICKHOUSE_DATABASE", "govshield_telemetry").strip() or "govshield_telemetry",
        table=source.get("GOVSHIELD_CLICKHOUSE_TABLE", "events_raw").strip() or "events_raw",
        allowed_hosts=allowed_hosts,
        require_tls=require_tls,
        timeout_seconds=float(source.get("GOVSHIELD_CLICKHOUSE_TIMEOUT_SECONDS", "5.0") or "5.0"),
        username=source.get("GOVSHIELD_CLICKHOUSE_USER") or None,
        password=source.get("GOVSHIELD_CLICKHOUSE_PASSWORD") or None,
        ca_file=source.get("GOVSHIELD_CLICKHOUSE_CA_FILE") or None,
    )
