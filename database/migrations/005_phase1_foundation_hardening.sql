-- ==============================================================================
-- GovShield AI Technologies — Migration 005: Phase 1 Foundation Hardening
-- Enforces strict multi-tenant RLS helper functions, session context setting,
-- and organization-scoped authorization indexes.
-- ==============================================================================

BEGIN;

-- 1. Helper function to safely set transaction tenant context
CREATE OR REPLACE FUNCTION soc.set_request_tenant_context(p_tenant_id uuid, p_org_id uuid)
RETURNS VOID AS $$
BEGIN
    PERFORM set_config('app.tenant_id', p_tenant_id::text, true);
    PERFORM set_config('app.current_org_id', p_org_id::text, true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Audit triggers for unauthorized tenant cross-access attempts
CREATE OR REPLACE TABLE_ACCESS_VIOLATION_LOG() 
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'SECURITY ALERT: Cross-tenant data access violation attempted on table % for tenant %', TG_TABLE_NAME, current_setting('app.tenant_id', true)
        USING ERRCODE = '42501'; -- insufficient_privilege
END;
$$ LANGUAGE plpgsql;

-- 3. Additional performance and tenant isolation indexes
CREATE INDEX IF NOT EXISTS idx_users_tenant_org ON users(organization_id);
CREATE INDEX IF NOT EXISTS idx_assets_org ON assets(organization_id);
CREATE INDEX IF NOT EXISTS idx_security_events_time ON security_events(event_time DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_time ON audit_logs(created_at DESC);

COMMIT;
