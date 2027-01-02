"""Government ITSM / CAB Ticket Validation Webhook (CCR-05 / AUTH-13 & AUTH-16).

Enforces fail-closed ticket format validation and optional signed HTTPS webhook
verification against a Government Change Advisory Board (CAB) or ITSM system
with strict SSRF protection blocking loopback, RFC1918 private, and link-local
cloud metadata endpoints.
"""
from __future__ import annotations

import hashlib
import hmac
import ipaddress
import json
import os
import re
import socket
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable
from urllib.parse import urlparse


TICKET_REF_RE = re.compile(r"^(INC|CHG|CAB|CRQ|GOV|EMERG|JIRA)-[A-Za-z0-9._-]{3,48}$", re.IGNORECASE)
ALLOWED_ITSM_STATUSES = frozenset({"APPROVED", "ACTIVE", "OPEN", "IN_PROGRESS", "SCHEDULED"})


class ItsmValidationError(ValueError):
    """Raised when an ITSM/CAB ticket fails format, SSRF, signature, or webhook validation."""


@dataclass(frozen=True)
class ItsmValidationResult:
    ticket_ref: str
    workflow_type: str
    verified_via: str  # "format_only" | "webhook"
    status: str
    checked_at: str


def _is_disallowed_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def validate_itsm_webhook_url(url: str, *, resolve_dns: bool = True) -> str:
    """Validate that the configured ITSM webhook URL is HTTPS and free of SSRF targets."""
    cleaned = (url or "").strip()
    if not cleaned:
        raise ItsmValidationError("ITSM webhook URL is empty.")

    parsed = urlparse(cleaned)
    if parsed.scheme.lower() != "https":
        raise ItsmValidationError("ITSM webhook URL must use HTTPS.")
    if parsed.username or parsed.password:
        raise ItsmValidationError("ITSM webhook URL must not embed credentials.")
    hostname = (parsed.hostname or "").strip().lower()
    if not hostname:
        raise ItsmValidationError("ITSM webhook URL must include a valid hostname.")
    if hostname in {"localhost", "localhost.localdomain", "metadata.google.internal"} or hostname.endswith(".local"):
        raise ItsmValidationError(f"ITSM webhook hostname '{hostname}' is blocked by SSRF policy.")

    # Direct IP literal check
    ip_literal: ipaddress.IPv4Address | ipaddress.IPv6Address | None = None
    try:
        ip_literal = ipaddress.ip_address(hostname)
    except ValueError:
        ip_literal = None
    if ip_literal is not None:
        if _is_disallowed_ip(ip_literal):
            raise ItsmValidationError(f"ITSM webhook IP '{hostname}' is blocked by SSRF policy.")
        return cleaned

    # Optional DNS resolution check to prevent DNS rebinding to internal IPs
    if resolve_dns:
        try:
            infos = socket.getaddrinfo(hostname, parsed.port or 443, type=socket.SOCK_STREAM)
        except socket.gaierror as exc:
            raise ItsmValidationError(f"Unable to resolve ITSM webhook hostname '{hostname}'.") from exc
        for info in infos:
            addr_str = info[4][0]
            try:
                resolved_ip = ipaddress.ip_address(addr_str)
            except ValueError:
                continue
            if _is_disallowed_ip(resolved_ip):
                raise ItsmValidationError(
                    f"ITSM webhook hostname '{hostname}' resolved to disallowed internal IP '{addr_str}'."
                )

    return cleaned


