from __future__ import annotations

import re
from datetime import datetime
from typing import Any

EVENT_SCHEMA_VERSION = "0.1.0"
UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)
AGENT_ID_RE = re.compile(r"^[a-zA-Z0-9._-]{4,128}$")

VALID_EVENT_TYPES = frozenset(
    {"process_exec", "file_integrity", "network_conn", "auth_event", "agent_heartbeat"}
)
VALID_SEVERITIES = frozenset({"info", "low", "medium", "high", "critical"})
VALID_HOST_OS = frozenset({"linux", "windows"})
VALID_HOST_ARCH = frozenset({"amd64", "arm64"})


def validate_event_v0(data: Any) -> list[str]:
    """Validate a raw telemetry dict strictly against Event Schema v0 (0.1.0)."""
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["Event payload must be a JSON object."]

    required_keys = {
        "schema_version",
        "event_id",
        "tenant_id",
        "agent_id",
        "host",
        "event_type",
        "severity_hint",
        "occurred_at",
        "payload",
    }
    allowed_keys = required_keys | {"received_at"}

    missing = sorted(required_keys - set(data.keys()))
    if missing:
        errors.append(f"Missing required fields: {', '.join(missing)}")

    extra = sorted(set(data.keys()) - allowed_keys)
    if extra:
        errors.append(f"Unexpected extra fields: {', '.join(extra)}")

    if data.get("schema_version") != EVENT_SCHEMA_VERSION:
        errors.append(f"schema_version must equal '{EVENT_SCHEMA_VERSION}'.")

    for uuid_field in ("event_id", "tenant_id"):
        val = data.get(uuid_field)
        if not isinstance(val, str) or not UUID_RE.match(val):
            errors.append(f"{uuid_field} must be a valid UUID string.")

    agent_id = data.get("agent_id")
    if not isinstance(agent_id, str) or not AGENT_ID_RE.match(agent_id):
        errors.append("agent_id must be 4-128 alphanumeric/._- characters.")

    if data.get("event_type") not in VALID_EVENT_TYPES:
        errors.append("event_type is invalid.")

    if data.get("severity_hint") not in VALID_SEVERITIES:
        errors.append("severity_hint is invalid.")

    occurred_at = data.get("occurred_at")
    if not isinstance(occurred_at, str):
        errors.append("occurred_at must be an ISO-8601 datetime string.")
    else:
        try:
            datetime.fromisoformat(occurred_at.replace("Z", "+00:00"))
        except ValueError:
            errors.append("occurred_at is not a valid ISO-8601 timestamp.")

    host = data.get("host")
    if not isinstance(host, dict):
        errors.append("host must be an object.")
    else:
        if not isinstance(host.get("hostname"), str) or not (1 <= len(host["hostname"]) <= 255):
            errors.append("host.hostname must be 1-255 characters.")
        if host.get("os") not in VALID_HOST_OS:
            errors.append("host.os must be 'linux' or 'windows'.")
        if host.get("arch") not in VALID_HOST_ARCH:
            errors.append("host.arch must be 'amd64' or 'arm64'.")

    payload = data.get("payload")
    if not isinstance(payload, dict) or len(payload) > 64:
        errors.append("payload must be a JSON object with at most 64 properties.")

    return errors


def build_nats_event_subject(tenant_id: str, event_type: str) -> str:
    if not UUID_RE.match(tenant_id):
        raise ValueError("Invalid tenant_id for NATS subject routing.")
    if event_type not in VALID_EVENT_TYPES:
        raise ValueError("Invalid event_type for NATS subject routing.")
    return f"govshield.v0.tenants.{tenant_id}.events.{event_type}"
