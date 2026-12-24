-- =============================================================================
-- Migration 019: Enterprise Assurance & Evidence Service (Phase 9)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–018 untouched.
-- Supports:
--   - ISO/IEC 27001:2022, SOC 2 Type II observation windows, and VAPT lifecycle
--   - Immutable evidence registry metadata (original blobs live in WORM object store)
--   - Time-limited, strictly read-only external assessor grants
--   - Signed export pack manifests and hash-chained WORM assurance audit ledger
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...)
--   - Least-privilege grants to non-superuser NOBYPASSRLS role `govshield_runtime`
--
-- IMPORTANT: GovShield AI prepares and organizes evidence; it never asserts
-- independent certification, CPA attestation, or third-party VAPT completion.
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Observation Windows (ISO 27001:2022 / SOC 2 Type II / VAPT)
CREATE TABLE IF NOT EXISTS soc.assurance_observation_windows (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    framework TEXT NOT NULL CHECK (framework IN ('ISO27001_2022', 'SOC2_TYPE_II', 'VAPT')),
    framework_version TEXT NOT NULL,
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
    scope_description TEXT NOT NULL CHECK (char_length(scope_description) >= 6),
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'COLLECTING' CHECK (status IN ('PLANNED', 'COLLECTING', 'IN_EXTERNAL_REVIEW', 'ARCHIVED')),
    external_assessor_org TEXT NULL,
    external_attestation_ref TEXT NULL,
    created_by_uid TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_assurance_window_period CHECK (period_end > period_start)
);

CREATE INDEX IF NOT EXISTS idx_assurance_windows_tenant_fw
    ON soc.assurance_observation_windows (tenant_key, framework, period_end DESC);

-- 2. Framework Control Register
CREATE TABLE IF NOT EXISTS soc.assurance_controls (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,160}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    framework TEXT NOT NULL CHECK (framework IN ('ISO27001_2022', 'SOC2_TYPE_II', 'VAPT')),
    control_code TEXT NOT NULL,
    domain_name TEXT NOT NULL,
    title TEXT NOT NULL,
    owner_uid TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'NOT_ASSESSED' CHECK (status IN (
        'NOT_ASSESSED',
        'IN_PROGRESS',
        'EVIDENCE_READY',
        'EXCEPTION_LOGGED',
        'NOT_APPLICABLE'
    )),
    applicability_notes TEXT NOT NULL DEFAULT '',
    exception_notes TEXT NOT NULL DEFAULT '',
    remediation_due_at TIMESTAMPTZ NULL,
    last_collected_at TIMESTAMPTZ NULL,
    updated_by_uid TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, framework, control_code)
);

CREATE INDEX IF NOT EXISTS idx_assurance_controls_tenant_fw
    ON soc.assurance_controls (tenant_key, framework, status);

-- 3. Immutable Evidence Registry (original files live in WORM object storage)
CREATE TABLE IF NOT EXISTS soc.assurance_evidence_items (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    framework TEXT NOT NULL CHECK (framework IN ('ISO27001_2022', 'SOC2_TYPE_II', 'VAPT')),
    control_code TEXT NOT NULL,
    window_id TEXT NULL REFERENCES soc.assurance_observation_windows(id) ON DELETE SET NULL,
    source_system TEXT NOT NULL CHECK (source_system IN (
        'MANUAL_UPLOAD',
        'AUDIT_CHAIN_COLLECTOR',
        'DR_DRILL_COLLECTOR',
        'PORTAL_ACL_COLLECTOR',
        'COMPLIANCE_PROFILE_COLLECTOR',
        'DETECTION_COLLECTOR',
        'FORENSICS_COLLECTOR',
        'VAPT_REPORT_UPLOAD'
    )),
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    byte_count INTEGER NOT NULL CHECK (byte_count >= 0),
    worm_object_key TEXT NOT NULL,
    worm_uri TEXT NOT NULL,
    sha256_digest TEXT NOT NULL CHECK (sha256_digest ~ '^[0-9a-f]{64}$'),
    provenance_detail TEXT NOT NULL,
    collected_by_uid TEXT NOT NULL,
    collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    review_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW' CHECK (review_status IN ('PENDING_REVIEW', 'APPROVED', 'REJECTED')),
    reviewer_uid TEXT NULL,
    reviewed_at TIMESTAMPTZ NULL,
    review_notes TEXT NULL,
    CONSTRAINT chk_assurance_evidence_sod CHECK (
        review_status = 'PENDING_REVIEW' OR reviewer_uid IS NULL OR reviewer_uid <> collected_by_uid
    )
);

CREATE INDEX IF NOT EXISTS idx_assurance_evidence_tenant_ctrl
    ON soc.assurance_evidence_items (tenant_key, framework, control_code, collected_at DESC);

