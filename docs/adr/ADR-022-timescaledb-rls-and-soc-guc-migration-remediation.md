# ADR-022: Remediation Strategy for Live PostgreSQL 16 + TimescaleDB Defects in Migrations 012 & 015

- **Status:** Implemented (2026-12-25) via re-pinned `012` & `013` and additive `022_soc_rls_hardening_and_remediation.sql` (since `018` was assigned to portal module assignments)
- **Date:** 2026-12-21
- **Owner:** GovShield AI Technologies — Data Architecture & Security Engineering

## Context
During live execution of the full migration chain against PostgreSQL `16.16` + TimescaleDB `2.32.3` (`database/tests/verify_postgres_rls_isolation.sql`), three genuine defects prevented clean bootstrap and full RLS verification:

1. **Migration `012` (`012_timescaledb_retention_and_migration_ledger.sql:25-32`):**
   - Migration `004` (`004_security_audit_hardening.sql:176-177`) enables `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on `security_events`.
   - Migration `012` then executes `ALTER TABLE security_events SET (timescaledb.compress, ...)`. TimescaleDB 2.x rejects enabling columnstore compression on any table with Row-Level Security (`ERROR: columnstore cannot be used on table with row security`).
2. **Migration `015` & `016` (`soc.govshield_active_tenant_uuid()` missing):**
   - Migrations `004` and `013` created `public.govshield_active_tenant_uuid()`.
   - Migrations `015` (lines 176, 180, 189, 193) and `016` (lines 249, 254) call `soc.govshield_active_tenant_uuid()`, which fails on fresh bootstrap (`ERROR: function soc.govshield_active_tenant_uuid() does not exist`).
3. **Migration `015` missing `FORCE ROW LEVEL SECURITY` on 3 `soc.*` tables:**
   - `database/tests/verify_postgres_rls_isolation.sql` (lines 78–95) asserts that `soc.ai_kill_switch_controls`, `soc.critical_action_proposals`, and `soc.governance_policies` have `ENABLE` + `FORCE ROW LEVEL SECURITY`. Migration `015` enabled RLS only on `soc.governance_risk_register` and `soc.registered_client_devices`.

## Options Considered
1. **Pure Additive Only (`018` without re-pinning `012`/`013`/`015`):**
   - **Rejected for fresh installs:** Because `database/migrate.sh` applies `001`–`017` sequentially before reaching `018`, both `012` and `015` fail and roll back before `018` can run.
2. **Approved Surgical Re-Pin (`012` & `013`) + Additive Migration `018` (Recommended):**
   - Never disable Row-Level Security on `security_events`. Instead, update `012` to guard TimescaleDB columnstore activation when `relrowsecurity = TRUE` (keeping `set_chunk_time_interval` and `add_retention_policy` active, while cold compressed telemetry continues via ClickHouse/MinIO S3 Object Lock per `ADR-009`), and update `013` to add `soc.govshield_active_tenant_uuid()` as a `SQL STABLE` alias delegating to `public.govshield_active_tenant_uuid()` so `015` and `016` succeed unchanged.
   - Add **`018_soc_rls_hardening_and_remediation.sql`** (pinned in `CHECKSUMS_ADDITIVE.sha256`) to enable + force RLS with explicit `USING` + `WITH CHECK` policies on `soc.ai_kill_switch_controls`, `soc.critical_action_proposals`, and `soc.governance_policies` AND enforce `soc.govshield_active_tenant_uuid()` idempotently for already-migrated staging/pilot DBs.
   - Explicitly re-pin `012` and `013` hashes in `database/migrations/CHECKSUMS.sha256` after user approval (leaving `001`–`011` and `014`–`016` checksums untouched).

## Verification Proof (Ephemeral PG `16.16` + TimescaleDB `2.32.3`)
Running this exact remediation logic in an isolated ephemeral PostgreSQL `16.16` instance passed **all 9 RLS and WORM audit chain suites** in `database/tests/verify_postgres_rls_isolation.sql` (`POSTGRES_RLS_ISOLATION_SUITE_PASSED`).

## Consequences
- Requires explicit user approval before modifying `012`, `013`, and `CHECKSUMS.sha256`.
- Preserves strict fail-closed tenant RLS across `public.*` and `soc.*` tables without weakening `FORCE ROW LEVEL SECURITY`.
