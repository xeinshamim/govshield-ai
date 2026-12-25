from __future__ import annotations

import json
import pathlib
import threading
import time
import unittest
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from app.ai.providers import (
    InferenceProviderError,
    MAX_AI_RESPONSE_BYTES,
    OllamaProvider,
    _default_http_post,
)
from app.ai.service import SovereignAiAdvisor
from app.approvals.workflow import HumanApprovalRegistry
from app.core.oidc import (
    TokenVerificationError,
    sign_hs256_test_jwt,
    verify_oidc_jwt,
)
from app.core.security import ActorPrincipal, AuthorizationError
from app.detection.engine import DetectionEngine, load_rules_from_directory
from app.repositories.storage import InMemorySovereignRepository
from app.services.pipeline import SovereignDefensePipeline

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
RULES_DIR = pathlib.Path(__file__).resolve().parents[1] / "rules"
TENANT_A = "11111111-1111-4111-8111-111111111111"
TENANT_B = "22222222-2222-4222-8222-222222222222"


class _RedirectAndSizeHandler(BaseHTTPRequestHandler):
    mode = "redirect"

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def do_POST(self) -> None:
        if self.mode == "redirect":
            self.send_response(302)
            self.send_header("Location", "http://169.254.169.254/latest/meta-data/")
            self.end_headers()
            return
        if self.mode == "oversize":
            body = b'{"message":{"content":"' + (b"A" * (MAX_AI_RESPONSE_BYTES + 2048)) + b'"}}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        payload = json.dumps({"ok": True}).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


class SecurityReviewAndApprovalsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = InMemorySovereignRepository()
        self.engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        self.pipeline = SovereignDefensePipeline(
            repository=self.repo,
            engine=self.engine,
            license_verification_key="govshield-test-offline-hmac-signing-key-32bytes",
        )
        self.analyst = ActorPrincipal(
            sub="analyst-01",
            role="soc_analyst",
            tenant_id=TENANT_A,
            mfa_verified=True,
        )
        self.soc_lead_no_mfa = ActorPrincipal(
            sub="lead-no-mfa",
            role="soc_lead",
            tenant_id=TENANT_A,
            mfa_verified=False,
        )
        self.soc_lead_mfa = ActorPrincipal(
            sub="lead-mfa-01",
            role="soc_lead",
            tenant_id=TENANT_A,
            mfa_verified=True,
        )
        self.other_tenant_lead = ActorPrincipal(
            sub="lead-tenant-b",
            role="soc_lead",
            tenant_id=TENANT_B,
            mfa_verified=True,
        )

    def test_oidc_rejects_short_hs256_secret_and_recognizes_totp_aal2_mfa(self) -> None:
        issuer = "https://idp.govshield.local/realms/govshield"
        audience = "govshield-api"
        now = time.time()

        short_secret = "too-short-secret"
        tok_short = sign_hs256_test_jwt(
            {
                "iss": issuer,
                "aud": audience,
                "sub": "u-1",
                "tenant_id": TENANT_A,
                "realm_access": {"roles": ["soc_lead"]},
                "exp": int(now + 300),
            },
            short_secret,
        )
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(tok_short, issuer, audience, hs256_secret=short_secret, now_epoch=now)

        strong_secret = "govshield-oidc-strong-test-secret-32-chars-min"
        tok_totp = sign_hs256_test_jwt(
            {
                "iss": issuer,
                "aud": audience,
                "sub": "u-totp",
                "tenant_id": TENANT_A,
                "realm_access": {"roles": ["soc_lead"]},
                "amr": ["pwd", "totp"],
                "exp": int(now + 300),
            },
            strong_secret,
        )
        actor_totp = verify_oidc_jwt(
            tok_totp, issuer, audience, hs256_secret=strong_secret, now_epoch=now
        )
        self.assertTrue(actor_totp.mfa_verified)

        tok_aal2 = sign_hs256_test_jwt(
            {
                "iss": issuer,
                "aud": audience,
                "sub": "u-aal2",
                "tenant_id": TENANT_A,
                "realm_access": {"roles": ["soc_lead"]},
                "acr": "aal2",
                "exp": int(now + 300),
            },
            strong_secret,
        )
        actor_aal2 = verify_oidc_jwt(
            tok_aal2, issuer, audience, hs256_secret=strong_secret, now_epoch=now
        )
        self.assertTrue(actor_aal2.mfa_verified)

    def test_ai_http_transport_blocks_redirects_and_oversized_responses(self) -> None:
        server = ThreadingHTTPServer(("127.0.0.1", 0), _RedirectAndSizeHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        port = server.server_address[1]
        try:
            _RedirectAndSizeHandler.mode = "redirect"
            with self.assertRaises(InferenceProviderError):
                _default_http_post(
                    f"http://127.0.0.1:{port}/api/chat",
                    {"Content-Type": "application/json"},
                    {"ping": True},
                    timeout_seconds=3.0,
                )

            _RedirectAndSizeHandler.mode = "oversize"
            with self.assertRaises(InferenceProviderError):
                _default_http_post(
                    f"http://127.0.0.1:{port}/api/chat",
                    {"Content-Type": "application/json"},
                    {"ping": True},
                    timeout_seconds=3.0,
                )

            # End-to-end advisor gracefully degrades to deterministic fallback when redirected
            _RedirectAndSizeHandler.mode = "redirect"
            provider = OllamaProvider(
                base_url=f"http://127.0.0.1:{port}",
                model_name="llama3.1:8b-instruct",
                allowed_hosts=frozenset({"127.0.0.1"}),
            )
            advisor = SovereignAiAdvisor(primary_provider=provider)
            analysis = advisor.analyze_alert(
                {
                    "alert_id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                    "rule_id": "gs-proc-reverse-shell",
                    "severity": "critical",
                    "title_bn": "রিভার্স শেল",
                    "title_en": "Reverse Shell",
                    "mitre_techniques": ["T1059.004"],
                    "source_event_ids": ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"],
                },
                [],
            )
            self.assertEqual(analysis["inference_mode"], "deterministic_fallback")
        finally:
            server.shutdown()
            server.server_close()

    def test_dual_control_human_approval_gate_and_worm_chain(self) -> None:
        # Analysts cannot request production_deploy or privileged_operation
        with self.assertRaises(AuthorizationError):
            self.pipeline.request_human_approval(
                actor=self.analyst,
                tenant_id=TENANT_A,
                category="production_deploy",
                action_name="helm_upgrade_prod",
                target_resource="govshield-system/v1.8.0",
                justification="Promote verified v1.8.0 release artifact.",
            )

        # Analyst can request incident_response containment approval
        req = self.pipeline.request_human_approval(
            actor=self.analyst,
            tenant_id=TENANT_A,
            category="incident_response",
            action_name="host_quarantine",
            target_resource="host:edge-web-01",
            justification="Contain confirmed reverse-shell process T1059.004.",
        )
        approval_id = req["approval"]["approval_id"]
        self.assertEqual(req["approval"]["status"], "pending")

        # Cannot execute before human approval
        with self.assertRaises(AuthorizationError):
            self.pipeline.execute_approved_action(
                actor=self.soc_lead_mfa,
                tenant_id=TENANT_A,
                approval_id=approval_id,
                expected_category="incident_response",
            )

        # Analyst lacks rules:manage permission to approve
        with self.assertRaises(AuthorizationError):
            self.pipeline.decide_human_approval(
                actor=self.analyst,
                tenant_id=TENANT_A,
                approval_id=approval_id,
                decision="approved",
                note="Attempting self approval",
            )

        # Approver without MFA is denied
        with self.assertRaises(AuthorizationError):
            self.pipeline.decide_human_approval(
                actor=self.soc_lead_no_mfa,
                tenant_id=TENANT_A,
                approval_id=approval_id,
                decision="approved",
                note="No MFA claim",
            )

        # Cross-tenant approver is denied
        with self.assertRaises(AuthorizationError):
            self.pipeline.decide_human_approval(
                actor=self.other_tenant_lead,
                tenant_id=TENANT_A,
                approval_id=approval_id,
                decision="approved",
                note="Cross-tenant override attempt",
            )

        # Self-approval even by an MFA-verified soc_lead requester is prohibited
        lead_req = self.pipeline.request_human_approval(
            actor=self.soc_lead_mfa,
            tenant_id=TENANT_A,
            category="privileged_operation",
            action_name="rotate_ingest_ca",
            target_resource="govshield-ingest/ca",
            justification="Scheduled sovereign mTLS CA certificate rotation.",
        )
        with self.assertRaises(AuthorizationError):
            self.pipeline.decide_human_approval(
                actor=self.soc_lead_mfa,
                tenant_id=TENANT_A,
                approval_id=lead_req["approval"]["approval_id"],
                decision="approved",
                note="Self approval must fail four-eyes control",
            )

        # Independent MFA-verified soc_lead approves analyst's incident_response request
        decided = self.pipeline.decide_human_approval(
            actor=self.soc_lead_mfa,
            tenant_id=TENANT_A,
            approval_id=approval_id,
            decision="approved",
            note="Verified reverse shell evidence; approved host quarantine.",
        )
        self.assertEqual(decided["approval"]["status"], "approved")
        self.assertEqual(decided["approval"]["decided_by_sub"], self.soc_lead_mfa.sub)

        # Wrong category cannot reuse an incident_response approval for production_deploy
        with self.assertRaises(AuthorizationError):
            self.pipeline.execute_approved_action(
                actor=self.soc_lead_mfa,
                tenant_id=TENANT_A,
                approval_id=approval_id,
                expected_category="production_deploy",
            )

        # Single-use execution succeeds once
        executed = self.pipeline.execute_approved_action(
            actor=self.soc_lead_mfa,
            tenant_id=TENANT_A,
            approval_id=approval_id,
            expected_category="incident_response",
        )
        self.assertTrue(executed["executed"])
        self.assertEqual(executed["execution_scope"], "governance_approval_ledger_only")
        self.assertFalse(executed["connector_executed"])
        self.assertFalse(executed["target_state_verified"])
        self.assertIn("No external firewall", executed["verification_notice"])
        self.assertIsNotNone(executed["approval"]["executed_at"])

        # Replay attempt is blocked
        with self.assertRaises(ValueError):
            self.pipeline.execute_approved_action(
                actor=self.soc_lead_mfa,
                tenant_id=TENANT_A,
                approval_id=approval_id,
                expected_category="incident_response",
            )

        # WORM audit chain captures all steps with cryptographic hash linkage
        chain = self.pipeline.verify_tenant_audit_chain(self.soc_lead_mfa, TENANT_A)
        self.assertTrue(chain["valid"])
        self.assertGreaterEqual(chain["checked_entries"], 4)

    def test_expired_approval_cannot_execute(self) -> None:
        registry = HumanApprovalRegistry()
        req = registry.create_request(
            tenant_id=TENANT_A,
            actor=self.soc_lead_mfa,
            category="production_deploy",
            action_name="helm_upgrade",
            target_resource="govshield-system/v1.8.0",
            justification="Deploy signed release tag v1.8.0 to production.",
            ttl_minutes=5,
        )
        second_approver = ActorPrincipal(
            sub="tenant-admin-02",
            role="tenant_admin",
            tenant_id=TENANT_A,
            mfa_verified=True,
        )
        registry.decide_request(
            tenant_id=TENANT_A,
            approval_id=req["approval_id"],
            approver=second_approver,
            decision="approved",
            note="Approved within change window",
        )
        future = datetime.now(timezone.utc) + timedelta(minutes=10)
        with self.assertRaises(AuthorizationError):
            registry.consume_approved_execution(
                tenant_id=TENANT_A,
                approval_id=req["approval_id"],
                expected_category="production_deploy",
                now_utc=future,
            )

    def test_endpoint_ingest_and_cicd_governance_invariants(self) -> None:
        mtls_go = (REPO_ROOT / "agents" / "linux-endpoint" / "internal" / "transport" / "mtls.go").read_text(
            encoding="utf-8"
        )
        self.assertIn('parsedURL.Scheme != "https"', mtls_go)
        self.assertIn("tls.VersionTLS13", mtls_go)
        self.assertIn("io.LimitReader(resp.Body, 4096)", mtls_go)

        ingest_go = (REPO_ROOT / "services" / "ingest" / "cmd" / "ingest" / "main.go").read_text(
            encoding="utf-8"
        )
        self.assertIn("tls.RequireAndVerifyClientCert", ingest_go)
        self.assertIn("subtle.ConstantTimeCompare", ingest_go)
        self.assertIn("GOVSHIELD_ALLOW_INSECURE_LOCAL_INGEST", ingest_go)

        gh_cd = (REPO_ROOT / ".github" / "workflows" / "cd-release-rollback.yml").read_text(
            encoding="utf-8"
        )
        self.assertIn("production-approval", gh_cd)
        self.assertIn("helm rollback govshield", gh_cd)

        gl_ci = (REPO_ROOT / ".gitlab-ci.yml").read_text(encoding="utf-8")
        self.assertIn("when: manual", gl_ci)
        self.assertIn("deploy_production:", gl_ci)
        self.assertIn("rollback_production:", gl_ci)
        self.assertIn("helm rollback govshield", gl_ci)


if __name__ == "__main__":
    unittest.main()
