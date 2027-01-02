-- =============================================================================
-- Migration 025: Board Registry, DoA Thresholds & Executive Decision Log
-- (Module M1 — GOVSHIELD-DOC-089, DOC-090, DOC-091, DOC-263)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–024 untouched.
-- Implements:
--   - `soc.gov_board_committees` (charter & quorum tracking)
--   - `soc.gov_board_resolutions` (mandatory four-eyes ratification:
--     ratified_by_sub <> proposed_by_sub)
--   - `soc.gov_doa_thresholds` (single authoritative Delegation of Authority)
--   - `soc.gov_executive_decisions` (immutable decision register linked to owners)
--   - `soc.gov_board_audit` (append-only SHA-256 WORM hash-chained audit trail)
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Board Committees
CREATE TABLE IF NOT EXISTS soc.gov_board_committees (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    committee_code TEXT NOT NULL CHECK (committee_code ~ '^[A-Z0-9_-]{2,40}$'),
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 4 AND 160),
    mandate_summary TEXT NOT NULL CHECK (char_length(mandate_summary) >= 12),
    quorum_required INTEGER NOT NULL CHECK (quorum_required BETWEEN 1 AND 25),
    chair_role_ref TEXT NOT NULL CHECK (char_length(chair_role_ref) BETWEEN 2 AND 128),
    independent_majority_required BOOLEAN NOT NULL DEFAULT TRUE,
    evidence_status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK (
        evidence_status IN (
            'VERIFIED', 'PARTIALLY VERIFIED', 'PROPOSED', 'UNVERIFIED',
            'NOT IMPLEMENTED', 'BLOCKED', 'TBC', 'NOT APPLICABLE'
        )
    ),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_sub TEXT NOT NULL CHECK (char_length(created_by_sub) BETWEEN 2 AND 128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, committee_code)
);

-- 2. Board Resolutions (Four-Eyes Ratification Required)
CREATE TABLE IF NOT EXISTS soc.gov_board_resolutions (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    committee_id TEXT NULL REFERENCES soc.gov_board_committees(id) ON DELETE RESTRICT,
    resolution_ref TEXT NOT NULL CHECK (resolution_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 6 AND 220),
    summary TEXT NOT NULL CHECK (char_length(summary) >= 12),
    document_sha256 TEXT NOT NULL CHECK (document_sha256 ~ '^[0-9a-f]{64}$'),
    status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK (
        status IN ('PROPOSED', 'RATIFIED', 'REJECTED', 'SUPERSEDED')
    ),
    proposed_by_sub TEXT NOT NULL CHECK (char_length(proposed_by_sub) BETWEEN 2 AND 128),
    proposed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ratified_by_sub TEXT NULL CHECK (ratified_by_sub IS NULL OR char_length(ratified_by_sub) BETWEEN 2 AND 128),
    ratified_at TIMESTAMPTZ NULL,
    ratification_note TEXT NULL,
    CONSTRAINT chk_board_resolution_four_eyes CHECK (
        ratified_by_sub IS NULL OR ratified_by_sub <> proposed_by_sub
    ),
    CONSTRAINT chk_board_resolution_ratified_consistency CHECK (
        status <> 'RATIFIED'
        OR (ratified_by_sub IS NOT NULL AND ratified_at IS NOT NULL)
    ),
    UNIQUE (tenant_key, resolution_ref)
);

CREATE INDEX IF NOT EXISTS idx_gov_board_resolutions_status
    ON soc.gov_board_resolutions (tenant_key, status, proposed_at DESC);

