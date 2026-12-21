# GovShield AI — Database Migration & RLS Validation Ledger

**Last Reconciled:** 2026-12-20  
**Target Engine:** PostgreSQL 16 + TimescaleDB 2.17  
**Preservation Policy:** Historical migrations `001` through `016` are **IMMUTABLE**. Never delete, rename, rewrite, reorder, or silently modify any file in `database/migrations/001_*.sql`–`016_*.sql`. All future schema changes require a new additive migration (`017_*.sql+`).

---

## 1. Authoritative SHA-256 Checksum Baseline (`database/migrations/001`–`016`)

Verified via `sha256sum database/migrations/*.sql` on 2026-12-20 (unchanged across Phase 0 and Phase 1):

| Seq | Filename | SHA-256 Checksum | Domain Scope |
| :--- | :--- | :--- | :--- |
| 001 | `001_initial_sovereign_schema.sql` | `5b3ff84f196ae5e48caaf030be2dfeea5adf629c40277abccfc6dcfdf9c99bfb` | Core tenants, alerts, telemetry hypertables, WORM audit ledger baseline |
| 002 | `002_human_approvals_and_rls.sql` | `9179e3569e8dbe8663965b9099e26485e88522d6a860ac6706bf2bcdf6331ead` | Persistent 4-eyes `human_approval_requests` table + RLS |
| 003 | `003_master_enterprise_schema.sql` | `808d75d7297f2248707e0b81574110109ed4ded1edc84ae45c854ed1a5ce616c` | Multi-tenant organizational governance schema |
| 004 | `004_security_audit_hardening.sql` | `4fc41952091892b089aee98eb34b555ed7e1f41affac92c3fd4e0cb4e06339f5` | Unified `govshield_active_tenant_uuid()` GUC resolver, audit insert policy, `verify_audit_worm_chain()` |
| 005 | `005_phase1_foundation_hardening.sql` | `d410cd15ddf24ed6be360f0b1a337d2ce079f15768d62807fbc66bfb6ff8b7a3` | Phase 1 foundation posture constraints |
| 006 | `006_national_asset_registry.sql` | `a24d35d6967a81204842d2735559a1771c180ab4ac6d6d048d573d725b410a60` | National CII asset registry + explicit `USING`/`WITH CHECK` RLS |
| 007 | `007_soc_core_siem.sql` | `d81e67edd527df5572588558e29fd0a3d959029826f184f43513bba11efdf561` | OCSF 1.1 SIEM event tables, correlation incidents + RLS |
| 008 | `008_detection_rule_lifecycle.sql` | `d8e0e5a494293d829c7594c60579019c61730e86313a40c4d55eadd522ad11cc` | Sigma rule versioning, validation evidence, signed releases + RLS |
| 009 | `009_forensics_soar_governance.sql` | `e60398ebbc15ef200bd0243463ffc0fa6a7dcdcf8ef6cf6d2ceafa82ce96cdac` | Forensic chain-of-custody ledgers, SOAR playbooks, governance + RLS |
| 010 | `010_portal_workflows_and_artifacts.sql` | `cd6435cae1056b18e4c5c016063468505c5d69f43212a161f793a69aed586975` | Portal workflows and signed artifact metadata |
| 011 | `011_security_cases_and_asm.sql` | `eb1998ed1e63ea61405b25360d192c0ca52f81ec6befc62b60750aa14eaeb58e` | Security case management and attack surface discovery + RLS |
| 012 | `012_timescaledb_retention_and_migration_ledger.sql` | `359f6ecab1a3a1d386176a94631bb9f12fa7a598fa42469fa6885c29efd689ec` | `schema_migrations` ledger, TimescaleDB 1d chunks / 7d compress / 365d retention, `v_rls_policy_audit` |
| 013 | `013_fix_migration_010_rls_and_guc.sql` | `e378231e2b07acfb63b88c0cc3b7dd0e699d8555353396f6f3d575080b0156a1` | Restores explicit `WITH CHECK` on all 7 Migration `010` RLS policies + safe UUID GUC helper |
| 014 | `014_harden_rls_immutability_and_runtime_role.sql` | `d29512fbd3aabe033e6cbf1044856cc95b68669e5942cbe93c2e82311cc13aa8` | Enforces `FORCE ROW LEVEL SECURITY`, WORM immutability triggers, and `NOBYPASSRLS` `govshield_app` runtime role |
| 015 | `015_governance_kill_switch_and_device_registry.sql` | `0e2f1a06b350c551f664d515adfc2287469afa707099377a52d66d45dd5032af` | Persistent AI kill-switch state, governance risk register, and device registry + RLS |
| 016 | `016_canonical_domain_views_and_indexes.sql` | `ee5c9ed253a44892442c5531a894f9eba23ca62f461e51bc30edac4a35f6431f` | Canonical reporting views and composite tenant/timestamp performance indexes |

---

## 2. Validation Status & Required Live Database Execution Gate

| Validation Check | Artifact | Current Status |
| :--- | :--- | :--- |
| Migration `001`–`016` SHA-256 integrity & immutability | `database/migrations/CHECKSUMS.sha256`, `database/verify_migration_checksums.sh` | `UNIT_TESTED` (`16/16 OK` via `sha256sum -c` + negative tamper test PASS) |
| Clean-database sequential replay (`001` -> `016`) + idempotent re-run under `pg_advisory_lock` | `database/migrate.sh` (`DEF-012` serialized check-and-apply) | `BLOCKED` (`psql` / PostgreSQL 16 absent in sandbox; wired in `.github/workflows/ci-platform.yml`) |
| Non-superuser `NOBYPASSRLS` cross-tenant denial (`govshield_app` on `public.*` + `govshield_runtime` on `soc.domain_state_snapshots`) | `database/tests/verify_postgres_rls_isolation.sql`, `database/tests/run_postgres_rls_tests.sh` | `BLOCKED` (requires live PostgreSQL 16 + TimescaleDB execution) |
| Zero-orphan RLS table & `NULL WITH CHECK` audit across `public` and `soc` schemas (`DEF-011`) | `database/migrate.sh`, `.github/workflows/ci-platform.yml` | `BLOCKED` (requires live PostgreSQL 16 execution) |
| Live WORM chain continuity & advisory lock concurrency test | `verify_audit_worm_chain()` + `PostgresSovereignRepository.append_audit_log` | `BLOCKED` (requires live PostgreSQL 16 execution) |

### Required CI / Staging Execution Commands
```bash
export DATABASE_URL="postgresql://govshield_migrator:${DB_PASS}@localhost:5432/govshield"
./database/migrate.sh
./database/migrate.sh # verify idempotency on second run
./database/tests/run_postgres_rls_tests.sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT * FROM verify_audit_worm_chain();"
```
