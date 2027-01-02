# ADR-022: Remediation Strategy for Live PostgreSQL 16 + TimescaleDB Defects in Migrations 012 & 015

- **Status:** Implemented (2026-12-25) via re-pinned `012` & `013` and additive `022_soc_rls_hardening_and_remediation.sql` (since `018` was assigned to portal module assignments)
- **Date:** 2026-12-21
- **Owner:** GovShield AI Technologies — Data Architecture & Security Engineering

---

## 1. Context

During live execution of the full migration chain against PostgreSQL `16.16` + TimescaleDB `2.32.3` using `database/tests/verify_postgres_rls_isolation.sql`, three concrete schema defects prevented clean fresh-database bootstrap and full Row-Level Security verification:

1. **Migration `012` (`012_timescaledb_retention_and_migration_ledger.sql:25-32`):**
   - Migration `004` (`004_security_audit_hardening.sql:176-177`) enables `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on `security_events`.
   - Migration `012` then executes `ALTER TABLE security_events SET (timescaledb.compress, ...)`. TimescaleDB 2.x rejects enabling columnstore compression on any table with Row-Level Security (`ERROR: columnstore cannot be used on table with row security`).
2. **Migrations `015` & `016` (`soc.govshield_active_tenant_uuid()` missing):**
   - Migrations `004` and `013` created `public.govshield_active_tenant_uuid()`.
   - Migrations `015` (lines 176, 180, 189, 193) and `016` (lines 249, 254) invoked `soc.govshield_active_tenant_uuid()`, failing on fresh bootstrap (`ERROR: function soc.govshield_active_tenant_uuid() does not exist`).
3. **Migration `015` missing `FORCE ROW LEVEL SECURITY` on 3 `soc.*` tables:**
   - `database/tests/verify_postgres_rls_isolation.sql` (lines 78–95) asserts that `soc.ai_kill_switch_controls`, `soc.critical_action_proposals`, and `soc.governance_policies` enforce both `ENABLE` and `FORCE ROW LEVEL SECURITY`, whereas `015` enabled RLS only on `soc.governance_risk_register` and `soc.registered_client_devices`.

## 2. Options Considered

1. **Pure Additive Only (without re-pinning `012`/`013`):**
   - **Rejected for fresh installs:** Because `database/migrate.sh` executes `001`–`017` sequentially before reaching later additive files, both `012` and `015` abort and roll back on empty databases before any later migration can execute.
2. **Approved Surgical Re-Pin (`012` & `013`) + Additive Remediation (`022_soc_rls_hardening_and_remediation.sql`):**
   - **Selected.** Never weakens or disables RLS on `security_events`.

## 3. Architectural Decision

1. **Guard TimescaleDB Columnstore in `012`:**
   - Check `relrowsecurity = TRUE` before applying `timescaledb.compress`, preserving `set_chunk_time_interval` and `add_retention_policy` on `security_events`. Cold compressed analytical archives continue via ClickHouse / MinIO S3 Object Lock per `ADR-009`.
2. **Schema-Qualified Tenant GUC Alias in `013`:**
   - Add `soc.govshield_active_tenant_uuid()` as a `SQL STABLE` wrapper delegating directly to `public.govshield_active_tenant_uuid()` so `015` and `016` execute cleanly on fresh databases without changing their contents.
3. **Idempotent Additive Hardening (`022_soc_rls_hardening_and_remediation.sql`):**
   - Enable and force RLS with explicit `USING` and `WITH CHECK` tenant policies on `soc.ai_kill_switch_controls`, `soc.critical_action_proposals`, and `soc.governance_policies`, and re-assert `soc.govshield_active_tenant_uuid()` idempotently for already-migrated staging databases.
4. **Controlled Checksum Re-Pin:**
   - Re-pinned only `012` and `013` in `database/migrations/CHECKSUMS.sha256` after explicit approval, keeping `001`–`011` and `014`–`016` untouched, and pinned `022` in `database/migrations/CHECKSUMS_ADDITIVE.sha256`.

## 4. Verification Proof

- **Ephemeral PG `16.16` + TimescaleDB `2.32.3`:** Passed all 9 RLS and WORM audit chain suites in `database/tests/verify_postgres_rls_isolation.sql` (`POSTGRES_RLS_ISOLATION_SUITE_PASSED`).
- **Checksum Ledger:** Verified locally via `bash database/verify_migration_checksums.sh` (22/22 migrations locked).

## 5. Consequences & Operational Notes

- Preserves fail-closed tenant RLS across both `public.*` and `soc.*` schemas without compromising `FORCE ROW LEVEL SECURITY`.
- Operators running long-retention cold telemetry rely on MinIO S3 Object Lock / ClickHouse tiering rather than TimescaleDB columnstore on RLS-protected tables.
