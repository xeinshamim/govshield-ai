from __future__ import annotations

import os
import uuid
from typing import Any

from app.ai.service import SovereignAiAdvisor
from app.approvals.workflow import HumanApprovalRegistry
from app.commercial.iso27001 import build_iso27001_readiness_pack
from app.commercial.licensing import verify_signed_license
from app.core.security import ActorPrincipal, authorize_action, verify_audit_chain
from app.detection.engine import DetectionEngine
from app.pilots.reporting import generate_pilot_executive_report
from app.repositories.storage import SovereignRepository
from app.schemas.events import build_nats_event_subject, validate_event_v0

ALLOWED_TRIAGE_STATUSES = frozenset({"triaged", "in_progress", "resolved", "false_positive"})


class EventValidationError(ValueError):
    def __init__(self, errors: list[str]) -> None:
        super().__init__("; ".join(errors))
        self.errors = errors


class SovereignDefensePipeline:
    """
    Core Phase 3 service orchestrating:
      Event Schema v0 Validation -> Idempotent Event Persistence ->
      Sigma Rule Evaluation & Correlation -> Bilingual Alert Persistence ->
      Tamper-Evident WORM Audit Trail.
    """

    def __init__(
        self,
        repository: SovereignRepository,
        engine: DetectionEngine,
        ai_advisor: SovereignAiAdvisor | None = None,
        license_verification_key: str | None = None,
        approval_registry: HumanApprovalRegistry | None = None,
    ) -> None:
        self._repo = repository
        self._engine = engine
        self._ai_advisor = ai_advisor or SovereignAiAdvisor()
        self._license_verification_key = license_verification_key
        self._approvals = approval_registry or HumanApprovalRegistry()

    def ingest_event(
        self,
        actor: ActorPrincipal,
        raw_event: dict[str, Any],
        request_id: str | None = None,
    ) -> dict[str, Any]:
        errors = validate_event_v0(raw_event)
        if errors:
            raise EventValidationError(errors)

        tenant_id = str(raw_event["tenant_id"])
        authorize_action(actor, "events:ingest", target_tenant_id=tenant_id)

        req_id = request_id or str(uuid.uuid4())
        inserted = self._repo.insert_event(tenant_id, raw_event)
        subject = build_nats_event_subject(tenant_id, str(raw_event["event_type"]))

        if not inserted:
            return {
                "accepted": True,
                "duplicate": True,
                "subject": subject,
                "alerts_generated": [],
            }

        generated_alerts = self._engine.evaluate(raw_event)
        for alert in generated_alerts:
            self._repo.insert_alert(tenant_id, alert)
            self._repo.append_audit_log(
                tenant_id=tenant_id,
                actor_sub=actor.sub,
                actor_role=actor.role,
                action="alert.generated",
                resource_type="security_alert",
                resource_id=str(alert["alert_id"]),
                request_id=req_id,
                metadata={
                    "rule_id": alert["rule_id"],
                    "severity": alert["severity"],
                    "mitre_techniques": alert["mitre_techniques"],
                },
            )

        return {
            "accepted": True,
            "duplicate": False,
            "subject": subject,
            "alerts_generated": generated_alerts,
        }

    def list_alerts(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        status_filter: str | None = None,
    ) -> list[dict[str, Any]]:
        authorize_action(actor, "alerts:read", target_tenant_id=tenant_id)
        return self._repo.list_alerts(tenant_id, status_filter=status_filter)

    def triage_alert(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        alert_id: str,
        new_status: str,
        note: str = "",
        request_id: str | None = None,
    ) -> dict[str, Any]:
        authorize_action(actor, "alerts:triage", target_tenant_id=tenant_id)
        if new_status not in ALLOWED_TRIAGE_STATUSES:
            raise ValueError(
                f"Invalid triage status '{new_status}'. Allowed: {sorted(ALLOWED_TRIAGE_STATUSES)}"
            )

        updated = self._repo.update_alert_status(tenant_id, alert_id, new_status)
        if updated is None:
            raise KeyError(f"Alert '{alert_id}' not found in tenant scope.")

        req_id = request_id or str(uuid.uuid4())
        audit_entry = self._repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            actor_role=actor.role,
            action="alert.triaged",
            resource_type="security_alert",
            resource_id=alert_id,
            request_id=req_id,
            metadata={"new_status": new_status, "note": note[:500]},
        )

        return {"alert": updated, "audit_entry": audit_entry}

    def analyze_alert(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        alert_id: str,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        authorize_action(actor, "ai:analyze", target_tenant_id=tenant_id)
        alert = self._repo.get_alert(tenant_id, alert_id)
        if alert is None:
            raise KeyError(f"Alert '{alert_id}' not found in tenant scope.")

        source_event_ids = [str(eid) for eid in (alert.get("source_event_ids") or [])]
        source_events = self._repo.get_events_by_ids(tenant_id, source_event_ids)
        brief = self._ai_advisor.analyze_alert(alert=alert, source_events=source_events)

        req_id = request_id or str(uuid.uuid4())
        audit_entry = self._repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            actor_role=actor.role,
            action="ai.analysis.generated",
            resource_type="security_alert",
            resource_id=alert_id,
            request_id=req_id,
            metadata={
                "inference_mode": brief["inference_mode"],
                "provider": brief["provider"],
                "model": brief["model"],
                "fallback_used": brief["fallback_used"],
                "prompt_injection_detected": brief["guardrails"]["prompt_injection_detected"],
                "cited_event_ids": brief["cited_event_ids"],
            },
        )
        return {"brief": brief, "audit_entry": audit_entry}

    def list_audit_logs(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
    ) -> list[dict[str, Any]]:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        return self._repo.list_audit_logs(tenant_id)

    def verify_tenant_audit_chain(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
    ) -> dict[str, Any]:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        entries = self._repo.list_audit_logs(tenant_id)
        return {
            "tenant_id": tenant_id,
            "checked_entries": len(entries),
            "valid": verify_audit_chain(entries),
        }

    def generate_pilot_report(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        track: str = "bank_revenue_track",
        deployment_profile: str = "connected",
        ai_provider: str = "deterministic",
        request_id: str | None = None,
    ) -> dict[str, Any]:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        alerts = self._repo.list_alerts(tenant_id)
        entries = self._repo.list_audit_logs(tenant_id)
        chain_valid = verify_audit_chain(entries)

        report = generate_pilot_executive_report(
            tenant_id=tenant_id,
            track=track,
            deployment_profile=deployment_profile,
            rules_loaded=len(self._engine.rules),
            ai_provider=ai_provider,
            alerts=alerts,
            audit_entries=entries,
            worm_chain_valid=chain_valid,
        )

        req_id = request_id or str(uuid.uuid4())
        audit_entry = self._repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            actor_role=actor.role,
            action="pilot.report.exported",
            resource_type="pilot_report",
            resource_id=str(report["track"]["track_id"]),
            request_id=req_id,
            metadata={
                "track": report["track"]["track_id"],
                "all_gates_passed": report["gate_g6_readiness"]["all_passed"],
                "total_alerts": report["kpis"]["total_alerts"],
                "worm_chain_valid": chain_valid,
            },
        )
        return {"report": report, "audit_entry": audit_entry}

    def verify_tenant_license(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        license_token: str,
        deployment_profile: str = "connected",
        region: str = "bd_primary",
        verification_key: str | None = None,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        resolved_key = (
            verification_key
            or self._license_verification_key
            or os.environ.get("GOVSHIELD_LICENSE_VERIFICATION_KEY")
        )
        entitlement = verify_signed_license(
            license_token,
            verification_key=resolved_key,
            expected_tenant_id=tenant_id,
            expected_profile=deployment_profile,
            expected_region=region,
        )

        req_id = request_id or str(uuid.uuid4())
        audit_entry = self._repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            actor_role=actor.role,
            action="license.entitlement.verified",
            resource_type="commercial_license",
            resource_id=entitlement.license_id,
            request_id=req_id,
            metadata={
                "tier": entitlement.tier,
                "region": entitlement.region,
                "deployment_profile": entitlement.deployment_profile,
                "max_endpoints": entitlement.max_endpoints,
                "expires_at": entitlement.expires_at,
            },
        )
        return {"entitlement": entitlement.to_dict(), "audit_entry": audit_entry}

    def generate_iso27001_evidence_pack(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        region: str = "bd_primary",
        deployment_profile: str = "connected",
        ai_provider: str = "deterministic",
        request_id: str | None = None,
    ) -> dict[str, Any]:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        alerts = self._repo.list_alerts(tenant_id)
        entries = self._repo.list_audit_logs(tenant_id)
        chain_valid = verify_audit_chain(entries)
        license_verified = any(
            str(entry.get("action", "")) == "license.entitlement.verified" for entry in entries
        )

        pack = build_iso27001_readiness_pack(
            tenant_id=tenant_id,
            region=region,
            deployment_profile=deployment_profile,
            rules_loaded=len(self._engine.rules),
            ai_provider=ai_provider,
            alerts=alerts,
            audit_entries=entries,
            worm_chain_valid=chain_valid,
            license_verified=license_verified,
        )

        req_id = request_id or str(uuid.uuid4())
        audit_entry = self._repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            actor_role=actor.role,
            action="compliance.iso27001.exported",
            resource_type="iso27001_evidence_pack",
            resource_id=pack["region"]["region_id"],
            request_id=req_id,
            metadata={
                "region": pack["region"]["region_id"],
                "readiness_score_pct": pack["summary"]["readiness_score_pct"],
                "verified_controls": pack["summary"]["verified_controls"],
                "total_controls": pack["summary"]["total_controls"],
                "worm_chain_valid": chain_valid,
            },
        )
        return {"evidence_pack": pack, "audit_entry": audit_entry}

    def request_human_approval(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        category: str,
        action_name: str,
        target_resource: str,
        justification: str,
        ttl_minutes: int = 120,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        # Requesters must hold triage or rule/tenant administration privileges in the target tenant
        required_perm = "rules:manage" if category != "incident_response" else "alerts:triage"
        authorize_action(actor, required_perm, target_tenant_id=tenant_id)
        record = self._approvals.create_request(
            tenant_id=tenant_id,
            actor=actor,
            category=category,
            action_name=action_name,
            target_resource=target_resource,
            justification=justification,
            ttl_minutes=ttl_minutes,
        )
        req_id = request_id or str(uuid.uuid4())
        audit_entry = self._repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            actor_role=actor.role,
            action="approval.requested",
            resource_type="human_approval",
            resource_id=record["approval_id"],
            request_id=req_id,
            metadata={
                "category": record["category"],
                "action_name": record["action_name"],
                "target_resource": record["target_resource"],
            },
        )
        return {"approval": record, "audit_entry": audit_entry}

    def decide_human_approval(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        approval_id: str,
        decision: str,
        note: str = "",
        request_id: str | None = None,
    ) -> dict[str, Any]:
        # Only MFA-verified privileged approvers (soc_lead, tenant_admin, platform_superadmin) may decide
        authorize_action(actor, "rules:manage", target_tenant_id=tenant_id)
        record = self._approvals.decide_request(
            tenant_id=tenant_id,
            approval_id=approval_id,
            approver=actor,
            decision=decision,
            note=note,
        )
        req_id = request_id or str(uuid.uuid4())
        audit_entry = self._repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            actor_role=actor.role,
            action=f"approval.{record['status']}",
            resource_type="human_approval",
            resource_id=record["approval_id"],
            request_id=req_id,
            metadata={
                "category": record["category"],
                "action_name": record["action_name"],
                "requested_by_sub": record["requested_by_sub"],
                "note": record["decision_note"],
            },
        )
        return {"approval": record, "audit_entry": audit_entry}

    def execute_approved_action(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        approval_id: str,
        expected_category: str,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        required_perm = "rules:manage" if expected_category != "incident_response" else "alerts:triage"
        authorize_action(actor, required_perm, target_tenant_id=tenant_id)
        record = self._approvals.consume_approved_execution(
            tenant_id=tenant_id,
            approval_id=approval_id,
            expected_category=expected_category,
        )
        req_id = request_id or str(uuid.uuid4())
        audit_entry = self._repo.append_audit_log(
            tenant_id=tenant_id,
            actor_sub=actor.sub,
            actor_role=actor.role,
            action="human_approved_action.executed",
            resource_type="human_approval",
            resource_id=record["approval_id"],
            request_id=req_id,
            metadata={
                "category": record["category"],
                "action_name": record["action_name"],
                "target_resource": record["target_resource"],
                "approved_by_sub": record["decided_by_sub"],
            },
        )
        return {"executed": True, "approval": record, "audit_entry": audit_entry}
