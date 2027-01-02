-- =============================================================================
-- GovShield AI — Rollback (DOWN) Script for Migration 026 (M2: Legal & Claims)
-- WARNING: Permanently removes M2 tables and audit entries after DB backup.
-- Never touches historical migrations 001–024 or shared trigger helpers.
-- =============================================================================

BEGIN;

DO $$
BEGIN
    IF COALESCE(current_setting('govshield.confirm_rollback', true), '') <> 'YES' THEN
        RAISE EXCEPTION 'Rollback aborted: set govshield.confirm_rollback = ''YES'' after taking a verified pg_dump backup.';
    END IF;
END $$;

DROP TRIGGER IF EXISTS trg_immutable_gov_obligations_claims_audit ON soc.gov_obligations_claims_audit;

DROP TABLE IF EXISTS soc.gov_regulatory_changes;
DROP TABLE IF EXISTS soc.gov_legal_obligations;
DROP TABLE IF EXISTS soc.gov_public_claims;
DROP TABLE IF EXISTS soc.gov_obligations_claims_audit;

DELETE FROM schema_migrations WHERE version = '026_obligations_claims_and_policy_register.sql';

COMMIT;
