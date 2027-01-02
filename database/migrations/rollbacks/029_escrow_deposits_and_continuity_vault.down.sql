-- =============================================================================
-- GovShield AI — Rollback (DOWN) Script for Migration 029 (M5: Escrow & DR)
-- WARNING: Permanently removes M5 escrow metadata, drills, snapshots, exit
-- plans, and audit entries after DB backup.
-- =============================================================================

BEGIN;

DO $$
BEGIN
    IF COALESCE(current_setting('govshield.confirm_rollback', true), '') <> 'YES' THEN
        RAISE EXCEPTION 'Rollback aborted: set govshield.confirm_rollback = ''YES'' after taking a verified pg_dump backup.';
    END IF;
END $$;

DROP TRIGGER IF EXISTS trg_immutable_gov_continuity_audit ON soc.gov_continuity_audit;

DROP TABLE IF EXISTS soc.cont_restore_drills;
DROP TABLE IF EXISTS soc.cont_escrow_deposits;
DROP TABLE IF EXISTS soc.cont_maintenance_fund_snapshots;
DROP TABLE IF EXISTS soc.cont_supplier_exit_plans;
DROP TABLE IF EXISTS soc.gov_continuity_audit;

DELETE FROM schema_migrations WHERE version = '029_escrow_deposits_and_continuity_vault.sql';

COMMIT;