def compute_itsm_signature(secret: str, payload_bytes: bytes) -> str:
    digest = hmac.new(secret.encode("utf-8"), payload_bytes, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def _default_https_transport(
    url: str,
    payload_bytes: bytes,
    headers: dict[str, str],
    timeout_seconds: float,
) -> tuple[int, dict[str, Any]]:
    req = urllib.request.Request(url=url, data=payload_bytes, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout_seconds) as resp:  # noqa: S310
            status_code = int(getattr(resp, "status", 200))
            raw = resp.read(65536).decode("utf-8")
            parsed = json.loads(raw) if raw.strip() else {}
            if not isinstance(parsed, dict):
                raise ItsmValidationError("ITSM webhook returned a non-object JSON payload.")
            return status_code, parsed
    except urllib.error.HTTPError as exc:
        raise ItsmValidationError(f"ITSM webhook rejected ticket with HTTP {exc.code}.") from exc
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise ItsmValidationError(f"ITSM webhook validation failed closed: {exc}") from exc


def validate_itsm_ticket(
    *,
    ticket_ref: str | None,
    workflow_type: str,
    actor_sub: str,
    tenant_id: str,
    require_ticket_ref: bool = True,
    webhook_url: str | None = None,
    webhook_secret: str | None = None,
    timeout_seconds: float = 4.0,
    transport: Callable[[str, bytes, dict[str, str], float], tuple[int, dict[str, Any]]] | None = None,
    resolve_dns: bool = True,
) -> ItsmValidationResult | None:
    """Validate a government ITSM/CAB ticket reference (fail-closed when webhook is configured).

    - When `ticket_ref` is absent and `require_ticket_ref=False`, returns `None`.
    - Enforces strict ticket reference format whenever provided or required.
    - When `GOVSHIELD_ITSM_WEBHOOK_URL` (or explicit `webhook_url`) is configured,
      validates the URL against SSRF rules, signs the request with HMAC-SHA256 if a
      secret is configured, and requires `{valid: true, status: <approved>}`.
    - When `GOVSHIELD_ITSM_REQUIRE_WEBHOOK=true` and no URL is configured, fails closed.
    """
    cleaned_ref = (ticket_ref or "").strip()
    if not cleaned_ref:
        if require_ticket_ref:
            raise ItsmValidationError(
                f"A valid Government ITSM/CAB ticket reference is required for workflow '{workflow_type}'."
            )
        return None

    if not TICKET_REF_RE.match(cleaned_ref):
        raise ItsmValidationError(
            f"Ticket reference '{cleaned_ref}' does not match Government ITSM/CAB format (e.g., CHG-2027-001, INC-1042, CAB-0091)."
        )

    configured_url = (
        webhook_url
        if webhook_url is not None
        else os.environ.get("GOVSHIELD_ITSM_WEBHOOK_URL", "")
    ).strip()
    require_webhook = os.environ.get("GOVSHIELD_ITSM_REQUIRE_WEBHOOK", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }

    now_iso = datetime.now(timezone.utc).isoformat()
    if not configured_url:
        if require_webhook:
            raise ItsmValidationError(
                "GOVSHIELD_ITSM_REQUIRE_WEBHOOK is enabled but GOVSHIELD_ITSM_WEBHOOK_URL is not configured (fail-closed)."
            )
        return ItsmValidationResult(
            ticket_ref=cleaned_ref,
            workflow_type=workflow_type,
            verified_via="format_only",
            status="FORMAT_VALIDATED",
            checked_at=now_iso,
        )

    safe_url = validate_itsm_webhook_url(configured_url, resolve_dns=resolve_dns and transport is None)
    configured_secret = (
        webhook_secret
        if webhook_secret is not None
        else os.environ.get("GOVSHIELD_ITSM_WEBHOOK_SECRET", "")
    ).strip()

    payload = {
        "ticket_ref": cleaned_ref,
        "workflow_type": workflow_type,
        "actor_sub": actor_sub,
        "tenant_id": tenant_id,
        "timestamp": now_iso,
    }
    payload_bytes = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    headers: dict[str, str] = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "GovShield-API-ITSM-Validator/1.0",
    }
    if configured_secret:
        headers["X-GovShield-ITSM-Signature"] = compute_itsm_signature(configured_secret, payload_bytes)

    http_call = transport or _default_https_transport
    status_code, body = http_call(safe_url, payload_bytes, headers, timeout_seconds)
    if status_code != 200:
        raise ItsmValidationError(f"ITSM webhook returned non-200 status ({status_code}).")
    if body.get("valid") is not True:
        raise ItsmValidationError(
            f"ITSM ticket '{cleaned_ref}' was rejected by Government ITSM webhook: {body.get('reason') or 'not approved'}."
        )
    ticket_status = str(body.get("status") or "").strip().upper()
    if ticket_status not in ALLOWED_ITSM_STATUSES:
        raise ItsmValidationError(
            f"ITSM ticket '{cleaned_ref}' has disallowed status '{ticket_status or 'UNKNOWN'}'."
        )

    return ItsmValidationResult(
        ticket_ref=cleaned_ref,
        workflow_type=workflow_type,
        verified_via="webhook",
        status=ticket_status,
        checked_at=now_iso,
    )
