from __future__ import annotations

import os
import unittest
from unittest.mock import patch

from app.ai.kill_switch import AiKillSwitchRegistry
from app.ai.service import SovereignAiAdvisor


class Track1AiKillSwitchTests(unittest.TestCase):
    def setUp(self) -> None:
        self.registry = AiKillSwitchRegistry(redis_url="")

    def test_multi_level_kill_switch_hierarchy_and_safeguards(self) -> None:
        # Nominal evaluation allowed
        ok = self.registry.evaluate(
            tenant_id="tenant-bb-01",
            model="llama3:8b",
            feature="forensic_summarization",
            is_external_provider=False,
        )
        self.assertTrue(ok.allowed)

        # Environment hard override blocks all execution with deterministic disclosure
        with patch.dict(os.environ, {"GOVSHIELD_AI_KILL_SWITCH": "true"}):
            env_decision = self.registry.evaluate(
                tenant_id="tenant-bb-01",
                model="llama3:8b",
                feature="forensic_summarization",
            )
        self.assertFalse(env_decision.allowed)
        self.assertEqual(env_decision.blocked_by_scope, "GLOBAL")
        self.assertTrue(env_decision.deterministic_fallback_active)
        self.assertIn("does NOT provide equivalent AI synthesis", env_decision.disclosure)

        # External egress block only blocks external providers
        self.registry.set_scoped_control(
            scope="EXTERNAL_EGRESS",
            target="external-providers",
            disabled=True,
            actor_sub="superadmin-1",
            reason="Sovereign boundary lock",
            is_national_admin=True,
        )
        ext_blocked = self.registry.evaluate(
            tenant_id="tenant-bb-01",
            model="gemini-2.5-flash",
            feature="forensic_summarization",
            is_external_provider=True,
        )
        self.assertFalse(ext_blocked.allowed)
        self.assertEqual(ext_blocked.blocked_by_scope, "EXTERNAL_EGRESS")

        local_allowed = self.registry.evaluate(
            tenant_id="tenant-bb-01",
            model="llama3:8b",
            feature="forensic_summarization",
            is_external_provider=False,
        )
        self.assertTrue(local_allowed.allowed)

        # Global emergency shutdown + lower-level agency override prevention
        self.registry.set_global_shutdown(
            disabled=True,
            actor_sub="superadmin-1",
            reason="Emergency containment of AI pipeline",
            break_glass=True,
        )
        with self.assertRaises(PermissionError):
            self.registry.set_scoped_control(
                scope="AGENCY",
                target="tenant-bb-01",
                disabled=False,
                actor_sub="agency-admin-1",
                reason="Attempting local agency reactivation",
                is_national_admin=False,
            )

        # Reactivation without approval_id rejected
        with self.assertRaises(PermissionError):
            self.registry.set_global_shutdown(
                disabled=False,
                actor_sub="superadmin-1",
                reason="Attempting reactivation without approval",
            )

        # Reactivation with verified dual-control approval_id succeeds
        snap = self.registry.set_global_shutdown(
            disabled=False,
            actor_sub="superadmin-1",
            reason="Dual-control approved recovery",
            approval_id="cap-track-a-001",
        )
        self.assertFalse(snap["global"]["disabled"])
        self.assertGreaterEqual(len(snap["audit_log"]), 3)

    def test_sovereign_ai_advisor_engages_deterministic_fallback_when_killed(self) -> None:
        class _NeverCalledPrimaryProvider:
            provider_name = "vllm-sovereign"
            model_name = "llama3-70b-sovereign"

            def generate_forensic_brief(self, **kwargs):  # type: ignore[no-untyped-def]
                raise AssertionError("Primary LLM provider must NEVER be invoked when AI Kill Switch is active!")

        advisor = SovereignAiAdvisor(
            primary_provider=_NeverCalledPrimaryProvider(),  # type: ignore[arg-type]
            kill_switch=self.registry,
        )
        alert = {
            "alert_id": "al-ks-001",
            "tenant_id": "11111111-1111-4111-8111-111111111111",
            "rule_id": "gs-ransomware-001",
            "rule_title": "Shadow Copy Deletion Detected",
            "severity": "critical",
            "mitre_tactic": "Impact",
            "mitre_technique": "T1490",
            "host_name": "fin-db-01",
            "source_event_ids": ["evt-001"],
        }
        with patch.dict(os.environ, {"GOVSHIELD_AI_KILL_SWITCH": "true"}):
            result = advisor.analyze_alert(
                alert=alert,
                source_events=[{"event_id": "evt-001", "event_type": "process_start"}],
            )
        self.assertEqual(result["inference_mode"], "deterministic_kill_switch_fallback")
        self.assertTrue(result["fallback_used"])
        self.assertTrue(result["kill_switch"]["blocked"])
        self.assertEqual(result["kill_switch"]["scope"], "GLOBAL")
        self.assertIn("does NOT provide equivalent AI synthesis", result["kill_switch"]["disclosure"])


if __name__ == "__main__":
    unittest.main()
