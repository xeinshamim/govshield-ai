from __future__ import annotations

import ast
import asyncio
import importlib.util
import json
import os
import pathlib
import subprocess
import time
import unittest

from app.core.idempotency import IdempotencyConflictError, IdempotencyStore
from app.core.oidc import (
    TokenVerificationError,
    _resolve_jwt_leeway_seconds,
    clear_revoked_jtis,
    revoke_jti,
    sign_hs256_test_jwt,
    verify_oidc_jwt,
)
from app.core.security import ActorPrincipal

HAS_FASTAPI = importlib.util.find_spec("fastapi") is not None

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
TEST_SECRET = "govshield-phase10-regression-secret-0123456789"
TENANT_A = "11111111-1111-4111-8111-111111111111"
TENANT_B = "22222222-2222-4222-8222-222222222222"


class Phase10RegressionTests(unittest.TestCase):
    def tearDown(self) -> None:
        clear_revoked_jtis()

    def test_ingest_port_9091_isolation_regression(self) -> None:
        """
        Regression gate (Phase 10 / CRIT-01):
        Verify Go Telemetry Ingestor strictly separates public ingest (:8080)
        from dedicated metrics/admin listener (:9091) across Helm & Docker manifests.
        """
        helm_root = REPO_ROOT / "infrastructure" / "helm" / "govshield-platform"
        values = (helm_root / "values.yaml").read_text(encoding="utf-8")
        deployments = (helm_root / "templates" / "deployments.yaml").read_text(encoding="utf-8")
        services = (helm_root / "templates" / "services.yaml").read_text(encoding="utf-8")
        netpol = (helm_root / "templates" / "networkpolicies.yaml").read_text(encoding="utf-8")
        compose = (REPO_ROOT / "infrastructure" / "docker" / "docker-compose.platform.yml").read_text(encoding="utf-8")
        dockerfile = (REPO_ROOT / "services" / "ingest" / "Dockerfile").read_text(encoding="utf-8")
        ingest_go = (REPO_ROOT / "services" / "ingest" / "cmd" / "ingest" / "main.go").read_text(encoding="utf-8")

        self.assertIn("adminPort: 9091", values)
        self.assertIn("containerPort: {{ $item.cfg.service.adminPort | default 9091 }}", deployments)
        self.assertIn("GOVSHIELD_ADMIN_LISTEN_ADDR", deployments)
        self.assertIn("9091", services)
        self.assertIn("9091", netpol)
        self.assertIn('GOVSHIELD_ADMIN_LISTEN_ADDR: ":9091"', compose)
        self.assertIn("127.0.0.1:9091/healthz", dockerfile)
        self.assertIn('adminListenAddr = ":9091"', ingest_go)

    def test_release_preflight_ignores_http_comments_and_rejects_active_plaintext_http(self) -> None:
        """
        Regression gate (Phase 10):
        Verify infrastructure/scripts/verify-production-release.sh passes on current
        sovereign configuration (even where YAML comments mention http://) and verify
        its comment-filtering pattern catches active plaintext http:// values.
        """
        script_path = REPO_ROOT / "infrastructure" / "scripts" / "verify-production-release.sh"
        res = subprocess.run(
            ["bash", str(script_path)],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            res.returncode,
            0,
            msg=f"verify-production-release.sh failed:\nSTDOUT:\n{res.stdout}\nSTDERR:\n{res.stderr}",
        )

        # Verify active http:// YAML values are rejected while '# http://...' comments are ignored
        comment_only_yaml = "# Example only: never use http://localhost:8080\noidcIssuer: https://iam.gov.bd/realms/govshield\n"
        active_http_yaml = "# Safe comment\noidcIssuer: http://insecure.gov.bd/realms/govshield\n"

        comment_hits = subprocess.run(
            ["bash", "-c", "grep -Ev '^[[:space:]]*#' | grep -Eq 'http://'"],
            input=comment_only_yaml,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertNotEqual(comment_hits.returncode, 0, "Comments mentioning http:// must not trigger failure")

        active_hits = subprocess.run(
            ["bash", "-c", "grep -Ev '^[[:space:]]*#' | grep -Eq 'http://'"],
            input=active_http_yaml,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(active_hits.returncode, 0, "Active plaintext http:// URLs must still be caught")

    def test_idempotency_store_replay_conflict_and_tenant_isolation(self) -> None:
        store = IdempotencyStore(ttl_seconds=300)
        payload = {"tenant_id": TENANT_A, "status": "triaged", "note": "Verified alert"}

        self.assertIsNone(
            store.lookup(
                tenant_id=TENANT_A,
                actor_sub="analyst-1",
                method="PATCH",
                path="/api/v1/alerts/al-1/triage",
                idempotency_key="idem-001",
                payload=payload,
            )
        )

        store.record(
            tenant_id=TENANT_A,
            actor_sub="analyst-1",
            method="PATCH",
            path="/api/v1/alerts/al-1/triage",
            idempotency_key="idem-001",
            payload=payload,
            status_code=200,
            body={"alert_id": "al-1", "status": "triaged"},
        )

        # Same tenant + actor + payload replays cached body
        cached = store.lookup(
            tenant_id=TENANT_A,
            actor_sub="analyst-1",
            method="PATCH",
            path="/api/v1/alerts/al-1/triage",
            idempotency_key="idem-001",
            payload=payload,
        )
        self.assertIsNotNone(cached)
        assert cached is not None
        self.assertEqual(cached.status_code, 200)
        self.assertEqual(cached.body["status"], "triaged")

        # Same key with altered payload raises 409 conflict
        with self.assertRaises(IdempotencyConflictError):
            store.lookup(
                tenant_id=TENANT_A,
                actor_sub="analyst-1",
                method="PATCH",
                path="/api/v1/alerts/al-1/triage",
                idempotency_key="idem-001",
                payload={**payload, "status": "resolved"},
            )

        # Cross-tenant or cross-actor cannot read Tenant A's cached key
        self.assertIsNone(
            store.lookup(
                tenant_id=TENANT_B,
                actor_sub="analyst-1",
                method="PATCH",
                path="/api/v1/alerts/al-1/triage",
                idempotency_key="idem-001",
                payload=payload,
            )
        )
        self.assertIsNone(
            store.lookup(
                tenant_id=TENANT_A,
                actor_sub="analyst-2",
                method="PATCH",
                path="/api/v1/alerts/al-1/triage",
                idempotency_key="idem-001",
                payload=payload,
            )
        )

    def test_oidc_bounded_clock_skew_leeway_and_strict_expiry(self) -> None:
        now = 1_800_000_000
        # Leeway environment override is strictly clamped to [0, 60] seconds
        prev = os.environ.get("GOVSHIELD_JWT_LEEWAY_SECONDS")
        try:
            os.environ["GOVSHIELD_JWT_LEEWAY_SECONDS"] = "9999"
            self.assertEqual(_resolve_jwt_leeway_seconds(None), 60)
            os.environ["GOVSHIELD_JWT_LEEWAY_SECONDS"] = "-10"
            self.assertEqual(_resolve_jwt_leeway_seconds(None), 0)
        finally:
            if prev is None:
                os.environ.pop("GOVSHIELD_JWT_LEEWAY_SECONDS", None)
            else:
                os.environ["GOVSHIELD_JWT_LEEWAY_SECONDS"] = prev

        token = sign_hs256_test_jwt(
            {
                "sub": "analyst-dhaka",
                "iss": "https://iam.gov.bd/realms/govshield",
                "aud": "govshield-api",
                "realm_access": {"roles": ["soc_analyst"]},
                "tenant_id": TENANT_A,
                "jti": "jti-skew-1",
                "exp": now,
            },
            TEST_SECRET,
        )

        # Within 30s leeway -> accepted
        principal = verify_oidc_jwt(
            token,
            expected_issuer="https://iam.gov.bd/realms/govshield",
            expected_audience="govshield-api",
            hs256_secret=TEST_SECRET,
            now_epoch=now + 10,
            leeway_seconds=30,
        )
        self.assertEqual(principal.sub, "analyst-dhaka")

        # Beyond 30s leeway -> rejected cleanly
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(
                token,
                expected_issuer="https://iam.gov.bd/realms/govshield",
                expected_audience="govshield-api",
                hs256_secret=TEST_SECRET,
                now_epoch=now + 31,
                leeway_seconds=30,
            )

        # Revoked JTI must fail even within leeway window
        revoke_jti("jti-skew-1", ttl_seconds=120)
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(
                token,
                expected_issuer="https://iam.gov.bd/realms/govshield",
                expected_audience="govshield-api",
                hs256_secret=TEST_SECRET,
                now_epoch=now + 5,
                leeway_seconds=30,
            )

    def test_fastapi_sse_events_stream_enforces_tenant_isolation_and_emits_snapshot(self) -> None:
        main_src = (REPO_ROOT / "services" / "api" / "app" / "main.py").read_text(encoding="utf-8")
        tree = ast.parse(main_src)
        func_names = {
            node.name
            for node in ast.walk(tree)
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
        }
        self.assertIn("stream_tenant_security_events", func_names)
        self.assertIn("triage_alert", func_names)
        self.assertIn('authorize_action(actor, "alerts:read", target_tenant_id=tenant_id)', main_src)
        self.assertIn('media_type="text/event-stream"', main_src)
        alerts_handler_src = (
            REPO_ROOT / "services" / "api" / "app" / "handlers" / "alerts_and_triage.py"
        ).read_text(encoding="utf-8")
        combined_src = main_src + "\n" + alerts_handler_src
        self.assertIn("IdempotencyConflictError", combined_src)
        self.assertIn("X-Idempotency-Replay", combined_src)
        self.assertIn("Idempotency-Key", combined_src)

        if HAS_FASTAPI:
            from fastapi import HTTPException
            from app.main import stream_tenant_security_events

            analyst_a = ActorPrincipal(
                sub="analyst-a",
                role="soc_analyst",
                tenant_id=TENANT_A,
                mfa_verified=True,
            )

            # Cross-tenant subscription must be denied with HTTP 403
            with self.assertRaises(HTTPException) as ctx:
                asyncio.run(
                    stream_tenant_security_events(
                        tenant_id=TENANT_B,
                        max_events=1,
                        poll_interval_ms=50,
                        actor=analyst_a,
                    )
                )
            self.assertEqual(ctx.exception.status_code, 403)

            # Authorized tenant subscription streams valid SSE snapshot event
            response = asyncio.run(
                stream_tenant_security_events(
                    tenant_id=TENANT_A,
                    max_events=1,
                    poll_interval_ms=50,
                    actor=analyst_a,
                )
            )
            self.assertEqual(response.media_type, "text/event-stream")

            async def collect_chunks() -> str:
                chunks: list[str] = []
                async for chunk in response.body_iterator:
                    chunks.append(chunk.decode("utf-8") if isinstance(chunk, bytes) else str(chunk))
                return "".join(chunks)

            body_text = asyncio.run(collect_chunks())
            self.assertIn("event: snapshot", body_text)
            data_line = [ln for ln in body_text.splitlines() if ln.startswith("data:")][0]
            payload = json.loads(data_line.removeprefix("data:").strip())
            self.assertEqual(payload["tenant_id"], TENANT_A)
            self.assertIn("alert_count", payload)

