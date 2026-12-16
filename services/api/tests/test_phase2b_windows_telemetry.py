from __future__ import annotations

import pathlib
import unittest
import uuid
from datetime import datetime, timezone

from app.core.security import ActorPrincipal
from app.detection.engine import DetectionEngine, load_rules_from_directory
from app.repositories.storage import InMemorySovereignRepository
from app.schemas.events import validate_event_v0
from app.services.pipeline import EventValidationError, SovereignDefensePipeline

RULES_DIR = pathlib.Path(__file__).resolve().parents[1] / "rules"
TENANT_MINISTRY = "11111111-1111-4111-8111-111111111111"


def make_windows_event(
    *,
    event_type: str = "process_exec",
    payload: dict | None = None,
    hostname: str = "ministry-win-dc01.gov.bd",
    arch: str = "amd64",
    os_name: str = "windows",
) -> dict:
    return {
        "schema_version": "0.1.0",
        "event_id": str(uuid.uuid4()),
        "tenant_id": TENANT_MINISTRY,
        "agent_id": "windows-sysmon-dc01",
        "host": {
            "hostname": hostname,
            "os": os_name,
            "distro": "Windows Server 2022",
            "kernel": "10.0.20348",
            "arch": arch,
        },
        "event_type": event_type,
        "severity_hint": "high",
        "occurred_at": datetime.now(timezone.utc).isoformat(),
        "payload": payload or {},
    }


