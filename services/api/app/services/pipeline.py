from __future__ import annotations

import os
import uuid
from typing import Any

from app.ai.service import SovereignAiAdvisor
from app.approvals.workflow import HumanApprovalRegistry
from app.commercial.iso27001 import build_iso27001_readiness_pack
from app.commercial.licensing import (
    ClockStateStore,
    RevocationList,
    parse_public_key_ring,
    verify_signed_license,
)
from app.core.merkle import compute_merkle_root, generate_merkle_proof, verify_merkle_proof
from app.core.security import (
    ActorPrincipal,
    authorize_action,
    compute_audit_entry_hash,
    verify_audit_chain,
)
from app.detection.engine import DetectionEngine
from app.pilots.reporting import generate_pilot_executive_report
from app.repositories.storage import SovereignRepository
from app.repositories.telemetry_tier import NoopTelemetryColdTier, TelemetryColdTierSink
from app.schemas.events import build_nats_event_subject, validate_event_v0

import logging

_pipeline_logger = logging.getLogger("govshield.pipeline")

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
        license_public_keys: dict[str, str] | None = None,
        allow_legacy_gs1_license: bool | None = None,
        license_clock_store: ClockStateStore | None = None,
        license_revocation_list: RevocationList | None = None,
        approval_registry: HumanApprovalRegistry | None = None,
        merkle_batch_anchoring: bool | None = None,
        cold_tier_sink: TelemetryColdTierSink | None = None,
        strict_cold_tier: bool | None = None,
    ) -> None:
        self._repo = repository
        self._engine = engine
        self._ai_advisor = ai_advisor or SovereignAiAdvisor()
        self._license_verification_key = license_verification_key
        self._license_public_keys = license_public_keys
        self._allow_legacy_gs1_license = allow_legacy_gs1_license
        self._license_clock_store = license_clock_store
        self._license_revocation_list = license_revocation_list
        self._approvals = approval_registry or HumanApprovalRegistry()
        self._cold_tier: TelemetryColdTierSink = cold_tier_sink or NoopTelemetryColdTier()
        if strict_cold_tier is None:
            self._strict_cold_tier = os.environ.get(
                "GOVSHIELD_CLICKHOUSE_STRICT", "false"
            ).strip().lower() in {"1", "true", "yes"}
        else:
            self._strict_cold_tier = bool(strict_cold_tier)
        if merkle_batch_anchoring is None:
            self._merkle_batch_anchoring = os.environ.get(
                "GOVSHIELD_MERKLE_BATCH_ANCHORING", "false"
            ).strip().lower() in {"1", "true", "yes"}
        else:
            self._merkle_batch_anchoring = bool(merkle_batch_anchoring)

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

    def ingest_events_batch(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        raw_events: list[dict[str, Any]],
        request_id: str | None = None,
    ) -> dict[str, Any]:
        """
        Validate, bulk-persist, and correlate a tenant-scoped batch of EventV0 records
        in a single database transaction under PostgreSQL RLS (MED-03).
        """
        authorize_action(actor, "events:ingest", target_tenant_id=tenant_id)
        if not raw_events:
            return {
                "accepted": 0,
                "inserted": 0,
                "duplicates": 0,
                "alerts_generated": [],
            }

        for raw_event in raw_events:
            errors = validate_event_v0(raw_event)
            if errors:
                raise EventValidationError(errors)
            if str(raw_event["tenant_id"]) != tenant_id:
                raise EventValidationError(
                    ["All events in a tenant batch must share the authorized tenant_id."]
                )

        req_id = request_id or str(uuid.uuid4())
        new_ids = self._repo.insert_events_batch_returning_new_ids(tenant_id, raw_events)

        seen_new: set[str] = set()
        new_events: list[dict[str, Any]] = []
        generated_alerts: list[dict[str, Any]] = []
        for raw_event in raw_events:
            eid = str(raw_event["event_id"])
            if eid not in new_ids or eid in seen_new:
                continue
            seen_new.add(eid)
            new_events.append(raw_event)
            alerts = self._engine.evaluate(raw_event)
            for alert in alerts:
                self._repo.insert_alert(tenant_id, alert)
                if not self._merkle_batch_anchoring:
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
                generated_alerts.append(alert)

        cold_tier_written = 0
        if new_events and self._cold_tier.mode != "postgres_only":
            try:
                cold_tier_written = self._cold_tier.write_events_batch(tenant_id, new_events)
            except Exception as exc:
                _pipeline_logger.warning(
                    "ClickHouse cold-tier archival failure for tenant=%s: %s",
                    tenant_id,
                    exc,
                )
                if self._strict_cold_tier:
                    raise

        merkle_anchor: dict[str, Any] | None = None
        if self._merkle_batch_anchoring and generated_alerts:
            leaf_records = [
                {
                    "alert_id": str(a["alert_id"]),
                    "tenant_id": tenant_id,
                    "rule_id": a["rule_id"],
                    "severity": a["severity"],
                    "mitre_techniques": a["mitre_techniques"],
                    "detected_at": a.get("detected_at"),
                }
                for a in generated_alerts
            ]
            merkle_root, leaf_hashes = compute_merkle_root(leaf_records)
            proofs = {
                leaf_records[idx]["alert_id"]: generate_merkle_proof(leaf_hashes, idx)
                for idx in range(len(leaf_records))
            }
            anchor_entry = self._repo.append_audit_log(
                tenant_id=tenant_id,
                actor_sub=actor.sub,
                actor_role=actor.role,
                action="alert.batch_merkle_anchored",
                resource_type="merkle_batch",
                resource_id=merkle_root,
                request_id=req_id,
                metadata={
                    "merkle_root": merkle_root,
                    "leaf_count": len(leaf_records),
                    "hash_algorithm": "sha256-rfc6962",
                    "first_alert_id": leaf_records[0]["alert_id"],
                    "last_alert_id": leaf_records[-1]["alert_id"],
                },
            )
            merkle_anchor = {
                "merkle_root": merkle_root,
                "leaf_count": len(leaf_records),
                "hash_algorithm": "sha256-rfc6962",
                "audit_id": anchor_entry.get("id"),
                "entry_hash": anchor_entry.get("entry_hash"),
                "leaf_records": leaf_records,
                "proofs": proofs,
            }

        result: dict[str, Any] = {
            "accepted": len(raw_events),
            "inserted": len(seen_new),
            "duplicates": len(raw_events) - len(seen_new),
            "alerts_generated": generated_alerts,
            "cold_tier_written": cold_tier_written,
        }
        if merkle_anchor is not None:
            result["merkle_anchor"] = merkle_anchor
        return result

    def list_alerts(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        status_filter: str | None = None,
        limit: int = 200,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        authorize_action(actor, "alerts:read", target_tenant_id=tenant_id)
        return self._repo.list_alerts(
            tenant_id,
            status_filter=status_filter,
            limit=limit,
            offset=offset,
        )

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
        req_id = request_id or str(uuid.uuid4())
        brief = self._ai_advisor.analyze_alert(
            alert=alert,
            source_events=source_events,
            actor_sub=actor.sub,
            idempotency_key=f"ai-{alert_id}-{req_id[:32]}",
        )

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
        limit: int = 200,
        after_id: int = 0,
    ) -> list[dict[str, Any]]:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        return self._repo.list_audit_logs(tenant_id, limit=limit, after_id=after_id)

    def verify_tenant_audit_chain(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        batch_size: int = 500,
    ) -> dict[str, Any]:
        """
        Verify WORM audit hash chain in bounded cursor batches (HIGH-04) so large
        production audit tables never cause unbounded memory allocation / OOM.
        """
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        safe_batch = max(50, min(int(batch_size), 500))
        after_id = 0
        expected_prev = "GENESIS"
        checked = 0
        valid = True

        while True:
            chunk = self._repo.list_audit_logs(tenant_id, limit=safe_batch, after_id=after_id)
            if not chunk:
                break
            for entry in chunk:
                checked += 1
                if entry.get("prev_hash") != expected_prev:
                    valid = False
                    break
                expected_hash = compute_audit_entry_hash(
                    prev_hash=str(entry.get("prev_hash", "")),
                    tenant_id=str(entry.get("tenant_id", "")),
                    actor_sub=str(entry.get("actor_sub", "")),
                    action=str(entry.get("action", "")),
                    resource_id=str(entry.get("resource_id", "")),
                    created_at_iso=str(entry.get("created_at", "")),
                    metadata=entry.get("metadata") if isinstance(entry.get("metadata"), dict) else {},
                )
                if entry.get("entry_hash") != expected_hash:
                    valid = False
                    break
                expected_prev = str(entry.get("entry_hash", ""))
                after_id = int(entry.get("id", after_id))
            if not valid or len(chunk) < safe_batch:
                break

        return {
            "tenant_id": tenant_id,
            "checked_entries": checked,
            "valid": valid,
        }

    def verify_merkle_inclusion(
        self,
        actor: ActorPrincipal,
        tenant_id: str,
        merkle_root: str,
        leaf_record: dict[str, Any],
        proof: list[dict[str, str]],
        batch_size: int = 500,
    ) -> dict[str, Any]:
        """
        Verify a cryptographic RFC 6962 Merkle inclusion proof AND confirm the claimed
        root is anchored inside the requesting tenant's WORM audit_logs hash chain.
        """
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        proof_valid = verify_merkle_proof(leaf_record, proof, merkle_root)

        anchor_audit_id: int | None = None
        safe_batch = max(50, min(int(batch_size), 500))
        after_id = 0
        while True:
            chunk = self._repo.list_audit_logs(tenant_id, limit=safe_batch, after_id=after_id)
            if not chunk:
                break
            for entry in chunk:
                after_id = int(entry.get("id", after_id))
                if entry.get("action") == "alert.batch_merkle_anchored":
                    meta = entry.get("metadata") if isinstance(entry.get("metadata"), dict) else {}
                    if meta.get("merkle_root") == merkle_root:
                        anchor_audit_id = int(entry.get("id", 0))
                        break
            if anchor_audit_id is not None or len(chunk) < safe_batch:
                break

        anchored = anchor_audit_id is not None
        return {
            "tenant_id": tenant_id,
            "merkle_root": merkle_root,
            "proof_valid": proof_valid,
            "anchored_in_worm": anchored,
            "anchor_audit_id": anchor_audit_id,
            "verified": bool(proof_valid and anchored),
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
        chain_valid = len(entries) > 0 and verify_audit_chain(entries)
        g6_evidence = (
            self._repo.get_pilot_g6_evidence(tenant_id)
            if hasattr(self._repo, "get_pilot_g6_evidence")
            else {}
        )

        report = generate_pilot_executive_report(
            tenant_id=tenant_id,
            track=track,
            deployment_profile=deployment_profile,
            rules_loaded=len(self._engine.rules),
            ai_provider=ai_provider,
            alerts=alerts,
            audit_entries=entries,
            worm_chain_valid=chain_valid,
            g6_evidence=g6_evidence,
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
                "passed_gates": report["gate_g6_readiness"]["passed_gates"],
                "total_gates": report["gate_g6_readiness"]["total_gates"],
                "total_alerts": report["kpis"]["total_alerts"],
                "worm_chain_valid": report["kpis"]["worm_chain_valid"],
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
        public_keys: dict[str, str] | None = None,
        allow_legacy_gs1: bool | None = None,
        revocation_list: RevocationList | None = None,
        clock_store: ClockStateStore | None = None,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        authorize_action(actor, "licensing:verify", target_tenant_id=tenant_id)

        resolved_key = (
            verification_key
            or self._license_verification_key
            or os.environ.get("GOVSHIELD_LICENSE_VERIFICATION_KEY")
        )
        resolved_public_keys = (
            public_keys
            if public_keys is not None
            else (
                self._license_public_keys
                if self._license_public_keys is not None
                else parse_public_key_ring(os.environ.get("GOVSHIELD_LICENSE_PUBLIC_KEYS_JSON"))
            )
        )
        env_allow_gs1 = os.environ.get("GOVSHIELD_ALLOW_LEGACY_GS1_LICENSE")
        if allow_legacy_gs1 is not None:
            resolved_allow_gs1 = allow_legacy_gs1
        elif self._allow_legacy_gs1_license is not None:
            resolved_allow_gs1 = self._allow_legacy_gs1_license
        elif env_allow_gs1 is not None and env_allow_gs1.strip() != "":
            resolved_allow_gs1 = env_allow_gs1.strip().lower() == "true"
        else:
            # Fail safe to GS2-only unless legacy GS1 key was explicitly injected by a caller/test
            resolved_allow_gs1 = bool(verification_key or self._license_verification_key)

        resolved_revocation_list = (
            revocation_list if revocation_list is not None else self._license_revocation_list
        )
        resolved_clock_store = (
            clock_store if clock_store is not None else self._license_clock_store
        )
        entitlement = verify_signed_license(
            license_token,
            verification_key=resolved_key,
            public_keys=resolved_public_keys,
            allow_legacy_gs1=resolved_allow_gs1,
            expected_tenant_id=tenant_id,
            expected_profile=deployment_profile,
            expected_region=region,
            revocation_list=resolved_revocation_list,
            clock_store=resolved_clock_store,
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
                "token_format": entitlement.token_format,
                "key_id": entitlement.key_id,
                "tier": entitlement.tier,
                "region": entitlement.region,
                "deployment_profile": entitlement.deployment_profile,
                "max_endpoints": entitlement.max_endpoints,
                "expires_at": entitlement.expires_at,
                "hardware_bound": entitlement.hardware_bound,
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
                "execution_scope": "governance_approval_ledger_only",
                "connector_executed": False,
                "target_state_verified": False,
            },
        )
        return {
            "executed": True,
            "execution_scope": "governance_approval_ledger_only",
            "connector_executed": False,
            "target_state_verified": False,
            "verification_notice": (
                "Single-use 4-eyes approval ticket consumed and recorded in WORM audit ledger. "
                "No external firewall, EDR, or IAM connector actuation was executed or verified."
            ),
            "approval": record,
            "audit_entry": audit_entry,
        }
