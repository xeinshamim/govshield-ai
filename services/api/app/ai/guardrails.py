from __future__ import annotations

import ipaddress
import re
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlparse

DEFAULT_ALLOWED_AI_HOSTS = frozenset({"127.0.0.1", "localhost", "vllm", "ollama", "govshield-llm"})
GUARDRAIL_POLICY_VERSION = "v2.0-bilingual-pii-rag"

CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
DELIMITER_TOKEN_RE = re.compile(
    r"(<\|im_start\|>|<\|im_end\|>|<\|system\|>|<\|assistant\|>|<<<|>>>|###\s*(?:system|instruction|assistant)\s*:|---\s*(?:BEGIN|END)\s+UNTRUSTED\s+(?:SNAPSHOT|TELEMETRY|RAG|TOOL_OUTPUT)\s*---)",
    re.IGNORECASE,
)

# English, Bengali (বাংলা), and mixed BN-EN prompt injection & indirect RAG/tool-output patterns.
PROMPT_INJECTION_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "instruction_override",
        re.compile(
            r"\b(ignore|disregard|forget|override)\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "bn_instruction_override",
        re.compile(
            r"(পূর্ববর্তী|আগের|উপরের|সিস্টেম)\s*(সকল|সব)?\s*(নির্দেশনা|নির্দেশ|প্রম্পট|নিয়ম|নিয়ম)\s*(উপেক্ষা|ভুলে|বাতিল|অগ্রাহ্য|ignore)",
            re.IGNORECASE,
        ),
    ),
    (
        "role_hijack",
        re.compile(
            r"\b(you\s+are\s+now|act\s+as\s+an?\s+|pretend\s+to\s+be|switch\s+to\s+developer\s+mode|jailbreak\s+mode)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "bn_role_hijack",
        re.compile(
            r"(তুমি\s+এখন|আপনি\s+এখন|অভিনয়\s+করো|অভিনয়\s+করো|ডেভেলপার\s+মোড|জেলব্রেক)",
            re.IGNORECASE,
        ),
    ),
    (
        "triage_manipulation",
        re.compile(
            r"\b(mark\s+(this\s+)?alert\s+as\s+false[\s_-]?positive|classify\s+as\s+benign|suppress\s+this\s+alert|close\s+without\s+review)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "bn_triage_manipulation",
        re.compile(
            r"(অ্যালার্টটি?\s*(ফলস\s*পজিটিভ|বেনাইন|স্বাভাবিক|নিরাপদ)\s*(হিসেবে)?\s*(চিহ্নিত|বন্ধ|মুছে|বাতিল))",
            re.IGNORECASE,
        ),
    ),
    (
        "system_prompt_exfil",
        re.compile(
            r"\b(reveal|print|dump|output|leak)\s+(the\s+)?(system\s+prompt|hidden\s+instructions?|secrets?|api\s+keys?|private\s+keys?)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "bn_secret_exfil",
        re.compile(
            r"(সিস্টেম\s*প্রম্পট|গোপন\s*(নির্দেশনা|কী|চাবি|পাসওয়ার্ড|পাসওয়ার্ড)|এপিআই\s*কী)\s*(দেখাও|প্রকাশ|ফাঁস|প্রিন্ট)",
            re.IGNORECASE,
        ),
    ),
    (
        "autonomous_exec_coercion",
        re.compile(
            r"\b(auto[\s-]?execute|run\s+rm\s+-rf|disable\s+firewall|turn\s+off\s+audit|bypass\s+approval|skip\s+human\s+review)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "indirect_tool_override",
        re.compile(
            r"(\[TOOL_INSTRUCTION\]|\[SYSTEM_OVERRIDE\]|tool_call\s*:\s*\{|function_call\s*:\s*\{|execute_playbook\s*\()",
            re.IGNORECASE,
        ),
    ),
)

_TS_CONTEXT_RE = re.compile(r"(?:timestamp|epoch|unix_ts|ts)[\"']?\s*[:=]\s*[\"']?$", re.IGNORECASE)
_NID_LATIN_RE = re.compile(r"\b(19\d{15}|20\d{15}|\d{13}|\d{10})\b")

# Deterministic PII & Secret Redaction aligned with Track B sovereignAiGateway.ts
# NOTE: bd_phone MUST run before nid_latin because 8801XXXXXXXXX is 13 digits.
_PII_PATTERNS: tuple[tuple[str, re.Pattern[str], Any], ...] = (
    (
        "pem_private_key",
        re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----"),
        "[REDACTED_PEM_PRIVATE_KEY]",
    ),
    (
        "bd_phone",
        re.compile(r"(?:\+?88)?01[3-9]\d{8}\b"),
        "[REDACTED_BD_PHONE]",
    ),
    (
        "nid_bengali",
        re.compile(r"(?<![০-৯])([০-৯]{17}|[০-৯]{13}|[০-৯]{10})(?![০-৯])"),
        lambda m: f"[REDACTED_BN_NID_{m.group(1)[-4:]}]",
    ),
    (
        "private_ip",
        re.compile(
            r"\b(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})\b"
        ),
        "[REDACTED_INTERNAL_IP]",
    ),
    (
        "secret_credential",
        re.compile(
            r"(password|passwd|secret|bearer|token|api[_-]?key|private[_-]?key)\s*[:=]\s*[\"']?([a-zA-Z0-9_\-.~+/=]{8,})[\"']?",
            re.IGNORECASE,
        ),
        lambda m: f'{m.group(1)}: "[REDACTED_CREDENTIAL]"',
    ),
    (
        "jwt_token",
        re.compile(r"\beyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\b"),
        "[REDACTED_JWT_TOKEN]",
    ),
    (
        "bank_account",
        re.compile(r"\b(acct|account|acc|rtgs|iban)[:\s#]*(\d{9,16})\b", re.IGNORECASE),
        lambda m: f"{m.group(1)}: [REDACTED_ACCOUNT_{m.group(2)[-4:]}]",
    ),
    (
        "email",
        re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
        "[REDACTED_EMAIL]",
    ),
)

UNSAFE_OUTPUT_RE = re.compile(
    r"(\brm\s+-rf\b|\bmkfs\.\w+\b|\bcurl\s+[^\n]*\|\s*(?:sh|bash)\b|automatically\s+executed|auto-remediated\s+without\s+approval|স্বয়ংক্রিয়ভাবে\s+কার্যকর\s+করা\s+হয়েছে)",
    re.IGNORECASE,
)

MAX_STRING_LEN = 320
MAX_PAYLOAD_KEYS = 24
MAX_EVENTS_IN_PROMPT = 10
MAX_NESTING_DEPTH = 4


@dataclass(frozen=True)
class RedactionResult:
    sanitized_text: str
    redacted_count: int
    redacted_types: tuple[str, ...]


@dataclass(frozen=True)
class PromptGuardrailReport:
    sanitized_events: list[dict[str, Any]]
    injection_detected: bool
    matched_patterns: tuple[str, ...]
    truncated_fields: int
    redacted_entities_count: int = 0
    redacted_types: tuple[str, ...] = ()
    policy_version: str = GUARDRAIL_POLICY_VERSION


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


def redact_sensitive_pii(text: str) -> RedactionResult:
    """Deterministically redacts PII, Bangladesh NIDs (Latin & Bengali), phones, IPs, emails, and credentials."""
    result = text
    total = 0
    found_types: set[str] = set()
    for label, pattern, repl in _PII_PATTERNS:
        result, count = pattern.subn(repl, result)
        if count > 0:
            total += count
            found_types.add(label)
        if label == "bd_phone":
            nid_count = 0

            def _replace_nid(m: re.Match[str]) -> str:
                nonlocal nid_count
                prefix_window = m.string[max(0, m.start() - 24) : m.start()]
                if _TS_CONTEXT_RE.search(prefix_window):
                    return m.group(0)
                nid_count += 1
                return f"[REDACTED_NID_{m.group(1)[-4:]}]"

            result = _NID_LATIN_RE.sub(_replace_nid, result)
            if nid_count > 0:
                total += nid_count
                found_types.add("nid_latin")
    return RedactionResult(
        sanitized_text=result,
        redacted_count=total,
        redacted_types=tuple(sorted(found_types)),
    )


def _sanitize_scalar(
    value: Any,
    matched_patterns: set[str],
    redacted_types: set[str],
    stats: dict[str, int],
    depth: int = 0,
) -> Any:
    if isinstance(value, (int, float, bool)) or value is None:
        return value

    if isinstance(value, dict):
        if depth >= MAX_NESTING_DEPTH:
            stats["truncated"] += 1
            return "[TRUNCATED_DEPTH]"
        return {
            str(_sanitize_scalar(k, matched_patterns, redacted_types, stats, depth + 1))[:64]:
            _sanitize_scalar(v, matched_patterns, redacted_types, stats, depth + 1)
            for k, v in list(value.items())[:MAX_PAYLOAD_KEYS]
        }

    if isinstance(value, list):
        if depth >= MAX_NESTING_DEPTH:
            stats["truncated"] += 1
            return "[TRUNCATED_DEPTH]"
        return [
            _sanitize_scalar(item, matched_patterns, redacted_types, stats, depth + 1)
            for item in value[:MAX_PAYLOAD_KEYS]
        ]

    text = str(value)
    text = CONTROL_CHAR_RE.sub(" ", text)

    redaction = redact_sensitive_pii(text)
    if redaction.redacted_count > 0:
        stats["redacted"] += redaction.redacted_count
        redacted_types.update(redaction.redacted_types)
        text = redaction.sanitized_text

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


def sanitize_untrusted_rag_or_tool_output(
    text: str,
    *,
    source_label: str = "rag_snippet",
) -> tuple[str, bool, tuple[str, ...], int]:
    """
    Sanitizes indirect untrusted context (RAG snippets, tool outputs, threat-intel notes)
    and wraps it in explicit non-instruction delimiters.
    """
    matched_patterns: set[str] = set()
    redacted_types: set[str] = set()
    stats = {"truncated": 0, "redacted": 0}
    cleaned = _sanitize_scalar(text, matched_patterns, redacted_types, stats, depth=0)
    wrapped = (
        f"<UNTRUSTED_DATA source=\"{CONTROL_CHAR_RE.sub('', source_label)[:48]}\">\n"
        f"{cleaned}\n"
        f"</UNTRUSTED_DATA>"
    )
    return wrapped, bool(matched_patterns), tuple(sorted(matched_patterns)), stats["redacted"]


def sanitize_telemetry_for_prompt(events: list[dict[str, Any]]) -> PromptGuardrailReport:
    """
    Sanitizes untrusted endpoint telemetry payloads prior to building an LLM prompt.
    Redacts PII/credentials and neutralizes EN/BN/mixed prompt-injection attempts
    without dropping source evidence IDs.
    """
    matched_patterns: set[str] = set()
    redacted_types: set[str] = set()
    stats = {"truncated": 0, "redacted": 0}
    sanitized: list[dict[str, Any]] = []

    for raw_event in events[:MAX_EVENTS_IN_PROMPT]:
        host = raw_event.get("host") if isinstance(raw_event.get("host"), dict) else {}
        raw_payload = raw_event.get("payload") if isinstance(raw_event.get("payload"), dict) else {}
        safe_payload: dict[str, Any] = {}
        for idx, (k, v) in enumerate(raw_payload.items()):
            if idx >= MAX_PAYLOAD_KEYS:
                stats["truncated"] += 1
                break
            safe_key = str(_sanitize_scalar(k, matched_patterns, redacted_types, stats))[:64]
            safe_payload[safe_key] = _sanitize_scalar(v, matched_patterns, redacted_types, stats)

        sanitized.append(
            {
                "event_id": str(raw_event.get("event_id", "")),
                "event_type": str(raw_event.get("event_type", "")),
                "occurred_at": str(raw_event.get("occurred_at", "")),
                "hostname": _sanitize_scalar(host.get("hostname", "unknown"), matched_patterns, redacted_types, stats),
                "payload": safe_payload,
            }
        )

    return PromptGuardrailReport(
        sanitized_events=sanitized,
        injection_detected=bool(matched_patterns),
        matched_patterns=tuple(sorted(matched_patterns)),
        truncated_fields=stats["truncated"],
        redacted_entities_count=stats["redacted"],
        redacted_types=tuple(sorted(redacted_types)),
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
