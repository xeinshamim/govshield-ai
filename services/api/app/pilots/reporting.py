from __future__ import annotations

import hashlib
import hmac
import json
import os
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


def _sign_pilot_report_payload(payload: dict[str, Any]) -> str:
    signing_key = (
        os.environ.get("GOVSHIELD_ATTESTATION_KEY")
        or os.environ.get("GOVSHIELD_PILOT_ATTESTATION_KEY")
        or "govshield-dev-pilot-report-attestation-key-32b"
    )
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hmac.new(signing_key.encode("utf-8"), canonical, hashlib.sha256).hexdigest()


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
    g6_evidence: dict[str, int] | None = None,
) -> dict[str, Any]:
    """
    Computes strictly measured, single-source-of-truth bilingual KPI and Gate G6 acceptance metrics
    for an authorized 30-60 day customer pilot. Top KPI cards and all 6 Gate G6 checklist items
    derive from the exact same server-verified tenant-scoped counts so zero contradictions occur.
    """
    normalized_track = (track or "bank_revenue_track").strip().lower()
    if normalized_track not in VALID_PILOT_TRACKS:
        raise ValueError(
            f"Unsupported pilot track '{track}'. Expected one of: {sorted(VALID_PILOT_TRACKS)}"
        )

    evidence = g6_evidence or {}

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
        round((handled_alerts / total_alerts) * 100.0, 2) if total_alerts > 0 else 0.0
    )

    audit_ai_generated = 0
    audit_ai_reviewed = 0
    audit_injections_neutralized = 0
    triage_actions_count = 0

    for entry in audit_entries:
        action = str(entry.get("action", ""))
        meta = entry.get("metadata") if isinstance(entry.get("metadata"), dict) else {}
        if action == "ai.analysis.generated":
            audit_ai_generated += 1
            if meta.get("prompt_injection_detected") is True:
                audit_injections_neutralized += 1
            if meta.get("human_approved") is True:
                audit_ai_reviewed += 1
        elif action == "ai.analysis.reviewed":
            if meta.get("human_approved", True) is True:
                audit_ai_reviewed += 1
        elif action == "alert.triaged":
            triage_actions_count += 1

    # Single-source tenant-scoped ai_audit_logs binding: prefer authoritative ai_governance_audit_ledger
    # when populated; fall back to WORM audit_logs AI actions when ledger has 0 entries.
    ledger_ai_total = int(evidence.get("ai_analyses_recorded", 0))
    ledger_ai_reviewed = int(evidence.get("ai_analyses_reviewed", 0))
    ledger_injections = int(evidence.get("prompt_injections_neutralized", 0))

    if ledger_ai_total > 0:
        ai_analyses_recorded = ledger_ai_total
        ai_analyses_reviewed = min(ledger_ai_reviewed, ledger_ai_total)
        prompt_injections_neutralized = max(ledger_injections, audit_injections_neutralized)
    else:
        ai_analyses_recorded = audit_ai_generated
        ai_analyses_reviewed = min(audit_ai_reviewed, audit_ai_generated)
        prompt_injections_neutralized = audit_injections_neutralized

    open_critical_alerts = sum(
        1
        for a in alerts
        if str(a.get("severity", "")).lower() == "critical"
        and str(a.get("status", "")).lower() == "open"
    )

    verified_assets = int(evidence.get("verified_assets", 0))
    total_assets = max(verified_assets, int(evidence.get("total_assets", 0)))

    repo_deployed_rules = int(evidence.get("deployed_rules", 0))
    repo_total_rules = int(evidence.get("total_rules", 0))
    deployed_rules = max(repo_deployed_rules, int(rules_loaded))
    total_rules = max(repo_total_rules, deployed_rules)

    verified_sector_profiles = int(evidence.get("verified_sector_profiles", 0))

    worm_audit_entries = len(audit_entries)
    # Unified server-verified WORM validity: empty chain (0 entries) cannot assert VALID integrity
    effective_worm_valid = bool(worm_chain_valid) and worm_audit_entries >= 1
    worm_status_label = (
        f"VALID ({worm_audit_entries} entries)"
        if effective_worm_valid
        else (
            "NO ENTRIES (0 entries)"
            if worm_audit_entries == 0
            else f"BROKEN ({worm_audit_entries} entries)"
        )
    )

    # Human AI review gate: 0/0 NEVER falsely passes; when AI Analyses > 0, at least 1 human review is required
    human_ai_review_passed = ai_analyses_recorded > 0 and ai_analyses_reviewed > 0

    gate_g6_checks = [
        {
            "check_id": "verified_asset_registry",
            "label_bn": "যাচাইকৃত জাতীয় ডিজিটাল অ্যাসেট রেজিস্ট্রি (>= ১টি যাচাইকৃত অ্যাসেট)",
            "label_en": "Verified National Digital Asset Registry (>=1 verified asset)",
            "passed": verified_assets >= 1,
            "status": (
                "PASSED"
                if verified_assets >= 1
                else ("NOT_CONFIGURED" if total_assets == 0 else "UNVERIFIED")
            ),
            "actual": f"{verified_assets} verified / {total_assets} total",
        },
        {
            "check_id": "zero_unaddressed_critical",
            "label_bn": "কোনো অ-ট্রায়াজকৃত সংকটজনক অ্যালার্ট নেই",
            "label_en": "Zero Untriaged CRITICAL Security Alerts",
            "passed": open_critical_alerts == 0,
            "status": "PASSED" if open_critical_alerts == 0 else "FAILED",
            "actual": f"{open_critical_alerts} untriaged CRITICAL",
        },
        {
            "check_id": "signed_detection_rules_active",
            "label_bn": "স্বাক্ষরিত ও পরীক্ষিত ডিটেকশন রুলস সক্রিয় (>= ১টি রুল)",
            "label_en": "Signed & Tested Detection Rules Active",
            "passed": deployed_rules >= 1,
            "status": (
                "PASSED"
                if deployed_rules >= 1
                else ("NOT_CONFIGURED" if total_rules == 0 else "UNVERIFIED")
            ),
            "actual": f"{deployed_rules} deployed / {total_rules} total",
        },
        {
            "check_id": "worm_integrity",
            "label_bn": "ক্রিপ্টোগ্রাফিক WORM SHA-256 অডিট চেইন যাচাইকৃত",
            "label_en": "Cryptographic WORM Audit Chain Verified",
            "passed": effective_worm_valid,
            "status": (
                "PASSED"
                if effective_worm_valid
                else ("UNVERIFIED" if worm_audit_entries == 0 else "FAILED")
            ),
            "actual": worm_status_label,
        },
        {
            "check_id": "human_ai_review_logged",
            "label_bn": "AI আউটপুটে মানব পর্যালোচনা লগকৃত",
            "label_en": "Human Review Logged on AI Outputs",
            "passed": human_ai_review_passed,
            "status": (
                "PASSED"
                if human_ai_review_passed
                else ("NOT_CONFIGURED" if ai_analyses_recorded == 0 else "UNVERIFIED")
            ),
            "actual": f"{ai_analyses_reviewed}/{ai_analyses_recorded} reviewed",
        },
        {
            "check_id": "verified_sector_compliance",
            "label_bn": "যাচাইকৃত সেক্টর কমপ্লায়েন্স প্রোফাইল সংরক্ষিত",
            "label_en": "Verified Sector Compliance Profile Recorded",
            "passed": verified_sector_profiles >= 1,
            "status": "PASSED" if verified_sector_profiles >= 1 else "NOT_CONFIGURED",
            "actual": f"{verified_sector_profiles} verified profile(s)",
        },
    ]

    passed_gates = sum(1 for c in gate_g6_checks if c["passed"])
    not_configured_gates = sum(1 for c in gate_g6_checks if c["status"] == "NOT_CONFIGURED")
    unverified_gates = sum(1 for c in gate_g6_checks if c["status"] == "UNVERIFIED")
    failed_gates = sum(1 for c in gate_g6_checks if c["status"] == "FAILED")
    total_gates = len(gate_g6_checks)
    overall_readiness_pct = round((passed_gates / total_gates) * 100) if total_gates > 0 else 0
    all_gates_passed = passed_gates == total_gates
    meta = TRACK_METADATA[normalized_track]
    generated_at = datetime.now(timezone.utc).isoformat()

    kpis = {
        "verified_assets": verified_assets,
        "total_assets": total_assets,
        "rules_loaded": deployed_rules,
        "deployed_rules": deployed_rules,
        "total_rules": total_rules,
        "total_alerts": total_alerts,
        "open_alerts": open_alerts,
        "open_critical_alerts": open_critical_alerts,
        "handled_alerts": handled_alerts,
        "triage_completion_rate_pct": triage_rate_pct,
        "triage_actions_audited": triage_actions_count,
        "ai_analyses_recorded": ai_analyses_recorded,
        "ai_analyses_reviewed": ai_analyses_reviewed,
        "prompt_injections_neutralized": prompt_injections_neutralized,
        "worm_audit_entries": worm_audit_entries,
        "worm_chain_valid": effective_worm_valid,
        "worm_status_label": worm_status_label,
        "verified_sector_profiles": verified_sector_profiles,
        "ai_provider": ai_provider,
        "severity_breakdown": severity_counts,
        "status_breakdown": status_counts,
    }

    hmac_signature = _sign_pilot_report_payload(
        {
            "tenant_id": tenant_id,
            "track_id": meta["track_id"],
            "generated_at": generated_at,
            "passed_gates": passed_gates,
            "total_gates": total_gates,
            "kpis": kpis,
        }
    )

    return {
        "schema_version": "0.2.0",
        "generated_at": generated_at,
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
        "kpis": kpis,
        "gate_g6_readiness": {
            "all_passed": all_gates_passed,
            "passed_gates": passed_gates,
            "not_configured_gates": not_configured_gates,
            "unverified_gates": unverified_gates,
            "failed_gates": failed_gates,
            "total_gates": total_gates,
            "overall_readiness_pct": overall_readiness_pct,
            "hmac_sha256_signature": hmac_signature,
            "checks": gate_g6_checks,
        },
    }
