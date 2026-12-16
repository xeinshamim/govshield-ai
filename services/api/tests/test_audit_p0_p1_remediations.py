from __future__ import annotations

import asyncio
import json
import os
import pathlib
import time
import unittest
import uuid
from unittest.mock import patch

from app.core.oidc import (
    TokenVerificationError,
    clear_revoked_jtis,
    is_jti_revoked,
    is_sid_revoked,
    revoke_jti,
    revoke_sid,
    sign_hs256_test_jwt,
    verify_oidc_jwt,
    verify_oidc_logout_token,
)
from app.core.rate_limit import SlidingWindowRateLimiter, extract_client_rate_limit_key
from app.core.security import ActorPrincipal, AuthorizationError
from app.detection.engine import DetectionEngine, load_rules_from_directory
from app.repositories.storage import InMemorySovereignRepository
from app.services.pipeline import SovereignDefensePipeline
from app.workers.nats_consumer import NATSTelemetryConsumer

RULES_DIR = pathlib.Path(__file__).resolve().parents[1] / "rules"
TEST_SECRET = "govshield-audit-remediation-test-secret-0123456789"
TENANT_UUID = "11111111-1111-4111-8111-111111111111"


class AuditP0P1RemediationsTest(unittest.TestCase):
    def tearDown(self) -> None:
        clear_revoked_jtis()

    def test_high04_rate_limit_key_ignores_unverified_bearer_and_untrusted_xff(self) -> None:
        # Untrusted peer attempting to spoof X-Forwarded-For resolves strictly to peer IP
        k1 = extract_client_rate_limit_key(
            peer_host="203.0.113.10",
            x_forwarded_for="198.51.100.1",
            trusted_proxies=frozenset(),
        )
        k2 = extract_client_rate_limit_key(
            peer_host="203.0.113.10",
            x_forwarded_for="198.51.100.2",
            trusted_proxies=frozenset(),
        )
        self.assertEqual(k1, "ip:203.0.113.10")
        self.assertEqual(k2, "ip:203.0.113.10")

        limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=60)
        self.assertTrue(limiter.check(k1).allowed)
        self.assertTrue(limiter.check(k2).allowed)
        self.assertFalse(limiter.check(k2).allowed)

        # Trusted reverse proxy peer extracts rightmost non-trusted XFF hop
        k_trusted = extract_client_rate_limit_key(
            peer_host="10.0.0.5",
            x_forwarded_for="1.1.1.1, 198.51.100.42, 10.0.0.5",
            trusted_proxies=frozenset({"10.0.0.5"}),
        )
        self.assertEqual(k_trusted, "ip:198.51.100.42")

        # Verify app/main.py delegates to extract_client_rate_limit_key and no longer hashes Bearer tokens
        main_src = (pathlib.Path(__file__).resolve().parents[1] / "app" / "main.py").read_text(encoding="utf-8")
        self.assertIn("extract_client_rate_limit_key", main_src)
        self.assertNotIn('f"tok:{digest}"', main_src)
        self.assertIn("_PayloadTooLargeError", main_src)

    def test_high04_paginated_alerts_audit_logs_and_chunked_worm_verification(self) -> None:
        repo = InMemorySovereignRepository()
        engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        pipeline = SovereignDefensePipeline(repository=repo, engine=engine)

        ingestor = ActorPrincipal(sub="agent-01", role="agent_ingestor", tenant_id=TENANT_UUID)
        auditor = ActorPrincipal(
            sub="auditor-01",
            role="auditor_readonly",
            tenant_id=TENANT_UUID,
            mfa_verified=True,
        )

        # Generate 65 audit entries (exceeds chunk size 50 to exercise multi-chunk cursor walk)
        for i in range(65):
            repo.append_audit_log(
                tenant_id=TENANT_UUID,
                actor_sub=ingestor.sub,
                actor_role=ingestor.role,
                action="telemetry.ingested",
                resource_type="event",
                resource_id=f"evt-{i:03d}",
                request_id=f"req-{i:03d}",
                metadata={"seq": i},
            )

        page1 = pipeline.list_audit_logs(auditor, tenant_id=TENANT_UUID, limit=20, after_id=0)
        self.assertEqual(len(page1), 20)
        self.assertEqual(page1[0]["id"], 1)
        self.assertEqual(page1[-1]["id"], 20)

        page2 = pipeline.list_audit_logs(auditor, tenant_id=TENANT_UUID, limit=20, after_id=20)
        self.assertEqual(len(page2), 20)
        self.assertEqual(page2[0]["id"], 21)

        # Chunked WORM verification over all 65 entries with batch_size=50
        verified = pipeline.verify_tenant_audit_chain(auditor, tenant_id=TENANT_UUID, batch_size=50)
        self.assertTrue(verified["valid"])
        self.assertEqual(verified["checked_entries"], 65)

        # Tamper with an entry in chunk 2 (index 55) and confirm chunked verifier detects it
        repo._audit_logs[TENANT_UUID][55]["metadata"]["seq"] = 99999
        tampered = pipeline.verify_tenant_audit_chain(auditor, tenant_id=TENANT_UUID, batch_size=50)
        self.assertFalse(tampered["valid"])

        # Seed alerts and confirm limit/offset pagination works cleanly
        for i in range(5):
            repo.insert_alert(
                TENANT_UUID,
                {
                    "alert_id": f"alt-{i}",
                    "tenant_id": TENANT_UUID,
                    "rule_id": "GS-RULE-001",
                    "severity": "high",
                    "status": "open",
                    "created_at": f"2026-01-01T00:00:0{i}+00:00",
                },
            )
        p1_alerts = pipeline.list_alerts(auditor, tenant_id=TENANT_UUID, limit=2, offset=0)
        p2_alerts = pipeline.list_alerts(auditor, tenant_id=TENANT_UUID, limit=2, offset=2)
        self.assertEqual(len(p1_alerts), 2)
        self.assertEqual(len(p2_alerts), 2)
        self.assertNotEqual(p1_alerts[0]["alert_id"], p2_alerts[0]["alert_id"])

    def test_med01_jti_revocation_rejects_previously_valid_jwt(self) -> None:
        now = time.time()
        token = sign_hs256_test_jwt(
            {
                "iss": "https://iam.govshield.local/realms/govshield",
                "aud": "govshield-api",
                "sub": "analyst-dhaka",
                "role": "soc_analyst",
                "tenant_id": TENANT_UUID,
                "jti": "jti-session-991",
                "exp": now + 600,
            },
            TEST_SECRET,
        )
        actor = verify_oidc_jwt(
            token=token,
            expected_issuer="https://iam.govshield.local/realms/govshield",
            expected_audience="govshield-api",
            hs256_secret=TEST_SECRET,
            now_epoch=now,
        )
        self.assertEqual(actor.sub, "analyst-dhaka")
        self.assertFalse(is_jti_revoked("jti-session-991"))

        revoke_jti("jti-session-991", ttl_seconds=300)
        self.assertTrue(is_jti_revoked("jti-session-991"))
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(
                token=token,
                expected_issuer="https://iam.govshield.local/realms/govshield",
                expected_audience="govshield-api",
                hs256_secret=TEST_SECRET,
                now_epoch=now,
            )

    def test_med02_med03_nats_consumer_concurrent_batch_and_replica_config(self) -> None:
        repo = InMemorySovereignRepository()
        engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        pipeline = SovereignDefensePipeline(repository=repo, engine=engine)

        with patch.dict(os.environ, {"GOVSHIELD_NATS_STREAM_REPLICAS": "3"}):
            consumer = NATSTelemetryConsumer(
                pipeline=pipeline,
                nats_url="nats://localhost:4222",
                max_concurrency=4,
            )
            self.assertEqual(consumer._stream_replicas, 3)

        class FakeMsg:
            def __init__(self, payload: bytes) -> None:
                self.data = payload
                self.acked = False
                self.termed = False
                self.naked = False

            async def ack(self) -> None:
                self.acked = True

            async def term(self) -> None:
                self.termed = True

            async def nak(self, delay: int = 5) -> None:
                self.naked = True

        msgs = []
        for idx in range(6):
            ev = {
                "schema_version": "0.1.0",
                "event_id": str(uuid.uuid4()),
                "tenant_id": TENANT_UUID,
                "agent_id": "bd-linux-agent-01",
                "host": {
                    "hostname": f"host-{idx:02d}.gov.bd",
                    "os": "linux",
                    "distro": "Ubuntu 24.04",
                    "kernel": "6.8.0",
                    "arch": "amd64",
                },
                "event_type": "process_exec",
                "severity_hint": "info",
                "occurred_at": "2026-12-12T10:15:00Z",
                "payload": {"comm": "ls", "argv": "ls -la"},
            }
            msgs.append(FakeMsg(json.dumps(ev).encode("utf-8")))
        # Add one malformed message to confirm concurrent batch isolates termination
        msgs.append(FakeMsg(b"{bad json"))

        asyncio.run(consumer.process_batch(msgs))
        self.assertEqual(sum(1 for m in msgs if m.acked), 6)
        self.assertEqual(sum(1 for m in msgs if m.termed), 1)
        self.assertEqual(consumer.metrics.processed_total, 6)
        self.assertEqual(consumer.metrics.terminated_invalid_total, 1)

    def test_med01_oidc_backchannel_logout_token_and_sid_revocation(self) -> None:
        now = time.time()
        issuer = "https://iam.govshield.local/realms/govshield"
        audience = "govshield-api"

        # 1. Valid OIDC Back-Channel Logout 1.0 token verifies and revokes sid
        logout_token = sign_hs256_test_jwt(
            {
                "iss": issuer,
                "aud": audience,
                "iat": now,
                "jti": "logout-jti-01",
                "sid": "session-dhaka-77",
                "sub": "analyst-dhaka",
                "events": {
                    "http://schemas.openid.net/event/backchannel-logout": {},
                },
            },
            TEST_SECRET,
        )
        verified = verify_oidc_logout_token(
            logout_token=logout_token,
            expected_issuer=issuer,
            expected_audience=audience,
            hs256_secret=TEST_SECRET,
            now_epoch=now,
        )
        self.assertEqual(verified["sid"], "session-dhaka-77")
        self.assertEqual(verified["jti"], "logout-jti-01")

        # Issue an access token bound to the same sid — valid before revocation
        access_token = sign_hs256_test_jwt(
            {
                "iss": issuer,
                "aud": audience,
                "sub": "analyst-dhaka",
                "role": "soc_analyst",
                "tenant_id": TENANT_UUID,
                "sid": "session-dhaka-77",
                "jti": "access-jti-01",
                "exp": now + 600,
            },
            TEST_SECRET,
        )
        actor = verify_oidc_jwt(
            token=access_token,
            expected_issuer=issuer,
            expected_audience=audience,
            hs256_secret=TEST_SECRET,
            now_epoch=now,
        )
        self.assertEqual(actor.sub, "analyst-dhaka")
        self.assertFalse(is_sid_revoked("session-dhaka-77"))

        # Revoke sid and verify access token carrying that sid is rejected
        revoke_sid("session-dhaka-77", ttl_seconds=600)
        self.assertTrue(is_sid_revoked("session-dhaka-77"))
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(
                token=access_token,
                expected_issuer=issuer,
                expected_audience=audience,
                hs256_secret=TEST_SECRET,
                now_epoch=now,
            )

        # 2. Reject logout_token containing forbidden `nonce` claim (ID Token replay defense)
        bad_nonce_token = sign_hs256_test_jwt(
            {
                "iss": issuer,
                "aud": audience,
                "iat": now,
                "jti": "logout-jti-02",
                "sid": "session-dhaka-78",
                "nonce": "replay-nonce",
                "events": {
                    "http://schemas.openid.net/event/backchannel-logout": {},
                },
            },
            TEST_SECRET,
        )
        with self.assertRaises(TokenVerificationError):
            verify_oidc_logout_token(
                logout_token=bad_nonce_token,
                expected_issuer=issuer,
                expected_audience=audience,
                hs256_secret=TEST_SECRET,
                now_epoch=now,
            )

        # 3. Reject logout_token missing backchannel-logout event claim
        bad_events_token = sign_hs256_test_jwt(
            {
                "iss": issuer,
                "aud": audience,
                "iat": now,
                "jti": "logout-jti-03",
                "sid": "session-dhaka-79",
                "events": {},
            },
            TEST_SECRET,
        )
        with self.assertRaises(TokenVerificationError):
            verify_oidc_logout_token(
                logout_token=bad_events_token,
                expected_issuer=issuer,
                expected_audience=audience,
                hs256_secret=TEST_SECRET,
                now_epoch=now,
            )

    def test_med03_insert_events_batch_deduplicates_and_isolates_tenants(self) -> None:
        repo = InMemorySovereignRepository()
        other_tenant = "22222222-2222-4222-8222-222222222222"
        ev1_id = str(uuid.uuid4())
        ev2_id = str(uuid.uuid4())
        batch = [
            {"event_id": ev1_id, "event_type": "process_exec"},
            {"event_id": ev2_id, "event_type": "process_exec"},
            {"event_id": ev1_id, "event_type": "process_exec"},  # duplicate in batch
        ]
        inserted = repo.insert_events_batch(TENANT_UUID, batch)
        self.assertEqual(inserted, 2)
        self.assertEqual(repo.insert_events_batch(TENANT_UUID, batch), 0)
        self.assertEqual(len(repo.get_events_by_ids(TENANT_UUID, [ev1_id, ev2_id])), 2)
        self.assertEqual(len(repo.get_events_by_ids(other_tenant, [ev1_id, ev2_id])), 0)

    def test_med03_nats_process_batch_uses_bulk_tenant_persistence_and_isolates_faults(self) -> None:
        tenant_b = "22222222-2222-4222-8222-222222222222"
        batch_calls: list[tuple[str, int]] = []

        class TrackingRepo(InMemorySovereignRepository):
            def insert_events_batch_returning_new_ids(self, tenant_id, events):
                batch_calls.append((tenant_id, len(events)))
                if tenant_id == tenant_b:
                    raise RuntimeError("Simulated transient TimescaleDB failover for tenant B")
                return super().insert_events_batch_returning_new_ids(tenant_id, events)

        repo = TrackingRepo()
        engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        pipeline = SovereignDefensePipeline(repository=repo, engine=engine)
        consumer = NATSTelemetryConsumer(
            pipeline=pipeline,
            nats_url="nats://localhost:4222",
            max_concurrency=4,
        )

        class FakeMsg:
            def __init__(self, payload: bytes) -> None:
                self.data = payload
                self.acked = False
                self.termed = False
                self.naked = False

            async def ack(self) -> None:
                self.acked = True

            async def term(self) -> None:
                self.termed = True

            async def nak(self, delay: int = 5) -> None:
                self.naked = True

        def _make_ev(tid: str, eid: str) -> bytes:
            return json.dumps(
                {
                    "schema_version": "0.1.0",
                    "event_id": eid,
                    "tenant_id": tid,
                    "agent_id": "bd-linux-agent-01",
                    "host": {
                        "hostname": "srv-dhaka-01.gov.bd",
                        "os": "linux",
                        "distro": "Ubuntu 24.04",
                        "kernel": "6.8.0",
                        "arch": "amd64",
                    },
                    "event_type": "process_exec",
                    "severity_hint": "info",
                    "occurred_at": "2026-12-15T10:15:00Z",
                    "payload": {"comm": "ls", "argv": "ls -la"},
                }
            ).encode("utf-8")

        shared_eid = str(uuid.uuid4())
        msgs = [
            FakeMsg(_make_ev(TENANT_UUID, shared_eid)),
            FakeMsg(_make_ev(TENANT_UUID, shared_eid)),  # duplicate in same tenant batch
            FakeMsg(_make_ev(TENANT_UUID, str(uuid.uuid4()))),
            FakeMsg(_make_ev(tenant_b, str(uuid.uuid4()))),  # transient DB failure tenant
            FakeMsg(b'{"tenant_id":"' + TENANT_UUID.encode() + b'","bad":true}'),  # schema invalid
        ]

        outcomes = asyncio.run(consumer.process_batch(msgs))
        self.assertEqual(outcomes, ["acked", "acked", "acked", "naked", "terminated"])
        # Exactly 1 bulk DB call per distinct valid tenant (NOT 4 separate calls)
        self.assertEqual(len(batch_calls), 2)
        self.assertIn((TENANT_UUID, 3), batch_calls)
        self.assertIn((tenant_b, 1), batch_calls)
        self.assertEqual(consumer.metrics.processed_total, 3)
        self.assertEqual(consumer.metrics.duplicates_total, 1)
        self.assertEqual(consumer.metrics.retried_transient_total, 1)
        self.assertEqual(consumer.metrics.terminated_invalid_total, 1)

    def test_nats_tls_file_env_vars_match_helm_deployments(self) -> None:
        repo = InMemorySovereignRepository()
        engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        pipeline = SovereignDefensePipeline(repository=repo, engine=engine)
        env_patch = {
            "GOVSHIELD_NATS_TLS_CA_FILE": "/etc/govshield/nats-tls/ca.crt",
            "GOVSHIELD_NATS_TLS_CERT_FILE": "/etc/govshield/nats-tls/tls.crt",
            "GOVSHIELD_NATS_TLS_KEY_FILE": "/etc/govshield/nats-tls/tls.key",
            "GOVSHIELD_NATS_TLS_CA": "/legacy/ca.crt",
        }
        original = {k: os.environ.get(k) for k in env_patch}
        try:
            os.environ.update(env_patch)
            consumer = NATSTelemetryConsumer(pipeline=pipeline, nats_url="tls://govshield-nats:4222")
            self.assertEqual(consumer._tls_ca_file, "/etc/govshield/nats-tls/ca.crt")
            self.assertEqual(consumer._tls_cert_file, "/etc/govshield/nats-tls/tls.crt")
            self.assertEqual(consumer._tls_key_file, "/etc/govshield/nats-tls/tls.key")

            # Legacy fallback still honored when *_FILE is absent
            os.environ.pop("GOVSHIELD_NATS_TLS_CA_FILE", None)
            consumer_legacy = NATSTelemetryConsumer(pipeline=pipeline, nats_url="tls://govshield-nats:4222")
            self.assertEqual(consumer_legacy._tls_ca_file, "/legacy/ca.crt")
        finally:
            for k, val in original.items():
                if val is None:
                    os.environ.pop(k, None)
                else:
                    os.environ[k] = val

    def test_correlator_admin_server_probes_and_fail_closed_metrics(self) -> None:
        from app.workers.correlator_main import (
            CorrelatorAdminServer,
            evaluate_admin_request,
            parse_listen_addr,
        )

        self.assertEqual(parse_listen_addr(":9092"), ("0.0.0.0", 9092))
        self.assertEqual(parse_listen_addr("127.0.0.1:9100"), ("127.0.0.1", 9100))

        repo = InMemorySovereignRepository()
        engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        pipeline = SovereignDefensePipeline(repository=repo, engine=engine)
        consumer = NATSTelemetryConsumer(pipeline=pipeline, nats_url="nats://localhost:4222")
        consumer.metrics.processed_total = 42

        # Fail closed (503) when GOVSHIELD_METRICS_SCRAPE_TOKEN is unconfigured
        code, _, _, _ = evaluate_admin_request("GET", "/metrics", {}, consumer, metrics_token=None)
        self.assertEqual(code, 503)
        # Non-GET rejected
        code, _, _, _ = evaluate_admin_request("POST", "/livez", {}, consumer, metrics_token="secret")
        self.assertEqual(code, 405)

        async def _exercise_live_socket() -> None:
            server = CorrelatorAdminServer(
                consumer,
                host="127.0.0.1",
                port=0,
                metrics_token="scrape-secret-token-123",
            )
            await server.start()
            try:
                async def _req(path: str, auth: str | None = None) -> tuple[int, str]:
                    reader, writer = await asyncio.open_connection("127.0.0.1", server.bound_port)
                    req_lines = [f"GET {path} HTTP/1.1", "Host: 127.0.0.1"]
                    if auth is not None:
                        req_lines.append(f"Authorization: {auth}")
                    writer.write(("\r\n".join(req_lines) + "\r\n\r\n").encode("ascii"))
                    await writer.drain()
                    raw = await reader.read()
                    writer.close()
                    await writer.wait_closed()
                    head, _, body = raw.decode("utf-8").partition("\r\n\r\n")
                    status_code = int(head.split(" ", 2)[1])
                    return status_code, body

                st, body = await _req("/livez")
                self.assertEqual(st, 200)
                self.assertIn("govshield-correlator", body)

                # Not connected -> 503
                st, _ = await _req("/readyz")
                self.assertEqual(st, 503)

                # Simulate connected NATS client -> 200
                class _ConnectedNC:
                    is_connected = True

                consumer._nc = _ConnectedNC()
                consumer._connected = True
                st, body = await _req("/readyz")
                self.assertEqual(st, 200)
                self.assertIn('"nats_connected": true', body)

                # Metrics fail closed on missing or invalid Bearer token
                st, _ = await _req("/metrics")
                self.assertEqual(st, 401)
                st, _ = await _req("/metrics", auth="Bearer wrong-token")
                self.assertEqual(st, 401)

                # Valid Bearer token returns Prometheus counters
                st, body = await _req("/metrics", auth="Bearer scrape-secret-token-123")
                self.assertEqual(st, 200)
                self.assertIn("govshield_nats_consumer_connected 1", body)
                self.assertIn("govshield_nats_consumer_processed_total 42", body)
            finally:
                await server.stop()

        asyncio.run(_exercise_live_socket())

    def test_adr009_phase2a_helm_correlator_isolation_and_api_split(self) -> None:
        helm_root = pathlib.Path(__file__).resolve().parents[3] / "infrastructure" / "helm" / "govshield-platform"
        correlator_tpl = (helm_root / "templates" / "correlator.yaml").read_text(encoding="utf-8")
        deployments_tpl = (helm_root / "templates" / "deployments.yaml").read_text(encoding="utf-8")
        prod_vals = (helm_root / "values-production.yaml").read_text(encoding="utf-8")
        airgap_vals = (helm_root / "values-airgapped.yaml").read_text(encoding="utf-8")
        monitor_yaml = (
            pathlib.Path(__file__).resolve().parents[3]
            / "infrastructure"
            / "monitoring"
            / "servicemonitor-and-alerts.yaml"
        ).read_text(encoding="utf-8")

        self.assertIn("app.workers.correlator_main", correlator_tpl)
        self.assertIn("automountServiceAccountToken: false", correlator_tpl)
        self.assertIn("kind: NetworkPolicy", correlator_tpl)
        self.assertIn("kind: HorizontalPodAutoscaler", correlator_tpl)
        self.assertIn("kind: PodDisruptionBudget", correlator_tpl)
        self.assertNotIn("ingressNamespace", correlator_tpl)  # zero public/ingress exposure
        self.assertIn("GOVSHIELD_ENABLE_NATS_CONSUMER", deployments_tpl)
        self.assertIn("correlator:", prod_vals)
        self.assertIn("correlator:", airgap_vals)
        self.assertIn("govshield-correlator-monitor", monitor_yaml)

    def test_rfc6962_merkle_tree_proofs_odd_even_and_second_preimage_resistance(self) -> None:
        from app.core.merkle import (
            MAX_MERKLE_PROOF_DEPTH,
            compute_merkle_root,
            generate_merkle_proof,
            hash_merkle_leaf,
            hash_merkle_node,
            verify_merkle_proof,
        )

        # Verify every leaf across 1, 2, 3, 5, 7, 8, and 16-leaf trees
        for count in (1, 2, 3, 5, 7, 8, 16):
            records = [
                {"alert_id": f"alert-{i}", "severity": "critical", "seq": i}
                for i in range(count)
            ]
            root, leaves = compute_merkle_root(records)
            self.assertEqual(len(root), 64)
            for idx, rec in enumerate(records):
                proof = generate_merkle_proof(leaves, idx)
                self.assertTrue(verify_merkle_proof(rec, proof, root))
                # Tampering any field must fail verification
                tampered = dict(rec, severity="low")
                self.assertFalse(verify_merkle_proof(tampered, proof, root))

        # Domain separation (0x00 leaf vs 0x01 node) blocks second-preimage attacks
        rec_a = {"id": "a"}
        rec_b = {"id": "b"}
        leaf_a = hash_merkle_leaf(rec_a)
        leaf_b = hash_merkle_leaf(rec_b)
        node_ab = hash_merkle_node(leaf_a, leaf_b)
        self.assertNotEqual(leaf_a, hash_merkle_node(leaf_a, leaf_a))
        self.assertFalse(verify_merkle_proof({"forged": node_ab}, [], node_ab))

        # Oversized proof (>64 steps) rejected fail-closed
        huge_proof = [{"position": "left", "hash": "a" * 64}] * (MAX_MERKLE_PROOF_DEPTH + 1)
        self.assertFalse(verify_merkle_proof(rec_a, huge_proof, "b" * 64))

    def test_pipeline_merkle_batch_anchoring_worm_chain_and_cross_tenant_isolation(self) -> None:
        repo = InMemorySovereignRepository()
        engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        pipeline = SovereignDefensePipeline(
            repository=repo,
            engine=engine,
            merkle_batch_anchoring=True,
        )
        ingestor = ActorPrincipal(
            sub="nats-correlator",
            role="agent_ingestor",
            tenant_id=TENANT_UUID,
            mfa_verified=True,
        )
        auditor_a = ActorPrincipal(
            sub="auditor-a",
            role="auditor_readonly",
            tenant_id=TENANT_UUID,
            mfa_verified=True,
        )
        auditor_b = ActorPrincipal(
            sub="auditor-b",
            role="auditor_readonly",
            tenant_id="22222222-2222-4222-8222-222222222222",
            mfa_verified=True,
        )
        no_mfa_auditor = ActorPrincipal(
            sub="admin-nomfa",
            role="tenant_admin",
            tenant_id=TENANT_UUID,
            mfa_verified=False,
        )

        # Trigger 5 ransomware backup-destruction alerts in a single batch
        batch_events = [
            {
                "schema_version": "0.1.0",
                "event_id": str(uuid.uuid4()),
                "tenant_id": TENANT_UUID,
                "agent_id": f"bd-linux-agent-{i:02d}",
                "host": {
                    "hostname": f"srv-dhaka-{i:02d}.gov.bd",
                    "os": "linux",
                    "distro": "Ubuntu 24.04",
                    "kernel": "6.8.0",
                    "arch": "amd64",
                },
                "event_type": "process_exec",
                "severity_hint": "critical",
                "occurred_at": f"2026-12-15T11:00:0{i}Z",
                "payload": {
                    "comm": "rm",
                    "cmdline": f"rm -rf /var/backups/db-{i} && vssadmin delete shadows /all",
                },
            }
            for i in range(5)
        ]

        outcome = pipeline.ingest_events_batch(ingestor, TENANT_UUID, batch_events)
        self.assertEqual(outcome["inserted"], 5)
        self.assertEqual(len(outcome["alerts_generated"]), 5)
        self.assertIn("merkle_anchor", outcome)

        anchor = outcome["merkle_anchor"]
        self.assertEqual(anchor["leaf_count"], 5)
        self.assertEqual(anchor["hash_algorithm"], "sha256-rfc6962")

        # Exactly 1 WORM audit entry written for all 5 alerts (eliminates per-alert lock serialization)
        audit_entries = pipeline.list_audit_logs(auditor_a, TENANT_UUID, limit=50)
        self.assertEqual(len(audit_entries), 1)
        self.assertEqual(audit_entries[0]["action"], "alert.batch_merkle_anchored")
        self.assertEqual(audit_entries[0]["metadata"]["merkle_root"], anchor["merkle_root"])

        # Full WORM hash chain remains mathematically valid
        chain_check = pipeline.verify_tenant_audit_chain(auditor_a, TENANT_UUID)
        self.assertTrue(chain_check["valid"])
        self.assertEqual(chain_check["checked_entries"], 1)

        # Every individual alert leaf verifies against the anchored Merkle root
        for leaf_rec in anchor["leaf_records"]:
            proof = anchor["proofs"][leaf_rec["alert_id"]]
            res = pipeline.verify_merkle_inclusion(
                actor=auditor_a,
                tenant_id=TENANT_UUID,
                merkle_root=anchor["merkle_root"],
                leaf_record=leaf_rec,
                proof=proof,
            )
            self.assertTrue(res["proof_valid"])
            self.assertTrue(res["anchored_in_worm"])
            self.assertTrue(res["verified"])
            self.assertEqual(res["anchor_audit_id"], anchor["audit_id"])

        # Tampered leaf fails cryptographic verification
        first_leaf = dict(anchor["leaf_records"][0], severity="info")
        tampered_res = pipeline.verify_merkle_inclusion(
            actor=auditor_a,
            tenant_id=TENANT_UUID,
            merkle_root=anchor["merkle_root"],
            leaf_record=first_leaf,
            proof=anchor["proofs"][first_leaf["alert_id"]],
        )
        self.assertFalse(tampered_res["proof_valid"])
        self.assertFalse(tampered_res["verified"])

        # Cross-tenant auditor cannot match Tenant A's anchored Merkle root in Tenant B's WORM ledger
        cross_res = pipeline.verify_merkle_inclusion(
            actor=auditor_b,
            tenant_id=auditor_b.tenant_id or "",
            merkle_root=anchor["merkle_root"],
            leaf_record=anchor["leaf_records"][0],
            proof=anchor["proofs"][anchor["leaf_records"][0]["alert_id"]],
        )
        self.assertTrue(cross_res["proof_valid"])
        self.assertFalse(cross_res["anchored_in_worm"])
        self.assertFalse(cross_res["verified"])

        # Non-MFA auditor is denied fail-closed
        with self.assertRaises(AuthorizationError):
            pipeline.verify_merkle_inclusion(
                actor=no_mfa_auditor,
                tenant_id=TENANT_UUID,
                merkle_root=anchor["merkle_root"],
                leaf_record=anchor["leaf_records"][0],
                proof=anchor["proofs"][anchor["leaf_records"][0]["alert_id"]],
            )

    def test_ci_workflow_asserts_rendered_correlator_and_pgbouncer_manifests(self) -> None:
        ci_yaml = (
            pathlib.Path(__file__).resolve().parents[3]
            / ".github"
            / "workflows"
            / "ci-platform.yml"
        ).read_text(encoding="utf-8")
        self.assertIn("grep -q 'name: govshield-correlator' /tmp/production.yaml", ci_yaml)
        self.assertIn("grep -q 'name: govshield-pgbouncer' /tmp/production.yaml", ci_yaml)
        self.assertIn("grep -q 'GOVSHIELD_ENABLE_NATS_CONSUMER' /tmp/production.yaml", ci_yaml)
        self.assertIn("grep -q 'name: govshield-correlator' /tmp/airgapped.yaml", ci_yaml)


if __name__ == "__main__":
    unittest.main()
