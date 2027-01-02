from __future__ import annotations

import os
import unittest
from datetime import datetime, timedelta, timezone

os.environ.setdefault("GOVSHIELD_TESTING", "true")
os.environ.setdefault("GOVSHIELD_JWT_ALLOW_HS256", "true")
os.environ.setdefault("GOVSHIELD_OIDC_HS256_SECRET", "govshield-oidc-strong-test-secret-32-chars-min")

try:
    from fastapi.testclient import TestClient  # type: ignore
    from app.main import app, portal_assignment_registry
    _HAS_FASTAPI = True
except ModuleNotFoundError:
    TestClient = None  # type: ignore[assignment]
    app = None  # type: ignore[assignment]
    portal_assignment_registry = None  # type: ignore[assignment]
    _HAS_FASTAPI = False

from app.core.oidc import sign_hs256_test_jwt
from app.core.security import (
    ActorPrincipal,
    AuthorizationError,
    ModuleGrant,
    PortalAssignmentRegistry,
    authorize_portal_access,
    can_access_module,
    can_access_portal,
    resolve_authorized_navigation,
    resolve_bootstrap_portal_modules,
)
from app.core.config import load_settings
from app.repositories.portal_assignments import (
    PORTAL_AUDIT_GENESIS_HASH,
    PostgresPortalAssignmentStore,
    compute_portal_assignment_audit_hash,
)

settings = load_settings()


TENANT_A = "11111111-1111-4111-8111-111111111111"
TENANT_B = "22222222-2222-4222-8222-222222222222"
SECRET = "govshield-oidc-strong-test-secret-32-chars-min"


def _make_token(
    *,
    sub: str,
    role: str,
    tenant_id: str | None = TENANT_A,
    mfa_verified: bool = True,
) -> str:
    now = int(datetime.now(timezone.utc).timestamp())
    claims: dict[str, object] = {
        "iss": settings.oidc_issuer,
        "aud": settings.oidc_audience,
        "sub": sub,
        "jti": f"jti-{sub}-{now}",
        "sid": f"sid-{sub}",
        "realm_access": {"roles": [role]},
        "mfa_verified": mfa_verified,
        "acr": "aal2" if mfa_verified else "aal1",
        "amr": ["pwd", "totp"] if mfa_verified else ["pwd"],
        "iat": now - 10,
        "exp": now + 600,
    }
    if tenant_id is not None:
        claims["tenant_id"] = tenant_id
    secret = os.environ.get("GOVSHIELD_OIDC_HS256_SECRET", SECRET)
    return sign_hs256_test_jwt(claims, secret)


