from __future__ import annotations

import os
import pathlib
import time
import unittest
from unittest.mock import patch
from urllib.parse import urlencode

os.environ["GOVSHIELD_TESTING"] = "1"
TEST_HS256_SECRET = "phase0-test-hs256-secret-minimum-32-chars-ok"
os.environ["GOVSHIELD_OIDC_HS256_SECRET"] = TEST_HS256_SECRET

from app.core import oidc as oidc_module
from app.core.config import load_settings
from app.core.oidc import (
    RevocationStoreUnavailableError,
    TokenVerificationError,
    clear_revoked_jtis,
    is_jti_revoked,
    is_sid_revoked,
    is_sub_revoked,
    revoke_jti,
    revoke_sid,
    revoke_sub_before,
    sign_hs256_test_jwt,
    verify_oidc_jwt,
    verify_oidc_logout_token,
)

try:
    from fastapi.testclient import TestClient  # type: ignore
    from app.main import app as fastapi_app, settings as runtime_settings

    _HAS_FASTAPI = True
except ModuleNotFoundError:
    TestClient = None  # type: ignore
    fastapi_app = None
    runtime_settings = None
    _HAS_FASTAPI = False


ISSUER = "https://auth.govshield.local/realms/govshield"
API_AUDIENCE = "govshield-api"
CONSOLE_AUDIENCE = "govshield-console"


