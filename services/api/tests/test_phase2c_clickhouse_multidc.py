from __future__ import annotations

import json
import os
import pathlib
import unittest
import uuid
from datetime import datetime, timezone

from app.core.security import ActorPrincipal
from app.detection.engine import DetectionEngine, load_rules_from_directory
from app.repositories.storage import InMemorySovereignRepository
from app.repositories.telemetry_tier import (
    ClickHouseHttpTelemetrySink,
    InMemoryClickHouseSink,
    NoopTelemetryColdTier,
    build_telemetry_cold_tier_sink,
    build_tenant_select_params,
    event_to_clickhouse_row,
)
from app.services.pipeline import SovereignDefensePipeline
from app.workers.correlator_main import render_correlator_metrics
from app.workers.nats_consumer import NATSTelemetryConsumer

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
RULES_DIR = pathlib.Path(__file__).resolve().parents[1] / "rules"
TENANT_A = "11111111-1111-4111-8111-111111111111"
TENANT_B = "22222222-2222-4222-8222-222222222222"


def _make_event(
    *,
    tenant_id: str = TENANT_A,
    os_name: str = "linux",
    arch: str = "amd64",
    event_type: str = "process_exec",
    event_id: str | None = None,
) -> dict:
    return {
        "schema_version": "0.1.0",
        "event_id": event_id or str(uuid.uuid4()),
        "tenant_id": tenant_id,
        "agent_id": f"{os_name}-agent-01",
        "host": {
            "hostname": f"{os_name}-node-01.gov.bd",
            "os": os_name,
            "distro": "Ubuntu 24.04" if os_name == "linux" else "Windows Server 2022",
            "kernel": "6.8.0-45" if os_name == "linux" else "10.0.20348",
            "arch": arch,
        },
        "event_type": event_type,
        "severity_hint": "high",
        "occurred_at": datetime.now(timezone.utc).isoformat(),
        "payload": {
            "cmdline": "whoami",
            "user": "ops-svc",
        },
    }


class _FailingColdSink:
    mode = "dual_write"

    def __init__(self) -> None:
        self.errors = 0

    def write_events_batch(self, tenant_id: str, events: list[dict]) -> int:
        self.errors += 1
        raise RuntimeError("ClickHouse socket timeout")

    def ping(self) -> bool | None:
        return False

    def metrics_snapshot(self) -> dict[str, int]:
        return {"written_total": 0, "errors_total": self.errors}


