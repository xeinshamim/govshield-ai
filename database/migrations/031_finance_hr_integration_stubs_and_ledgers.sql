-- =============================================================================
-- Migration 031: ERP / Finance / HRIS Integration Adapter & Minimal Ledgers
-- (Module M7 — GOVSHIELD-DOC-111..133, DOC-187..192)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–030 untouched.
-- Implements read-only integration ledger stubs (RECOMMEND BUY/INTEGRATE sovereign
-- ERP/HRIS rather than rebuilding GL/payroll inside SIEM):
--   - `soc.ext_budget_variance_snapshots` (summary variance metadata only)
--   - `soc.ext_insurance_policy_metadata` (policy refs & expiry; no live claim secrets)
--   - `soc.ext_workforce_clearance_status` (pseudonymous person_ref + boolean/tier/expiry
--     ONLY — strictly NO salaries, NIDs, bank details, or sensitive HR PII!)
--   - `soc.gov_ext_adapter_audit` (append-only SHA-256 WORM hash-chained audit trail)
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. ERP Budget Variance Summary Snapshots (read-only adapter sync target)
CREATE TABLE IF NOT EXISTS soc.ext_budget_variance_snapshots (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    snapshot_ref TEXT NOT NULL CHECK (snapshot_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    fiscal_period TEXT NOT NULL CHECK (fiscal_period ~ '^[0-9]{4}(-Q[1-4]|-[0-1][0-9])?$'),
    cost_center_code TEXT NOT NULL CHECK (cost_center_code ~ '^[A-Z0-9._-]{2,64}$'),
    currency TEXT NOT NULL DEFAULT 'BDT' CHECK (currency ~ '^[A-Z]{3}$'),
    budgeted_amount NUMERIC(18, 2) NOT NULL CHECK (budgeted_amount >= 0),
    actual_amount NUMERIC(18, 2) NOT NULL CHECK (actual_amount >= 0),
    source_erp_ref TEXT NOT NULL DEFAULT 'UNVERIFIED_EXTERNAL_ERP',
    evidence_status TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK (
        evidence_status IN ('VERIFIED', 'PARTIALLY VERIFIED', 'UNVERIFIED', 'TBC')
    ),
    synced_by_sub TEXT NOT NULL CHECK (char_length(synced_by_sub) BETWEEN 2 AND 128),
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, snapshot_ref)
);

CREATE INDEX IF NOT EXISTS idx_ext_budget_var_period
    ON soc.ext_budget_variance_snapshots (tenant_key, fiscal_period DESC);

-- 2. Insurance Policy Metadata (Cyber / E&O / D&O reference tracking only)
CREATE TABLE IF NOT EXISTS soc.ext_insurance_policy_metadata (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    policy_ref TEXT NOT NULL CHECK (policy_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    policy_type TEXT NOT NULL CHECK (policy_type IN ('CYBER_LIABILITY', 'TECH_EO', 'D_AND_O', 'PROPERTY_CONTINUITY', 'OTHER')),
    insurer_name TEXT NOT NULL CHECK (char_length(insurer_name) BETWEEN 2 AND 160),
    coverage_currency TEXT NOT NULL DEFAULT 'BDT' CHECK (coverage_currency ~ '^[A-Z]{3}$'),
    coverage_limit_amount NUMERIC(18, 2) NULL CHECK (coverage_limit_amount IS NULL OR coverage_limit_amount >= 0),
    valid_until TIMESTAMPTZ NULL,
    evidence_status TEXT NOT NULL DEFAULT 'TBC' CHECK (
        evidence_status IN ('VERIFIED', 'PARTIALLY VERIFIED', 'PROPOSED', 'UNVERIFIED', 'TBC')
    ),
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, policy_ref)
);

-- 3. Minimal Workforce Clearance Status (NO salaries, NIDs, bank info, or raw HR PII!)
CREATE TABLE IF NOT EXISTS soc.ext_workforce_clearance_status (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    person_ref TEXT NOT NULL CHECK (person_ref ~ '^[A-Z0-9._:-]{4,80}$'),
    clearance_active BOOLEAN NOT NULL DEFAULT FALSE,
    clearance_tier TEXT NOT NULL CHECK (
        clearance_tier IN ('NONE', 'BASELINE', 'RESTRICTED', 'CONFIDENTIAL', 'SECRET', 'TOP_SECRET')
    ),
    vetting_expires_at TIMESTAMPTZ NULL,
    source_hris_ref TEXT NOT NULL DEFAULT 'TBC_EXTERNAL_HRIS',
    synced_by_sub TEXT NOT NULL CHECK (char_length(synced_by_sub) BETWEEN 2 AND 128),
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, person_ref)
);

CREATE INDEX IF NOT EXISTS idx_ext_clearance_active
    ON soc.ext_workforce_clearance_status (tenant_key, clearance_active, clearance_tier);

-- 4. Append-Only WORM External Adapter Audit Trail
CREATE TABLE IF NOT EXISTS soc.gov_ext_adapter_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'BUDGET_SNAPSHOT_RECORDED',
            'INSURANCE_POLICY_RECORDED',
            'CLEARANCE_STATUS_SYNCED'
        )
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_gov_ext_adapter_audit_occurred
    ON soc.gov_ext_adapter_audit (tenant_key, occurred_at DESC);

-- 5. FORCE ROW LEVEL SECURITY
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'ext_budget_variance_snapshots',
        'ext_insurance_policy_metadata',
        'ext_workforce_clearance_status'
    ]
    LOOP
        EXECUTE format('ALTER TABLE soc.%I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('ALTER TABLE soc.%I FORCE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS p_%s_isolation ON soc.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE POLICY p_%s_isolation ON soc.%I FOR ALL '
            'USING ('
            '  current_setting(''app.current_role'', true) = ''platform_superadmin'' '
            '  OR current_setting(''app.is_cirt_command'', true) = ''true'' '
            '  OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid()) '
            '  OR tenant_key = NULLIF(current_setting(''app.current_tenant_key'', true), '''') '
            ') '
            'WITH CHECK ('
            '  current_setting(''app.current_role'', true) = ''platform_superadmin'' '
            '  OR current_setting(''app.is_cirt_command'', true) = ''true'' '
            '  OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid()) '
            '  OR tenant_key = NULLIF(current_setting(''app.current_tenant_key'', true), '''') '
            ');',
            tbl, tbl
        );
    END LOOP;
END $$;

ALTER TABLE soc.gov_ext_adapter_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.gov_ext_adapter_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_gov_ext_adapter_audit_isolation ON soc.gov_ext_adapter_audit;
CREATE POLICY p_gov_ext_adapter_audit_isolation ON soc.gov_ext_adapter_audit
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

-- 6. Append-Only WORM Trigger
DROP TRIGGER IF EXISTS trg_immutable_gov_ext_adapter_audit ON soc.gov_ext_adapter_audit;
CREATE TRIGGER trg_immutable_gov_ext_adapter_audit
    BEFORE UPDATE OR DELETE ON soc.gov_ext_adapter_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 7. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.ext_budget_variance_snapshots TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.ext_insurance_policy_metadata TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.ext_workforce_clearance_status TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.gov_ext_adapter_audit TO govshield_runtime;
        REVOKE DELETE ON soc.ext_budget_variance_snapshots, soc.ext_insurance_policy_metadata,
            soc.ext_workforce_clearance_status FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.gov_ext_adapter_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
