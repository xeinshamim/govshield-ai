-- =============================================================================
-- Migration 023: Warrant / Crisis-Order Cross-Agency Temporary Read Grants (CCR-03 / AUTH-05)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–022 untouched.
-- Implements:
--   - Warrant or crisis-order backed temporary, strictly read-only cross-agency
--     access grants (`soc.cross_agency_access_grants`) with mandatory 4-eyes
--     separation of duties (`approved_by_sub <> requested_by_sub`) and expiry.
--   - Append-only hash-chained WORM cross-agency fan-out audit ledger
--     (`soc.cross_agency_fanout_audit`) emitting `GLOBAL_CROSS_TENANT_FANOUT`.
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Cross-Agency Temporary Read Grants
CREATE TABLE IF NOT EXISTS soc.cross_agency_access_grants (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    requesting_tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    requesting_tenant_key TEXT NOT NULL CHECK (requesting_tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    target_tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    target_tenant_key TEXT NOT NULL CHECK (target_tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    grantee_sub TEXT NOT NULL CHECK (char_length(grantee_sub) BETWEEN 2 AND 128),
    legal_authority_ref TEXT NOT NULL CHECK (char_length(legal_authority_ref) BETWEEN 4 AND 160),
    crisis_incident_id TEXT NULL CHECK (
        crisis_incident_id IS NULL OR crisis_incident_id ~ '^[a-zA-Z0-9._:-]{4,128}$'
    ),
    justification TEXT NOT NULL CHECK (char_length(justification) >= 12),
    read_only BOOLEAN NOT NULL DEFAULT TRUE CHECK (read_only = TRUE),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
        status IN ('PENDING', 'APPROVED', 'REVOKED', 'EXPIRED')
    ),
    requested_by_sub TEXT NOT NULL CHECK (char_length(requested_by_sub) BETWEEN 2 AND 128),
    approved_by_sub TEXT NULL,
    revoked_by_sub TEXT NULL,
    revoke_reason TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    approved_at TIMESTAMPTZ NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ NULL,
    CONSTRAINT chk_cross_agency_distinct_tenants CHECK (
        requesting_tenant_key <> target_tenant_key
    ),
    CONSTRAINT chk_cross_agency_four_eyes CHECK (
        approved_by_sub IS NULL OR approved_by_sub <> requested_by_sub
    ),
    CONSTRAINT chk_cross_agency_expiry_after_create CHECK (
        expires_at > created_at
    ),
    CONSTRAINT chk_cross_agency_approved_requires_approver CHECK (
        status <> 'APPROVED' OR (approved_by_sub IS NOT NULL AND approved_at IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_cross_agency_grants_grantee_target
    ON soc.cross_agency_access_grants (grantee_sub, target_tenant_key, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_cross_agency_grants_target_status
    ON soc.cross_agency_access_grants (target_tenant_key, status, created_at DESC);

-- 2. Append-Only WORM Cross-Agency Fan-Out Audit Ledger
CREATE TABLE IF NOT EXISTS soc.cross_agency_fanout_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    grant_id TEXT NOT NULL REFERENCES soc.cross_agency_access_grants(id) ON DELETE RESTRICT,
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    source_tenant_key TEXT NOT NULL CHECK (source_tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    target_tenant_key TEXT NOT NULL CHECK (target_tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL DEFAULT 'GLOBAL_CROSS_TENANT_FANOUT' CHECK (
        event_type IN (
            'GLOBAL_CROSS_TENANT_FANOUT',
            'CROSS_AGENCY_GRANT_REQUESTED',
            'CROSS_AGENCY_GRANT_APPROVED',
            'CROSS_AGENCY_GRANT_REVOKED'
        )
    ),
    resource_path TEXT NOT NULL,
    legal_authority_ref TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_cross_agency_fanout_occurred
    ON soc.cross_agency_fanout_audit (target_tenant_key, occurred_at DESC);

-- 3. FORCE ROW LEVEL SECURITY with explicit USING and WITH CHECK
ALTER TABLE soc.cross_agency_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.cross_agency_access_grants FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_cross_agency_access_grants_isolation ON soc.cross_agency_access_grants;
CREATE POLICY p_cross_agency_access_grants_isolation ON soc.cross_agency_access_grants
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR (requesting_tenant_id IS NOT NULL AND requesting_tenant_id = soc.govshield_active_tenant_uuid())
        OR (target_tenant_id IS NOT NULL AND target_tenant_id = soc.govshield_active_tenant_uuid())
        OR requesting_tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR target_tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR (requesting_tenant_id IS NOT NULL AND requesting_tenant_id = soc.govshield_active_tenant_uuid())
        OR requesting_tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    );

ALTER TABLE soc.cross_agency_fanout_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.cross_agency_fanout_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_cross_agency_fanout_audit_isolation ON soc.cross_agency_fanout_audit;
CREATE POLICY p_cross_agency_fanout_audit_isolation ON soc.cross_agency_fanout_audit
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR source_tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR target_tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR source_tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    );

-- 4. Append-Only WORM Trigger on Fan-Out Audit Ledger
DROP TRIGGER IF EXISTS trg_immutable_cross_agency_fanout_audit ON soc.cross_agency_fanout_audit;
CREATE TRIGGER trg_immutable_cross_agency_fanout_audit
    BEFORE UPDATE OR DELETE ON soc.cross_agency_fanout_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 5. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.cross_agency_access_grants TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.cross_agency_fanout_audit TO govshield_runtime;
        REVOKE DELETE ON soc.cross_agency_access_grants FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.cross_agency_fanout_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
