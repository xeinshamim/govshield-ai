from __future__ import annotations

import pathlib
import unittest
from datetime import datetime, timedelta, timezone

from app.commercial.iso27001 import build_iso27001_readiness_pack
from app.commercial.licensing import (
    LicenseVerificationError,
    issue_signed_license,
    verify_signed_license,
)
from app.core.config import load_settings
from app.core.security import ActorPrincipal, AuthorizationError
from app.detection.engine import DetectionEngine, load_rules_from_directory
from app.repositories.storage import InMemorySovereignRepository
from app.services.pipeline import SovereignDefensePipeline

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
RULES_DIR = pathlib.Path(__file__).resolve().parents[1] / "rules"
HELM_DIR = REPO_ROOT / "infrastructure" / "helm" / "govshield-platform"

TENANT_BD = "11111111-1111-4111-8111-111111111111"
TENANT_GCC = "33333333-3333-4333-8333-333333333333"
TEST_SIGNING_SECRET = "govshield-test-offline-hmac-signing-key-32bytes"


class Phase8CommercialAndIsoTests(unittest.TestCase):
    def test_offline_license_signing_verification_and_tamper_rejection(self) -> None:
        now = datetime(2026, 12, 12, 12, 0, 0, tzinfo=timezone.utc)
        payload = {
            "license_id": "LIC-GCC-2026-001",
            "tenant_id": TENANT_GCC,
            "organization": "Gulf National Grid Security Authority",
            "tier": "sovereign_airgapped",
            "region": "gcc",
            "deployment_profile": "airgapped",
            "max_endpoints": 5000,
            "issued_at": (now - timedelta(days=1)).isoformat(),
            "expires_at": (now + timedelta(days=365)).isoformat(),
            "features": ["fim", "sigma_detect", "local_ai", "worm_audit"],
        }
        token = issue_signed_license(payload, TEST_SIGNING_SECRET)

        verified = verify_signed_license(
            token,
            verification_key=TEST_SIGNING_SECRET,
            expected_tenant_id=TENANT_GCC,
            expected_profile="airgapped",
            expected_region="gcc",
            now_utc=now,
        )
        self.assertEqual(verified.license_id, "LIC-GCC-2026-001")
        self.assertEqual(verified.max_endpoints, 5000)
        self.assertEqual(verified.region, "gcc")

        # Tampering with token signature or payload must fail
        tampered = token[:-4] + ("AAAA" if not token.endswith("AAAA") else "BBBB")
        with self.assertRaises(LicenseVerificationError):
            verify_signed_license(
                tampered,
                verification_key=TEST_SIGNING_SECRET,
                expected_tenant_id=TENANT_GCC,
                now_utc=now,
            )

        # Wrong tenant or wrong region must fail
        with self.assertRaises(LicenseVerificationError):
            verify_signed_license(
                token,
                verification_key=TEST_SIGNING_SECRET,
                expected_tenant_id=TENANT_BD,
                now_utc=now,
            )
        with self.assertRaises(LicenseVerificationError):
            verify_signed_license(
                token,
                verification_key=TEST_SIGNING_SECRET,
                expected_tenant_id=TENANT_GCC,
                expected_region="south_asia",
                now_utc=now,
            )

        # Expired license must fail
        with self.assertRaises(LicenseVerificationError):
            verify_signed_license(
                token,
                verification_key=TEST_SIGNING_SECRET,
                expected_tenant_id=TENANT_GCC,
                now_utc=now + timedelta(days=400),
            )

    def test_pipeline_iso27001_readiness_and_license_audit_chain(self) -> None:
        repo = InMemorySovereignRepository()
        engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        pipeline = SovereignDefensePipeline(
            repository=repo,
            engine=engine,
            license_verification_key=TEST_SIGNING_SECRET,
        )

        ingestor = ActorPrincipal(sub="sa-agent-01", role="agent_ingestor", tenant_id=TENANT_BD)
        analyst = ActorPrincipal(sub="sa-analyst-01", role="soc_analyst", tenant_id=TENANT_BD)
        auditor = ActorPrincipal(
            sub="sa-auditor-01",
            role="auditor_readonly",
            tenant_id=TENANT_BD,
            mfa_verified=True,
        )
        auditor_no_mfa = ActorPrincipal(
            sub="sa-auditor-nomfa",
            role="auditor_readonly",
            tenant_id=TENANT_BD,
            mfa_verified=False,
        )
        cross_tenant_auditor = ActorPrincipal(
            sub="gcc-auditor-01",
            role="auditor_readonly",
            tenant_id=TENANT_GCC,
            mfa_verified=True,
        )

        # Ingest critical alert
        ingest_res = pipeline.ingest_event(
            ingestor,
            {
                "schema_version": "0.1.0",
                "event_id": "ffffffff-ffff-4fff-8fff-fffffffffff1",
                "tenant_id": TENANT_BD,
                "agent_id": "sa-web-01",
                "host": {"hostname": "core-app-01", "os": "linux", "arch": "amd64"},
                "event_type": "file_integrity",
                "severity_hint": "critical",
                "occurred_at": "2026-12-12T13:00:00Z",
                "payload": {"path": "/var/www/html/index.php", "action": "modified"},
            },
            request_id="p8-req-1",
        )
        alert_id = ingest_res["alerts_generated"][0]["alert_id"]

        # RBAC / MFA / ABAC guards
        with self.assertRaises(AuthorizationError):
            pipeline.generate_iso27001_evidence_pack(analyst, TENANT_BD)
        with self.assertRaises(AuthorizationError):
            pipeline.generate_iso27001_evidence_pack(auditor_no_mfa, TENANT_BD)
        with self.assertRaises(AuthorizationError):
            pipeline.generate_iso27001_evidence_pack(cross_tenant_auditor, TENANT_BD)

        # Initial ISO 27001 pack before triage and license verification
        before_res = pipeline.generate_iso27001_evidence_pack(
            auditor,
            TENANT_BD,
            region="south_asia",
            deployment_profile="connected",
            request_id="p8-iso-1",
        )
        before_pack = before_res["evidence_pack"]
        self.assertTrue(before_pack["readiness_tracking_only"])
        self.assertEqual(before_pack["summary"]["open_critical_alerts"], 1)
        self.assertFalse(before_pack["summary"]["license_entitlement_verified"])
        self.assertLess(before_pack["summary"]["readiness_score_pct"], 100.0)

        # Triage critical alert & verify valid signed commercial license
        pipeline.triage_alert(
            analyst,
            TENANT_BD,
            alert_id,
            new_status="resolved",
            note="Verified patched maintenance release checksum.",
            request_id="p8-triage-1",
        )

        now = datetime.now(timezone.utc)
        valid_token = issue_signed_license(
            {
                "license_id": "LIC-SA-2026-099",
                "tenant_id": TENANT_BD,
                "organization": "Regional Bank PLC",
                "tier": "enterprise_connected",
                "region": "south_asia",
                "deployment_profile": "connected",
                "max_endpoints": 2500,
                "issued_at": (now - timedelta(hours=1)).isoformat(),
                "expires_at": (now + timedelta(days=365)).isoformat(),
                "features": ["fim", "sigma_detect", "worm_audit"],
            },
            TEST_SIGNING_SECRET,
        )
        lic_res = pipeline.verify_tenant_license(
            auditor,
            TENANT_BD,
            valid_token,
            deployment_profile="connected",
            region="south_asia",
            request_id="p8-lic-1",
        )
        self.assertTrue(lic_res["entitlement"]["valid"])

        after_res = pipeline.generate_iso27001_evidence_pack(
            auditor,
            TENANT_BD,
            region="south_asia",
            deployment_profile="connected",
            request_id="p8-iso-2",
        )
        after_pack = after_res["evidence_pack"]
        self.assertEqual(after_pack["summary"]["open_critical_alerts"], 0)
        self.assertTrue(after_pack["summary"]["license_entitlement_verified"])
        self.assertEqual(after_pack["summary"]["readiness_score_pct"], 100.0)

        chain = pipeline.verify_tenant_audit_chain(auditor, TENANT_BD)
        self.assertTrue(chain["valid"])
        self.assertEqual(chain["checked_entries"], 5)

    def test_invalid_region_and_regional_helm_overlays(self) -> None:
        with self.assertRaises(ValueError):
            load_settings({"GOVSHIELD_REGION": "mars_orbit"})

        with self.assertRaises(ValueError):
            build_iso27001_readiness_pack(
                tenant_id=TENANT_BD,
                region="unknown_region",
                deployment_profile="connected",
                rules_loaded=4,
                ai_provider="deterministic",
                alerts=[],
                audit_entries=[],
                worm_chain_valid=True,
                license_verified=False,
            )

        for overlay in ("values-south-asia.yaml", "values-gcc.yaml"):
            content = (HELM_DIR / overlay).read_text(encoding="utf-8")
            self.assertIn("zeroEgress: true", content)
            self.assertNotIn("0.0.0.0/0", content)


if __name__ == "__main__":
    unittest.main()