class Phase2BWindowsTelemetryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = InMemorySovereignRepository()
        self.rules = load_rules_from_directory(RULES_DIR)
        self.engine = DetectionEngine(self.rules)
        self.pipeline = SovereignDefensePipeline(
            self.repo,
            self.engine,
            merkle_batch_anchoring=True,
        )
        self.win_agent = ActorPrincipal(
            sub="agent-win-dc01",
            role="agent_ingestor",
            tenant_id=TENANT_MINISTRY,
            mfa_verified=False,
        )
        self.auditor = ActorPrincipal(
            sub="auditor-cirt-01",
            role="auditor_readonly",
            tenant_id=TENANT_MINISTRY,
            mfa_verified=True,
        )

    def test_windows_event_v0_validation_accepts_amd64_arm64_and_rejects_unknown_os(self) -> None:
        self.assertEqual(validate_event_v0(make_windows_event(arch="amd64")), [])
        self.assertEqual(validate_event_v0(make_windows_event(arch="arm64")), [])

        invalid = make_windows_event(os_name="macos")
        with self.assertRaises(EventValidationError):
            self.pipeline.ingest_event(self.win_agent, invalid)

    def test_windows_sigma_rules_detect_powershell_lsass_and_service_install(self) -> None:
        ps_evt = make_windows_event(
            payload={
                "source_channel": "Microsoft-Windows-Sysmon/Operational",
                "win_event_id": 1,
                "image": "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
                "cmdline": "powershell.exe -NoP -EncodedCommand SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAKQA=",
                "user": "MINISTRY\\ops-user",
            }
        )
        lsass_evt = make_windows_event(
            payload={
                "source_channel": "Microsoft-Windows-Sysmon/Operational",
                "win_event_id": 1,
                "image": "C:\\Windows\\System32\\rundll32.exe",
                "cmdline": "rundll32.exe C:\\Windows\\System32\\comsvcs.dll,MiniDump 612 C:\\Temp\\lsass.dmp full",
                "user": "MINISTRY\\compromised-svc",
            }
        )
        svc_evt = make_windows_event(
            payload={
                "source_channel": "System",
                "win_event_id": 7045,
                "service_name": "TelemetryUpdaterSvc",
                "cmdline": "C:\\Users\\Public\\updater.exe && cmd.exe /c powershell -w hidden",
                "user": "NT AUTHORITY\\SYSTEM",
            }
        )

        res = self.pipeline.ingest_events_batch(
            self.win_agent,
            TENANT_MINISTRY,
            [ps_evt, lsass_evt, svc_evt],
            request_id="req-win-batch-001",
        )
        rule_ids = {a["rule_id"] for a in res["alerts_generated"]}
        self.assertEqual(
            rule_ids,
            {
                "gs-win-powershell-encoded-005",
                "gs-win-lsass-credential-dump-006",
                "gs-win-suspicious-service-install-007",
            },
        )
        anchor = res.get("merkle_anchor")
        self.assertIsNotNone(anchor)
        assert anchor is not None
        self.assertEqual(anchor["leaf_count"], 3)

        first_leaf = anchor["leaf_records"][0]
        first_proof = anchor["proofs"][first_leaf["alert_id"]]
        verdict = self.pipeline.verify_merkle_inclusion(
            self.auditor,
            tenant_id=TENANT_MINISTRY,
            merkle_root=str(anchor["merkle_root"]),
            leaf_record=first_leaf,
            proof=first_proof,
        )
        self.assertTrue(verdict["verified"])
        self.assertTrue(verdict["proof_valid"])
        self.assertTrue(verdict["anchored_in_worm"])
        self.assertEqual(verdict["anchor_audit_id"], anchor["audit_id"])

    def test_windows_rules_respect_host_os_scope_and_exclusions(self) -> None:
        # Signed administrative script must be suppressed
        signed_ps = make_windows_event(
            payload={
                "cmdline": "powershell.exe -EncodedCommand AAAA",
                "signer": "GovShield Sovereign Admin",
            }
        )
        res_signed = self.pipeline.ingest_event(self.win_agent, signed_ps)
        self.assertEqual(res_signed["alerts_generated"], [])

        # Linux telemetry with matching string should NOT trigger Windows-scoped rules
        linux_evt = make_windows_event(
            os_name="linux",
            payload={
                "cmdline": "echo -encodedcommand benign-note",
            },
        )
        res_linux = self.pipeline.ingest_event(self.win_agent, linux_evt)
        self.assertEqual(res_linux["alerts_generated"], [])

    def test_windows_enterprise_deploy_pack_valid_and_least_privilege(self) -> None:
        import xml.etree.ElementTree as ET

        deploy_dir = (
            pathlib.Path(__file__).resolve().parents[3]
            / "agents"
            / "windows-endpoint"
            / "deploy"
        )
        wxs_path = deploy_dir / "govshield-windows-agent.wxs"
        ps1_path = deploy_dir / "install-govshield-windows-agent.ps1"
        sysmon_path = deploy_dir / "sysmon-passive-config.xml"

        wxs_tree = ET.parse(wxs_path)
        wxs_root = wxs_tree.getroot()
        self.assertTrue(wxs_root.tag.endswith("Wix"))
        wxs_text = wxs_path.read_text(encoding="utf-8")
        self.assertIn("NT AUTHORITY\\LocalService", wxs_text)
        self.assertNotIn("LocalSystem", wxs_text)

        sysmon_tree = ET.parse(sysmon_path)
        sysmon_root = sysmon_tree.getroot()
        self.assertEqual(sysmon_root.tag, "Sysmon")
        self.assertEqual(sysmon_root.attrib.get("schemaversion"), "4.90")
        sysmon_text = sysmon_path.read_text(encoding="utf-8")
        for tag in ("ProcessCreate", "NetworkConnect", "FileCreate", "DnsQuery"):
            self.assertIn(tag, sysmon_text)

        ps1_text = ps1_path.read_text(encoding="utf-8")
        self.assertIn("#Requires -RunAsAdministrator", ps1_text)
        self.assertIn("[switch]$Uninstall", ps1_text)
        self.assertIn("^https://", ps1_text)
        self.assertIn("NT AUTHORITY\\LocalService", ps1_text)
        self.assertIn("http:// is forbidden", ps1_text)
        ps1_url_lines = [
            ln
            for ln in ps1_text.splitlines()
            if "http://" in ln and "forbidden" not in ln and "plaintext" not in ln
        ]
        self.assertEqual(ps1_url_lines, [])
        self.assertNotIn("token=", ps1_text.lower())
