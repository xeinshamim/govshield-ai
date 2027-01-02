-- =============================================================================
-- GovShield AI — Rollback (DOWN) Script for Migration 027 (M3: Privacy & DSAR)
-- WARNING: Permanently removes M3 tables, guard function, and audit entries
-- after DB backup. Never modifies forensic_legal_holds from migration 024.
-- =============================================================================

BEGIN;

DO $$
BEGIN
    IF COALESCE(current_setting('govshield.confirm_rollback', true), '') <> 'YES' THEN
        RAISE EXCEPTION 'Rollback aborted: set govshield.confirm_rollback = ''YES'' after taking a verified pg_dump backup.';
    END IF;
END $$;

DROP TRIGGER IF EXISTS trg_disposal_legal_hold_guard ON soc.gov_disposal_approvals;
DROP TRIGGER IF EXISTS trg_immutable_gov_privacy_audit ON soc.gov_privacy_audit;

DROP TABLE IF EXISTS soc.gov_disposal_approvals;
DROP TABLE IF EXISTS soc.gov_breach_notifications;
DROP TABLE IF EXISTS soc.gov_transfer_impact_assessments;
DROP TABLE IF EXISTS soc.gov_dsar_requests;
DROP TABLE IF EXISTS soc.gov_privacy_audit;

DROP FUNCTION IF EXISTS soc.enforce_disposal_legal_hold_guard();

DELETE FROM schema_migrations WHERE version = '027_privacy_dsar_and_breach_clocks.sql';

COMMIT;