class PortalAccessControlTests(unittest.TestCase):
    def setUp(self) -> None:
        if _HAS_FASTAPI and portal_assignment_registry is not None and TestClient is not None and app is not None:
            portal_assignment_registry._assignments.clear()
            portal_assignment_registry._audit_events.clear()
            self.client = TestClient(app)
        else:
            self.client = None

    def test_default_deny_bootstrap_for_unknown_or_unverified_mfa_roles(self) -> None:
        unknown = ActorPrincipal(sub="u-none", role="guest", tenant_id=TENANT_A, mfa_verified=True)
        self.assertEqual(resolve_bootstrap_portal_modules(unknown), {})

        lead_no_mfa = ActorPrincipal(sub="lead-1", role="soc_lead", tenant_id=TENANT_A, mfa_verified=False)
        self.assertEqual(resolve_bootstrap_portal_modules(lead_no_mfa), {})

        analyst = ActorPrincipal(sub="ana-1", role="soc_analyst", tenant_id=TENANT_A, mfa_verified=False)
        boot = resolve_bootstrap_portal_modules(analyst)
        self.assertEqual(list(boot.keys()), ["soc"])
        self.assertIn("alerts", boot["soc"])

    def test_registry_assignment_ttl_expiry_and_emergency_sod(self) -> None:
        reg = PortalAssignmentRegistry()
        rec = reg.assign(
            target_sub="op-temp",
            tenant_id=TENANT_A,
            portal_id="rules",
            authorized_modules=["rules", "detections", "forensic_custody"],  # foreign stripped
            scope_type="TEMPORARY",
            granted_by_sub="admin-1",
            reason="Temporary rule maintenance",
            ttl_minutes=15,
        )
        self.assertEqual(rec.authorized_modules, ("rules", "detections"))
        actor = ActorPrincipal(sub="op-temp", role="soc_analyst", tenant_id=TENANT_A, mfa_verified=True)
        resolved = reg.resolve_for_actor(actor, active_tenant_id=TENANT_A)
        self.assertEqual(resolved["assigned_portals"], ["rules"])

        # Simulate expiry beyond 16 minutes
        future_exp = datetime.now(timezone.utc) + timedelta(minutes=16)
        reg._expire_stale(now=future_exp)
        after_exp = reg.resolve_for_actor(actor, active_tenant_id=TENANT_A)
        self.assertEqual(after_exp["assigned_portals"], [])

        # Emergency self-grant rejected
        with self.assertRaises(AuthorizationError):
            reg.assign(
                target_sub="admin-1",
                tenant_id=TENANT_A,
                portal_id="command",
                authorized_modules=["national_cyber_command"],
                scope_type="EMERGENCY",
                granted_by_sub="admin-1",
                reason="Self escalation attempt",
                incident_ticket_ref="INC-123",
            )

    @unittest.skipUnless(_HAS_FASTAPI, "fastapi package not installed in lightweight sandbox python")
    def test_navigation_and_cross_portal_api_enforcement(self) -> None:
        assert self.client is not None
        super_token = _make_token(sub="superadmin-01", role="platform_superadmin", tenant_id=TENANT_A)
        analyst_token = _make_token(sub="analyst-scoped-01", role="soc_analyst", tenant_id=TENANT_A, mfa_verified=True)

        # Before explicit override, analyst gets only soc
        nav_before = self.client.get(
            "/api/v1/navigation",
            headers={"Authorization": f"Bearer {analyst_token}"},
        )
        self.assertEqual(nav_before.status_code, 200)
        self.assertEqual(nav_before.json()["assigned_portals"], ["soc"])

        # Unassigned analyst cannot access executive compliance report -> 403
        denied_exec = self.client.get(
            f"/api/v1/pilots/report?tenant_id={TENANT_A}",
            headers={"Authorization": f"Bearer {analyst_token}"},
        )
        self.assertEqual(denied_exec.status_code, 403)

        # Superadmin explicitly narrows analyst to rules-only
        assign_res = self.client.post(
            "/api/v1/admin/portal-assignments",
            headers={"Authorization": f"Bearer {super_token}"},
            json={
                "target_sub": "analyst-scoped-01",
                "tenant_id": TENANT_A,
                "portal_id": "rules",
                "authorized_modules": ["rules"],
                "scope_type": "STANDARD",
                "reason": "Scoped detection validation only",
            },
        )
        self.assertEqual(assign_res.status_code, 201)
        assignment_id = assign_res.json()["assignment"]["id"]

        nav_after = self.client.get(
            "/api/v1/navigation",
            headers={"Authorization": f"Bearer {analyst_token}"},
        )
        self.assertEqual(nav_after.status_code, 200)
        self.assertEqual(nav_after.json()["assigned_portals"], ["rules"])

        # Rules endpoint succeeds; SOC alerts endpoint now returns 403
        rules_res = self.client.get(
            "/api/v1/rules",
            headers={"Authorization": f"Bearer {analyst_token}"},
        )
        self.assertEqual(rules_res.status_code, 200)

        alerts_res = self.client.get(
            f"/api/v1/alerts?tenant_id={TENANT_A}",
            headers={"Authorization": f"Bearer {analyst_token}"},
        )
        self.assertEqual(alerts_res.status_code, 403)

        # Revoke assignment -> default-deny []
        revoke_res = self.client.post(
            f"/api/v1/admin/portal-assignments/{assignment_id}/revoke",
            headers={"Authorization": f"Bearer {super_token}"},
            json={"reason": "Validation exercise complete"},
        )
        self.assertEqual(revoke_res.status_code, 200)

        nav_revoked = self.client.get(
            "/api/v1/navigation",
            headers={"Authorization": f"Bearer {analyst_token}"},
        )
        self.assertEqual(nav_revoked.status_code, 200)
        self.assertEqual(nav_revoked.json()["assigned_portals"], [])

        rules_revoked = self.client.get(
            "/api/v1/rules",
            headers={"Authorization": f"Bearer {analyst_token}"},
        )
        self.assertEqual(rules_revoked.status_code, 403)

    def test_module_grants_and_renewal_lifecycle(self) -> None:
        reg = PortalAssignmentRegistry()
        rec = reg.assign(
            target_sub="op-renew",
            tenant_id=TENANT_A,
            portal_id="soc",
            authorized_modules=["alerts", "detectors", "forensic_custody"],
            scope_type="TEMPORARY",
            granted_by_sub="admin-1",
            reason="Temporary triage grant for renewal test",
            ttl_minutes=20,
        )
        grants = rec.to_module_grants()
        self.assertTrue(all(isinstance(g, ModuleGrant) for g in grants))
        self.assertEqual([g.module_id for g in grants], ["alerts"])

        first_exp = datetime.fromisoformat(rec.expires_at_iso or "")
        renewed = reg.renew(
            assignment_id=rec.id,
            renewed_by_sub="admin-1",
            ttl_minutes=30,
            reason="Extending active shift by 30 minutes",
            now=first_exp - timedelta(minutes=1),
        )
        self.assertEqual(renewed.status, "ACTIVE")
        self.assertEqual(
            datetime.fromisoformat(renewed.expires_at_iso or ""),
            first_exp + timedelta(minutes=30),
        )

        # Reactivate an expired grant upon renewal
        past_exp = datetime.fromisoformat(renewed.expires_at_iso or "") + timedelta(minutes=5)
        reactivated = reg.renew(
            assignment_id=rec.id,
            renewed_by_sub="admin-1",
            ttl_minutes=15,
            reason="Reactivating after temporary expiry",
            now=past_exp,
        )
        self.assertEqual(reactivated.status, "ACTIVE")
        self.assertEqual(
            datetime.fromisoformat(reactivated.expires_at_iso or ""),
            past_exp + timedelta(minutes=15),
        )

        # Emergency self-renewal violates Separation of Duties
        emg = reg.assign(
            target_sub="responder-x",
            tenant_id=TENANT_A,
            portal_id="command",
            authorized_modules=["national_cyber_command"],
            scope_type="EMERGENCY",
            granted_by_sub="admin-1",
            reason="Emergency command bridge shift",
            incident_ticket_ref="INC-444",
            ttl_minutes=30,
        )
        with self.assertRaises(AuthorizationError):
            reg.renew(
                assignment_id=emg.id,
                renewed_by_sub="responder-x",
                ttl_minutes=30,
                reason="Cannot self-renew emergency assignment",
            )

        # Revoked assignment cannot be renewed
        reg.revoke(
            assignment_id=rec.id,
            revoked_by_sub="admin-1",
            reason="Revoked before attempted renewal",
        )
        with self.assertRaises(ValueError):
            reg.renew(
                assignment_id=rec.id,
                renewed_by_sub="admin-1",
                ttl_minutes=20,
                reason="Should fail because revoked",
            )

    @unittest.skipUnless(_HAS_FASTAPI, "fastapi package not installed in lightweight sandbox python")
    def test_phase2_me_renew_and_kill_switch_portal_enforcement(self) -> None:
        assert self.client is not None
        super_token = _make_token(sub="superadmin-p2", role="platform_superadmin", tenant_id=TENANT_A)
        unassigned_token = _make_token(sub="guest-p2", role="agent_ingestor", tenant_id=TENANT_A, mfa_verified=True)
        analyst_token = _make_token(sub="analyst-p2", role="soc_analyst", tenant_id=TENANT_A, mfa_verified=True)

        # /api/v1/me returns authoritative identity + module_grants + is_platform_admin
        me_res = self.client.get(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {analyst_token}"},
        )
        self.assertEqual(me_res.status_code, 200)
        me_json = me_res.json()
        self.assertEqual(me_json["identity"]["assigned_portals"], ["soc"])
        self.assertEqual(me_json["identity"]["is_platform_admin"], False)
        self.assertTrue(len(me_json["identity"]["module_grants"]) > 0)

        # Canonical helpers match Track B parity
        analyst_actor = ActorPrincipal(sub="analyst-p2", role="soc_analyst", tenant_id=TENANT_A, mfa_verified=True)
        self.assertTrue(can_access_portal(analyst_actor, "soc", target_tenant_id=TENANT_A))
        self.assertTrue(can_access_module(analyst_actor, "soc", "alerts", target_tenant_id=TENANT_A))
        self.assertFalse(can_access_portal(analyst_actor, "command", target_tenant_id=TENANT_A))
        nav_obj = resolve_authorized_navigation(analyst_actor, target_tenant_id=TENANT_A)
        self.assertEqual(nav_obj["is_platform_admin"], False)

        # Unassigned guest fails closed (403) on kill-switch status, finops summary, and audit verify-chain
        for path in [
            "/api/v1/ai/kill-switch/status",
            f"/api/v1/ai/finops/summary?tenant_id={TENANT_A}",
            f"/api/v1/audit/verify-chain?tenant_id={TENANT_A}",
        ]:
            resp = self.client.get(path, headers={"Authorization": f"Bearer {unassigned_token}"})
            self.assertEqual(resp.status_code, 403)

        # Create temporary grant and renew via POST /api/v1/admin/portal-assignments/{id}/renew
        created = self.client.post(
            "/api/v1/admin/portal-assignments",
            headers={"Authorization": f"Bearer {super_token}"},
            json={
                "target_sub": "analyst-p2",
                "tenant_id": TENANT_A,
                "portal_id": "rules",
                "authorized_modules": ["rules"],
                "scope_type": "TEMPORARY",
                "ttl_minutes": 20,
                "reason": "Phase 2 Track A renewal endpoint verification",
            },
        )
        self.assertEqual(created.status_code, 201)
        aid = created.json()["assignment"]["id"]

        renew_res = self.client.post(
            f"/api/v1/admin/portal-assignments/{aid}/renew",
            headers={"Authorization": f"Bearer {super_token}"},
            json={"ttl_minutes": 30, "reason": "Extend temporary rules access window"},
        )
        self.assertEqual(renew_res.status_code, 200)
        self.assertEqual(renew_res.json()["assignment"]["status"], "ACTIVE")