-- 4. Independent VAPT Findings & Retest Ledger
CREATE TABLE IF NOT EXISTS soc.assurance_vapt_findings (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    assessor_reference TEXT NOT NULL,
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 4 AND 220),
    severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL')),
    affected_scope TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN (
        'OPEN',
        'IN_REMEDIATION',
        'READY_FOR_RETEST',
        'VERIFIED_CLOSED',
        'RISK_ACCEPTED'
    )),
    sla_due_at TIMESTAMPTZ NULL,
    remediation_notes TEXT NOT NULL DEFAULT '',
    remediation_evidence_id TEXT NULL REFERENCES soc.assurance_evidence_items(id) ON DELETE SET NULL,
    retest_verified_by TEXT NULL,
    retest_verified_at TIMESTAMPTZ NULL,
    created_by_uid TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_vapt_verified_requires_evidence CHECK (
        status <> 'VERIFIED_CLOSED' OR remediation_evidence_id IS NOT NULL
    )
);

CREATE INDEX IF NOT EXISTS idx_assurance_vapt_tenant_status
    ON soc.assurance_vapt_findings (tenant_key, status, severity);

-- 5. Read-Only Time-Limited External Assessor Grants
CREATE TABLE IF NOT EXISTS soc.assurance_assessor_grants (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    assessor_uid TEXT NOT NULL CHECK (char_length(assessor_uid) BETWEEN 2 AND 128),
    assessor_email TEXT NOT NULL,
    assessor_org TEXT NOT NULL,
    allowed_frameworks TEXT[] NOT NULL DEFAULT '{}',
    read_only BOOLEAN NOT NULL DEFAULT TRUE CHECK (read_only = TRUE),
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'REVOKED')),
    granted_by_uid TEXT NOT NULL,
    reason TEXT NOT NULL CHECK (char_length(reason) >= 6),
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_by_uid TEXT NULL,
    revoked_at TIMESTAMPTZ NULL,
    revoke_reason TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_assurance_assessor_uid_status
    ON soc.assurance_assessor_grants (assessor_uid, tenant_key, status, expires_at);

-- 6. Signed Export Pack Manifests (Append-Only WORM)
CREATE TABLE IF NOT EXISTS soc.assurance_export_manifests (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    framework TEXT NOT NULL CHECK (framework IN ('ISO27001_2022', 'SOC2_TYPE_II', 'VAPT')),
    window_id TEXT NULL,
    formats TEXT[] NOT NULL,
    manifest_json JSONB NOT NULL,
    manifest_sha256 TEXT NOT NULL CHECK (manifest_sha256 ~ '^[0-9a-f]{64}$'),
    hmac_signature TEXT NOT NULL CHECK (hmac_signature ~ '^[0-9a-f]{64}$'),
    worm_uri TEXT NOT NULL,
    requested_by_uid TEXT NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Hash-Chained WORM Assurance Audit Events (Append-Only)
CREATE TABLE IF NOT EXISTS soc.assurance_audit_events (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    event_type TEXT NOT NULL,
    actor_uid TEXT NOT NULL,
    target_id TEXT NOT NULL,
    detail TEXT NOT NULL,
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_assurance_audit_occurred
    ON soc.assurance_audit_events (tenant_key, occurred_at DESC);

-- 8. FORCE ROW LEVEL SECURITY across mutable & manifest tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'assurance_observation_windows',
        'assurance_controls',
        'assurance_evidence_items',
        'assurance_vapt_findings',
        'assurance_assessor_grants',
        'assurance_export_manifests'
    ] LOOP
        EXECUTE format('ALTER TABLE soc.%I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('ALTER TABLE soc.%I FORCE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS p_%s_tenant_isolation ON soc.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE POLICY p_%s_tenant_isolation ON soc.%I
                USING (
                    current_setting(''app.current_role'', true) = ''platform_superadmin''
                    OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
                    OR tenant_key = NULLIF(current_setting(''app.current_tenant_key'', true), '''')
                )
                WITH CHECK (
                    current_setting(''app.current_role'', true) = ''platform_superadmin''
                    OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
                    OR tenant_key = NULLIF(current_setting(''app.current_tenant_key'', true), '''')
                );',
            tbl,
            tbl
        );
    END LOOP;
END $$;

-- 9. Append-Only WORM Triggers on Export Manifests & Assurance Audit Events
DROP TRIGGER IF EXISTS trg_immutable_assurance_export_manifests ON soc.assurance_export_manifests;
CREATE TRIGGER trg_immutable_assurance_export_manifests
    BEFORE UPDATE OR DELETE ON soc.assurance_export_manifests
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

DROP TRIGGER IF EXISTS trg_immutable_assurance_audit_events ON soc.assurance_audit_events;
CREATE TRIGGER trg_immutable_assurance_audit_events
    BEFORE UPDATE OR DELETE ON soc.assurance_audit_events
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 10. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT SELECT, INSERT, UPDATE ON soc.assurance_observation_windows TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.assurance_controls TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.assurance_evidence_items TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.assurance_vapt_findings TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.assurance_assessor_grants TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.assurance_export_manifests TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.assurance_audit_events TO govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.assurance_export_manifests FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.assurance_audit_events FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
