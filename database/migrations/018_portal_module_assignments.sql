-- =============================================================================
-- Migration 018: Assigned-Portal-Only Access Control & Module Authorizations
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–017 untouched.
-- Enforces:
--   - Explicit per-user, per-tenant portal & module grants with TTL / emergency scope
--   - Separation-of-duties constraints for emergency portal assignments
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...)
--   - Append-only WORM immutability trigger on portal assignment audit events
--   - Least-privilege grants to non-superuser NOBYPASSRLS role `govshield_runtime`
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Authoritative Per-User Portal & Module Assignments
CREATE TABLE IF NOT EXISTS soc.portal_assignments (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    uid TEXT NOT NULL CHECK (char_length(uid) BETWEEN 2 AND 128),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^(\*|[a-zA-Z0-9_-]{3,128})$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    portal_id TEXT NOT NULL CHECK (portal_id IN ('soc', 'forensics', 'rules', 'executive', 'command')),
    authorized_modules TEXT[] NOT NULL DEFAULT '{}',
    scope_type TEXT NOT NULL DEFAULT 'STANDARD' CHECK (scope_type IN ('STANDARD', 'TEMPORARY', 'EMERGENCY')),
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'REVOKED')),
    granted_by_uid TEXT NOT NULL,
    approved_by_uid TEXT NULL,
    reason TEXT NOT NULL CHECK (char_length(reason) >= 6),
    incident_ticket_ref TEXT NULL,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NULL,
    revoked_by_uid TEXT NULL,
    revoked_at TIMESTAMPTZ NULL,
    revoke_reason TEXT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_portal_ttl_temporary CHECK (
        scope_type = 'STANDARD' OR expires_at IS NOT NULL
    ),
    CONSTRAINT chk_portal_emergency_sod CHECK (
        scope_type <> 'EMERGENCY' OR (
            incident_ticket_ref IS NOT NULL
            AND char_length(incident_ticket_ref) >= 3
            AND granted_by_uid <> uid
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_portal_assignments_uid_status
    ON soc.portal_assignments (uid, status, portal_id, expires_at);

CREATE INDEX IF NOT EXISTS idx_portal_assignments_tenant_portal
    ON soc.portal_assignments (tenant_key, portal_id, status);

-- 2. Immutable WORM Audit Trail for Portal Grants, Revocations & Denied Navigations
CREATE TABLE IF NOT EXISTS soc.portal_assignment_audit_events (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    event_type TEXT NOT NULL CHECK (event_type IN (
        'PORTAL_ASSIGNED',
        'PORTAL_REVOKED',
        'PORTAL_EXPIRED',
        'PORTAL_EMERGENCY_ASSIGNED',
        'PORTAL_ACCESS_DENIED'
    )),
    actor_uid TEXT NOT NULL,
    target_uid TEXT NOT NULL,
    tenant_key TEXT NOT NULL,
    portal_id TEXT NOT NULL,
    detail TEXT NOT NULL,
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_portal_assignment_audit_occurred
    ON soc.portal_assignment_audit_events (occurred_at DESC, target_uid);

-- 3. Enforce FORCE ROW LEVEL SECURITY on portal_assignments
ALTER TABLE soc.portal_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.portal_assignments FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_portal_assignments_tenant_isolation ON soc.portal_assignments;
CREATE POLICY p_portal_assignments_tenant_isolation ON soc.portal_assignments
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR tenant_key = '*'
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR tenant_key = '*'
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    );

-- 4. Attach append-only WORM immutability trigger on soc.portal_assignment_audit_events
DROP TRIGGER IF EXISTS trg_immutable_portal_assignment_audit ON soc.portal_assignment_audit_events;
CREATE TRIGGER trg_immutable_portal_assignment_audit
    BEFORE UPDATE OR DELETE ON soc.portal_assignment_audit_events
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 5. Least-privilege runtime role grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT SELECT, INSERT, UPDATE ON soc.portal_assignments TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.portal_assignment_audit_events TO govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.portal_assignment_audit_events FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
