-- ==============================================================================
-- GovShield AI Technologies — Migration 004: Security & Audit Hardening
-- Addresses Audit Findings 5 & 6:
-- 1. Multi-Tenant Row Level Security (RLS) with FORCE RLS
-- 2. Principle of Least Privilege DB Roles (govshield_app, govshield_analyst, govshield_auditor)
-- 3. WORM Audit Immutability Triggers (Zero UPDATE/DELETE)
-- 4. Digital Signature & 7-Year Object-Lock Retention Compliance
-- ==============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. DATABASE APPLICATION ROLES & PRIVILEGE RESTRICTION
-- -----------------------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_app') THEN
        CREATE ROLE govshield_app WITH LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_analyst') THEN
        CREATE ROLE govshield_analyst WITH LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_auditor') THEN
        CREATE ROLE govshield_auditor WITH LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END $$;

-- Revoke default public schema privileges
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO govshield_app, govshield_analyst, govshield_auditor;

-- -----------------------------------------------------------------------------
-- 2. WORM AUDIT IMMUTABILITY TRIGGER & COLUMNS
-- -----------------------------------------------------------------------------

-- Add digital signature and 7-year regulatory retention metadata to audit_logs
ALTER TABLE IF EXISTS audit_logs
    ADD COLUMN IF NOT EXISTS rsa_signature_sha256 TEXT,
    ADD COLUMN IF NOT EXISTS signature_key_id TEXT DEFAULT 'govshield-cirt-master-2026',
    ADD COLUMN IF NOT EXISTS object_lock_retention_days INT NOT NULL DEFAULT 2555, -- 7 Years per Bangladesh CNI Regulation
    ADD COLUMN IF NOT EXISTS legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS minio_object_version_id TEXT;

-- Immutability Guard Function: Strictly prohibits UPDATE and DELETE
CREATE OR REPLACE FUNCTION trg_enforce_worm_immutability()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'CRITICAL SECURITY VIOLATION: WORM Audit Chain is append-only. UPDATE or DELETE operations are strictly forbidden on table %', TG_TABLE_NAME
        USING ERRCODE = '55000'; -- Object not in prerequisite state / modification forbidden
END;
$$ LANGUAGE plpgsql;

-- Apply WORM Immutability Triggers
DROP TRIGGER IF EXISTS trg_audit_logs_worm_guard ON audit_logs;
CREATE TRIGGER trg_audit_logs_worm_guard
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW
    EXECUTE FUNCTION trg_enforce_worm_immutability();

DROP TRIGGER IF EXISTS trg_evidence_records_worm_guard ON evidence_records;
CREATE TRIGGER trg_evidence_records_worm_guard
    BEFORE UPDATE OR DELETE ON evidence_records
    FOR EACH ROW
    EXECUTE FUNCTION trg_enforce_worm_immutability();

-- -----------------------------------------------------------------------------
-- 3. HASH CHAIN VERIFICATION FUNCTION
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION verify_audit_worm_chain(p_limit INT DEFAULT 1000)
RETURNS TABLE (
    log_id BIGINT,
    is_valid BOOLEAN,
    expected_hash TEXT,
    stored_hash TEXT
) AS $$
BEGIN
    RETURN QUERY
    WITH chain AS (
        SELECT
            a.id,
            a.prev_hash,
            a.entry_hash,
            encode(digest(
                coalesce(a.prev_hash, 'GENESIS_BLOCK_BANGLADESH_CYBER_DEFENSE') ||
                a.actor_sub ||
                a.action ||
                a.resource_type ||
                a.resource_id ||
                a.metadata::text ||
                a.created_at::text,
                'sha256'
            ), 'hex') AS computed_hash
        FROM audit_logs a
        ORDER BY a.id ASC
        LIMIT p_limit
    )
    SELECT
        chain.id,
        (chain.computed_hash = chain.entry_hash) AS is_valid,
        chain.computed_hash AS expected_hash,
        chain.entry_hash AS stored_hash
    FROM chain;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) WITH FORCE ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------

-- Unified tenant/org UUID resolver for RLS across 001 + 003 tables
CREATE OR REPLACE FUNCTION govshield_active_tenant_uuid()
RETURNS UUID AS $$
BEGIN
    RETURN NULLIF(
        COALESCE(
            NULLIF(current_setting('app.current_tenant_id', true), ''),
            NULLIF(current_setting('app.current_org_id', true), ''),
            NULLIF(current_setting('app.tenant_id', true), '')
        ),
        ''
    )::uuid;
END;
$$ LANGUAGE plpgsql STABLE;

-- Organizations
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_org_isolation ON organizations;
CREATE POLICY p_org_isolation ON organizations
    FOR ALL
    USING (
        id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- Users
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_user_isolation ON users;
CREATE POLICY p_user_isolation ON users
    FOR ALL
    USING (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- Assets
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_asset_isolation ON assets;
CREATE POLICY p_asset_isolation ON assets
    FOR ALL
    USING (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- Security Events (supports both 001 tenant_id and 003 organization_id)
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_events_isolation ON security_events;
CREATE POLICY p_events_isolation ON security_events
    FOR ALL
    USING (
        tenant_id = govshield_active_tenant_uuid()
        OR organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = govshield_active_tenant_uuid()
        OR organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- Alerts
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_alerts_isolation ON alerts;
CREATE POLICY p_alerts_isolation ON alerts
    FOR ALL
    USING (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- Incidents
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_incidents_isolation ON incidents;
CREATE POLICY p_incidents_isolation ON incidents
    FOR ALL
    USING (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- Evidence Records (ensure organization_id exists for legacy deployments)
ALTER TABLE evidence_records
    ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE RESTRICT;
ALTER TABLE evidence_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_records FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_evidence_isolation ON evidence_records;
CREATE POLICY p_evidence_isolation ON evidence_records
    FOR ALL
    USING (
        organization_id = govshield_active_tenant_uuid()
        OR EXISTS (
            SELECT 1 FROM incidents i
            WHERE i.id = evidence_records.incident_id
              AND i.organization_id = govshield_active_tenant_uuid()
        )
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- Approval Requests (Four-Eyes Governance)
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_approvals_isolation ON approval_requests;
CREATE POLICY p_approvals_isolation ON approval_requests
    FOR ALL
    USING (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- Audit Logs (Multi-tenant append-only: explicit SELECT + INSERT policies; UPDATE/DELETE blocked by trigger)
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_audit_isolation ON audit_logs;
CREATE POLICY p_audit_isolation ON audit_logs
    FOR SELECT
    USING (
        tenant_id = govshield_active_tenant_uuid()
        OR organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

DROP POLICY IF EXISTS p_audit_insert_isolation ON audit_logs;
CREATE POLICY p_audit_insert_isolation ON audit_logs
    FOR INSERT
    WITH CHECK (
        tenant_id = govshield_active_tenant_uuid()
        OR organization_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

-- -----------------------------------------------------------------------------
-- 5. GRANT POLICIES TO ROLES
-- -----------------------------------------------------------------------------

-- Application Service (Full DML within RLS boundaries)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO govshield_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO govshield_app;

-- Analyst (Read-only on events/assets, Insert on approvals/incidents)
GRANT SELECT ON organizations, assets, security_events, alerts, incidents, evidence_records TO govshield_analyst;
GRANT INSERT, UPDATE ON alerts, incidents, approval_requests TO govshield_analyst;

-- Auditor (Read-only on audit_logs and evidence_records)
GRANT SELECT ON audit_logs, evidence_records, approval_requests, organizations TO govshield_auditor;

COMMIT;