class FakeDbCursor:
    def __init__(self, assignments: list[dict[str, object]], audits: list[dict[str, object]], rls_log: list[tuple[str, tuple[object, ...]]]) -> None:
        self._assignments = assignments
        self._audits = audits
        self._rls_log = rls_log
        self._rows: list[tuple[object, ...]] = []

    def __enter__(self) -> "FakeDbCursor":
        return self

    def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
        return None

    def execute(self, sql: str, params: tuple[object, ...] = ()) -> None:
        norm = " ".join(sql.split())
        self._rows = []
        if norm.startswith("SELECT set_config("):
            self._rls_log.append((norm, params))
            return
        if norm.startswith("SELECT entry_hash FROM soc.portal_assignment_audit_events"):
            if self._audits:
                self._rows = [(self._audits[-1]["entry_hash"],)]
            return
        if norm.startswith("INSERT INTO soc.portal_assignment_audit_events"):
            self._audits.append(
                {
                    "id": params[0],
                    "occurred_at": params[1],
                    "event_type": params[2],
                    "actor_uid": params[3],
                    "target_uid": params[4],
                    "tenant_key": params[5],
                    "portal_id": params[6],
                    "detail": params[7],
                    "prev_hash": params[8],
                    "entry_hash": params[9],
                }
            )
            return
        if norm.startswith("SELECT id, occurred_at, event_type, actor_uid"):
            limit = int(params[0])
            self._rows = [
                (
                    a["id"],
                    a["occurred_at"],
                    a["event_type"],
                    a["actor_uid"],
                    a["target_uid"],
                    a["tenant_key"],
                    a["portal_id"],
                    a["detail"],
                    a["prev_hash"],
                    a["entry_hash"],
                )
                for a in reversed(self._audits)
            ][:limit]
            return
        if norm.startswith("UPDATE soc.portal_assignments SET status = 'REVOKED', revoked_by_uid = %s, revoked_at = %s::timestamptz, revoke_reason = 'Superseded"):
            revoked_by, revoked_at, sub, tenant_key, portal_id = params
            for row in self._assignments:
                if row["uid"] == sub and row["tenant_key"] == tenant_key and row["portal_id"] == portal_id and row["status"] == "ACTIVE":
                    row["status"] = "REVOKED"
                    row["revoked_by_uid"] = revoked_by
                    row["revoked_at"] = revoked_at
                    row["revoke_reason"] = "Superseded by updated portal assignment"
            return
        if norm.startswith("INSERT INTO soc.portal_assignments"):
            self._assignments.append(
                {
                    "id": params[0],
                    "uid": params[1],
                    "tenant_key": params[2],
                    "tenant_id": params[3],
                    "portal_id": params[4],
                    "authorized_modules": params[5],
                    "scope_type": params[6],
                    "status": params[7],
                    "granted_by_uid": params[8],
                    "approved_by_uid": params[9],
                    "reason": params[10],
                    "incident_ticket_ref": params[11],
                    "granted_at": params[12],
                    "expires_at": params[13],
                    "revoked_by_uid": None,
                    "revoked_at": None,
                    "revoke_reason": None,
                }
            )
            return
        if norm.startswith("UPDATE soc.portal_assignments SET status = 'ACTIVE'"):
            next_exp, renewed_by, reason, assignment_id = params
            for row in self._assignments:
                if row["id"] == assignment_id and row["status"] != "REVOKED":
                    row["status"] = "ACTIVE"
                    row["expires_at"] = next_exp
                    row["approved_by_uid"] = renewed_by
                    row["reason"] = reason
                    self._rows = [self._to_tuple(row)]
                    return
            return
        if norm.startswith("UPDATE soc.portal_assignments SET status = 'REVOKED', revoked_by_uid = %s, revoked_at = %s::timestamptz, revoke_reason = %s"):
            revoked_by, revoked_at, reason, assignment_id = params
            for row in self._assignments:
                if row["id"] == assignment_id:
                    row["status"] = "REVOKED"
                    row["revoked_by_uid"] = revoked_by
                    row["revoked_at"] = revoked_at
                    row["revoke_reason"] = reason
                    self._rows = [self._to_tuple(row)]
                    return
            return
        if norm.startswith("UPDATE soc.portal_assignments SET status = 'EXPIRED'"):
            now_iso = str(params[0])
            now_dt = datetime.fromisoformat(now_iso)
            for row in self._assignments:
                exp = row["expires_at"]
                if row["status"] == "ACTIVE" and exp and datetime.fromisoformat(str(exp)) <= now_dt:
                    row["status"] = "EXPIRED"
                    self._rows.append(self._to_tuple(row))
            return
        if norm.startswith("SELECT id, uid, tenant_key, portal_id"):
            self._rows = [self._to_tuple(r) for r in reversed(self._assignments)]
            return
        raise AssertionError(f"Unexpected SQL: {norm}")

    @staticmethod
    def _to_tuple(row: dict[str, object]) -> tuple[object, ...]:
        return (
            row["id"],
            row["uid"],
            row["tenant_key"],
            row["portal_id"],
            row["authorized_modules"],
            row["scope_type"],
            row["status"],
            row["granted_by_uid"],
            row["approved_by_uid"],
            row["reason"],
            row["incident_ticket_ref"],
            row["granted_at"],
            row["expires_at"],
            row["revoked_by_uid"],
            row["revoked_at"],
            row["revoke_reason"],
        )

    def fetchone(self) -> tuple[object, ...] | None:
        return self._rows[0] if self._rows else None

    def fetchall(self) -> list[tuple[object, ...]]:
        return list(self._rows)


