from __future__ import annotations

import base64
import json
import os
import time
import unittest
from unittest.mock import patch

from app.core.oidc import (
    TokenVerificationError,
    clear_revoked_jtis,
    sign_hs256_test_jwt,
    verify_oidc_jwt,
    verify_oidc_logout_token,
)

TEST_SECRET = "govshield-phase1-unit-test-secret-minimum-32-chars"
TEST_ISSUER = "https://auth.govshield.local/realms/govshield"
TEST_AUD = "govshield-api"


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _unsigned_like_rs256_jwt(header: dict, claims: dict) -> str:
    h = _b64url(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p = _b64url(json.dumps(claims, separators=(",", ":")).encode("utf-8"))
    return f"{h}.{p}.ZmFrZS1zaWduYXR1cmU"


def _base_claims(now: int) -> dict:
    return {
        "iss": TEST_ISSUER,
        "aud": TEST_AUD,
        "sub": "analyst-phase1",
        "iat": now - 5,
        "exp": now + 600,
        "jti": "jti-phase1-001",
        "typ": "Bearer",
        "realm_access": {"roles": ["soc_analyst"]},
        "tenant_id": "11111111-1111-4111-8111-111111111111",
    }


class Phase1JwtHardeningTests(unittest.TestCase):
    def setUp(self) -> None:
        clear_revoked_jtis()

    def tearDown(self) -> None:
        clear_revoked_jtis()

    def test_accepts_valid_bearer_access_token_with_jti(self) -> None:
        now = int(time.time())
        token = sign_hs256_test_jwt(_base_claims(now), TEST_SECRET)
        principal = verify_oidc_jwt(
            token,
            expected_issuer=TEST_ISSUER,
            expected_audience=TEST_AUD,
            hs256_secret=TEST_SECRET,
            now_epoch=now,
            require_jti=True,
        )
        self.assertEqual(principal.sub, "analyst-phase1")
        self.assertEqual(principal.role, "soc_analyst")

    def test_rejects_id_token_and_refresh_token_as_access_token(self) -> None:
        now = int(time.time())
        for bad_typ in ("ID", "Refresh", "Logout", "logout+jwt", "Offline"):
            claims = _base_claims(now)
            claims["typ"] = bad_typ
            token = sign_hs256_test_jwt(claims, TEST_SECRET)
            with self.assertRaisesRegex(TokenVerificationError, "Disallowed token type"):
                verify_oidc_jwt(
                    token,
                    expected_issuer=TEST_ISSUER,
                    expected_audience=TEST_AUD,
                    hs256_secret=TEST_SECRET,
                    now_epoch=now,
                )

    def test_rejects_nonce_and_events_claims_and_logout_header_in_access_token(self) -> None:
        now = int(time.time())

        # ID token carrying nonce claim (even without typ=ID)
        nonce_claims = _base_claims(now)
        nonce_claims["nonce"] = "oidc-pkce-nonce-123"
        with self.assertRaisesRegex(TokenVerificationError, "nonce"):
            verify_oidc_jwt(
                sign_hs256_test_jwt(nonce_claims, TEST_SECRET),
                expected_issuer=TEST_ISSUER,
                expected_audience=TEST_AUD,
                hs256_secret=TEST_SECRET,
                now_epoch=now,
            )

        # Back-channel logout token carrying events claim
        events_claims = _base_claims(now)
        events_claims["events"] = {
            "http://schemas.openid.net/event/backchannel-logout": {}
        }
        with self.assertRaisesRegex(TokenVerificationError, "events"):
            verify_oidc_jwt(
                sign_hs256_test_jwt(events_claims, TEST_SECRET),
                expected_issuer=TEST_ISSUER,
                expected_audience=TEST_AUD,
                hs256_secret=TEST_SECRET,
                now_epoch=now,
            )

        # Explicit RFC 7519 header typ=logout+jwt rejected before signature verification
        logout_hdr_token = _unsigned_like_rs256_jwt(
            {"alg": "RS256", "typ": "logout+jwt"},
            _base_claims(now),
        )
        with self.assertRaisesRegex(TokenVerificationError, "logout_token"):
            verify_oidc_jwt(
                logout_hdr_token,
                expected_issuer=TEST_ISSUER,
                expected_audience=TEST_AUD,
                jwks_url="https://auth.govshield.local/certs",
                now_epoch=now,
            )

    def test_requires_jti_when_enforced_or_outside_testing(self) -> None:
        now = int(time.time())
        claims = _base_claims(now)
        claims.pop("jti")
        token = sign_hs256_test_jwt(claims, TEST_SECRET)

        # Explicit require_jti=True rejects missing jti
        with self.assertRaisesRegex(TokenVerificationError, "jti"):
            verify_oidc_jwt(
                token,
                expected_issuer=TEST_ISSUER,
                expected_audience=TEST_AUD,
                hs256_secret=TEST_SECRET,
                now_epoch=now,
                require_jti=True,
            )

        # Outside GOVSHIELD_TESTING=1, default require_jti is True
        with patch.dict(os.environ, {"GOVSHIELD_TESTING": "0"}, clear=False):
            with self.assertRaisesRegex(TokenVerificationError, "jti"):
                verify_oidc_jwt(
                    token,
                    expected_issuer=TEST_ISSUER,
                    expected_audience=TEST_AUD,
                    hs256_secret=TEST_SECRET,
                    now_epoch=now,
                    allow_hs256=True,
                )

    def test_enforces_https_jwks_url_outside_testing(self) -> None:
        now = int(time.time())
        rs_token = _unsigned_like_rs256_jwt(
            {"alg": "RS256", "kid": "k1", "typ": "JWT"},
            _base_claims(now),
        )

        # Plaintext HTTP JWKS URL rejected outside GOVSHIELD_TESTING=1
        with patch.dict(
            os.environ,
            {
                "GOVSHIELD_TESTING": "0",
                "GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC": "false",
            },
            clear=False,
        ):
            with self.assertRaisesRegex(TokenVerificationError, "https://"):
                verify_oidc_jwt(
                    rs_token,
                    expected_issuer=TEST_ISSUER,
                    expected_audience=TEST_AUD,
                    jwks_url="http://keycloak:8080/realms/govshield/protocol/openid-connect/certs",
                    now_epoch=now,
                )

            with self.assertRaisesRegex(TokenVerificationError, "https://"):
                verify_oidc_logout_token(
                    rs_token,
                    expected_issuer=TEST_ISSUER,
                    expected_audience=TEST_AUD,
                    jwks_url="http://keycloak:8080/realms/govshield/protocol/openid-connect/certs",
                    now_epoch=now,
                )

        # Embedded credentials in JWKS URL always rejected
        with self.assertRaisesRegex(TokenVerificationError, "embedded credentials"):
            verify_oidc_jwt(
                rs_token,
                expected_issuer=TEST_ISSUER,
                expected_audience=TEST_AUD,
                jwks_url="https://user:pass@auth.govshield.local/certs",
                now_epoch=now,
            )


if __name__ == "__main__":
    unittest.main()
