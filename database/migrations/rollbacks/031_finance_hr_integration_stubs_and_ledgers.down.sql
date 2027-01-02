-- =============================================================================
-- GovShield AI — Rollback (DOWN) Script for Migration 031 (M7: ERP/HR Adapter)
-- WARNING: Permanently removes M7 read-only ledger snapshots and audit entries
-- after DB backup. Never touches historical migrations 001–024.
-- =============================================================================

BEGIN;

DO $$
BEGIN
    IF COALESCE(current_setting('govshield.confirm_rollback', true), '') <> 'YES' THEN
        RAISE EXCEPTION 'Rollback aborted: set govshield.confirm_rollback = ''YES'' after taking a verified pg_dump backup.';
    END IF;
END $$;

DROP TRIGGER IF EXISTS trg_immutable_gov_ext_adapter_audit ON soc.gov_ext_adapter_audit;

DROP TABLE IF EXISTS soc.ext_budget_variance_snapshots;
DROP TABLE IF EXISTS soc.ext_insurance_policy_metadata;
DROP TABLE IF EXISTS soc.ext_workforce_clearance_status;
DROP TABLE IF EXISTS soc.gov_ext_adapter_audit;

DELETE FROM schema_migrations WHERE version = '031_finance_hr_integration_stubs_and_ledgers.sql';

COMMIT;
