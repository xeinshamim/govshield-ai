from __future__ import annotations

import pathlib
import subprocess
import tempfile
import unittest

from app.approvals.workflow import PostgresHumanApprovalRegistry
from app.core.rate_limit import SlidingWindowRateLimiter

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]


class ProductionReadinessFixesTests(unittest.TestCase):
    def test_sliding_window_rate_limiter_enforces_429_and_window_recovery(self) -> None:
        limiter = SlidingWindowRateLimiter(max_requests=3, window_seconds=60)
        d1 = limiter.check("10.0.0.5", now_monotonic=100.0)
        d2 = limiter.check("10.0.0.5", now_monotonic=101.0)
        d3 = limiter.check("10.0.0.5", now_monotonic=102.0)
        d4 = limiter.check("10.0.0.5", now_monotonic=103.0)

        self.assertTrue(d1.allowed)
        self.assertEqual(d1.remaining, 2)
        self.assertTrue(d2.allowed)
        self.assertTrue(d3.allowed)
        self.assertEqual(d3.remaining, 0)
        self.assertFalse(d4.allowed)
        self.assertGreaterEqual(d4.retry_after_seconds, 57)

        # Full window expiration after all 3 prior requests allows full quota again
        d5 = limiter.check("10.0.0.5", now_monotonic=163.0)
        self.assertTrue(d5.allowed)
        self.assertEqual(d5.remaining, 2)

    def test_migration_002_and_ha_persistence_contracts(self) -> None:
        sql = (
            REPO_ROOT / "database" / "migrations" / "002_human_approvals_and_rls.sql"
        ).read_text(encoding="utf-8")
        self.assertIn("CREATE TABLE IF NOT EXISTS human_approvals", sql)
        self.assertIn("FORCE ROW LEVEL SECURITY", sql)
        self.assertIn("tenant_isolation_human_approvals", sql)

        storage_py = (
            REPO_ROOT / "services" / "api" / "app" / "repositories" / "storage.py"
        ).read_text(encoding="utf-8")
        self.assertIn("pg_advisory_xact_lock", storage_py)
        self.assertIn("limit: int | None = None", storage_py)

        # Verify PostgresHumanApprovalRegistry exists and rejects empty URL
        with self.assertRaises(ValueError):
            PostgresHumanApprovalRegistry("")

    def test_helm_image_tag_helper_and_secret_wiring(self) -> None:
        helper = (
            REPO_ROOT / "infrastructure" / "helm" / "govshield-platform" / "templates" / "_helpers.tpl"
        ).read_text(encoding="utf-8")
        self.assertIn(".global.imageTag", helper)

        deployments = (
            REPO_ROOT / "infrastructure" / "helm" / "govshield-platform" / "templates" / "deployments.yaml"
        ).read_text(encoding="utf-8")
        self.assertIn("GOVSHIELD_INGEST_SHARED_TOKEN", deployments)
        self.assertIn("GOVSHIELD_OIDC_JWKS_URL", deployments)

        compose = (
            REPO_ROOT / "infrastructure" / "docker" / "docker-compose.platform.yml"
        ).read_text(encoding="utf-8")
        self.assertIn("GOVSHIELD_INGEST_SHARED_TOKEN", compose)
        self.assertIn("GOVSHIELD_OIDC_JWKS_URL", compose)

    def test_encrypted_dr_backup_and_restore_round_trip(self) -> None:
        backup_script = REPO_ROOT / "infrastructure" / "dr" / "backup-sovereign-state.sh"
        restore_script = REPO_ROOT / "infrastructure" / "dr" / "restore-sovereign-state.sh"
        subprocess.run(["bash", "-n", str(backup_script), str(restore_script)], check=True)

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = pathlib.Path(tmp)
            fixture = tmp_path / "fixture"
            (fixture / "db").mkdir(parents=True)
            (fixture / "minio").mkdir(parents=True)
            (fixture / "config").mkdir(parents=True)
            (fixture / "db" / "govshield.dump").write_text("SYNTHETIC_PG_DUMP_V1", encoding="utf-8")
            (fixture / "minio" / "worm-evidence.json").write_text('{"hash":"abc"}', encoding="utf-8")
            (fixture / "config" / "values.yaml").write_text("deploymentProfile: connected\n", encoding="utf-8")

            key_file = tmp_path / "dr.key"
            key_file.write_text("govshield-synthetic-dr-test-passphrase-2026", encoding="utf-8")
            backup_dir = tmp_path / "backups"
            restore_dir = tmp_path / "restored"

            env = {
                "PATH": "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
                "GOVSHIELD_DR_PASSPHRASE_FILE": str(key_file),
                "GOVSHIELD_DR_FIXTURE_DIR": str(fixture),
            }
            res_bk = subprocess.run(
                ["bash", str(backup_script), str(backup_dir)],
                cwd=str(REPO_ROOT),
                env=env,
                capture_output=True,
                text=True,
                check=True,
            )
            enc_path = pathlib.Path(res_bk.stdout.strip().splitlines()[-1])
            self.assertTrue(enc_path.exists())
            self.assertTrue((pathlib.Path(str(enc_path) + ".sha256")).exists())

            res_rs = subprocess.run(
                ["bash", str(restore_script), str(enc_path), str(restore_dir)],
                cwd=str(REPO_ROOT),
                env=env,
                capture_output=True,
                text=True,
                check=True,
            )
            self.assertIn("RESTORE_VERIFIED:", res_rs.stdout)
            self.assertEqual(
                (restore_dir / "db" / "govshield.dump").read_text(encoding="utf-8"),
                "SYNTHETIC_PG_DUMP_V1",
            )
            self.assertEqual(
                (restore_dir / "minio" / "worm-evidence.json").read_text(encoding="utf-8"),
                '{"hash":"abc"}',
            )


if __name__ == "__main__":
    unittest.main()