class Phase0AuthContainmentTests(unittest.TestCase):
    def setUp(self) -> None:
        clear_revoked_jtis()

    def tearDown(self) -> None:
        clear_revoked_jtis()

    def test_platform_settings_exposes_oidc_jwks_hs256_and_backchannel_audiences(self) -> None:
        s = load_settings(
            {
                "GOVSHIELD_OIDC_ISSUER": ISSUER,
                "GOVSHIELD_OIDC_AUDIENCE": API_AUDIENCE,
                "GOVSHIELD_OIDC_JWKS_URL": "https://govshield-keycloak:8443/realms/govshield/protocol/openid-connect/certs",
            }
        )
        self.assertTrue(hasattr(s, "oidc_jwks_url"))
        self.assertTrue(hasattr(s, "oidc_hs256_secret"))
        self.assertTrue(hasattr(s, "oidc_backchannel_audiences"))
        self.assertEqual(
            s.oidc_jwks_url,
            "https://govshield-keycloak:8443/realms/govshield/protocol/openid-connect/certs",
        )
        self.assertIn(CONSOLE_AUDIENCE, s.oidc_backchannel_audiences)
        self.assertIn(API_AUDIENCE, s.oidc_backchannel_audiences)

    def test_backchannel_logout_accepts_console_audience_and_blocks_jti_replay(self) -> None:
        now = time.time()
        settings = load_settings(
            {
                "GOVSHIELD_OIDC_ISSUER": ISSUER,
                "GOVSHIELD_OIDC_AUDIENCE": API_AUDIENCE,
            }
        )
        logout_token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": CONSOLE_AUDIENCE,
                "iat": now,
                "jti": "bcl-jti-console-01",
                "sid": "sid-console-phase0-01",
                "sub": "operator-phase0",
                "events": {"http://schemas.openid.net/event/backchannel-logout": {}},
            },
            TEST_HS256_SECRET,
        )

        verified = verify_oidc_logout_token(
            logout_token=logout_token,
            expected_issuer=ISSUER,
            expected_audience=settings.oidc_backchannel_audiences,
            hs256_secret=TEST_HS256_SECRET,
            now_epoch=now,
        )
        self.assertEqual(verified["sid"], "sid-console-phase0-01")
        self.assertEqual(verified["jti"], "bcl-jti-console-01")

        revoke_sid(verified["sid"] or "", ttl_seconds=600)
        revoke_jti(verified["jti"] or "", ttl_seconds=600)
        self.assertTrue(is_sid_revoked("sid-console-phase0-01"))
        self.assertTrue(is_jti_revoked("bcl-jti-console-01"))

        # Replay of the exact same logout_token MUST be rejected via logout jti anti-replay
        with self.assertRaises(TokenVerificationError) as ctx:
            verify_oidc_logout_token(
                logout_token=logout_token,
                expected_issuer=ISSUER,
                expected_audience=settings.oidc_backchannel_audiences,
                hs256_secret=TEST_HS256_SECRET,
                now_epoch=now,
            )
        self.assertIn("replay", str(ctx.exception).lower())

        # Access token carrying revoked sid MUST be rejected
        access_token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": API_AUDIENCE,
                "sub": "operator-phase0",
                "role": "soc_analyst",
                "tenant_id": "11111111-1111-4111-8111-111111111111",
                "sid": "sid-console-phase0-01",
                "jti": "acc-jti-phase0-01",
                "iat": now - 10,
                "exp": now + 600,
            },
            TEST_HS256_SECRET,
        )
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(
                token=access_token,
                expected_issuer=ISSUER,
                expected_audience=API_AUDIENCE,
                hs256_secret=TEST_HS256_SECRET,
                now_epoch=now,
            )

    def test_backchannel_logout_sub_only_revokes_prior_tokens_but_allows_new_login(self) -> None:
        now = time.time()
        logout_token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": CONSOLE_AUDIENCE,
                "iat": now,
                "jti": "bcl-jti-sub-only-01",
                "sub": "operator-sub-only",
                "events": {"http://schemas.openid.net/event/backchannel-logout": {}},
            },
            TEST_HS256_SECRET,
        )
        verified = verify_oidc_logout_token(
            logout_token=logout_token,
            expected_issuer=ISSUER,
            expected_audience={API_AUDIENCE, CONSOLE_AUDIENCE},
            hs256_secret=TEST_HS256_SECRET,
            now_epoch=now,
        )
        self.assertIsNone(verified["sid"])
        self.assertEqual(verified["sub"], "operator-sub-only")
        revoke_sub_before("operator-sub-only", revoked_before_epoch=now, ttl_seconds=600)
        self.assertTrue(is_sub_revoked("operator-sub-only", now - 5))

        old_token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": API_AUDIENCE,
                "sub": "operator-sub-only",
                "role": "soc_analyst",
                "tenant_id": "11111111-1111-4111-8111-111111111111",
                "jti": "acc-old-sub-01",
                "iat": now - 5,
                "exp": now + 600,
            },
            TEST_HS256_SECRET,
        )
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(
                token=old_token,
                expected_issuer=ISSUER,
                expected_audience=API_AUDIENCE,
                hs256_secret=TEST_HS256_SECRET,
                now_epoch=now,
            )

        new_token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": API_AUDIENCE,
                "sub": "operator-sub-only",
                "role": "soc_analyst",
                "tenant_id": "11111111-1111-4111-8111-111111111111",
                "jti": "acc-new-sub-02",
                "iat": now + 10,
                "exp": now + 600,
            },
            TEST_HS256_SECRET,
        )
        actor = verify_oidc_jwt(
            token=new_token,
            expected_issuer=ISSUER,
            expected_audience=API_AUDIENCE,
            hs256_secret=TEST_HS256_SECRET,
            now_epoch=now + 11,
        )
        self.assertEqual(actor.sub, "operator-sub-only")

    def test_hs256_rejected_outside_testing_even_if_secret_supplied(self) -> None:
        now = time.time()
        token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": API_AUDIENCE,
                "sub": "analyst-hs256",
                "role": "soc_analyst",
                "tenant_id": "11111111-1111-4111-8111-111111111111",
                "jti": "acc-hs256-prod-block",
                "iat": now,
                "exp": now + 600,
            },
            TEST_HS256_SECRET,
        )
        logout_token = sign_hs256_test_jwt(
            {
                "iss": ISSUER,
                "aud": CONSOLE_AUDIENCE,
                "iat": now,
                "jti": "bcl-hs256-prod-block",
                "sid": "sid-hs256-prod-block",
                "events": {"http://schemas.openid.net/event/backchannel-logout": {}},
            },
            TEST_HS256_SECRET,
        )
        with patch.dict(os.environ, {"GOVSHIELD_TESTING": "0"}):
            with self.assertRaises(TokenVerificationError) as ctx1:
                verify_oidc_jwt(
                    token=token,
                    expected_issuer=ISSUER,
                    expected_audience=API_AUDIENCE,
                    hs256_secret=TEST_HS256_SECRET,
                    now_epoch=now,
                )
            self.assertIn("HS256", str(ctx1.exception))

            with self.assertRaises(TokenVerificationError) as ctx2:
                verify_oidc_logout_token(
                    logout_token=logout_token,
                    expected_issuer=ISSUER,
                    expected_audience=CONSOLE_AUDIENCE,
                    hs256_secret=TEST_HS256_SECRET,
                    now_epoch=now,
                )
            self.assertIn("HS256", str(ctx2.exception))

    def test_revocation_write_fails_closed_when_redis_unavailable_in_production(self) -> None:
        class BrokenRedis:
            def setex(self, *_args, **_kwargs):
                raise ConnectionError("redis down")

        prev_client = oidc_module._REVOCATION_REDIS_CLIENT
        oidc_module._REVOCATION_REDIS_CLIENT = BrokenRedis()
        try:
            with patch.dict(os.environ, {"GOVSHIELD_TESTING": "0"}):
                with self.assertRaises(RevocationStoreUnavailableError):
                    revoke_jti("jti-broken-redis", ttl_seconds=300)
                with self.assertRaises(RevocationStoreUnavailableError):
                    revoke_sid("sid-broken-redis", ttl_seconds=300)
                with self.assertRaises(RevocationStoreUnavailableError):
                    revoke_sub_before("sub-broken-redis", ttl_seconds=300)
        finally:
            oidc_module._REVOCATION_REDIS_CLIENT = prev_client

    def test_fastapi_main_phase0_security_wiring_contracts(self) -> None:
        main_src = (pathlib.Path(__file__).resolve().parents[1] / "app" / "main.py").read_text(
            encoding="utf-8"
        )
        self.assertIn("GOVSHIELD_OIDC_HS256_SECRET is strictly forbidden outside GOVSHIELD_TESTING=1", main_src)
        self.assertIn("expected_audience=settings.oidc_backchannel_audiences", main_src)
        self.assertIn("except RevocationStoreUnavailableError", main_src)
        self.assertIn("revoke_sub_before(sub", main_src)

    @unittest.skipUnless(_HAS_FASTAPI, "fastapi package not installed in lightweight sandbox python")
    def test_fastapi_http_backchannel_logout_end_to_end(self) -> None:
        assert TestClient is not None and fastapi_app is not None and runtime_settings is not None
        client = TestClient(fastapi_app)
        now = time.time()
        logout_token = sign_hs256_test_jwt(
            {
                "iss": runtime_settings.oidc_issuer,
                "aud": CONSOLE_AUDIENCE,
                "iat": now,
                "jti": "bcl-http-e2e-01",
                "sid": "sid-http-e2e-01",
                "sub": "operator-http-e2e",
                "events": {"http://schemas.openid.net/event/backchannel-logout": {}},
            },
            TEST_HS256_SECRET,
        )
        resp = client.post(
            "/api/v1/auth/backchannel-logout",
            content=urlencode({"logout_token": logout_token}),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(resp.status_code, 200, resp.text)
        replay = client.post(
            "/api/v1/auth/backchannel-logout",
            content=urlencode({"logout_token": logout_token}),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        self.assertEqual(replay.status_code, 400)


if __name__ == "__main__":
    unittest.main()
