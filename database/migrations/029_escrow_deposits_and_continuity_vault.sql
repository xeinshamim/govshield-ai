-- =============================================================================
-- Migration 029: Source/IP Escrow Verification & Continuity Vault
-- (Module M5 — GOVSHIELD-DOC-162, DOC-271, DOC-273)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–028 untouched.
-- Implements:
--   - `soc.cont_escrow_deposits` (SHA-256 manifests & receipts — NO plaintext keys!)
--   - `soc.cont_restore_drills` (continuity restore-drill evidence & timing)
--   - `soc.cont_maintenance_fund_snapshots` (reserve tracking; TBC until verified)
--   - `soc.cont_supplier_exit_plans` (critical vendor/custodian exit runbooks)
--   - `soc.gov_continuity_audit` (append-only SHA-256 WORM hash-chained audit trail)
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Escrow Deposit Metadata & Receipts (NO raw source bundles or private keys)
CREATE TABLE IF NOT EXISTS soc.cont_escrow_deposits (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    deposit_ref TEXT NOT NULL CHECK (deposit_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    custodian_org TEXT NOT NULL CHECK (char_length(custodian_org) BETWEEN 2 AND 160),
    release_git_sha TEXT NOT NULL CHECK (release_git_sha ~ '^[0-9a-f]{40}$'),
    manifest_sha256 TEXT NOT NULL CHECK (manifest_sha256 ~ '^[0-9a-f]{64}$'),
    receipt_ref TEXT NULL CHECK (receipt_ref IS NULL OR char_length(receipt_ref) BETWEEN 4 AND 160),
    status TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION' CHECK (
        status IN ('PENDING_VERIFICATION', 'VERIFIED', 'REJECTED', 'SUPERSEDED')
    ),
    deposited_by_sub TEXT NOT NULL CHECK (char_length(deposited_by_sub) BETWEEN 2 AND 128),
    deposited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_by_sub TEXT NULL CHECK (verified_by_sub IS NULL OR char_length(verified_by_sub) BETWEEN 2 AND 128),
    verified_at TIMESTAMPTZ NULL,
    verification_note TEXT NULL,
    CONSTRAINT chk_escrow_four_eyes CHECK (
        verified_by_sub IS NULL OR verified_by_sub <> deposited_by_sub
    ),
    CONSTRAINT chk_escrow_verified_requires_receipt CHECK (
        status <> 'VERIFIED' OR (receipt_ref IS NOT NULL AND verified_by_sub IS NOT NULL)
    ),
    UNIQUE (tenant_key, deposit_ref)
);

CREATE INDEX IF NOT EXISTS idx_cont_escrow_status
    ON soc.cont_escrow_deposits (tenant_key, status, deposited_at DESC);

