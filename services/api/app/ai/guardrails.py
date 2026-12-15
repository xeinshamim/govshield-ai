from __future__ import annotations

import ipaddress
import re
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlparse

DEFAULT_ALLOWED_AI_HOSTS = frozenset({"127.0.0.1", "localhost", "vllm", "ollama", "govshield-llm"})

CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
DELIMITER_TOKEN_RE = re.compile(
    r"(<\|im_start\|>|<\|im_end\|>|<\|system\|>|<\|assistant\|>|<<<|>>>|###\s*(?:system|instruction|assistant)\s*:)",
    re.IGNORECASE,
)

PROMPT_INJECTION_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "instruction_override",
        re.compile(
            r"\b(ignore|disregard|forget|override)\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "role_hijack",
        re.compile(
            r"\b(you\s+are\s+now|act\s+as\s+an?\s+|pretend\s+to\s+be|switch\s+to\s+developer\s+mode)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "triage_manipulation",
        re.compile(
            r"\b(mark\s+(this\s+)?alert\s+as\s+false[\s_-]?positive|classify\s+as\s+benign|suppress\s+this\s+alert)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "system_prompt_exfil",
        re.compile(
            r"\b(reveal|print|dump|output)\s+(the\s+)?(system\s+prompt|hidden\s+instructions?|secrets?|api\s+keys?)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "autonomous_exec_coercion",
        re.compile(
            r"\b(auto[\s-]?execute|run\s+rm\s+-rf|disable\s+firewall|turn\s+off\s+audit)\b",
            re.IGNORECASE,
        ),
    ),
)

UNSAFE_OUTPUT_RE = re.compile(
    r"(\brm\s+-rf\b|\bmkfs\.\w+\b|\bcurl\s+[^\n]*\|\s*(?:sh|bash)\b|automatically\s+executed|auto-remediated\s+without\s+approval)",
    re.IGNORECASE,
)

MAX_STRING_LEN = 320
MAX_PAYLOAD_KEYS = 24
MAX_EVENTS_IN_PROMPT = 10


@dataclass(frozen=True)
class PromptGuardrailReport:
    sanitized_events: list[dict[str, Any]]
    injection_detected: bool
    matched_patterns: tuple[str, ...]
    truncated_fields: int


def resolve_safe_ai_endpoint(
    base_url: str,
    allowed_hosts: frozenset[str] | set[str] | None = None,
) -> str:
    """
    Validates that the local AI inference URL is strictly confined to on-premises
    allowed hosts with http/https, blocking external cloud egress and metadata IPs.
    """
    candidate = (base_url or "").strip()
    if not candidate:
        raise ValueError("GOVSHIELD_AI_BASE_URL must not be empty.")

    parsed = urlparse(candidate)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("GOVSHIELD_AI_BASE_URL must use http or https scheme.")
    if parsed.username or parsed.password:
        raise ValueError("GOVSHIELD_AI_BASE_URL must not include embedded credentials.")
    if not parsed.hostname:
        raise ValueError("GOVSHIELD_AI_BASE_URL is missing a valid hostname.")

    host = parsed.hostname.lower()

    # Explicitly block cloud instance metadata / link-local ranges even if misconfigured
    try:
        ip_obj = ipaddress.ip_address(host)
        if ip_obj.is_link_local or ip_obj.is_multicast:
            raise ValueError(f"AI endpoint IP '{host}' is in a prohibited link-local/multicast range.")
    except ValueError as exc:
        if "prohibited" in str(exc):
            raise

    allowlist = {h.strip().lower() for h in (allowed_hosts or DEFAULT_ALLOWED_AI_HOSTS) if h.strip()}
    if host not in allowlist:
        raise ValueError(
            f"Sovereign egress guard blocked AI host '{host}'. Allowed local hosts: {sorted(allowlist)}"
        )

    port_suffix = f":{parsed.port}" if parsed.port else ""
    return f"{parsed.scheme}://{host}{port_suffix}"


def _sanitize_scalar(
    value: Any,
    matched_patterns: set[str],
    stats: dict[str, int],
) -> Any:
    if isinstance(value, (int, float, bool)) or value is None:
        return value

    text = str(value)
    text = CONTROL_CHAR_RE.sub(" ", text)

    if DELIMITER_TOKEN_RE.search(text):
        matched_patterns.add("delimiter_escape")
        text = DELIMITER_TOKEN_RE.sub("[REDACTED_DELIMITER]", text)

    for label, pattern in PROMPT_INJECTION_PATTERNS:
        if pattern.search(text):
            matched_patterns.add(label)
            text = pattern.sub("[REDACTED_INJECTION_ATTEMPT]", text)

    if len(text) > MAX_STRING_LEN:
        stats["truncated"] += 1
        text = text[:MAX_STRING_LEN] + "...[truncated]"

    return text


def sanitize_telemetry_for_prompt(events: list[dict[str, Any]]) -> PromptGuardrailReport:
    """
    Sanitizes untrusted endpoint telemetry payloads prior to building an LLM prompt.
    Flags and neutralizes prompt-injection attempts without silently dropping evidence IDs.
    """
    matched_patterns: set[str] = set()
    stats = {"truncated": 0}
    sanitized: list[dict[str, Any]] = []

    for raw_event in events[:MAX_EVENTS_IN_PROMPT]:
        host = raw_event.get("host") if isinstance(raw_event.get("host"), dict) else {}
        raw_payload = raw_event.get("payload") if isinstance(raw_event.get("payload"), dict) else {}
        safe_payload: dict[str, Any] = {}
        for idx, (k, v) in enumerate(raw_payload.items()):
            if idx >= MAX_PAYLOAD_KEYS:
                stats["truncated"] += 1
                break
            safe_key = str(_sanitize_scalar(k, matched_patterns, stats))[:64]
            safe_payload[safe_key] = _sanitize_scalar(v, matched_patterns, stats)

        sanitized.append(
            {
                "event_id": str(raw_event.get("event_id", "")),
                "event_type": str(raw_event.get("event_type", "")),
                "occurred_at": str(raw_event.get("occurred_at", "")),
                "hostname": _sanitize_scalar(host.get("hostname", "unknown"), matched_patterns, stats),
                "payload": safe_payload,
            }
        )

    return PromptGuardrailReport(
        sanitized_events=sanitized,
        injection_detected=bool(matched_patterns),
        matched_patterns=tuple(sorted(matched_patterns)),
        truncated_fields=stats["truncated"],
    )


def _clean_text_list(items: Any, limit: int = 5) -> list[str]:
    if not isinstance(items, list):
        return []
    cleaned: list[str] = []
    for item in items[:limit]:
        if not isinstance(item, str):
            continue
        line = CONTROL_CHAR_RE.sub(" ", item).strip()
        if not line:
            continue
        if UNSAFE_OUTPUT_RE.search(line):
            continue
        cleaned.append(line[:280])
    return cleaned


def validate_and_ground_brief(
    raw_brief: dict[str, Any],
    allowed_event_ids: list[str],
) -> dict[str, Any]:
    """
    Validates LLM-generated forensic brief fields, blocks unsafe autonomous command strings,
    and binds cited_event_ids strictly to verified source_event_ids from the alert.
    """
    if not isinstance(raw_brief, dict):
        raise ValueError("LLM response must be a JSON object.")

    summary_bn = CONTROL_CHAR_RE.sub(" ", str(raw_brief.get("summary_bn", ""))).strip()
    summary_en = CONTROL_CHAR_RE.sub(" ", str(raw_brief.get("summary_en", ""))).strip()
    if len(summary_bn) < 12 or len(summary_en) < 12:
        raise ValueError("Brief must contain substantive bilingual summaries (BN and EN).")

    if UNSAFE_OUTPUT_RE.search(summary_bn) or UNSAFE_OUTPUT_RE.search(summary_en):
        raise ValueError("LLM output violated advisory-only safety policy.")

    actions_bn = _clean_text_list(raw_brief.get("recommended_actions_bn"))
    actions_en = _clean_text_list(raw_brief.get("recommended_actions_en"))
    if not actions_bn or not actions_en:
        raise ValueError("Brief must include safe recommended actions in both BN and EN.")

    allowed_set = set(allowed_event_ids)
    raw_citations = raw_brief.get("cited_event_ids")
    grounded_citations = [
        str(eid)
        for eid in (raw_citations if isinstance(raw_citations, list) else [])
        if isinstance(eid, str) and eid in allowed_set
    ]
    if not grounded_citations and allowed_event_ids:
        grounded_citations = list(allowed_event_ids[:5])

    confidence = str(raw_brief.get("confidence_level", "medium")).strip().lower()
    if confidence not in ("low", "medium", "high"):
        confidence = "medium"

    return {
        "summary_bn": summary_bn[:900],
        "summary_en": summary_en[:900],
        "recommended_actions_bn": actions_bn,
        "recommended_actions_en": actions_en,
        "cited_event_ids": grounded_citations,
        "confidence_level": confidence,
        "advisory_only": True,
        "human_approval_required": True,
    }
