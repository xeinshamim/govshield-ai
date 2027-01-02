-- =============================================================================
-- Migration 024: Automated Forensic & Audit Legal Hold Retention Freeze (CCR-04 / AUTH-18)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–023 untouched.
-- Implements:
--   - `soc.forensic_legal_holds` with `legal_hold_active` boolean freeze flag
--     and mandatory dual-control lift (`lifted_by_sub <> placed_by_sub`).
--   - `soc.assert_no_active_legal_hold(...)` SQL retention-purge guard that
--     aborts retention or archive purge jobs whenever an active hold exists.
--   - `soc.v_active_legal_holds` security_invoker view for retention workers.
--   - Append-only WORM audit trail (`soc.forensic_legal_hold_audit`).
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Forensic & Audit Legal Holds
CREATE TABLE IF NOT EXISTS soc.forensic_legal_holds (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    resource_type TEXT NOT NULL CHECK (
        resource_type IN ('FORENSIC_CASE', 'EVIDENCE_ITEM', 'AUDIT_LOG_WINDOW', 'INCIDENT')
    ),
    resource_id TEXT NOT NULL CHECK (resource_id ~ '^[a-zA-Z0-9._:/-]{2,160}$'),
    legal_authority_ref TEXT NOT NULL CHECK (char_length(legal_authority_ref) BETWEEN 4 AND 160),
    reason TEXT NOT NULL CHECK (char_length(reason) >= 12),
    legal_hold_active BOOLEAN NOT NULL DEFAULT TRUE,
    placed_by_sub TEXT NOT NULL CHECK (char_length(placed_by_sub) BETWEEN 2 AND 128),
    placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    lift_requested_by_sub TEXT NULL,
    lifted_by_sub TEXT NULL,
    lifted_at TIMESTAMPTZ NULL,
    lift_reason TEXT NULL,
    CONSTRAINT chk_legal_hold_lift_four_eyes CHECK (
        lifted_by_sub IS NULL OR lifted_by_sub <> placed_by_sub
    ),
    CONSTRAINT chk_legal_hold_lifted_consistency CHECK (
        legal_hold_active = TRUE
        OR (lifted_by_sub IS NOT NULL AND lifted_at IS NOT NULL AND lift_reason IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_forensic_legal_holds_lookup
    ON soc.forensic_legal_holds (tenant_key, resource_type, resource_id, legal_hold_active);

CREATE INDEX IF NOT EXISTS idx_forensic_legal_holds_active
    ON soc.forensic_legal_holds (tenant_key, placed_at DESC)
    WHERE legal_hold_active = TRUE;

-- 2. Append-Only WORM Legal Hold Audit Trail
CREATE TABLE IF NOT EXISTS soc.forensic_legal_hold_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    hold_id TEXT NOT NULL REFERENCES soc.forensic_legal_holds(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'LEGAL_HOLD_PLACED',
            'LEGAL_HOLD_PURGE_BLOCKED',
            'LEGAL_HOLD_LIFTED'
        )
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    legal_authority_ref TEXT NOT NULL,
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_forensic_legal_hold_audit_occurred
    ON soc.forensic_legal_hold_audit (tenant_key, occurred_at DESC);

-- 3. Retention Purge Guard Function & Security-Invoker View
CREATE OR REPLACE FUNCTION soc.assert_no_active_legal_hold(
    p_tenant_key TEXT,
    p_resource_type TEXT,
    p_resource_id TEXT
) RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_hold_id TEXT;
BEGIN
    SELECT id INTO v_hold_id
    FROM soc.forensic_legal_holds
    WHERE tenant_key = p_tenant_key
      AND resource_type = p_resource_type
      AND resource_id = p_resource_id
      AND legal_hold_active = TRUE
    LIMIT 1;

    IF v_hold_id IS NOT NULL THEN
        RAISE EXCEPTION 'LEGAL_HOLD_ACTIVE: retention purge blocked by active hold % on %:%',
            v_hold_id, p_resource_type, p_resource_id
            USING ERRCODE = 'P0001';
    END IF;

    RETURN TRUE;
END;
$$;

CREATE OR REPLACE VIEW soc.v_active_legal_holds
WITH (security_invoker = true) AS
SELECT
    id,
    tenant_id,
    tenant_key,
    resource_type,
    resource_id,
    legal_authority_ref,
    placed_by_sub,
    placed_at
FROM soc.forensic_legal_holds
WHERE legal_hold_active = TRUE;

-- 4. FORCE ROW LEVEL SECURITY with explicit USING and WITH CHECK
ALTER TABLE soc.forensic_legal_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.forensic_legal_holds FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_forensic_legal_holds_isolation ON soc.forensic_legal_holds;
CREATE POLICY p_forensic_legal_holds_isolation ON soc.forensic_legal_holds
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

ALTER TABLE soc.forensic_legal_hold_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.forensic_legal_hold_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_forensic_legal_hold_audit_isolation ON soc.forensic_legal_hold_audit;
CREATE POLICY p_forensic_legal_hold_audit_isolation ON soc.forensic_legal_hold_audit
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

-- 5. Append-Only WORM Trigger on Legal Hold Audit Ledger
DROP TRIGGER IF EXISTS trg_immutable_forensic_legal_hold_audit ON soc.forensic_legal_hold_audit;
CREATE TRIGGER trg_immutable_forensic_legal_hold_audit
    BEFORE UPDATE OR DELETE ON soc.forensic_legal_hold_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 6. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.forensic_legal_holds TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.forensic_legal_hold_audit TO govshield_runtime;
        GRANT SELECT ON soc.v_active_legal_holds TO govshield_runtime;
        GRANT EXECUTE ON FUNCTION soc.assert_no_active_legal_hold(TEXT, TEXT, TEXT) TO govshield_runtime;
        REVOKE DELETE ON soc.forensic_legal_holds FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.forensic_legal_hold_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
