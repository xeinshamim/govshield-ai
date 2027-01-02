from __future__ import annotations

import json
import os
import pathlib
import time
import unittest
from unittest.mock import patch

import app.core.oidc as oidc
from app.core.oidc import (
    RevocationStoreUnavailableError,
    TokenVerificationError,
    clear_revoked_jtis,
    consume_jti_once,
    sign_hs256_test_jwt,
    validate_oidc_issuer_url,
    verify_oidc_jwt,
)

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
MAIN_PY_PATH = REPO_ROOT / "services" / "api" / "app" / "main.py"
REALM_JSON_PATH = REPO_ROOT / "infrastructure" / "keycloak" / "govshield-realm.json"
FIRESTORE_RULES_PATH = REPO_ROOT / "firestore.rules"
ISSUER = "https://iam.govshield.local/realms/govshield"
AUDIENCE = "govshield-api"
TEST_SECRET = "govshield-phase4-api-keycloak-test-secret-0123456789"


class _FakeRedisSetNx:
    def __init__(self, fail: bool = False) -> None:
        self.keys: set[str] = set()
        self.fail = fail

    def set(self, key: str, value: str, ex: int | None = None, nx: bool = False) -> bool:
        if self.fail:
            raise RuntimeError("redis cluster unreachable")
        if nx and key in self.keys:
            return False
        self.keys.add(key)
        return True


