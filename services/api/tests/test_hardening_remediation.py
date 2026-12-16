from __future__ import annotations

import asyncio
import json
import sys
import time
import types
import unittest
from datetime import datetime, timezone

from app.core.oidc import (
    TokenVerificationError,
    clear_jwks_client_cache,
    clear_revoked_jtis,
    get_cached_jwks_client,
    revoke_jti,
    sign_hs256_test_jwt,
    verify_oidc_jwt,
)
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import ActorPrincipal, AuthorizationError, authorize_action
from app.detection.engine import DetectionEngine, parse_rule_dict
from app.repositories.storage import InMemorySovereignRepository
from app.services.pipeline import SovereignDefensePipeline
from app.workers.nats_consumer import NATSTelemetryConsumer

TENANT_A = "11111111-1111-4111-8111-111111111111"
HS256_SECRET = "govshield-test-secret-key-minimum-32-bytes!!"


class _FakeNatsMessage:
    def __init__(self, data: bytes, headers: dict[str, str] | None = None) -> None:
        self.data = data
        self.headers = headers or {}
        self.acked = False
        self.termed = False
        self.naked = False
        self.nak_delay: float | None = None

    async def ack(self) -> None:
        self.acked = True

    async def term(self) -> None:
        self.termed = True

    async def nak(self, delay: float | None = None) -> None:
        self.naked = True
        self.nak_delay = delay


