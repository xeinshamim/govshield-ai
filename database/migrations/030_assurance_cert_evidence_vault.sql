-- =============================================================================
-- Migration 030: External Certification & Assurance Evidence Vault
-- (Module M6 — GOVSHIELD-DOC-005, DOC-217..DOC-225)
-- =============================================================================
-- Strictly additive forward migration extending Migration 019 untouched.
-- Implements:
--   - `soc.assur_standard_mappings` (maps controls to ISO 27001 / SOC 2 / ISO 22301 / ISO 42001)
--   - `soc.assur_audit_nonconformities` (findings & severity tracking)
--   - `soc.assur_capa_items` (corrective/preventive action items linked to findings)
--   - `soc.assur_cert_scopes` (strictly defaults `is_certified = FALSE`; requires third-party
--     certificate SHA-256, accreditation body ref, certificate ref, valid_until & independent recorder!)
--   - `soc.gov_assurance_cert_audit` (append-only SHA-256 WORM hash-chained audit trail)
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
--
-- IMPORTANT: Zero self-certified badges. GovShield AI tracks preparation evidence only.
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Cross-Framework Standard Control Mappings
CREATE TABLE IF NOT EXISTS soc.assur_standard_mappings (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    framework TEXT NOT NULL CHECK (
        framework IN ('ISO27001_2022', 'SOC2_TYPE_II', 'ISO22301_2019', 'ISO42001_2023', 'NIST_CSF_2')
    ),
    clause_ref TEXT NOT NULL CHECK (char_length(clause_ref) BETWEEN 2 AND 64),
    doc_reference TEXT NOT NULL CHECK (doc_reference ~ '^DOC-[0-9]{3}$'),
    readiness_status TEXT NOT NULL DEFAULT 'NOT IMPLEMENTED' CHECK (
        readiness_status IN ('VERIFIED', 'PARTIALLY VERIFIED', 'PROPOSED', 'UNVERIFIED', 'NOT IMPLEMENTED', 'BLOCKED', 'TBC', 'NOT APPLICABLE')
    ),
    linked_evidence_id TEXT NULL REFERENCES soc.assurance_evidence_items(id) ON DELETE SET NULL,
    notes TEXT NOT NULL DEFAULT '',
    updated_by_sub TEXT NOT NULL CHECK (char_length(updated_by_sub) BETWEEN 2 AND 128),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, framework, clause_ref, doc_reference)
);

CREATE INDEX IF NOT EXISTS idx_assur_std_map_fw
    ON soc.assur_standard_mappings (tenant_key, framework, readiness_status);

-- 2. Audit Nonconformities
CREATE TABLE IF NOT EXISTS soc.assur_audit_nonconformities (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    nc_ref TEXT NOT NULL CHECK (nc_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    framework TEXT NOT NULL CHECK (
        framework IN ('ISO27001_2022', 'SOC2_TYPE_II', 'ISO22301_2019', 'ISO42001_2023', 'NIST_CSF_2')
    ),
    severity TEXT NOT NULL CHECK (severity IN ('MAJOR', 'MINOR', 'OBSERVATION', 'OFI')),
    description TEXT NOT NULL CHECK (char_length(description) >= 12),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CAPA_ASSIGNED', 'PENDING_VERIFICATION', 'CLOSED')),
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, nc_ref)
);

-- 3. CAPA Items (Corrective & Preventive Actions)
CREATE TABLE IF NOT EXISTS soc.assur_capa_items (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    capa_ref TEXT NOT NULL CHECK (capa_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    nonconformity_id TEXT NULL REFERENCES soc.assur_audit_nonconformities(id) ON DELETE SET NULL,
    framework TEXT NOT NULL CHECK (
        framework IN ('ISO27001_2022', 'SOC2_TYPE_II', 'ISO22301_2019', 'ISO42001_2023', 'NIST_CSF_2')
    ),
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 6 AND 220),
    action_plan TEXT NOT NULL CHECK (char_length(action_plan) >= 12),
    owner_role_ref TEXT NOT NULL CHECK (char_length(owner_role_ref) BETWEEN 2 AND 128),
    due_at TIMESTAMPTZ NULL,
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'READY_FOR_REVIEW', 'VERIFIED_CLOSED')),
    evidence_sha256 TEXT NULL CHECK (evidence_sha256 IS NULL OR evidence_sha256 ~ '^[0-9a-f]{64}$'),
    created_by_sub TEXT NOT NULL CHECK (char_length(created_by_sub) BETWEEN 2 AND 128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_capa_closed_requires_evidence CHECK (
        status <> 'VERIFIED_CLOSED' OR evidence_sha256 IS NOT NULL
    ),
    UNIQUE (tenant_key, capa_ref)
);

