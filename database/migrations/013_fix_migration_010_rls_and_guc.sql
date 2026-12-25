-- ==============================================================================
-- GovShield AI Technologies — Migration 013: Migration 010 RLS WITH CHECK & GUC Fix
-- Audit Remediation: HIGH-03
-- Additive migration (never edits historical migrations 001–012):
--   1. Hardens govshield_active_tenant_uuid() against malformed non-UUID GUC strings
--      so invalid/empty GUC values fail closed to NULL rather than throwing cast errors.
--   2. Adds soc.set_request_tenant_context_v2(uuid, text, uuid) to atomically set
--      app.current_tenant_id, app.tenant_id, app.current_org_id, and app.current_tenant_key
--      in a single transaction-local call while keeping v1 backward compatible.
--   3. Replaces all 7 Migration 010 RLS policies with explicit FOR ALL USING (...)
--      AND WITH CHECK (...) predicates, eliminating raw ::uuid casts and ensuring
--      strict tenant isolation on INSERT/UPDATE as well as SELECT/DELETE.
-- Target: PostgreSQL 16 + TimescaleDB 2.x
-- ==============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Safe UUID GUC resolver (fail closed to NULL on empty or malformed non-UUID values)
CREATE OR REPLACE FUNCTION govshield_active_tenant_uuid()
RETURNS UUID AS $$
DECLARE
    raw_val TEXT;
BEGIN
    raw_val := NULLIF(
        COALESCE(
            NULLIF(current_setting('app.current_tenant_id', true), ''),
            NULLIF(current_setting('app.current_org_id', true), ''),
            NULLIF(current_setting('app.tenant_id', true), '')
        ),
        ''
    );

    IF raw_val IS NULL THEN
        RETURN NULL;
    END IF;

    IF raw_val !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        RETURN NULL;
    END IF;

    RETURN raw_val::uuid;
END;
$$ LANGUAGE plpgsql STABLE;

-- 1b. Schema-qualified alias in soc schema for Migrations 015, 016, and 018–021 (ADR-022)
CREATE OR REPLACE FUNCTION soc.govshield_active_tenant_uuid()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
    SELECT public.govshield_active_tenant_uuid();
$$;

-- 2. Unified transaction-local tenant context setter (v2: sets UUID + tenant_key atomically)
CREATE OR REPLACE FUNCTION soc.set_request_tenant_context_v2(
    p_tenant_id UUID,
    p_tenant_key TEXT,
    p_org_id UUID DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    IF p_tenant_id IS NOT NULL THEN
        PERFORM set_config('app.current_tenant_id', p_tenant_id::text, true);
        PERFORM set_config('app.tenant_id', p_tenant_id::text, true);
    ELSE
        PERFORM set_config('app.current_tenant_id', '', true);
        PERFORM set_config('app.tenant_id', '', true);
    END IF;

    IF COALESCE(p_org_id, p_tenant_id) IS NOT NULL THEN
        PERFORM set_config('app.current_org_id', COALESCE(p_org_id, p_tenant_id)::text, true);
    ELSE
        PERFORM set_config('app.current_org_id', '', true);
    END IF;

    IF p_tenant_key IS NOT NULL AND p_tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$' THEN
        PERFORM set_config('app.current_tenant_key', p_tenant_key, true);
    ELSE
        PERFORM set_config('app.current_tenant_key', '', true);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Replace Migration 010 RLS policies with explicit USING + WITH CHECK clauses

-- 3a. soc_telemetry_connectors
ALTER TABLE soc_telemetry_connectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc_telemetry_connectors FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_soc_connectors ON soc_telemetry_connectors;
CREATE POLICY tenant_isolation_soc_connectors ON soc_telemetry_connectors
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR (tenant_id IS NOT NULL AND tenant_id = govshield_active_tenant_uuid())
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR (tenant_id IS NOT NULL AND tenant_id = govshield_active_tenant_uuid())
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- 3b. soc_security_incidents
ALTER TABLE soc_security_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc_security_incidents FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_soc_incidents ON soc_security_incidents;
CREATE POLICY tenant_isolation_soc_incidents ON soc_security_incidents
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR (tenant_id IS NOT NULL AND tenant_id = govshield_active_tenant_uuid())
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR (tenant_id IS NOT NULL AND tenant_id = govshield_active_tenant_uuid())
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- 3c. soc_alert_triage_events
ALTER TABLE soc_alert_triage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc_alert_triage_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_soc_triage ON soc_alert_triage_events;
CREATE POLICY tenant_isolation_soc_triage ON soc_alert_triage_events
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- 3d. detection_rule_test_runs
ALTER TABLE detection_rule_test_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE detection_rule_test_runs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_detection_runs ON detection_rule_test_runs;
CREATE POLICY tenant_isolation_detection_runs ON detection_rule_test_runs
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- 3e. forensic_case_timelines
ALTER TABLE forensic_case_timelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE forensic_case_timelines FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_forensic_timelines ON forensic_case_timelines;
CREATE POLICY tenant_isolation_forensic_timelines ON forensic_case_timelines
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- 3f. forensic_export_dossiers
ALTER TABLE forensic_export_dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE forensic_export_dossiers FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_forensic_dossiers ON forensic_export_dossiers;
CREATE POLICY tenant_isolation_forensic_dossiers ON forensic_export_dossiers
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- 3g. governance_compliance_attestations
ALTER TABLE governance_compliance_attestations ENABLE ROW LEVEL SECURITY;
ALTER TABLE governance_compliance_attestations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_gov_attestations ON governance_compliance_attestations;
CREATE POLICY tenant_isolation_gov_attestations ON governance_compliance_attestations
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- 4. Least-privilege role grants for Migration 010/011 tables and v2 helper
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_app') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_app;
        GRANT EXECUTE ON FUNCTION soc.govshield_active_tenant_uuid() TO govshield_app;
        GRANT EXECUTE ON FUNCTION soc.set_request_tenant_context_v2(UUID, TEXT, UUID) TO govshield_app;
        GRANT SELECT, INSERT, UPDATE, DELETE ON
            soc_telemetry_connectors,
            soc_security_incidents,
            soc_alert_triage_events,
            detection_rule_test_runs,
            forensic_case_timelines,
            forensic_export_dossiers,
            governance_compliance_attestations,
            security_investigation_cases,
            asm_surface_findings,
            ai_governance_audit_ledger
        TO govshield_app;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_analyst') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_analyst;
        GRANT EXECUTE ON FUNCTION soc.govshield_active_tenant_uuid() TO govshield_analyst;
        GRANT EXECUTE ON FUNCTION soc.set_request_tenant_context_v2(UUID, TEXT, UUID) TO govshield_analyst;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_auditor') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_auditor;
        GRANT EXECUTE ON FUNCTION soc.govshield_active_tenant_uuid() TO govshield_auditor;
        GRANT EXECUTE ON FUNCTION soc.set_request_tenant_context_v2(UUID, TEXT, UUID) TO govshield_auditor;
    END IF;
END $$;

COMMIT;
