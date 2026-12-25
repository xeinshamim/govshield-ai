-- =============================================================================
-- Migration 022: SOC FORCE RLS Hardening & Legacy NULL WITH CHECK Remediation
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–011, 014–021.
-- Remediates remaining PostgreSQL / TimescaleDB CI & RLS invariants (ADR-022):
--   1. Idempotently ensures soc.govshield_active_tenant_uuid() exists for
--      already-migrated staging/pilot databases.
--   2. Enables + forces ROW LEVEL SECURITY with explicit USING & WITH CHECK
--      policies on the 3 Migration 015 soc.* tables asserted by
--      database/tests/verify_postgres_rls_isolation.sql:
--        - soc.ai_kill_switch_controls
--        - soc.critical_action_proposals
--        - soc.governance_policies
--   3. Remediates all 6 legacy Migration 001/002 RLS policies with NULL
--      WITH CHECK clauses so database/migrate.sh and CI zero-NULL WITH CHECK
--      checks pass without weakening tenant isolation:
--        - Drops redundant tenant_isolation_events (superseded by 004 p_events_isolation)
--        - Drops redundant tenant_isolation_audit_logs (superseded by 004 p_audit_* policies)
--        - Recreates tenant_isolation_agents, tenant_isolation_rules,
--          tenant_isolation_alerts, and tenant_isolation_human_approvals with
--          safe govshield_active_tenant_uuid() in both USING and WITH CHECK.
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Idempotent soc.govshield_active_tenant_uuid() alias (safe on already-migrated DBs)
CREATE OR REPLACE FUNCTION soc.govshield_active_tenant_uuid()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
    SELECT public.govshield_active_tenant_uuid();
$$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT EXECUTE ON FUNCTION soc.govshield_active_tenant_uuid() TO govshield_runtime;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_app') THEN
        GRANT EXECUTE ON FUNCTION soc.govshield_active_tenant_uuid() TO govshield_app;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_analyst') THEN
        GRANT EXECUTE ON FUNCTION soc.govshield_active_tenant_uuid() TO govshield_analyst;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_auditor') THEN
        GRANT EXECUTE ON FUNCTION soc.govshield_active_tenant_uuid() TO govshield_auditor;
    END IF;
END $$;

-- 2. Enable + FORCE ROW LEVEL SECURITY on the 3 remaining Migration 015 soc.* tables
ALTER TABLE soc.ai_kill_switch_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.ai_kill_switch_controls FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_ai_kill_switch_controls_tenant_isolation ON soc.ai_kill_switch_controls;
CREATE POLICY p_ai_kill_switch_controls_tenant_isolation ON soc.ai_kill_switch_controls
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
        OR (scope IN ('GLOBAL', 'EXTERNAL_EGRESS', 'MODEL', 'FEATURE') AND tenant_id IS NULL)
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
    );

ALTER TABLE soc.critical_action_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.critical_action_proposals FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_critical_action_proposals_tenant_isolation ON soc.critical_action_proposals;
CREATE POLICY p_critical_action_proposals_tenant_isolation ON soc.critical_action_proposals
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
    );

ALTER TABLE soc.governance_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.governance_policies FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_governance_policies_read_isolation ON soc.governance_policies;
CREATE POLICY p_governance_policies_read_isolation ON soc.governance_policies
    FOR SELECT
    USING (TRUE);
DROP POLICY IF EXISTS p_governance_policies_write_isolation ON soc.governance_policies;
CREATE POLICY p_governance_policies_write_isolation ON soc.governance_policies
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- 3. Remediate legacy Migration 001/002 NULL WITH CHECK policies on public.* tables
--    (a) Superseded duplicate policies on security_events and audit_logs (004 policies remain active)
DROP POLICY IF EXISTS tenant_isolation_events ON public.security_events;
DROP POLICY IF EXISTS tenant_isolation_audit_logs ON public.audit_logs;

--    (b) Explicit USING + WITH CHECK using safe UUID resolver (fail-closed on malformed/empty GUC)
DROP POLICY IF EXISTS tenant_isolation_agents ON public.agents;
CREATE POLICY tenant_isolation_agents ON public.agents
    FOR ALL
    USING (
        tenant_id = public.govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = public.govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

DROP POLICY IF EXISTS tenant_isolation_rules ON public.detection_rules;
CREATE POLICY tenant_isolation_rules ON public.detection_rules
    FOR ALL
    USING (
        tenant_id = public.govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = public.govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

DROP POLICY IF EXISTS tenant_isolation_alerts ON public.security_alerts;
CREATE POLICY tenant_isolation_alerts ON public.security_alerts
    FOR ALL
    USING (
        tenant_id = public.govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = public.govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

DROP POLICY IF EXISTS tenant_isolation_human_approvals ON public.human_approvals;
CREATE POLICY tenant_isolation_human_approvals ON public.human_approvals
    FOR ALL
    USING (
        tenant_id = public.govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = public.govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

COMMIT;
