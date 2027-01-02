-- =============================================================================
-- GovShield AI — Rollback (DOWN) Script for Migration 025 (M1: Board & DoA)
-- Safe execution requires explicit opt-in guard inside the same psql session:
--   { echo "SET govshield.confirm_rollback = 'YES';"; \
--     cat database/migrations/rollbacks/025_board_doa_and_decision_registry.down.sql; } \
--     | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
-- WARNING: Permanently removes M1 tables and audit entries after DB backup.
-- Never touches historical migrations 001–024 or shared trigger helpers.
-- =============================================================================

BEGIN;

DO $$
BEGIN
    IF COALESCE(current_setting('govshield.confirm_rollback', true), '') <> 'YES' THEN
        RAISE EXCEPTION 'Rollback aborted: set govshield.confirm_rollback = ''YES'' after taking a verified pg_dump backup.';
    END IF;
END $$;

DROP TRIGGER IF EXISTS trg_immutable_gov_board_audit ON soc.gov_board_audit;

DROP TABLE IF EXISTS soc.gov_executive_decisions;
DROP TABLE IF EXISTS soc.gov_board_resolutions;
DROP TABLE IF EXISTS soc.gov_board_committees;
DROP TABLE IF EXISTS soc.gov_doa_thresholds;
DROP TABLE IF EXISTS soc.gov_board_audit;

DELETE FROM schema_migrations WHERE version = '025_board_doa_and_decision_registry.sql';

COMMIT;
