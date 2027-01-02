-- =============================================================================
-- GovShield AI — Rollback (DOWN) Script for Migration 030 (M6: Assurance Vault)
-- WARNING: Permanently removes M6 standard mappings, nonconformities, CAPAs,
-- cert scopes, and audit entries after DB backup. Preserves migration 019
-- table soc.assurance_evidence_items untouched.
-- =============================================================================

BEGIN;

DO $$
BEGIN
    IF COALESCE(current_setting('govshield.confirm_rollback', true), '') <> 'YES' THEN
        RAISE EXCEPTION 'Rollback aborted: set govshield.confirm_rollback = ''YES'' after taking a verified pg_dump backup.';
    END IF;
END $$;

DROP TRIGGER IF EXISTS trg_immutable_gov_assurance_cert_audit ON soc.gov_assurance_cert_audit;

DROP TABLE IF EXISTS soc.assur_capa_items;
DROP TABLE IF EXISTS soc.assur_audit_nonconformities;
DROP TABLE IF EXISTS soc.assur_standard_mappings;
DROP TABLE IF EXISTS soc.assur_cert_scopes;
DROP TABLE IF EXISTS soc.gov_assurance_cert_audit;

DELETE FROM schema_migrations WHERE version = '030_assurance_cert_evidence_vault.sql';

COMMIT;