class Phase4ApiKeycloakAndRulesHardeningTest(unittest.TestCase):
    def tearDown(self) -> None:
        clear_revoked_jtis()
        oidc._REVOCATION_REDIS_CLIENT = None

    def test_validate_oidc_issuer_url_enforces_https_in_production(self) -> None:
        with patch.dict(
            os.environ,
            {"GOVSHIELD_TESTING": "0", "GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC": "false"},
        ):
            validate_oidc_issuer_url("https://iam.govshield.local/realms/govshield")
            with self.assertRaises(TokenVerificationError):
                validate_oidc_issuer_url("http://keycloak:8080/realms/govshield")
            with self.assertRaises(TokenVerificationError):
                validate_oidc_issuer_url("https://user:pass@iam.govshield.local/realms/govshield")

        with patch.dict(
            os.environ,
            {"GOVSHIELD_TESTING": "0", "GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC": "true"},
        ):
            validate_oidc_issuer_url("http://keycloak:8080/realms/govshield")

    def test_verify_oidc_jwt_propagates_verified_jti_sid_and_iat(self) -> None:
        now = int(time.time())
        token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": AUDIENCE,
                "sub": "soc-lead-p4",
                "realm_access": {"roles": ["soc_lead"]},
                "tenant_id": "11111111-1111-4111-8111-111111111111",
                "amr": ["pwd", "totp"],
                "jti": "jti-phase4-verified-001",
                "sid": "sid-phase4-verified-001",
                "iat": now - 5,
                "exp": now + 600,
            },
            TEST_SECRET,
        )
        actor = verify_oidc_jwt(
            token=token,
            expected_issuer=ISSUER,
            expected_audience=AUDIENCE,
            hs256_secret=TEST_SECRET,
            now_epoch=now,
        )
        self.assertEqual(actor.jti, "jti-phase4-verified-001")
        self.assertEqual(actor.sid, "sid-phase4-verified-001")
        self.assertEqual(actor.iat, float(now - 5))

    def test_consume_jti_once_is_atomic_and_fails_closed_in_production(self) -> None:
        # In-memory single-use atomicity
        self.assertTrue(consume_jti_once("bcl-p4-mem-1", ttl_seconds=300))
        self.assertFalse(consume_jti_once("bcl-p4-mem-1", ttl_seconds=300))

        # Redis SET EX NX cross-replica simulation
        fake_redis = _FakeRedisSetNx()
        oidc._REVOCATION_REDIS_CLIENT = fake_redis
        self.assertTrue(consume_jti_once("bcl-p4-redis-1", ttl_seconds=300))
        # Simulate second replica with empty local cache sharing the same Redis
        clear_revoked_jtis()
        self.assertFalse(consume_jti_once("bcl-p4-redis-1", ttl_seconds=300))

        # Store outage fails closed in production mode
        oidc._REVOCATION_REDIS_CLIENT = _FakeRedisSetNx(fail=True)
        with patch.dict(os.environ, {"GOVSHIELD_TESTING": "0"}):
            with self.assertRaises(RevocationStoreUnavailableError):
                consume_jti_once("bcl-p4-redis-outage", ttl_seconds=300)

    def test_fastapi_main_security_invariants(self) -> None:
        src = MAIN_PY_PATH.read_text(encoding="utf-8")

        # Startup HTTPS issuer guard
        self.assertIn("validate_oidc_issuer_url(settings.oidc_issuer)", src)

        # Wildcard CORS origin guard with credentials
        self.assertIn('origin.strip() != "*"', src)

        # RFC 6750 WWW-Authenticate and fail-closed 503 on revocation store outage
        self.assertIn('WWW-Authenticate', src)
        self.assertIn("except RevocationStoreUnavailableError as exc:", src)

        # /api/v1/auth/revoke uses verified actor.jti rather than raw base64 decoding
        revoke_section = src[src.index("def revoke_access_token"):src.index("def oidc_backchannel_logout")]
        self.assertNotIn("base64.urlsafe_b64decode", revoke_section)
        self.assertIn("actor.jti", revoke_section)

        # /api/v1/auth/backchannel-logout uses atomic consume_jti_once
        bcl_section = src[src.index("def oidc_backchannel_logout"):src.index('@app.get("/api/v1/ai/kill-switch/status")')]
        self.assertIn("consume_jti_once(jti, ttl_seconds=86400)", bcl_section)

        ai_gov_src = (MAIN_PY_PATH.parent / "handlers" / "ai_governance.py").read_text(encoding="utf-8")
        combined_src = src + "\n" + ai_gov_src

        # Canonical MFA-enforced roles in scoped AI kill switch (zero phantom roles)
        self.assertNotIn("soc_supervisor", combined_src)
        self.assertNotIn("agency_admin", combined_src)
        self.assertIn('is_tenant_admin = actor.role == "tenant_admin" and actor.mfa_verified', combined_src)

        # AI metadata GET endpoints enforce RBAC authorization
        for fn_name in (
            "def handle_list_ai_model_cards",
            "def handle_list_ai_model_rollouts",
            "def handle_get_ai_reliability_metrics",
        ):
            idx = ai_gov_src.index(fn_name)
            snippet = ai_gov_src[idx : idx + 350]
            self.assertIn("authorize_action(", snippet, f"Missing authorize_action in {fn_name}")

    def test_keycloak_realm_phase4_hardening(self) -> None:
        realm = json.loads(REALM_JSON_PATH.read_text(encoding="utf-8"))
        self.assertTrue(realm["verifyEmail"])
        self.assertTrue(realm["eventsEnabled"])
        self.assertTrue(realm["adminEventsEnabled"])
        self.assertTrue(realm["adminEventsDetailsEnabled"])
        self.assertEqual(realm["otpPolicyType"], "totp")
        self.assertEqual(realm["otpPolicyAlgorithm"], "HmacSHA256")
        self.assertEqual(realm["otpPolicyDigits"], 6)
        self.assertEqual(realm["otpPolicyPeriod"], 30)

        clients = {c["clientId"]: c for c in realm["clients"]}
        console = clients["govshield-console"]
        self.assertEqual(console["clientAuthenticatorType"], "client-secret")
        self.assertFalse(console["implicitFlowEnabled"])
        self.assertFalse(console["serviceAccountsEnabled"])

        for cid in ("govshield-desktop", "govshield-android", "govshield-ios"):
            client = clients[cid]
            self.assertFalse(client["fullScopeAllowed"])
            self.assertFalse(client["implicitFlowEnabled"])
            self.assertFalse(client["serviceAccountsEnabled"])

    def test_firestore_rules_blocks_tenant_admin_platform_superadmin_grant(self) -> None:
        rules = FIRESTORE_RULES_PATH.read_text(encoding="utf-8")
        self.assertIn("(incoming().role != 'PLATFORM_SUPER_ADMIN' || isPlatformAdmin())", rules)
        self.assertIn(
            "((incoming().role != 'PLATFORM_SUPER_ADMIN' && existing().role != 'PLATFORM_SUPER_ADMIN') || isPlatformAdmin())",
            rules,
        )


if __name__ == "__main__":
    unittest.main()
