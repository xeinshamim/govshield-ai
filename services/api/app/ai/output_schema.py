"""
GovShield AI Technologies — Constrained Structured Output Validation (OCSF-Compatible v1).

Validates forensic brief payloads strictly against `forensic_brief_ocsf_v1`:
  - Exact schema version & OCSF Security Finding class_uid = 2004
  - Strict field types, enum membership, list bounds, and max nesting depth
  - Disallows unexpected keys and non-advisory autonomous-execution flags
  - Preserves provenance distinction (verified_fact vs evidence_supported_conclusion vs
    model_hypothesis vs deterministic_rule_fallback)
"""
from __future__ import annotations

from typing import Any

SCHEMA_VERSION = "1.0"
OCSF_SECURITY_FINDING_CLASS_UID = 2004
ALLOWED_CONFIDENCE = frozenset({"low", "medium", "high"})
ALLOWED_EVIDENCE_CLASSES = frozenset(
    {
        "verified_fact",
        "evidence_supported_conclusion",
        "model_hypothesis",
        "deterministic_rule_fallback",
    }
)
REQUIRED_KEYS = frozenset(
    {
        "schema_version",
        "class_uid",
        "summary_bn",
        "summary_en",
        "recommended_actions_bn",
        "recommended_actions_en",
        "cited_event_ids",
        "confidence_level",
        "advisory_only",
        "human_approval_required",
        "evidence_classification",
    }
)


class StructuredOutputValidationError(ValueError):
    """Raised when an AI output violates strict OCSF-compatible structured output rules."""


def build_ocsf_forensic_brief(
    grounded_brief: dict[str, Any],
    *,
    evidence_classification: str = "model_hypothesis",
) -> dict[str, Any]:
    """Wraps a validated grounded brief into canonical `forensic_brief_ocsf_v1` structure."""
    if evidence_classification not in ALLOWED_EVIDENCE_CLASSES:
        raise StructuredOutputValidationError(
            f"Invalid evidence_classification '{evidence_classification}'."
        )
    candidate = {
        "schema_version": SCHEMA_VERSION,
        "class_uid": OCSF_SECURITY_FINDING_CLASS_UID,
        "summary_bn": grounded_brief.get("summary_bn"),
        "summary_en": grounded_brief.get("summary_en"),
        "recommended_actions_bn": grounded_brief.get("recommended_actions_bn"),
        "recommended_actions_en": grounded_brief.get("recommended_actions_en"),
        "cited_event_ids": grounded_brief.get("cited_event_ids"),
        "confidence_level": grounded_brief.get("confidence_level"),
        "advisory_only": True,
        "human_approval_required": True,
        "evidence_classification": evidence_classification,
    }
    return validate_ocsf_forensic_brief(candidate)


def validate_ocsf_forensic_brief(payload: dict[str, Any]) -> dict[str, Any]:
    """Enforces strict runtime validation matching `packages/contracts/schemas/forensic_brief_ocsf_v1.schema.json`."""
    if not isinstance(payload, dict):
        raise StructuredOutputValidationError("Structured output must be a JSON object.")

    keys = set(payload.keys())
    missing = REQUIRED_KEYS - keys
    extra = keys - REQUIRED_KEYS
    if missing:
        raise StructuredOutputValidationError(f"Missing required schema keys: {sorted(missing)}")
    if extra:
        raise StructuredOutputValidationError(f"Unexpected schema keys disallowed: {sorted(extra)}")

    if payload["schema_version"] != SCHEMA_VERSION:
        raise StructuredOutputValidationError("schema_version must equal '1.0'.")
    if payload["class_uid"] != OCSF_SECURITY_FINDING_CLASS_UID or isinstance(payload["class_uid"], bool):
        raise StructuredOutputValidationError("class_uid must equal OCSF integer 2004.")

    for key in ("summary_bn", "summary_en"):
        val = payload[key]
        if not isinstance(val, str) or not (12 <= len(val.strip()) <= 900):
            raise StructuredOutputValidationError(f"'{key}' must be a string of 12..900 characters.")

    for key in ("recommended_actions_bn", "recommended_actions_en"):
        arr = payload[key]
        if not isinstance(arr, list) or not (1 <= len(arr) <= 5):
            raise StructuredOutputValidationError(f"'{key}' must be an array of 1..5 strings.")
        for item in arr:
            if not isinstance(item, str) or not (4 <= len(item.strip()) <= 280):
                raise StructuredOutputValidationError(f"Items in '{key}' must be strings of 4..280 characters.")

    cited = payload["cited_event_ids"]
    if not isinstance(cited, list) or len(cited) > 20 or not all(
        isinstance(e, str) and 1 <= len(e) <= 128 for e in cited
    ):
        raise StructuredOutputValidationError("cited_event_ids must be an array of <=20 non-empty strings.")

    if payload["confidence_level"] not in ALLOWED_CONFIDENCE:
        raise StructuredOutputValidationError("confidence_level must be 'low', 'medium', or 'high'.")
    if payload["advisory_only"] is not True:
        raise StructuredOutputValidationError("advisory_only must strictly be true.")
    if payload["human_approval_required"] is not True:
        raise StructuredOutputValidationError("human_approval_required must strictly be true.")
    if payload["evidence_classification"] not in ALLOWED_EVIDENCE_CLASSES:
        raise StructuredOutputValidationError("Invalid evidence_classification enum value.")

    return dict(payload)
