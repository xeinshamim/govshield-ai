-- =============================================================================
-- GovShield AI — Rollback (DOWN) Script for Migration 028 (M4: Crypto & PQC)
-- WARNING: Permanently removes M4 metadata tables and audit entries after DB
-- backup. Never touches historical migrations 001–024 or shared helpers.
-- =============================================================================

BEGIN;

DO $$
BEGIN
    IF COALESCE(current_setting('govshield.confirm_rollback', true), '') <> 'YES' THEN
        RAISE EXCEPTION 'Rollback aborted: set govshield.confirm_rollback = ''YES'' after taking a verified pg_dump backup.';
    END IF;
END $$;

DROP TRIGGER IF EXISTS trg_immutable_gov_crypto_audit ON soc.gov_crypto_audit;

DROP TABLE IF EXISTS soc.sec_cert_expiry_alerts;
DROP TABLE IF EXISTS soc.sec_crypto_assets;
DROP TABLE IF EXISTS soc.sec_pqc_migration_waves;
DROP TABLE IF EXISTS soc.gov_crypto_audit;

DELETE FROM schema_migrations WHERE version = '028_crypto_inventory_and_pqc_roadmap.sql';

COMMIT;
