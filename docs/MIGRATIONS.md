# GovShield AI — Database Migration & Rollback Guide

This guide describes the reconciled PostgreSQL 16 + TimescaleDB schema migration sequence, Row-Level Security (RLS) verification, WORM audit chain integrity checks, and safe rollback procedures.

---

## 1. Reconciled Migration Sequence (`database/migrations/`)

Ordered, idempotent SQL migrations executed via `./database/migrate.sh`:

1. `001_initial_sovereign_schema.sql` — Core tenants, alerts, telemetry hypertables, WORM audit ledger baseline.
2. `002_human_approvals_and_rls.sql` — Four-eyes `human_approval_requests` table and initial RLS policies.
3. `003_master_enterprise_schema.sql` — Multi-tenant organizational governance tables (reconciled for collision-free replay).
4. `004_security_audit_hardening.sql` — Unified `govshield_active_tenant_uuid()` RLS GUC resolver (unifies `app.current_tenant_id` and `app.tenant_id`), `audit_logs` insert policy, and repaired `verify_audit_worm_chain()` hash-chain verifier.
5. `005_phase1_foundation_hardening.sql` — Phase 1 security posture constraints and valid function syntax.
6. `006_national_asset_registry.sql` — National CII asset registry tables with explicit `USING`/`WITH CHECK` tenant RLS policies.
7. `007_soc_core_siem.sql` — OCSF 1.1 event tables and correlation incidents with explicit tenant RLS policies.
8. `008_detection_rule_lifecycle.sql` — Sigma rule versioning, validation evidence, release signatures, and tenant RLS policies.
9. `009_forensics_soar_governance.sql` — Forensic custody ledgers, SOAR playbooks, compliance governance tables, and tenant RLS policies.
10. `010_portal_workflows_and_artifacts.sql` — Portal workflow state and signed operational artifact metadata.
11. `011_security_cases_and_asm.sql` — Security case management and attack surface discovery tables with explicit tenant RLS policies.
12. `012_timescaledb_retention_and_migration_ledger.sql` — `schema_migrations` SHA-256 checksum ledger, TimescaleDB 1-day chunk interval, 7-day compression policy, 365-day retention policy, and `v_rls_policy_audit` zero-orphan RLS audit view.
13. `013_fix_migration_010_rls_and_guc.sql` — Restores explicit `WITH CHECK` policies on all 7 Migration `010` RLS tables and safe UUID GUC helper.
14. `014_harden_rls_immutability_and_runtime_role.sql` — Enforces `FORCE ROW LEVEL SECURITY`, WORM immutability triggers, and non-superuser `NOBYPASSRLS` `govshield_app` runtime role.
15. `015_governance_kill_switch_and_device_registry.sql` — Persistent AI kill-switch hierarchy state, governance risk register, and device registry tables with tenant RLS.
16. `016_canonical_domain_views_and_indexes.sql` — Canonical reporting views and composite tenant/timestamp performance indexes.
17. `017_enterprise_ip_ai_governance_finops.sql` — Additive RLS-enforced enterprise IP licensing, AI model manifests, AI governance audit, and FinOps metering tables.
18. `018_portal_module_assignments.sql` — Additive tenant-scoped portal & module role assignment governance tables with explicit `USING`/`WITH CHECK` RLS.
19. `019_enterprise_assurance_evidence.sql` — Additive ISO 27001 / CII assurance evidence repository and verification attestations.
20. `020_federated_risk_benchmarking.sql` — Additive privacy-preserving federated risk benchmarking aggregates with tenant isolation.
21. `021_multi_siem_transpilation.sql` — Additive multi-SIEM Sigma transpilation audit, target catalog, and rule artifact metadata tables.
22. `022_soc_rls_hardening_and_remediation.sql` — Additive SOC schema RLS hardening and policy verification remediation.

*Historical migrations `001`–`016` are immutable (`database/migrations/CHECKSUMS.sha256`); additive migrations `017`–`022` are independently checksum-locked (`database/migrations/CHECKSUMS_ADDITIVE.sha256`). Both manifests are enforced by `bash database/verify_migration_checksums.sh`.*

---

## 2. Applying & Verifying Migrations (`database/migrate.sh`)

Never apply production migrations manually file-by-file. Use the idempotent checksum-tracked runner:

```bash
# 1. Verify backup snapshot exists before DDL changes
./infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield

# 2. Apply pending migrations sequentially inside ON_ERROR_STOP transactions
DATABASE_URL="postgresql://govshield_migrator:***@timescaledb:5432/govshield" \
  ./database/migrate.sh

# 3. Verify zero locked-out RLS tables (must return 0 rows)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -c "SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;"

# 4. Verify WORM audit hash-chain continuity across all tenants
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -c "SELECT * FROM verify_audit_worm_chain();"
```

---

## 3. Zero-Downtime & Multi-Tenant Invariants

1. **Additive First (`Expand → Dual-Write → Backfill → Contract`)**: Never drop or rename columns referenced by currently running replicas during a rolling Helm upgrade.
2. **Unified Tenant Context**: Application sessions must set `SET LOCAL app.current_tenant_id = '<tenant-uuid>'` inside every database transaction; all RLS policies evaluate `govshield_active_tenant_uuid()`.
3. **Mandatory `USING` + `WITH CHECK` RLS**: Every tenant-scoped table must have `policy_count >= 1` in `v_rls_policy_audit`. The GitHub Actions `postgres-migrations-and-rls` CI job blocks merges if any RLS-enabled table has `policy_count = 0`.
4. **Immutable WORM Ledger**: Never disable append-only triggers on `audit_logs` / `worm_audit_ledger`.

---

## 4. Rollback & Recovery Procedures

1. **Automatic Transaction Abort**: Each migration runs with `psql -v ON_ERROR_STOP=1 --single-transaction`; any syntax or constraint error rolls back cleanly without recording a `schema_migrations` row.
2. **State Restoration**: If a schema change causes post-deployment regression, roll back application workloads first (`helm rollback govshield <rev> -n govshield-system`) and restore pre-migration state via `infrastructure/dr/restore-sovereign-state.sh <archive>`, which validates MAC/checksum integrity and executes `verify_audit_worm_chain()` automatically.
3. **Lock Diagnostics**:
   ```sql
   SELECT pid, usename, state, wait_event_type, age(clock_timestamp(), query_start) AS runtime, query
   FROM pg_stat_activity
   WHERE state != 'idle'
   ORDER BY runtime DESC;
   ```
