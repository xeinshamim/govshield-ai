from __future__ import annotations

import json
import pathlib
import time
import unittest

from app.core.oidc import (
    TokenVerificationError,
    _b64url_encode,
    clear_revoked_jtis,
    is_sid_revoked,
    revoke_sid,
    sign_hs256_test_jwt,
    verify_oidc_jwt,
    verify_oidc_logout_token,
)
from app.core.security import (
    MFA_MANDATORY_ROLES,
    AuthorizationError,
    authorize_action,
)

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
REALM_JSON_PATH = REPO_ROOT / "infrastructure" / "keycloak" / "govshield-realm.json"
ISSUER = "https://iam.govshield.local/realms/govshield"
AUDIENCE = "govshield-api"
TEST_SECRET = "govshield-phase5-keycloak-mfa-test-secret-0123456789"
TENANT_A = "11111111-1111-4111-8111-111111111111"
TENANT_B = "22222222-2222-4222-8222-222222222222"


class Phase5KeycloakAndMfaVerificationTest(unittest.TestCase):
    def tearDown(self) -> None:
        clear_revoked_jtis()

    def test_keycloak_realm_json_enforces_mfa_pkce_lockout_and_refresh_rotation(self) -> None:
        realm = json.loads(REALM_JSON_PATH.read_text(encoding="utf-8"))

        self.assertEqual(realm["realm"], "govshield")
        self.assertEqual(realm["sslRequired"], "all")
        self.assertFalse(realm["registrationAllowed"])
        self.assertFalse(realm["duplicateEmailsAllowed"])
        self.assertFalse(realm["resetPasswordAllowed"])

        # Brute-force account lockout
        self.assertTrue(realm["bruteForceProtected"])
        self.assertLessEqual(realm["failureFactor"], 5)
        self.assertGreaterEqual(realm["maxFailureWaitSeconds"], 600)

        # Short-lived access tokens & strict refresh token rotation
        self.assertLessEqual(realm["accessTokenLifespan"], 900)
        self.assertTrue(realm["revokeRefreshToken"])
        self.assertEqual(realm["refreshTokenMaxReuse"], 0)
        self.assertLessEqual(realm["ssoSessionIdleTimeout"], 1800)
        self.assertLessEqual(realm["ssoSessionMaxLifespan"], 28800)

        # Required MFA actions: TOTP default + WebAuthn enabled
        req_actions = {a["alias"]: a for a in realm["requiredActions"]}
        self.assertIn("CONFIGURE_TOTP", req_actions)
        self.assertTrue(req_actions["CONFIGURE_TOTP"]["enabled"])
        self.assertTrue(req_actions["CONFIGURE_TOTP"]["defaultAction"])
        self.assertIn("webauthn-register", req_actions)
        self.assertTrue(req_actions["webauthn-register"]["enabled"])

        # Clients: PKCE S256 on console, bearerOnly on API, no direct password grants
        clients = {c["clientId"]: c for c in realm["clients"]}
        console = clients["govshield-console"]
        self.assertTrue(console["standardFlowEnabled"])
        self.assertFalse(console["directAccessGrantsEnabled"])
        self.assertEqual(console["attributes"]["pkce.code.challenge.method"], "S256")
        for uri in console["redirectUris"]:
            self.assertTrue(uri.startswith("https://"), f"Non-HTTPS redirect URI: {uri}")

        mapper_names = {m["name"] for m in console["protocolMappers"]}
        self.assertTrue(
            {
                "tenant-id-mapper",
                "govshield-api-audience-mapper",
                "acr-mfa-level-mapper",
                "amr-mfa-method-mapper",
            }.issubset(mapper_names)
        )

        api_client = clients["govshield-api"]
        self.assertTrue(api_client["bearerOnly"])
        self.assertFalse(api_client["publicClient"])
        self.assertFalse(api_client["directAccessGrantsEnabled"])

    def test_oidc_jwt_rejects_unsigned_invalid_sig_wrong_iss_aud_expired_and_future_nbf(self) -> None:
        now = time.time()
        base_claims = {
            "iss": ISSUER,
            "aud": AUDIENCE,
            "sub": "soc-lead-dhaka",
            "realm_access": {"roles": ["soc_lead"]},
            "tenant_id": TENANT_A,
            "amr": ["pwd", "totp"],
            "acr": "aal2",
            "exp": now + 600,
            "nbf": now - 10,
        }

        # Valid token succeeds
        valid_token = sign_hs256_test_jwt(base_claims, TEST_SECRET)
        actor = verify_oidc_jwt(
            token=valid_token,
            expected_issuer=ISSUER,
            expected_audience=AUDIENCE,
            hs256_secret=TEST_SECRET,
            now_epoch=now,
        )
        self.assertEqual(actor.sub, "soc-lead-dhaka")
        self.assertEqual(actor.role, "soc_lead")
        self.assertTrue(actor.mfa_verified)

        # alg=none rejected
        unsigned_hdr = _b64url_encode(json.dumps({"alg": "none", "typ": "JWT"}).encode("utf-8"))
        payload_b64 = _b64url_encode(json.dumps(base_claims).encode("utf-8"))
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(f"{unsigned_hdr}.{payload_b64}.", ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)

        # Invalid signature rejected
        wrong_sig = sign_hs256_test_jwt(base_claims, "different-secret-key-that-must-fail-verification-9999")
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(wrong_sig, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)

        # Wrong issuer rejected
        wrong_iss = sign_hs256_test_jwt(dict(base_claims, iss="https://evil.example/realms/govshield"), TEST_SECRET)
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(wrong_iss, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)

        # Wrong audience rejected
        wrong_aud = sign_hs256_test_jwt(dict(base_claims, aud="other-service"), TEST_SECRET)
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(wrong_aud, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)

        # Expired token rejected
        expired = sign_hs256_test_jwt(dict(base_claims, exp=now - 5), TEST_SECRET)
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(expired, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)

        # Future nbf rejected
        future_nbf = sign_hs256_test_jwt(dict(base_claims, nbf=now + 120), TEST_SECRET)
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(future_nbf, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)

    def test_mfa_enforced_for_all_privileged_roles_and_cross_tenant_abac_denied(self) -> None:
        now = time.time()
        role_permission_map = {
            "platform_superadmin": "tenants:manage",
            "tenant_admin": "rules:manage",
            "soc_lead": "rules:manage",
            "auditor_readonly": "audit_logs:read",
        }
        self.assertEqual(set(role_permission_map.keys()), set(MFA_MANDATORY_ROLES))

        for role, perm in role_permission_map.items():
            # Without MFA (pwd only, aal1) -> denied
            no_mfa_token = sign_hs256_test_jwt(
                {
                    "iss": ISSUER,
                    "aud": AUDIENCE,
                    "sub": f"user-{role}",
                    "realm_access": {"roles": [role]},
                    "tenant_id": TENANT_A,
                    "amr": ["pwd"],
                    "acr": "aal1",
                    "exp": now + 300,
                },
                TEST_SECRET,
            )
            actor_no_mfa = verify_oidc_jwt(no_mfa_token, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)
            self.assertFalse(actor_no_mfa.mfa_verified)
            with self.assertRaises(AuthorizationError):
                authorize_action(actor_no_mfa, perm, target_tenant_id=TENANT_A)

            # With WebAuthn/TOTP MFA -> allowed on own tenant
            mfa_token = sign_hs256_test_jwt(
                {
                    "iss": ISSUER,
                    "aud": AUDIENCE,
                    "sub": f"user-{role}",
                    "realm_access": {"roles": [role]},
                    "tenant_id": TENANT_A,
                    "amr": ["pwd", "webauthn"],
                    "acr": "aal3",
                    "exp": now + 300,
                },
                TEST_SECRET,
            )
            actor_mfa = verify_oidc_jwt(mfa_token, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)
            self.assertTrue(actor_mfa.mfa_verified)
            authorize_action(actor_mfa, perm, target_tenant_id=TENANT_A)

            # Tenant-scoped privileged roles are blocked cross-tenant even with MFA
            if role != "platform_superadmin":
                with self.assertRaises(AuthorizationError):
                    authorize_action(actor_mfa, perm, target_tenant_id=TENANT_B)

        # WORM audit mutation is unconditionally blocked even for platform_superadmin + MFA
        super_token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": AUDIENCE,
                "sub": "superadmin-1",
                "realm_access": {"roles": ["platform_superadmin"]},
                "tenant_id": TENANT_A,
                "amr": ["pwd", "totp"],
                "exp": now + 300,
            },
            TEST_SECRET,
        )
        super_actor = verify_oidc_jwt(super_token, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)
        with self.assertRaises(AuthorizationError):
            authorize_action(super_actor, "audit_logs:delete", target_tenant_id=TENANT_A)

    def test_backchannel_logout_revokes_sid_and_rejects_stale_or_replayed_tokens(self) -> None:
        now = time.time()
        logout_token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": AUDIENCE,
                "iat": now,
                "jti": "bcl-phase5-001",
                "sid": "kc-session-phase5-88",
                "sub": "analyst-phase5",
                "events": {"http://schemas.openid.net/event/backchannel-logout": {}},
            },
            TEST_SECRET,
        )
        verified = verify_oidc_logout_token(logout_token, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)
        self.assertEqual(verified["sid"], "kc-session-phase5-88")

        revoke_sid(verified["sid"] or "", ttl_seconds=600)
        self.assertTrue(is_sid_revoked("kc-session-phase5-88"))

        revoked_access = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": AUDIENCE,
                "sub": "analyst-phase5",
                "role": "soc_analyst",
                "tenant_id": TENANT_A,
                "sid": "kc-session-phase5-88",
                "exp": now + 300,
            },
            TEST_SECRET,
        )
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(revoked_access, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)

        # Stale iat (>600s old) rejected
        stale_logout = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": AUDIENCE,
                "iat": now - 900,
                "jti": "bcl-stale",
                "sid": "kc-session-stale",
                "events": {"http://schemas.openid.net/event/backchannel-logout": {}},
            },
            TEST_SECRET,
        )
        with self.assertRaises(TokenVerificationError):
            verify_oidc_logout_token(stale_logout, ISSUER, AUDIENCE, hs256_secret=TEST_SECRET, now_epoch=now)


if __name__ == "__main__":
    unittest.main()