-- 4. External Certification Scopes (NO self-certification!)
CREATE TABLE IF NOT EXISTS soc.assur_cert_scopes (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    framework TEXT NOT NULL CHECK (
        framework IN ('ISO27001_2022', 'SOC2_TYPE_II', 'ISO22301_2019', 'ISO42001_2023', 'NIST_CSF_2')
    ),
    scope_statement TEXT NOT NULL CHECK (char_length(scope_statement) >= 12),
    is_certified BOOLEAN NOT NULL DEFAULT FALSE,
    accreditation_body_ref TEXT NULL CHECK (accreditation_body_ref IS NULL OR char_length(accreditation_body_ref) BETWEEN 3 AND 160),
    certificate_ref TEXT NULL CHECK (certificate_ref IS NULL OR char_length(certificate_ref) BETWEEN 4 AND 120),
    certificate_sha256 TEXT NULL CHECK (certificate_sha256 IS NULL OR certificate_sha256 ~ '^[0-9a-f]{64}$'),
    valid_until TIMESTAMPTZ NULL,
    created_by_sub TEXT NOT NULL CHECK (char_length(created_by_sub) BETWEEN 2 AND 128),
    certified_recorded_by_sub TEXT NULL CHECK (certified_recorded_by_sub IS NULL OR char_length(certified_recorded_by_sub) BETWEEN 2 AND 128),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_cert_requires_external_proof CHECK (
        is_certified = FALSE OR (
            accreditation_body_ref IS NOT NULL
            AND certificate_ref IS NOT NULL
            AND certificate_sha256 IS NOT NULL
            AND valid_until IS NOT NULL
            AND certified_recorded_by_sub IS NOT NULL
            AND certified_recorded_by_sub <> created_by_sub
        )
    ),
    UNIQUE (tenant_key, framework)
);

-- 5. Append-Only WORM Certification Audit Trail
CREATE TABLE IF NOT EXISTS soc.gov_assurance_cert_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'STANDARD_MAPPING_UPSERTED',
            'CAPA_CREATED',
            'CERT_SCOPE_REGISTERED',
            'CERT_EXTERNAL_ATTESTATION_RECORDED'
        )
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_gov_assur_cert_audit_occurred
    ON soc.gov_assurance_cert_audit (tenant_key, occurred_at DESC);

-- 6. FORCE ROW LEVEL SECURITY
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'assur_standard_mappings',
        'assur_audit_nonconformities',
        'assur_capa_items',
        'assur_cert_scopes'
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

ALTER TABLE soc.gov_assurance_cert_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.gov_assurance_cert_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_gov_assurance_cert_audit_isolation ON soc.gov_assurance_cert_audit;
CREATE POLICY p_gov_assurance_cert_audit_isolation ON soc.gov_assurance_cert_audit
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
DROP TRIGGER IF EXISTS trg_immutable_gov_assurance_cert_audit ON soc.gov_assurance_cert_audit;
CREATE TRIGGER trg_immutable_gov_assurance_cert_audit
    BEFORE UPDATE OR DELETE ON soc.gov_assurance_cert_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 8. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.assur_standard_mappings TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.assur_audit_nonconformities TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.assur_capa_items TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.assur_cert_scopes TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.gov_assurance_cert_audit TO govshield_runtime;
        REVOKE DELETE ON soc.assur_standard_mappings, soc.assur_audit_nonconformities,
            soc.assur_capa_items, soc.assur_cert_scopes FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.gov_assurance_cert_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
