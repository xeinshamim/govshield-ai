-- =============================================================================
-- Migration 032: SOC Shift Handovers & Append-Only WORM Audit Trail
-- (Phase 1 Core Hardening — CR-UIUX-06 Track A Promotion)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–031 untouched.
-- Implements:
--   - `soc.soc_shift_handovers` (tenant-isolated SOC shift handover register)
--   - `soc.soc_shift_handover_audit` (append-only SHA-256 WORM hash-chained audit)
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...)
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS)
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. SOC Shift Handovers Register (Immutable once recorded)
CREATE TABLE IF NOT EXISTS soc.soc_shift_handovers (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    shift_code TEXT NOT NULL CHECK (shift_code ~ '^[A-Za-z0-9._:-]{2,32}$'),
    outgoing_operator TEXT NOT NULL CHECK (char_length(outgoing_operator) BETWEEN 2 AND 128),
    incoming_analyst TEXT NOT NULL CHECK (char_length(incoming_analyst) BETWEEN 2 AND 128),
    open_critical_count INTEGER NOT NULL DEFAULT 0 CHECK (open_critical_count >= 0),
    open_high_count INTEGER NOT NULL DEFAULT 0 CHECK (open_high_count >= 0),
    handover_notes TEXT NOT NULL CHECK (char_length(handover_notes) BETWEEN 5 AND 1000),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$'),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_soc_shift_handovers_tenant_recorded
    ON soc.soc_shift_handovers (tenant_key, recorded_at DESC);

-- 2. Append-Only WORM Audit Trail for Shift Handovers
CREATE TABLE IF NOT EXISTS soc.soc_shift_handover_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN ('SHIFT_HANDOVER_RECORDED')
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_soc_shift_handover_audit_occurred
    ON soc.soc_shift_handover_audit (tenant_key, occurred_at DESC);

-- 3. FORCE ROW LEVEL SECURITY
ALTER TABLE soc.soc_shift_handovers ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.soc_shift_handovers FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_soc_shift_handovers_isolation ON soc.soc_shift_handovers;
CREATE POLICY p_soc_shift_handovers_isolation ON soc.soc_shift_handovers
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    );

ALTER TABLE soc.soc_shift_handover_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.soc_shift_handover_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_soc_shift_handover_audit_isolation ON soc.soc_shift_handover_audit;
CREATE POLICY p_soc_shift_handover_audit_isolation ON soc.soc_shift_handover_audit
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    );

-- 4. Append-Only WORM Triggers
DROP TRIGGER IF EXISTS trg_immutable_soc_shift_handovers ON soc.soc_shift_handovers;
CREATE TRIGGER trg_immutable_soc_shift_handovers
    BEFORE UPDATE OR DELETE ON soc.soc_shift_handovers
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

DROP TRIGGER IF EXISTS trg_immutable_soc_shift_handover_audit ON soc.soc_shift_handover_audit;
CREATE TRIGGER trg_immutable_soc_shift_handover_audit
    BEFORE UPDATE OR DELETE ON soc.soc_shift_handover_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 5. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.soc_shift_handovers TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.soc_shift_handover_audit TO govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.soc_shift_handovers, soc.soc_shift_handover_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
