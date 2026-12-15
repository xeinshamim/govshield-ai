# GovShield AI — Database Migration & Rollback Guide

This guide describes how PostgreSQL + TimescaleDB schema migrations are authored, executed, and rolled back across GovShield AI environments.

---

## 1. Repository Migration Baseline (`database/migrations/`)

Ordered SQL migrations reside under `database/migrations/`:
- `001_initial_sovereign_schema.sql` — Core tenants, alerts, telemetry hypertables, WORM ledger baseline
- `002_human_approvals_and_rls.sql` — Dual-control approval tables & Row-Level Security (RLS) policies
- `003_master_enterprise_schema.sql` — Extended multi-tenant organizational governance schemas
- `004_security_audit_hardening.sql` — Immutable WORM audit triggers & hash verification constraints
- `005_phase1_foundation_hardening.sql` — Foundation security posture and constraints
- `006_national_asset_registry.sql` — National CII asset registry tables and authorization gates
- `007_soc_core_siem.sql` — Normalized OCSF 1.1 event tables and correlation incidents
- `008_detection_rule_lifecycle.sql` — Sigma rule versioning, validation evidence, and release signatures
- `009_forensics_soar_governance.sql` — Forensic chain-of-custody seals, SOAR execution gates, and playbooks

---

## 2. Migration Protocol & Zero-Downtime Principles

1. **Additive Schema Changes First:** Keep migrations backward-compatible with active application containers before retiring legacy columns (`Expand → Dual-Write → Backfill → Contract`).
2. **No Blocking Table Locks:** Author new telemetry indexes with `CREATE INDEX CONCURRENTLY`.
3. **Preserve WORM & RLS Invariants:** Never drop or disable `ENABLE ROW LEVEL SECURITY` policies or append-only triggers on `worm_audit_ledger`.

---

## 3. Applying & Verifying SQL Migrations

Verify SQL integrity before applying against staging/production PostgreSQL instances using `psql` inside an explicit transaction or backup-verified maintenance window:

```bash
# 1. Inspect migration sequence
ls -1 database/migrations/*.sql

# 2. Validate migration SQL in dry-run / staging container
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/001_initial_sovereign_schema.sql

# 3. Verify applied RLS policies and WORM tables
psql "$DATABASE_URL" -c "SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';"
```

> Note: Run `PYTHONPATH=services/api python3 -m unittest services/api/tests/test_production_readiness_fixes.py -v` to verify SQL migration contracts against automated test assertions.

---

## 4. Rollback & Recovery Procedures

1. **Pre-Migration Sovereign Backup:** Always trigger and verify a server backup + isolated restore drill (`POST /api/v1/operations/backups` → `POST /api/v1/operations/backups/:id/drill`) before running destructive or structural DDL in production.
2. **Transactional Rollback:** Single-transaction SQL scripts automatically abort on any error when run with `psql -v ON_ERROR_STOP=1`.
3. **Diagnostics:**
   ```sql
   SELECT pid, query, state, age(clock_timestamp(), query_start)
   FROM pg_stat_activity
   WHERE state != 'idle';
   ```
