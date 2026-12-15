import json
import pathlib
import unittest

from app.core.config import load_settings
from app.core.security import (
    ActorPrincipal,
    AuthorizationError,
    authorize_action,
    compute_audit_entry_hash,
    verify_audit_chain,
)
from app.schemas.events import build_nats_event_subject, validate_event_v0

REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]


class Phase2CoreFoundationTests(unittest.TestCase):
    def test_deployment_profile_validation(self) -> None:
        connected = load_settings({"GOVSHIELD_DEPLOYMENT_PROFILE": "connected"})
        self.assertFalse(connected.is_airgapped)

        airgapped = load_settings({"GOVSHIELD_DEPLOYMENT_PROFILE": "airgapped"})
        self.assertTrue(airgapped.is_airgapped)

        with self.assertRaises(ValueError):
            load_settings({"GOVSHIELD_DEPLOYMENT_PROFILE": "public_cloud"})

    def test_rbac_abac_and_worm_invariants(self) -> None:
        tenant_a = "11111111-1111-4111-8111-111111111111"
        tenant_b = "22222222-2222-4222-8222-222222222222"

        soc_lead = ActorPrincipal(
            sub="user-lead-01",
            role="soc_lead",
            tenant_id=tenant_a,
            mfa_verified=True,
        )
        # Permitted within own tenant
        authorize_action(soc_lead, "rules:manage", target_tenant_id=tenant_a)
        authorize_action(soc_lead, "ai:analyze", target_tenant_id=tenant_a)

        # Blocked across tenants
        with self.assertRaises(AuthorizationError):
            authorize_action(soc_lead, "rules:manage", target_tenant_id=tenant_b)

        # Blocked if MFA missing for MFA-mandatory role
        unverified_admin = ActorPrincipal(
            sub="user-admin-01",
            role="tenant_admin",
            tenant_id=tenant_a,
            mfa_verified=False,
        )
        with self.assertRaises(AuthorizationError):
            authorize_action(unverified_admin, "agents:enroll", target_tenant_id=tenant_a)

        # WORM invariant blocks deletion even for superadmin
        superadmin = ActorPrincipal(
            sub="root-breakglass",
            role="platform_superadmin",
            tenant_id=None,
            mfa_verified=True,
        )
        with self.assertRaises(AuthorizationError):
            authorize_action(superadmin, "audit_logs:delete", target_tenant_id=tenant_a)

    def test_worm_audit_hash_chain_detects_tampering(self) -> None:
        tenant_id = "11111111-1111-4111-8111-111111111111"
        e1_hash = compute_audit_entry_hash(
            prev_hash="GENESIS",
            tenant_id=tenant_id,
            actor_sub="soc-lead-1",
            action="rule.create",
            resource_id="sigma-fim-001",
            created_at_iso="2026-12-12T10:00:00Z",
            metadata={"version": "1.0.0"},
        )
        e2_hash = compute_audit_entry_hash(
            prev_hash=e1_hash,
            tenant_id=tenant_id,
            actor_sub="soc-lead-1",
            action="alert.triage",
            resource_id="alert-009",
            created_at_iso="2026-12-12T10:05:00Z",
            metadata={"status": "triaged"},
        )
        chain = [
            {
                "prev_hash": "GENESIS",
                "tenant_id": tenant_id,
                "actor_sub": "soc-lead-1",
                "action": "rule.create",
                "resource_id": "sigma-fim-001",
                "created_at": "2026-12-12T10:00:00Z",
                "metadata": {"version": "1.0.0"},
                "entry_hash": e1_hash,
            },
            {
                "prev_hash": e1_hash,
                "tenant_id": tenant_id,
                "actor_sub": "soc-lead-1",
                "action": "alert.triage",
                "resource_id": "alert-009",
                "created_at": "2026-12-12T10:05:00Z",
                "metadata": {"status": "triaged"},
                "entry_hash": e2_hash,
            },
        ]
        self.assertTrue(verify_audit_chain(chain))

        # Tamper with first entry's metadata
        chain[0]["metadata"] = {"version": "9.9.9"}
        self.assertFalse(verify_audit_chain(chain))

    def test_event_v0_validation_and_nats_subject(self) -> None:
        valid_event = {
            "schema_version": "0.1.0",
            "event_id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            "tenant_id": "11111111-1111-4111-8111-111111111111",
            "agent_id": "bd-bank-web-01",
            "host": {
                "hostname": "core-web-01.bank.local",
                "os": "linux",
                "distro": "Ubuntu 24.04",
                "kernel": "6.8.0",
                "arch": "amd64",
            },
            "event_type": "file_integrity",
            "severity_hint": "high",
            "occurred_at": "2026-12-12T10:15:30Z",
            "payload": {"path": "/var/www/html/index.php", "action": "modified"},
        }
        self.assertEqual(validate_event_v0(valid_event), [])
        subject = build_nats_event_subject(valid_event["tenant_id"], valid_event["event_type"])
        self.assertEqual(
            subject,
            "govshield.v0.tenants.11111111-1111-4111-8111-111111111111.events.file_integrity",
        )

        invalid_event = dict(valid_event, schema_version="9.0.0", extra_unapproved="x")
        errors = validate_event_v0(invalid_event)
        self.assertTrue(any("schema_version" in err for err in errors))
        self.assertTrue(any("Unexpected extra fields" in err for err in errors))

    def test_contract_schemas_and_keycloak_realm_are_valid_json(self) -> None:
        json_files = [
            REPO_ROOT / "packages/contracts/schemas/event-v0.schema.json",
            REPO_ROOT / "packages/contracts/schemas/alert-v0.schema.json",
            REPO_ROOT / "infrastructure/keycloak/govshield-realm.json",
        ]
        for path in json_files:
            with path.open("r", encoding="utf-8") as fh:
                parsed = json.load(fh)
            self.assertIsInstance(parsed, dict)

    def test_sql_migration_enforces_worm_and_rls(self) -> None:
        sql_path = REPO_ROOT / "database/migrations/001_initial_sovereign_schema.sql"
        sql = sql_path.read_text(encoding="utf-8")
        self.assertIn("create_hypertable('security_events'", sql)
        self.assertIn("prevent_audit_log_mutation", sql)
        self.assertIn("BEFORE UPDATE OR DELETE ON audit_logs", sql)
        self.assertIn("FORCE ROW LEVEL SECURITY", sql)


if __name__ == "__main__":
    unittest.main()