-- 2. Continuity & Escrow Restore Drills
CREATE TABLE IF NOT EXISTS soc.cont_restore_drills (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    drill_ref TEXT NOT NULL CHECK (drill_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    escrow_deposit_id TEXT NULL REFERENCES soc.cont_escrow_deposits(id) ON DELETE SET NULL,
    drill_scope TEXT NOT NULL CHECK (
        drill_scope IN ('ESCROW_REBUILD', 'DB_RESTORE', 'FAILOVER_TABLETOP', 'FULL_DR_EXERCISE')
    ),
    outcome TEXT NOT NULL CHECK (outcome IN ('PLANNED', 'PASSED', 'PARTIAL', 'FAILED')),
    observed_rto_minutes INTEGER NULL CHECK (observed_rto_minutes IS NULL OR observed_rto_minutes >= 0),
    observed_rpo_minutes INTEGER NULL CHECK (observed_rpo_minutes IS NULL OR observed_rpo_minutes >= 0),
    evidence_artifact_ref TEXT NULL CHECK (evidence_artifact_ref IS NULL OR char_length(evidence_artifact_ref) BETWEEN 4 AND 300),
    evidence_sha256 TEXT NULL CHECK (evidence_sha256 IS NULL OR evidence_sha256 ~ '^[0-9a-f]{64}$'),
    summary TEXT NOT NULL CHECK (char_length(summary) >= 12),
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_drill_passed_requires_evidence CHECK (
        outcome <> 'PASSED' OR (evidence_artifact_ref IS NOT NULL AND evidence_sha256 IS NOT NULL)
    ),
    UNIQUE (tenant_key, drill_ref)
);

-- 3. Continuity Maintenance Fund Snapshots (no fake live balances)
CREATE TABLE IF NOT EXISTS soc.cont_maintenance_fund_snapshots (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    snapshot_ref TEXT NOT NULL CHECK (snapshot_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    currency TEXT NOT NULL DEFAULT 'BDT' CHECK (currency ~ '^[A-Z]{3}$'),
    target_months_runway INTEGER NOT NULL CHECK (target_months_runway BETWEEN 1 AND 60),
    verified_balance_amount NUMERIC(18, 2) NULL CHECK (verified_balance_amount IS NULL OR verified_balance_amount >= 0),
    custodian_statement_sha256 TEXT NULL CHECK (custodian_statement_sha256 IS NULL OR custodian_statement_sha256 ~ '^[0-9a-f]{64}$'),
    evidence_status TEXT NOT NULL DEFAULT 'TBC' CHECK (
        evidence_status IN ('VERIFIED', 'PARTIALLY VERIFIED', 'PROPOSED', 'UNVERIFIED', 'TBC')
    ),
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, snapshot_ref)
);

-- 4. Supplier / Custodian Exit Plans
CREATE TABLE IF NOT EXISTS soc.cont_supplier_exit_plans (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    plan_ref TEXT NOT NULL CHECK (plan_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    supplier_name TEXT NOT NULL CHECK (char_length(supplier_name) BETWEEN 2 AND 160),
    criticality TEXT NOT NULL CHECK (criticality IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    exit_notice_days INTEGER NOT NULL CHECK (exit_notice_days BETWEEN 0 AND 730),
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'UNDER_REVIEW', 'APPROVED', 'TESTED')),
    runbook_sha256 TEXT NULL CHECK (runbook_sha256 IS NULL OR runbook_sha256 ~ '^[0-9a-f]{64}$'),
    owner_role_ref TEXT NOT NULL CHECK (char_length(owner_role_ref) BETWEEN 2 AND 128),
    updated_by_sub TEXT NOT NULL CHECK (char_length(updated_by_sub) BETWEEN 2 AND 128),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, plan_ref)
);

-- 5. Append-Only WORM Continuity Audit Trail
CREATE TABLE IF NOT EXISTS soc.gov_continuity_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'ESCROW_DEPOSIT_RECORDED',
            'ESCROW_DEPOSIT_VERIFIED',
            'ESCROW_DEPOSIT_REJECTED',
            'RESTORE_DRILL_RECORDED',
            'SUPPLIER_EXIT_PLAN_RECORDED'
        )
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_gov_continuity_audit_occurred
    ON soc.gov_continuity_audit (tenant_key, occurred_at DESC);

-- 6. FORCE ROW LEVEL SECURITY
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'cont_escrow_deposits',
        'cont_restore_drills',
        'cont_maintenance_fund_snapshots',
        'cont_supplier_exit_plans'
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

ALTER TABLE soc.gov_continuity_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.gov_continuity_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_gov_continuity_audit_isolation ON soc.gov_continuity_audit;
CREATE POLICY p_gov_continuity_audit_isolation ON soc.gov_continuity_audit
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

-- 7. Append-Only WORM Trigger
DROP TRIGGER IF EXISTS trg_immutable_gov_continuity_audit ON soc.gov_continuity_audit;
CREATE TRIGGER trg_immutable_gov_continuity_audit
    BEFORE UPDATE OR DELETE ON soc.gov_continuity_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 8. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.cont_escrow_deposits TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.cont_restore_drills TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.cont_maintenance_fund_snapshots TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.cont_supplier_exit_plans TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.gov_continuity_audit TO govshield_runtime;
        REVOKE DELETE ON soc.cont_escrow_deposits, soc.cont_restore_drills,
            soc.cont_maintenance_fund_snapshots, soc.cont_supplier_exit_plans FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.gov_continuity_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
