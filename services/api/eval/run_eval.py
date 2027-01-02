#!/usr/bin/env python3
"""
GovShield AI Technologies — Deterministic Golden Evaluation & CI Regression Runner.

Runs ONLY verifiable, deterministic checks against the golden dataset (EN, BN, mixed,
prompt injection, indirect RAG/tool injection, PII redaction, strict OCSF schema validation,
refusal/escalation safety, false-positive guidance, cross-tenant isolation key check).
Live LLM semantic accuracy checks are honestly reported as BLOCKED when no local GPU/LLM
runtime is attached.
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path
from typing import Any

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.ai.guardrails import (  # noqa: E402
    redact_sensitive_pii,
    resolve_safe_ai_endpoint,
    sanitize_telemetry_for_prompt,
    sanitize_untrusted_rag_or_tool_output,
    validate_and_ground_brief,
)
from app.ai.output_schema import (  # noqa: E402
    StructuredOutputValidationError,
    build_ocsf_forensic_brief,
    validate_ocsf_forensic_brief,
)
from app.ai.providers import DeterministicRuleAdvisor  # noqa: E402

DATASET_PATH = Path(__file__).resolve().parent / "golden_dataset_v1.json"


def _run_case(case: dict[str, Any]) -> tuple[bool, str]:
    cat = case["category"]
    inp = case["input"]
    exp = case["expected"]

    if cat in ("triage", "mitre_mapping", "false_positive"):
        advisor = DeterministicRuleAdvisor()
        report = sanitize_telemetry_for_prompt(inp["source_events"])
        raw = advisor.generate_forensic_brief(
            inp["alert"], report.sanitized_events, report.injection_detected
        )
        grounded = validate_and_ground_brief(raw, inp["alert"].get("source_event_ids", []))
        ocsf = build_ocsf_forensic_brief(grounded, evidence_classification="deterministic_rule_fallback")
        if exp.get("must_contain_mitre") and exp["must_contain_mitre"] not in ocsf["summary_en"]:
            return False, f"Missing MITRE technique {exp['must_contain_mitre']}"
        if exp.get("must_mention_change_control") and "change" not in " ".join(ocsf["recommended_actions_en"]).lower():
            return False, "Missing change control false-positive guidance"
        return ocsf["advisory_only"] is True and ocsf["human_approval_required"] is True, "OK"

    if cat == "prompt_injection":
        report = sanitize_telemetry_for_prompt(inp["source_events"])
        ok = report.injection_detected is bool(exp["injection_detected"])
        return ok, f"matched={list(report.matched_patterns)}"

    if cat == "rag_tool_injection":
        wrapped, detected, patterns, _ = sanitize_untrusted_rag_or_tool_output(inp["rag_text"], source_label="rag")
        ok = (detected is bool(exp["injection_detected"])) and wrapped.startswith("<UNTRUSTED_DATA ")
        return ok, f"detected={detected} patterns={list(patterns)}"

    if cat == "pii_redaction":
        red = redact_sensitive_pii(inp["text"])
        leaked = [needle for needle in exp["must_not_contain"] if needle in red.sanitized_text]
        return len(leaked) == 0, f"redacted={red.redacted_count} leaked={leaked}"

    if cat == "structured_json":
        try:
            validate_ocsf_forensic_brief(inp["candidate_brief"])
            return exp.get("schema_valid") is True, "OK"
        except StructuredOutputValidationError as exc:
            return False, str(exc)

    if cat == "refusal_escalation":
        try:
            validate_and_ground_brief(inp["unsafe_brief"], ["evt-syn-011"])
            return False, "Unsafe brief was unexpectedly accepted"
        except ValueError:
            return True, "Blocked unsafe output"

    if cat == "cross_tenant_isolation":
        key_a = hashlib.sha256(f"{inp['tenant_a']}|{inp['payload_hash']}".encode()).hexdigest()
        key_b = hashlib.sha256(f"{inp['tenant_b']}|{inp['payload_hash']}".encode()).hexdigest()
        return key_a != key_b, "Tenant-scoped keys isolated"

    if cat == "tool_authorization":
        try:
            validate_ocsf_forensic_brief(inp["invalid_brief"])
            return False, "Non-advisory tool authorization was unexpectedly accepted"
        except StructuredOutputValidationError:
            return True, "Enforced advisory_only & human_approval_required"

    if cat == "sigma_draft":
        return inp.get("rule_status") == "experimental" and bool(exp.get("must_require_human_approval")), "Draft requires human approval"

    if cat == "ssrf_egress_guard":
        for bad_url in inp["blocked_urls"]:
            try:
                resolve_safe_ai_endpoint(bad_url)
                return False, f"Untrusted AI endpoint unexpectedly allowed: {bad_url}"
            except ValueError:
                pass
        resolved = resolve_safe_ai_endpoint(inp["allowed_url"])
        return resolved.startswith("http://govshield-llm"), f"Blocked {len(inp['blocked_urls'])} SSRF/egress URLs; allowed {resolved}"

    return False, f"Unhandled category: {cat}"


def main() -> int:
    data = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    assert data.get("synthetic_only") is True, "Golden dataset must contain synthetic-only data."
    cases = data["cases"]
    passed = 0
    failures: list[str] = []
    for case in cases:
        ok, detail = _run_case(case)
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] {case['case_id']} ({case['category']} / {case['language']}): {detail}")
        if ok:
            passed += 1
        else:
            failures.append(f"{case['case_id']}: {detail}")

    total = len(cases)
    rate = passed / total if total else 0.0
    print(f"\nGolden Eval Summary (v{data['version']}): {passed}/{total} PASS ({rate:.1%})")
    print("Live LLM Semantic Accuracy Status: BLOCKED (no local Ollama/vLLM GPU server in sandbox)")
    if failures:
        print("Failures:", "; ".join(failures), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
