import os
import pathlib
import sys
import unittest
from unittest.mock import patch

API_ROOT = pathlib.Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

import app.core.oidc as oidc_module  # noqa: E402
from app.core.oidc import (  # noqa: E402
    RevocationStoreUnavailableError,
    consume_jti_once,
    is_distributed_revocation_required,
    is_jti_revoked,
    is_sid_revoked,
    is_sub_revoked,
    revoke_jti,
    revoke_sid,
    revoke_sub_before,
)


class Phase6DistributedRevocationParityTests(unittest.TestCase):
    def test_required_distributed_revocation_fails_closed_without_redis(self) -> None:
        prev_client = oidc_module._REVOCATION_REDIS_CLIENT
        oidc_module._REVOCATION_REDIS_CLIENT = None
        try:
            with patch.dict(
                os.environ,
                {
                    "GOVSHIELD_TESTING": "0",
                    "GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION": "true",
                },
            ):
                self.assertTrue(is_distributed_revocation_required())
                with self.assertRaises(RevocationStoreUnavailableError):
                    consume_jti_once("phase6-jti-01", 300)
                with self.assertRaises(RevocationStoreUnavailableError):
                    revoke_jti("phase6-jti-01", 300)
                with self.assertRaises(RevocationStoreUnavailableError):
                    is_jti_revoked("phase6-jti-01")
                with self.assertRaises(RevocationStoreUnavailableError):
                    revoke_sid("phase6-sid-01", 300)
                with self.assertRaises(RevocationStoreUnavailableError):
                    is_sid_revoked("phase6-sid-01")
                with self.assertRaises(RevocationStoreUnavailableError):
                    revoke_sub_before("phase6-sub-01", ttl_seconds=300)
                with self.assertRaises(RevocationStoreUnavailableError):
                    is_sub_revoked("phase6-sub-01", 1_700_000_000)
        finally:
            oidc_module._REVOCATION_REDIS_CLIENT = prev_client

    def test_redis_read_failure_outside_testing_raises_503_sentinel(self) -> None:
        class BrokenRedis:
            def exists(self, *_args, **_kwargs):
                raise ConnectionError("redis unreachable")

            def get(self, *_args, **_kwargs):
                raise ConnectionError("redis unreachable")

        prev_client = oidc_module._REVOCATION_REDIS_CLIENT
        oidc_module._REVOCATION_REDIS_CLIENT = BrokenRedis()
        try:
            with patch.dict(os.environ, {"GOVSHIELD_TESTING": "0"}):
                with self.assertRaises(RevocationStoreUnavailableError):
                    is_jti_revoked("jti-outage-01")
                with self.assertRaises(RevocationStoreUnavailableError):
                    is_sid_revoked("sid-outage-01")
                with self.assertRaises(RevocationStoreUnavailableError):
                    is_sub_revoked("sub-outage-01", 1_700_000_000)
        finally:
            oidc_module._REVOCATION_REDIS_CLIENT = prev_client

    def test_main_startup_enforces_distributed_revocation_redis(self) -> None:
        main_src = (API_ROOT / "app" / "main.py").read_text(encoding="utf-8")
        self.assertIn("is_distributed_revocation_required()", main_src)
        self.assertIn("REDIS_URL distributed revocation backend is required", main_src)


if __name__ == "__main__":
    unittest.main()
