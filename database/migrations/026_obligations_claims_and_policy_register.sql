-- =============================================================================
-- Migration 026: Regulatory Obligations, Changes & Public Claims Evidence Gate
-- (Module M2 — GOVSHIELD-DOC-096, DOC-101, DOC-227, DOC-259)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–025 untouched.
-- Implements:
--   - `soc.gov_legal_obligations` (unified OBL-* register shared by DOC-096/227)
--   - `soc.gov_regulatory_changes` (horizon scanning & impact tracking)
--   - `soc.gov_public_claims` (DOC-259 No-Overclaim Rule: status='VERIFIED'
--     requires non-null evidence_artifact_ref, evidence_sha256, and four-eyes
--     verification where verified_by_sub <> submitted_by_sub)
--   - `soc.gov_obligations_claims_audit` (append-only SHA-256 WORM audit trail)
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Legal & Regulatory Obligations Master Register (shared DOC-096 / DOC-227)
CREATE TABLE IF NOT EXISTS soc.gov_legal_obligations (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    obligation_code TEXT NOT NULL CHECK (obligation_code ~ '^[A-Z0-9._-]{4,64}$'),
    jurisdiction TEXT NOT NULL CHECK (char_length(jurisdiction) BETWEEN 2 AND 80),
    source_authority TEXT NOT NULL CHECK (char_length(source_authority) BETWEEN 2 AND 160),
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 6 AND 220),
    obligation_type TEXT NOT NULL CHECK (
        obligation_type IN ('STATUTORY', 'REGULATORY', 'CONTRACTUAL', 'VOLUNTARY_STANDARD', 'INTERNAL_POLICY')
    ),
    owner_role_ref TEXT NOT NULL CHECK (char_length(owner_role_ref) BETWEEN 2 AND 128),
    evidence_status TEXT NOT NULL DEFAULT 'TBC' CHECK (
        evidence_status IN (
            'VERIFIED', 'PARTIALLY VERIFIED', 'PROPOSED', 'UNVERIFIED',
            'NOT IMPLEMENTED', 'BLOCKED', 'TBC', 'NOT APPLICABLE'
        )
    ),
    legal_counsel_verified BOOLEAN NOT NULL DEFAULT FALSE,
    review_due_at TIMESTAMPTZ NULL,
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, obligation_code)
);

CREATE INDEX IF NOT EXISTS idx_gov_legal_obligations_lookup
    ON soc.gov_legal_obligations (tenant_key, obligation_type, evidence_status);

-- 2. Regulatory Change Tracking
CREATE TABLE IF NOT EXISTS soc.gov_regulatory_changes (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    obligation_id TEXT NULL REFERENCES soc.gov_legal_obligations(id) ON DELETE RESTRICT,
    change_ref TEXT NOT NULL CHECK (change_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    summary TEXT NOT NULL CHECK (char_length(summary) >= 12),
    impact_level TEXT NOT NULL CHECK (impact_level IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    status TEXT NOT NULL DEFAULT 'ASSESSING' CHECK (
        status IN ('ASSESSING', 'PLANNED', 'IMPLEMENTED', 'NOT_APPLICABLE')
    ),
    effective_date TIMESTAMPTZ NULL,
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, change_ref)
);

-- 3. Public Claims & DOC-259 No-Overclaim Evidence Gate
CREATE TABLE IF NOT EXISTS soc.gov_public_claims (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    claim_ref TEXT NOT NULL CHECK (claim_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    channel TEXT NOT NULL CHECK (
        channel IN ('WEBSITE', 'TENDER_PROPOSAL', 'PRESS_RELEASE', 'EXECUTIVE_DECK', 'TECHNICAL_DOC', 'PARTNER_BRIEF')
    ),
    claim_statement TEXT NOT NULL CHECK (char_length(claim_statement) >= 12),
    status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK (
        status IN ('PROPOSED', 'VERIFIED', 'RETRACTED', 'REJECTED')
    ),
    evidence_artifact_ref TEXT NULL CHECK (
        evidence_artifact_ref IS NULL OR char_length(evidence_artifact_ref) BETWEEN 4 AND 300
    ),
    evidence_sha256 TEXT NULL CHECK (
        evidence_sha256 IS NULL OR evidence_sha256 ~ '^[0-9a-f]{64}$'
    ),
    submitted_by_sub TEXT NOT NULL CHECK (char_length(submitted_by_sub) BETWEEN 2 AND 128),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_by_sub TEXT NULL CHECK (
        verified_by_sub IS NULL OR char_length(verified_by_sub) BETWEEN 2 AND 128
    ),
    verified_at TIMESTAMPTZ NULL,
    verification_note TEXT NULL,
    CONSTRAINT chk_public_claim_no_overclaim CHECK (
        status <> 'VERIFIED'
        OR (
            evidence_artifact_ref IS NOT NULL
            AND evidence_sha256 IS NOT NULL
            AND verified_by_sub IS NOT NULL
            AND verified_at IS NOT NULL
        )
    ),
    CONSTRAINT chk_public_claim_four_eyes CHECK (
        verified_by_sub IS NULL OR verified_by_sub <> submitted_by_sub
    ),
    UNIQUE (tenant_key, claim_ref)
);

CREATE INDEX IF NOT EXISTS idx_gov_public_claims_status
    ON soc.gov_public_claims (tenant_key, status, submitted_at DESC);

-- 4. Append-Only WORM Audit Trail
CREATE TABLE IF NOT EXISTS soc.gov_obligations_claims_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'OBLIGATION_RECORDED',
            'REGULATORY_CHANGE_LOGGED',
            'PUBLIC_CLAIM_SUBMITTED',
            'PUBLIC_CLAIM_VERIFIED',
            'PUBLIC_CLAIM_REJECTED',
            'PUBLIC_CLAIM_RETRACTED'
        )
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_gov_obligations_claims_audit_occurred
    ON soc.gov_obligations_claims_audit (tenant_key, occurred_at DESC);

-- 5. FORCE ROW LEVEL SECURITY
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'gov_legal_obligations',
        'gov_regulatory_changes',
        'gov_public_claims'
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

ALTER TABLE soc.gov_obligations_claims_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.gov_obligations_claims_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_gov_obligations_claims_audit_isolation ON soc.gov_obligations_claims_audit;
CREATE POLICY p_gov_obligations_claims_audit_isolation ON soc.gov_obligations_claims_audit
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
DROP TRIGGER IF EXISTS trg_immutable_gov_obligations_claims_audit ON soc.gov_obligations_claims_audit;
CREATE TRIGGER trg_immutable_gov_obligations_claims_audit
    BEFORE UPDATE OR DELETE ON soc.gov_obligations_claims_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 7. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_legal_obligations TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_regulatory_changes TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_public_claims TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.gov_obligations_claims_audit TO govshield_runtime;
        REVOKE DELETE ON soc.gov_legal_obligations, soc.gov_regulatory_changes,
            soc.gov_public_claims FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.gov_obligations_claims_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
