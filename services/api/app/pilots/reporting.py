from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

VALID_PILOT_TRACKS = frozenset({"bank_revenue_track", "government_reference_track"})

TRACK_METADATA: dict[str, dict[str, Any]] = {
    "bank_revenue_track": {
        "track_id": "bank_revenue_track",
        "title_bn": "বাণিজ্যিক ব্যাংক রেভিনিউ পাইলট ট্র্যাক (৩০–৬০ দিন)",
        "title_en": "Commercial Bank Revenue Pilot Track (30-60 Day PoC)",
        "recommended_profile": "connected",
        "alignment_frameworks": [
            "Bangladesh Bank ICT Security Guideline (Readiness Mapping)",
            "PCI-DSS v4.0 Logging & FIM Controls (Readiness Mapping)",
            "ISO/IEC 27001 Annex A Operational Monitoring (Readiness Mapping)",
        ],
    },
    "government_reference_track": {
        "track_id": "government_reference_track",
        "title_bn": "সরকারি ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার রেফারেন্স পাইলট ট্র্যাক (এয়ার-গ্যাপড)",
        "title_en": "Government & Critical Infrastructure Reference Pilot Track (Air-Gapped PoC)",
        "recommended_profile": "airgapped",
        "alignment_frameworks": [
            "BGD e-GOV CIRT Incident Reporting Readiness",
            "National Critical Information Infrastructure Sovereign Custody",
            "Zero-Egress Air-Gap Supply-Chain Verification (Cosign + Syft)",
        ],
    },
}


def generate_pilot_executive_report(
    *,
    tenant_id: str,
    track: str,
    deployment_profile: str,
    rules_loaded: int,
    ai_provider: str,
    alerts: list[dict[str, Any]],
    audit_entries: list[dict[str, Any]],
    worm_chain_valid: bool,
) -> dict[str, Any]:
    """
    Computes strictly measured, non-fabricated bilingual KPI and Gate G6 acceptance metrics
    for an authorized 30-60 day customer pilot directly from tenant alerts and WORM audit logs.
    """
    normalized_track = (track or "bank_revenue_track").strip().lower()
    if normalized_track not in VALID_PILOT_TRACKS:
        raise ValueError(
            f"Unsupported pilot track '{track}'. Expected one of: {sorted(VALID_PILOT_TRACKS)}"
        )

    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
    status_counts = {
        "open": 0,
        "triaged": 0,
        "in_progress": 0,
        "resolved": 0,
        "false_positive": 0,
    }

    for alert in alerts:
        sev = str(alert.get("severity", "info")).lower()
        if sev in severity_counts:
            severity_counts[sev] += 1
        st = str(alert.get("status", "open")).lower()
        if st in status_counts:
            status_counts[st] += 1

    total_alerts = len(alerts)
    open_alerts = status_counts["open"]
    handled_alerts = total_alerts - open_alerts
    triage_rate_pct = (
        round((handled_alerts / total_alerts) * 100.0, 2) if total_alerts > 0 else 100.0
    )

    ai_analyses_count = 0
    prompt_injections_neutralized = 0
    triage_actions_count = 0

    for entry in audit_entries:
        action = str(entry.get("action", ""))
        meta = entry.get("metadata") if isinstance(entry.get("metadata"), dict) else {}
        if action == "ai.analysis.generated":
            ai_analyses_count += 1
            if meta.get("prompt_injection_detected") is True:
                prompt_injections_neutralized += 1
        elif action == "alert.triaged":
            triage_actions_count += 1

    open_critical_alerts = sum(
        1
        for a in alerts
        if str(a.get("severity", "")).lower() == "critical"
        and str(a.get("status", "")).lower() == "open"
    )

    gate_g6_checks = [
        {
            "check_id": "worm_integrity",
            "label_bn": "WORM SHA-256 অডিট চেইন অখণ্ডতা",
            "label_en": "WORM SHA-256 Audit Chain Integrity",
            "passed": bool(worm_chain_valid),
        },
        {
            "check_id": "sovereign_rules_active",
            "label_bn": "সোভেরেইন সিগমা ডিটেকশন রুলস সক্রিয় (>= 4)",
            "label_en": "Sovereign Sigma Detection Rules Loaded (>= 4)",
            "passed": rules_loaded >= 4,
        },
        {
            "check_id": "zero_unaddressed_critical",
            "label_bn": "কোনো অ-ট্রায়াজকৃত সংকটজনক অ্যালার্ট নেই",
            "label_en": "Zero Untriaged Critical Alerts Remaining",
            "passed": open_critical_alerts == 0,
        },
        {
            "check_id": "local_ai_guardrails_active",
            "label_bn": "লোকাল এআই ও ডিটারমিনিস্টিক ফলব্যাক সক্রিয়",
            "label_en": "Sovereign Local AI / Deterministic Fallback Active",
            "passed": ai_provider in ("deterministic", "ollama", "vllm"),
        },
    ]

    all_gates_passed = all(c["passed"] for c in gate_g6_checks)
    meta = TRACK_METADATA[normalized_track]

    return {
        "schema_version": "0.1.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "tenant_id": tenant_id,
        "track": meta,
        "deployment_profile": deployment_profile,
        "readiness_tracking_only": True,
        "certification_disclaimer_bn": (
            "দ্রষ্টব্য: এই রিপোর্টটি পাইলট অপারেশনাল প্রস্তুতি এবং পরিমাপকৃত টেলিমেট্রি নির্দেশ করে; "
            "এটি কোনো আনুষ্ঠানিক তৃতীয়-পক্ষ সনদপত্র বা অডিট শংসাপত্র নয়।"
        ),
        "certification_disclaimer_en": (
            "Notice: This report reflects measured pilot telemetry and operational readiness only; "
            "it does not represent a formal third-party compliance certification."
        ),
        "kpis": {
            "rules_loaded": rules_loaded,
            "total_alerts": total_alerts,
            "open_alerts": open_alerts,
            "open_critical_alerts": open_critical_alerts,
            "handled_alerts": handled_alerts,
            "triage_completion_rate_pct": triage_rate_pct,
            "triage_actions_audited": triage_actions_count,
            "ai_analyses_recorded": ai_analyses_count,
            "prompt_injections_neutralized": prompt_injections_neutralized,
            "worm_audit_entries": len(audit_entries),
            "worm_chain_valid": bool(worm_chain_valid),
            "severity_breakdown": severity_counts,
            "status_breakdown": status_counts,
        },
        "gate_g6_readiness": {
            "all_passed": all_gates_passed,
            "checks": gate_g6_checks,
        },
    }
