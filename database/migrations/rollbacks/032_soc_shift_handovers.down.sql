-- =============================================================================
-- GovShield AI — Rollback (DOWN) Script for Migration 032 (SOC Shift Handovers)
-- WARNING: Permanently removes SOC shift handover records and audit entries
-- after taking a verified pg_dump backup. Preserves Migrations 001–031.
-- =============================================================================

BEGIN;

DO $$
BEGIN
    IF COALESCE(current_setting('govshield.confirm_rollback', true), '') <> 'YES' THEN
        RAISE EXCEPTION 'Rollback aborted: set govshield.confirm_rollback = ''YES'' after taking a verified pg_dump backup.';
    END IF;
END $$;

DROP TRIGGER IF EXISTS trg_immutable_soc_shift_handover_audit ON soc.soc_shift_handover_audit;
DROP TRIGGER IF EXISTS trg_immutable_soc_shift_handovers ON soc.soc_shift_handovers;
DROP TABLE IF EXISTS soc.soc_shift_handover_audit;
DROP TABLE IF EXISTS soc.soc_shift_handovers;

DELETE FROM schema_migrations WHERE version = '032_soc_shift_handovers.sql';

COMMIT;
