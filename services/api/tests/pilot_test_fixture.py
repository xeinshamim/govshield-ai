from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from typing import Any

from app.core.security import ActorPrincipal
from app.repositories.storage import InMemorySovereignRepository
from app.services.pipeline import SovereignDefensePipeline

DEMO_PILOT_TENANT_ID = "11111111-1111-4111-8111-111111111111"


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def seed_synthetic_pilot_demo(
    pipeline: SovereignDefensePipeline,
    repo: InMemorySovereignRepository,
    *,
    tenant_id: str = DEMO_PILOT_TENANT_ID,
) -> dict[str, Any]:
    """
    Populates a clean synthetic pilot tenant with valid baseline records across all 6 Gate G6
    dimensions (National Digital Asset Registry, Triaged Alerts with 0 untriaged CRITICAL,
    Signed & Tested Detection Rules, unbroken SHA-256 WORM Audit Chain, Human-Reviewed AI
    Audit Logs, and Verified Sector Compliance Profile).
    """
    ingestor = ActorPrincipal(sub="demo-agent-01", role="agent_ingestor", tenant_id=tenant_id)
    analyst = ActorPrincipal(sub="demo-soc-analyst-01", role="soc_analyst", tenant_id=tenant_id)
    soc_lead = ActorPrincipal(
        sub="demo-soc-lead-01",
        role="soc_lead",
        tenant_id=tenant_id,
        mfa_verified=True,
    )

    now_iso = datetime.now(timezone.utc).isoformat()

    # 1. National Digital Asset Registry (>= 1 verified synthetic asset)
    repo.record_pilot_asset(
        tenant_id,
        {
            "asset_id": "asset-demo-ibanking-01",
            "hostname": "ibanking-demo.pilot-bank.bd",
            "asset_type": "website",
            "verification_status": "VERIFIED",
            "authorization_status": "APPROVED",
            "verified_at": now_iso,
            "provenance": "DEMO",
        },
    )
    repo.record_pilot_asset(
        tenant_id,
        {
            "asset_id": "asset-demo-core-api-02",
            "hostname": "api-gateway-demo.pilot-bank.bd",
            "asset_type": "public_api",
            "verification_status": "VERIFIED",
            "authorization_status": "APPROVED",
            "verified_at": now_iso,
            "provenance": "DEMO",
        },
    )

    # 2. Signed & Tested Detection Rules (>= 1 active signed rule)
    repo.record_signed_rule(
        tenant_id,
        {
            "rule_id": "gs-demo-fim-defacement-001",
            "title": "Synthetic Bank Portal FIM Defacement Detection",
            "mitre_attack": "T1491.001",
            "safety_stage": "SIGNED_TEMPLATE",
            "syntax_status": "VALID",
            "replay_status": "PASSED",
            "enabled": True,
            "template_signature_sha256": _sha256("gs-demo-fim-defacement-001:v1.0.0"),
        },
    )
    repo.record_signed_rule(
        tenant_id,
        {
            "rule_id": "gs-demo-credential-dump-002",
            "title": "Synthetic Privileged Credential Access Detection",
            "mitre_attack": "T1003.001",
            "safety_stage": "SIGNED_TEMPLATE",
            "syntax_status": "VALID",
            "replay_status": "PASSED",
            "enabled": True,
            "template_signature_sha256": _sha256("gs-demo-credential-dump-002:v1.0.0"),
        },
    )

    # 3. Verified Sector Compliance Profile (>= 1 verified profile)
    repo.record_sector_profile(
        tenant_id,
        {
            "profile_id": "sec-demo-bb-ict-v4",
            "framework": "Bangladesh Bank ICT Security Guideline v4.0",
            "sector_track": "bank_revenue_track",
            "readiness_score": 94,
            "status": "VERIFIED",
            "approved_by": soc_lead.sub,
            "verified_at": now_iso,
        },
    )

    # 4. Ingest & Triage synthetic critical alert -> 0 untriaged CRITICAL, clean WORM entries
    ingest_res = pipeline.ingest_event(
        ingestor,
        {
            "schema_version": "0.1.0",
            "event_id": "aaaaaaaa-1111-4111-8111-111111111101",
            "tenant_id": tenant_id,
            "agent_id": "demo-bank-web-01",
            "host": {"hostname": "ibanking-demo.pilot-bank.bd", "os": "linux", "arch": "amd64"},
            "event_type": "file_integrity",
            "severity_hint": "critical",
            "occurred_at": "2026-12-22T09:00:00Z",
            "payload": {
                "path": "/var/www/html/login.php",
                "action": "modified",
                "note": "Synthetic FIM baseline drift test",
            },
        },
        request_id="demo-seed-ingest-01",
    )

    for alert in ingest_res.get("alerts_generated", []):
        alert_id = str(alert["alert_id"])
        pipeline.analyze_alert(analyst, tenant_id, alert_id, request_id=f"demo-seed-ai-{alert_id[:8]}")
        pipeline.triage_alert(
            analyst,
            tenant_id,
            alert_id,
            new_status="resolved",
            note="Verified synthetic pilot baseline drill; host integrity confirmed.",
            request_id=f"demo-seed-triage-{alert_id[:8]}",
        )

    # 5. Matching tenant-scoped ai_audit_logs with verified human review (4/4 reviewed)
    for idx in range(1, 5):
        audit_id = f"AI-DEMO-2026-000{idx}"
        repo.record_ai_audit_log(
            tenant_id,
            {
                "audit_id": audit_id,
                "tenant_id": tenant_id,
                "decision_type": "THREAT_TRIAGE_ASSIST" if idx % 2 == 1 else "FORENSIC_SUMMARY",
                "prompt_context_sha256": _sha256(f"demo-prompt-{tenant_id}-{idx}"),
                "output_sha256": _sha256(f"demo-output-{tenant_id}-{idx}"),
                "prompt_injection_detected": idx == 1,
                "confidence_score": 92,
                "human_approved": True,
                "human_approver_uid": soc_lead.sub,
                "created_at": now_iso,
            },
        )
        repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=soc_lead.sub,
            actor_role=soc_lead.role,
            action="ai.analysis.reviewed",
            resource_type="ai_audit_log",
            resource_id=audit_id,
            request_id=f"demo-seed-ai-review-0{idx}",
            metadata={"human_approved": True, "reviewer": soc_lead.sub},
        )

    # 6. Record sector compliance profile verification in the WORM audit chain
    repo.append_audit_log(
        tenant_id=tenant_id,
        actor_sub=soc_lead.sub,
        actor_role=soc_lead.role,
        action="compliance.profile.verified",
        resource_type="sector_compliance_profile",
        resource_id="sec-demo-bb-ict-v4",
        request_id="demo-seed-compliance-01",
        metadata={"framework": "Bangladesh Bank ICT Security Guideline v4.0", "status": "VERIFIED"},
    )

    return {
        "tenant_id": tenant_id,
        "seeded": True,
        "evidence": repo.get_pilot_g6_evidence(tenant_id),
    }