class FakeDbConnection:
    def __init__(self, assignments: list[dict[str, object]], audits: list[dict[str, object]], rls_log: list[tuple[str, tuple[object, ...]]]) -> None:
        self._assignments = assignments
        self._audits = audits
        self._rls_log = rls_log

    def __enter__(self) -> "FakeDbConnection":
        return self

    def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
        return None

    def cursor(self) -> FakeDbCursor:
        return FakeDbCursor(self._assignments, self._audits, self._rls_log)


class PostgresPortalAssignmentStoreTests(unittest.TestCase):
    def test_rls_binding_worm_hash_chain_and_registry_persistence(self) -> None:
        assignments: list[dict[str, object]] = []
        audits: list[dict[str, object]] = []
        rls_log: list[tuple[str, tuple[object, ...]]] = []

        store = PostgresPortalAssignmentStore(
            "postgresql://fake/govshield",
            connect_fn=lambda: FakeDbConnection(assignments, audits, rls_log),
        )
        with self.assertRaises(PermissionError):
            store.list_assignments(tenant_id="*", role_context="soc_analyst")

        reg = PortalAssignmentRegistry(store=store)
        created = reg.assign(
            target_sub="db-op-1",
            tenant_id=TENANT_A,
            portal_id="forensics",
            authorized_modules=["forensic_custody", "audit"],
            scope_type="TEMPORARY",
            granted_by_sub="superadmin-1",
            reason="Database backed assignment verification",
            ttl_minutes=20,
        )
        reg.renew(
            assignment_id=created.id,
            renewed_by_sub="superadmin-1",
            ttl_minutes=30,
            reason="Extend persisted forensic assignment",
        )
        reg.revoke(
            assignment_id=created.id,
            revoked_by_sub="superadmin-1",
            reason="Verification complete",
        )

        self.assertEqual(len(assignments), 1)
        self.assertEqual(assignments[0]["status"], "REVOKED")
        self.assertEqual(len(audits), 3)
        self.assertEqual(audits[0]["prev_hash"], PORTAL_AUDIT_GENESIS_HASH)
        self.assertEqual(audits[1]["prev_hash"], audits[0]["entry_hash"])
        self.assertEqual(audits[2]["prev_hash"], audits[1]["entry_hash"])
        expected_last = compute_portal_assignment_audit_hash(
            prev_hash=str(audits[2]["prev_hash"]),
            event_id=str(audits[2]["id"]),
            event_type=str(audits[2]["event_type"]),
            actor_sub=str(audits[2]["actor_uid"]),
            target_sub=str(audits[2]["target_uid"]),
            tenant_key=str(audits[2]["tenant_key"]),
            portal_id=str(audits[2]["portal_id"]),
            detail=str(audits[2]["detail"]),
            occurred_at_iso=str(audits[2]["occurred_at"]),
        )
        self.assertEqual(audits[2]["entry_hash"], expected_last)
        self.assertTrue(any(p[0] == TENANT_A for _, p in rls_log))


if __name__ == "__main__":
    unittest.main()