class Phase2CClickHouseMultiDCTests(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = InMemorySovereignRepository()
        self.engine = DetectionEngine(load_rules_from_directory(RULES_DIR))
        self.agent_a = ActorPrincipal(
            sub="agent-a-01",
            role="agent_ingestor",
            tenant_id=TENANT_A,
            mfa_verified=False,
        )
        self.agent_b = ActorPrincipal(
            sub="agent-b-01",
            role="agent_ingestor",
            tenant_id=TENANT_B,
            mfa_verified=False,
        )

    def test_ssrf_and_tls_validation_rejects_unsafe_clickhouse_endpoints(self) -> None:
        # Link-local metadata endpoint blocked even if somehow allowlisted
        with self.assertRaises(ValueError):
            ClickHouseHttpTelemetrySink(
                "https://169.254.169.254:8443",
                allowed_hosts=frozenset({"169.254.169.254"}),
                require_tls=True,
            )

        # Unlisted external host blocked
        with self.assertRaises(ValueError):
            ClickHouseHttpTelemetrySink(
                "https://evil-exfil.example.com:8443",
                require_tls=True,
            )

        # Embedded credentials in URL blocked
        with self.assertRaises(ValueError):
            ClickHouseHttpTelemetrySink(
                "https://admin:secret@govshield-clickhouse:8443",
                require_tls=True,
            )

        # Plaintext http:// blocked when TLS is required
        with self.assertRaises(ValueError):
            ClickHouseHttpTelemetrySink(
                "http://govshield-clickhouse:8123",
                require_tls=True,
            )

        # Unsafe SQL identifier rejected
        with self.assertRaises(ValueError):
            ClickHouseHttpTelemetrySink(
                "https://govshield-clickhouse:8443",
                table="events_raw; DROP TABLE users",
                require_tls=True,
            )

        # Valid sovereign TLS endpoint succeeds construction
        sink = ClickHouseHttpTelemetrySink(
            "https://govshield-clickhouse:8443",
            mode="dual_write",
            require_tls=True,
        )
        self.assertEqual(sink.mode, "dual_write")
        self.assertEqual(sink.metrics_snapshot(), {"written_total": 0, "errors_total": 0})

    def test_build_telemetry_cold_tier_sink_modes_and_airgap_tls(self) -> None:
        default_sink = build_telemetry_cold_tier_sink({})
        self.assertIsInstance(default_sink, NoopTelemetryColdTier)
        self.assertEqual(default_sink.mode, "postgres_only")
        self.assertIsNone(default_sink.ping())

        with self.assertRaises(ValueError):
            build_telemetry_cold_tier_sink({"GOVSHIELD_TELEMETRY_TIER_MODE": "unknown_mode"})

        with self.assertRaises(ValueError):
            build_telemetry_cold_tier_sink({"GOVSHIELD_TELEMETRY_TIER_MODE": "clickhouse_cold"})

        # Air-gapped profile must fail closed on plaintext http://
        with self.assertRaises(ValueError):
            build_telemetry_cold_tier_sink(
                {
                    "GOVSHIELD_TELEMETRY_TIER_MODE": "dual_write",
                    "GOVSHIELD_DEPLOYMENT_PROFILE": "airgapped",
                    "GOVSHIELD_CLICKHOUSE_URL": "http://govshield-clickhouse:8123",
                }
            )

        ch_sink = build_telemetry_cold_tier_sink(
            {
                "GOVSHIELD_TELEMETRY_TIER_MODE": "clickhouse_cold",
                "GOVSHIELD_DEPLOYMENT_PROFILE": "airgapped",
                "GOVSHIELD_CLICKHOUSE_URL": "https://govshield-clickhouse:8443",
            }
        )
        self.assertIsInstance(ch_sink, ClickHouseHttpTelemetrySink)
        self.assertEqual(ch_sink.mode, "clickhouse_cold")

    def test_event_serialization_and_parameterized_tenant_query(self) -> None:
        win_event = _make_event(tenant_id=TENANT_A, os_name="windows", arch="amd64")
        row = event_to_clickhouse_row(TENANT_A, win_event)
        self.assertEqual(row["tenant_id"], TENANT_A)
        self.assertEqual(row["event_id"], win_event["event_id"])
        self.assertEqual(row["host_os"], "windows")
        self.assertEqual(row["host_arch"], "amd64")
        self.assertEqual(json.loads(row["payload_json"])["cmdline"], "whoami")

        with self.assertRaises(ValueError):
            event_to_clickhouse_row("not-a-uuid", win_event)

        sql, params = build_tenant_select_params(TENANT_A, event_type="process_exec", limit=50)
        self.assertIn("tenant_id = {tenant_id:UUID}", sql)
        self.assertIn("event_type = {event_type:String}", sql)
        self.assertEqual(params["param_tenant_id"], TENANT_A)
        self.assertEqual(params["SQL_govshield_tenant_id"], TENANT_A)
        self.assertEqual(params["param_limit"], "50")
        self.assertEqual(params["param_event_type"], "process_exec")

        with self.assertRaises(ValueError):
            build_tenant_select_params("invalid-tenant")
        with self.assertRaises(ValueError):
            build_tenant_select_params(TENANT_A, table="events; DROP TABLE x")
        with self.assertRaises(ValueError):
            build_tenant_select_params(TENANT_A, event_type="arbitrary_sql_injection")

    def test_pipeline_cold_tier_isolation_dedup_fault_tolerance_and_metrics(self) -> None:
        cold = InMemoryClickHouseSink(mode="dual_write")
        pipeline = SovereignDefensePipeline(
            self.repo,
            self.engine,
            cold_tier_sink=cold,
            strict_cold_tier=False,
        )

        evt_a1 = _make_event(tenant_id=TENANT_A, os_name="linux", arch="amd64")
        evt_a2 = _make_event(tenant_id=TENANT_A, os_name="windows", arch="amd64")
        evt_b1 = _make_event(tenant_id=TENANT_B, os_name="windows", arch="arm64")

        res_a = pipeline.ingest_events_batch(self.agent_a, TENANT_A, [evt_a1, evt_a2])
        self.assertEqual(res_a["inserted"], 2)
        self.assertEqual(res_a["cold_tier_written"], 2)

        # Duplicate batch does not re-write to cold tier
        res_a_dup = pipeline.ingest_events_batch(self.agent_a, TENANT_A, [evt_a1, evt_a2])
        self.assertEqual(res_a_dup["inserted"], 0)
        self.assertEqual(res_a_dup["duplicates"], 2)
        self.assertEqual(res_a_dup["cold_tier_written"], 0)

        # Tenant B archival remains strictly isolated from Tenant A
        res_b = pipeline.ingest_events_batch(self.agent_b, TENANT_B, [evt_b1])
        self.assertEqual(res_b["cold_tier_written"], 1)

        rows_a = cold.query_tenant_rows(TENANT_A)
        rows_b = cold.query_tenant_rows(TENANT_B)
        self.assertEqual({r["event_id"] for r in rows_a}, {evt_a1["event_id"], evt_a2["event_id"]})
        self.assertEqual({r["event_id"] for r in rows_b}, {evt_b1["event_id"]})

        # Correlator metrics render cold-tier counters from consumer._pipeline._cold_tier
        consumer = NATSTelemetryConsumer(pipeline=pipeline, nats_url="nats://127.0.0.1:4222")
        prom_text = render_correlator_metrics(consumer)
        self.assertIn("govshield_telemetry_cold_tier_written_total 3", prom_text)
        self.assertIn("govshield_telemetry_cold_tier_errors_total 0", prom_text)

        # Fault tolerance when strict_cold_tier=False vs strict_cold_tier=True
        failing_sink = _FailingColdSink()
        non_strict = SovereignDefensePipeline(
            self.repo,
            self.engine,
            cold_tier_sink=failing_sink,
            strict_cold_tier=False,
        )
        res_fail_open = non_strict.ingest_events_batch(
            self.agent_a,
            TENANT_A,
            [_make_event(tenant_id=TENANT_A)],
        )
        self.assertEqual(res_fail_open["inserted"], 1)
        self.assertEqual(res_fail_open["cold_tier_written"], 0)
        self.assertEqual(failing_sink.metrics_snapshot()["errors_total"], 1)

        strict_pipeline = SovereignDefensePipeline(
            self.repo,
            self.engine,
            cold_tier_sink=failing_sink,
            strict_cold_tier=True,
        )
        with self.assertRaises(RuntimeError):
            strict_pipeline.ingest_events_batch(
                self.agent_a,
                TENANT_A,
                [_make_event(tenant_id=TENANT_A)],
            )

    def test_api_health_readyz_and_metrics_expose_telemetry_tier(self) -> None:
        main_src = (REPO_ROOT / "services" / "api" / "app" / "main.py").read_text(encoding="utf-8")
        health_handler_src = (
            REPO_ROOT / "services" / "api" / "app" / "handlers" / "health_and_metrics.py"
        ).read_text(encoding="utf-8")
        combined = main_src + "\n" + health_handler_src
        self.assertIn("build_telemetry_cold_tier_sink()", main_src)
        self.assertIn("telemetry_tier_mode=cold_tier_sink.mode", main_src)
        self.assertIn('"telemetry_tier_mode": telemetry_tier_mode', health_handler_src)
        self.assertIn('"cold_tier":', combined)
        self.assertIn("govshield_telemetry_cold_tier_written_total", combined)
        self.assertIn("govshield_telemetry_cold_tier_errors_total", combined)

        try:
            import fastapi  # noqa: F401
        except ImportError:
            return

        prev_testing = os.environ.get("GOVSHIELD_TESTING")
        prev_mode = os.environ.get("GOVSHIELD_TELEMETRY_TIER_MODE")
        os.environ["GOVSHIELD_TESTING"] = "1"
        os.environ["GOVSHIELD_TELEMETRY_TIER_MODE"] = "postgres_only"
        try:
            from app import main as api_main

            health_payload = api_main.health()
            self.assertEqual(health_payload["telemetry_tier_mode"], "postgres_only")

            ready_resp = api_main.readiness()
            ready_body = json.loads(ready_resp.body.decode("utf-8"))
            self.assertIn("cold_tier", ready_body["checks"])
        finally:
            if prev_testing is None:
                os.environ.pop("GOVSHIELD_TESTING", None)
            else:
                os.environ["GOVSHIELD_TESTING"] = prev_testing
            if prev_mode is None:
                os.environ.pop("GOVSHIELD_TELEMETRY_TIER_MODE", None)
            else:
                os.environ["GOVSHIELD_TELEMETRY_TIER_MODE"] = prev_mode

    def test_clickhouse_ddl_nats_supercluster_and_multidc_helm_values(self) -> None:
        ddl_path = REPO_ROOT / "database" / "clickhouse" / "001_telemetry_events.sql"
        nats_conf_path = REPO_ROOT / "infrastructure" / "nats" / "nats-supercluster.conf"
        multidc_values_path = (
            REPO_ROOT / "infrastructure" / "helm" / "govshield-platform" / "values-multidc.yaml"
        )

        ddl_text = ddl_path.read_text(encoding="utf-8")
        self.assertIn("ReplicatedMergeTree", ddl_text)
        self.assertIn("cold_minio_worm", ddl_text)
        self.assertIn("CREATE ROW POLICY IF NOT EXISTS govshield_tenant_isolation", ddl_text)
        self.assertIn("getSetting('SQL_govshield_tenant_id')", ddl_text)

        nats_text = nats_conf_path.read_text(encoding="utf-8")
        self.assertIn("gateway {", nats_text)
        self.assertIn("leafnodes {", nats_text)
        self.assertIn("verify:    true", nats_text)
        self.assertIn("token: $GOVSHIELD_NATS_TOKEN", nats_text)

        multidc_text = multidc_values_path.read_text(encoding="utf-8")
        self.assertNotIn("http://", multidc_text)
        self.assertIn("clickhouseEnabled: true", multidc_text)
        self.assertIn("natsSuperclusterEnabled: true", multidc_text)
        self.assertIn('mode: "dual_write"', multidc_text)
        self.assertIn("https://govshield-clickhouse:8443", multidc_text)

    def test_ci_and_cd_workflows_wire_windows_msi_and_multidc_safely(self) -> None:
        ci_yaml = (REPO_ROOT / ".github" / "workflows" / "ci-platform.yml").read_text(
            encoding="utf-8"
        )
        cd_yaml = (REPO_ROOT / ".github" / "workflows" / "cd-release-rollback.yml").read_text(
            encoding="utf-8"
        )
        self.assertIn("windows-msi-package:", ci_yaml)
        self.assertIn("wix build deploy\\govshield-windows-agent.wxs", ci_yaml)
        self.assertIn("values-multidc.yaml", ci_yaml)
        self.assertIn("! grep -q '0\\.0\\.0\\.0/0' /tmp/multidc.yaml", ci_yaml)

        self.assertIn("values-multidc.yaml", cd_yaml)
        self.assertIn("deployment/govshield-correlator", cd_yaml)
        self.assertIn("! grep -q '0\\.0\\.0\\.0/0' /tmp/release-manifest.yaml", cd_yaml)


if __name__ == "__main__":
    unittest.main()