-- 3. Delegation of Authority (DoA) Thresholds
CREATE TABLE IF NOT EXISTS soc.gov_doa_thresholds (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    domain_key TEXT NOT NULL CHECK (
        domain_key IN ('FINANCIAL', 'PROCUREMENT', 'TECHNOLOGY', 'SECURITY_EXCEPTION', 'LEGAL_SETTLEMENT', 'PUBLIC_COMMITMENT')
    ),
    action_label TEXT NOT NULL CHECK (char_length(action_label) BETWEEN 4 AND 160),
    currency TEXT NOT NULL DEFAULT 'BDT' CHECK (currency ~ '^[A-Z]{3}$'),
    min_amount NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (min_amount >= 0),
    max_amount NUMERIC(18, 2) NULL CHECK (max_amount IS NULL OR max_amount >= min_amount),
    approving_authority_ref TEXT NOT NULL CHECK (char_length(approving_authority_ref) BETWEEN 2 AND 128),
    dual_control_required BOOLEAN NOT NULL DEFAULT TRUE,
    non_delegable_sovereign BOOLEAN NOT NULL DEFAULT FALSE,
    evidence_status TEXT NOT NULL DEFAULT 'TBC' CHECK (
        evidence_status IN (
            'VERIFIED', 'PARTIALLY VERIFIED', 'PROPOSED', 'UNVERIFIED',
            'NOT IMPLEMENTED', 'BLOCKED', 'TBC', 'NOT APPLICABLE'
        )
    ),
    created_by_sub TEXT NOT NULL CHECK (char_length(created_by_sub) BETWEEN 2 AND 128),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gov_doa_thresholds_domain
    ON soc.gov_doa_thresholds (tenant_key, domain_key, min_amount);

-- 4. Executive Decision Register (DOC-263)
CREATE TABLE IF NOT EXISTS soc.gov_executive_decisions (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    decision_ref TEXT NOT NULL CHECK (decision_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    doc_reference TEXT NOT NULL CHECK (doc_reference ~ '^DOC-[0-9]{3}$'),
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 6 AND 220),
    rationale TEXT NOT NULL CHECK (char_length(rationale) >= 12),
    accountable_owner_ref TEXT NOT NULL CHECK (char_length(accountable_owner_ref) BETWEEN 2 AND 128),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (
        status IN ('OPEN', 'APPROVED', 'DEFERRED', 'REJECTED', 'CLOSED')
    ),
    resolution_id TEXT NULL REFERENCES soc.gov_board_resolutions(id) ON DELETE RESTRICT,
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    review_due_at TIMESTAMPTZ NULL,
    UNIQUE (tenant_key, decision_ref)
);

CREATE INDEX IF NOT EXISTS idx_gov_executive_decisions_lookup
    ON soc.gov_executive_decisions (tenant_key, status, recorded_at DESC);

-- 5. Append-Only WORM Audit Trail
CREATE TABLE IF NOT EXISTS soc.gov_board_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'BOARD_COMMITTEE_CREATED',
            'BOARD_RESOLUTION_PROPOSED',
            'BOARD_RESOLUTION_RATIFIED',
            'BOARD_RESOLUTION_REJECTED',
            'DOA_THRESHOLD_RECORDED',
            'EXECUTIVE_DECISION_LOGGED'
        )
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_gov_board_audit_occurred
    ON soc.gov_board_audit (tenant_key, occurred_at DESC);

-- 6. FORCE ROW LEVEL SECURITY on all tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'gov_board_committees',
        'gov_board_resolutions',
        'gov_doa_thresholds',
        'gov_executive_decisions'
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

ALTER TABLE soc.gov_board_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.gov_board_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_gov_board_audit_isolation ON soc.gov_board_audit;
CREATE POLICY p_gov_board_audit_isolation ON soc.gov_board_audit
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
DROP TRIGGER IF EXISTS trg_immutable_gov_board_audit ON soc.gov_board_audit;
CREATE TRIGGER trg_immutable_gov_board_audit
    BEFORE UPDATE OR DELETE ON soc.gov_board_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 8. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_board_committees TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_board_resolutions TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_doa_thresholds TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_executive_decisions TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.gov_board_audit TO govshield_runtime;
        REVOKE DELETE ON soc.gov_board_committees, soc.gov_board_resolutions,
            soc.gov_doa_thresholds, soc.gov_executive_decisions FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.gov_board_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