class AuditHardeningRemediationTests(unittest.TestCase):
    def tearDown(self) -> None:
        clear_revoked_jtis()
        clear_jwks_client_cache()

    def test_oidc_revoked_jti_rejected(self) -> None:
        now = time.time()
        token = sign_hs256_test_jwt(
            {
                "sub": "soc-lead-01",
                "iss": "https://auth.govshield.local/realms/govshield",
                "aud": "govshield-api",
                "exp": now + 600,
                "jti": "jti-revoked-001",
                "role": "soc_lead",
                "tenant_id": TENANT_A,
                "amr": ["pwd", "totp"],
            },
            HS256_SECRET,
        )
        # Valid before revocation
        actor = verify_oidc_jwt(
            token,
            expected_issuer="https://auth.govshield.local/realms/govshield",
            expected_audience="govshield-api",
            hs256_secret=HS256_SECRET,
            now_epoch=now,
        )
        self.assertEqual(actor.sub, "soc-lead-01")
        self.assertTrue(actor.mfa_verified)

        # Rejected after JTI revocation
        revoke_jti("jti-revoked-001")
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(
                token,
                expected_issuer="https://auth.govshield.local/realms/govshield",
                expected_audience="govshield-api",
                hs256_secret=HS256_SECRET,
                now_epoch=now,
            )

    def test_jwks_client_cache_reuses_instance_per_url(self) -> None:
        created: list[tuple[str, bool, int]] = []

        class _FakePyJWKClient:
            def __init__(self, url: str, cache_keys: bool = False, lifespan: int = 300) -> None:
                self.url = url
                created.append((url, cache_keys, lifespan))

        fake_jwt_mod = types.ModuleType("jwt")
        setattr(fake_jwt_mod, "PyJWKClient", _FakePyJWKClient)
        prev_jwt = sys.modules.get("jwt")
        sys.modules["jwt"] = fake_jwt_mod
        try:
            c1 = get_cached_jwks_client("https://auth.govshield.local/jwks")
            c2 = get_cached_jwks_client("https://auth.govshield.local/jwks")
            self.assertIs(c1, c2)
            self.assertEqual(len(created), 1)
            self.assertEqual(created[0][1], True)
            self.assertEqual(created[0][2], 300)
        finally:
            if prev_jwt is None:
                sys.modules.pop("jwt", None)
            else:
                sys.modules["jwt"] = prev_jwt

    def test_licensing_verify_permission_enforced(self) -> None:
        analyst = ActorPrincipal(sub="a1", role="soc_analyst", tenant_id=TENANT_A, mfa_verified=True)
        lead = ActorPrincipal(sub="l1", role="soc_lead", tenant_id=TENANT_A, mfa_verified=True)
        admin = ActorPrincipal(sub="ad1", role="tenant_admin", tenant_id=TENANT_A, mfa_verified=True)
        admin_no_mfa = ActorPrincipal(sub="ad2", role="tenant_admin", tenant_id=TENANT_A, mfa_verified=False)

        with self.assertRaises(AuthorizationError):
            authorize_action(analyst, "licensing:verify", target_tenant_id=TENANT_A)
        with self.assertRaises(AuthorizationError):
            authorize_action(lead, "licensing:verify", target_tenant_id=TENANT_A)
        with self.assertRaises(AuthorizationError):
            authorize_action(admin_no_mfa, "licensing:verify", target_tenant_id=TENANT_A)

        # MFA-verified tenant_admin succeeds
        authorize_action(admin, "licensing:verify", target_tenant_id=TENANT_A)

    def test_detection_engine_prunes_stale_buckets_within_cap(self) -> None:
        rule = parse_rule_dict(
            {
                "rule_id": "GS-TEST-CORR-001",
                "version": "1.0.0",
                "title_bn": "পরীক্ষা",
                "title_en": "Correlation Memory Bound Test",
                "severity": "high",
                "event_type": "process_exec",
                "mitre_techniques": ["T1059"],
                "selection": {"payload.binary": "/usr/bin/curl"},
                "correlation": {
                    "threshold_count": 5,
                    "window_seconds": 60,
                    "group_by": ["host.hostname"],
                },
            }
        )
        engine = DetectionEngine([rule], max_buckets=128)
        base_ts = 1_750_000_000.0
        for idx in range(250):
            ts_iso = datetime.fromtimestamp(base_ts + idx * 5, tz=timezone.utc).isoformat()
            engine.evaluate(
                {
                    "event_id": f"00000000-0000-4000-8000-{idx:012d}",
                    "tenant_id": TENANT_A,
                    "event_type": "process_exec",
                    "occurred_at": ts_iso,
                    "host": {"hostname": f"ephemeral-host-{idx}"},
                    "payload": {"binary": "/usr/bin/curl"},
                }
            )
        self.assertLessEqual(len(engine._buckets), 129)

    def test_rate_limiter_evicts_stale_keys_within_memory_cap(self) -> None:
        limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=10, max_memory_keys=64)
        for i in range(150):
            limiter.check(f"client-{i}", now_monotonic=100.0 + i * 0.5)
        self.assertLessEqual(len(limiter._buckets), 65)

    def test_nats_telemetry_consumer_acks_valid_terms_invalid_naks_transient(self) -> None:
        repo = InMemorySovereignRepository()
        rule = parse_rule_dict(
            {
                "rule_id": "GS-NATS-EXEC-001",
                "version": "1.0.0",
                "title_bn": "সন্দেহজনক প্রক্রিয়া",
                "title_en": "Suspicious Process Exec via NATS",
                "severity": "critical",
                "event_type": "process_exec",
                "mitre_techniques": ["T1059.004"],
                "selection": {"payload.binary__endswith": "nc"},
                "correlation": {"threshold_count": 1, "window_seconds": 60, "group_by": ["host.hostname"]},
            }
        )
        pipeline = SovereignDefensePipeline(repo, DetectionEngine([rule]))
        consumer = NATSTelemetryConsumer(pipeline, nats_url="nats://127.0.0.1:4222")

        valid_event = {
            "schema_version": "0.1.0",
            "event_id": "22222222-2222-4222-8222-222222222222",
            "tenant_id": TENANT_A,
            "agent_id": "agent-dhaka-01",
            "event_type": "process_exec",
            "severity_hint": "high",
            "occurred_at": datetime.now(timezone.utc).isoformat(),
            "host": {"hostname": "core-app-01", "os": "linux", "arch": "amd64"},
            "payload": {"binary": "/usr/bin/nc"},
        }
        expected_tp = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
        msg_valid = _FakeNatsMessage(
            json.dumps(valid_event).encode("utf-8"),
            headers={"traceparent": expected_tp, "X-Request-Id": "req-trace-001"},
        )
        res_valid = asyncio.run(consumer.process_message(msg_valid))
        self.assertEqual(res_valid, "acked")
        self.assertTrue(msg_valid.acked)
        self.assertEqual(consumer.metrics.processed_total, 1)
        self.assertEqual(consumer.metrics.alerts_generated_total, 1)
        self.assertEqual(len(repo.list_alerts(TENANT_A)), 1)
        stored_events = repo.get_events_by_ids(TENANT_A, [valid_event["event_id"]])
        self.assertEqual(stored_events[0]["payload"].get("traceparent"), expected_tp)

        # Malformed JSON -> term()
        msg_bad_json = _FakeNatsMessage(b"{not-json")
        res_bad = asyncio.run(consumer.process_message(msg_bad_json))
        self.assertEqual(res_bad, "terminated")
        self.assertTrue(msg_bad_json.termed)

        # Invalid Event Schema v0 -> term()
        msg_invalid_schema = _FakeNatsMessage(
            json.dumps({"tenant_id": TENANT_A, "event_type": "invalid_kind"}).encode("utf-8")
        )
        res_invalid = asyncio.run(consumer.process_message(msg_invalid_schema))
        self.assertEqual(res_invalid, "terminated")
        self.assertTrue(msg_invalid_schema.termed)

        # Transient DB error -> nak(delay=5)
        class _FailingRepo(InMemorySovereignRepository):
            def insert_event(self, tenant_id: str, event: dict) -> bool:
                raise ConnectionError("TimescaleDB temporarily restarting")

        failing_consumer = NATSTelemetryConsumer(
            SovereignDefensePipeline(_FailingRepo(), DetectionEngine([rule])),
            nats_url="nats://127.0.0.1:4222",
        )
        msg_transient = _FakeNatsMessage(json.dumps(valid_event).encode("utf-8"))
        res_transient = asyncio.run(failing_consumer.process_message(msg_transient))
        self.assertEqual(res_transient, "naked")
        self.assertTrue(msg_transient.naked)
        self.assertEqual(msg_transient.nak_delay, 5)


if __name__ == "__main__":
    unittest.main()
