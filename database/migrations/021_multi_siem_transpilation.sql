-- =============================================================================
-- Migration 021: Multi-SIEM Sigma Transpilation (pySigma Backends)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–020 untouched.
-- Supports:
--   - P1 targets: Splunk (SPL), Microsoft Sentinel (KQL via pySigma Kusto),
--     Elastic Security (ES|QL, Lucene, EQL)
--   - P2 targets: IBM QRadar (AQL), Google Security Operations (YARA-L 2.0)
--   - Exact parent Sigma rule ID + version + SHA-256 digest linkage
--   - Explicit semantic-gap & unsupported-condition recording (no fake parity)
--   - Linked passing test-run verification before approval submission
--   - SQL-enforced four-eyes separation of duties (reviewer <> author)
--   - Hash-chained WORM audit ledger
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...)
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Reference Catalog of Supported pySigma Targets (Non-tenant shared catalog)
CREATE TABLE IF NOT EXISTS soc.siem_transpilation_targets (
    target_key TEXT PRIMARY KEY CHECK (target_key IN (
        'splunk_spl',
        'kusto_kql',
        'elastic_esql',
        'elastic_lucene',
        'elastic_eql',
        'qradar_aql',
        'secops_yaral'
    )),
    siem_vendor TEXT NOT NULL,
    query_language TEXT NOT NULL,
    priority_tier TEXT NOT NULL CHECK (priority_tier IN ('P1', 'P2')),
    pysigma_package TEXT NOT NULL,
    pysigma_license TEXT NOT NULL,
    default_pipeline_key TEXT NOT NULL,
    maintenance_status TEXT NOT NULL DEFAULT 'MAINTAINED' CHECK (maintenance_status IN (
        'MAINTAINED',
        'COMMUNITY_MAINTAINED',
        'DEPRECATED'
    )),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO soc.siem_transpilation_targets (
    target_key, siem_vendor, query_language, priority_tier,
    pysigma_package, pysigma_license, default_pipeline_key, maintenance_status
) VALUES
    ('splunk_spl',     'Splunk Enterprise / Splunk Cloud', 'SPL',         'P1', 'pysigma-backend-splunk',        'LGPL-3.0', 'windows_splunk_cim', 'MAINTAINED'),
    ('kusto_kql',      'Microsoft Sentinel',               'KQL',         'P1', 'pysigma-backend-kusto',         'LGPL-3.0', 'sysmon_to_asim',     'MAINTAINED'),
    ('elastic_esql',   'Elastic Security',                 'ES|QL',       'P1', 'pysigma-backend-elasticsearch', 'LGPL-3.0', 'linux_audit_ecs',    'MAINTAINED'),
    ('elastic_lucene', 'Elastic Security',                 'Lucene',      'P1', 'pysigma-backend-elasticsearch', 'LGPL-3.0', 'linux_audit_ecs',    'MAINTAINED'),
    ('elastic_eql',    'Elastic Security',                 'EQL',         'P1', 'pysigma-backend-elasticsearch', 'LGPL-3.0', 'linux_audit_ecs',    'MAINTAINED'),
    ('qradar_aql',     'IBM QRadar',                       'AQL',         'P2', 'pysigma-backend-qradar-aql',    'LGPL-3.0', 'qradar_leef',        'COMMUNITY_MAINTAINED'),
    ('secops_yaral',   'Google Security Operations',       'YARA-L 2.0',  'P2', 'pysigma-backend-secops',        'LGPL-3.0', 'secops_udm',         'MAINTAINED')
ON CONFLICT (target_key) DO NOTHING;

-- 2. Tenant-Isolated Transpiled Detection Artifacts
CREATE TABLE IF NOT EXISTS soc.sigma_transpiled_artifacts (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    parent_rule_id TEXT NOT NULL,
    parent_rule_code TEXT NOT NULL,
    parent_rule_version TEXT NOT NULL,
    parent_rule_digest_sha256 TEXT NOT NULL CHECK (parent_rule_digest_sha256 ~ '^[0-9a-f]{64}$'),
    target_key TEXT NOT NULL REFERENCES soc.siem_transpilation_targets(target_key) ON DELETE RESTRICT,
    pipeline_key TEXT NOT NULL,
    field_mapping_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    transpiled_query TEXT NOT NULL,
    semantic_gaps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    warnings_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    backend_package TEXT NOT NULL,
    backend_version TEXT NOT NULL,
    validation_status TEXT NOT NULL DEFAULT 'VALIDATED' CHECK (validation_status IN (
        'VALIDATED',
        'WARNINGS',
        'FAILED'
    )),
    test_run_id TEXT NULL,
    test_report_sha256 TEXT NULL,
    test_passed BOOLEAN NOT NULL DEFAULT FALSE,
    author_uid TEXT NOT NULL,
    reviewer_uid TEXT NULL,
    approval_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (approval_status IN (
        'DRAFT',
        'PENDING_APPROVAL',
        'APPROVED',
        'REJECTED'
    )),
    review_notes TEXT NULL,
    reviewed_at TIMESTAMPTZ NULL,
    deployed_by_uid TEXT NULL,
    deployed_at TIMESTAMPTZ NULL,
    deployment_status TEXT NOT NULL DEFAULT 'NOT_DEPLOYED' CHECK (deployment_status IN (
        'NOT_DEPLOYED',
        'DEPLOYED',
        'DRIFT_FLAGGED',
        'ROLLED_BACK'
    )),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_transpile_four_eyes CHECK (reviewer_uid IS NULL OR reviewer_uid <> author_uid),
    CONSTRAINT chk_transpile_deploy_requires_approval CHECK (
        deployment_status <> 'DEPLOYED' OR (approval_status = 'APPROVED' AND test_passed = TRUE)
    )
);

CREATE INDEX IF NOT EXISTS idx_transpiled_artifacts_tenant_rule
    ON soc.sigma_transpiled_artifacts (tenant_key, parent_rule_id, target_key, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_transpiled_artifacts_deploy
    ON soc.sigma_transpiled_artifacts (tenant_key, deployment_status, approval_status);

-- 3. Hash-Chained WORM Audit Trail for Multi-SIEM Transpilation
CREATE TABLE IF NOT EXISTS soc.siem_transpilation_audit_events (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    artifact_id TEXT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    event_type TEXT NOT NULL,
    actor_uid TEXT NOT NULL,
    detail TEXT NOT NULL,
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_transpilation_audit_tenant_time
    ON soc.siem_transpilation_audit_events (tenant_key, occurred_at DESC);

-- 4. FORCE ROW LEVEL SECURITY on Tenant Tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'sigma_transpiled_artifacts',
        'siem_transpilation_audit_events'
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

-- 5. Append-Only WORM Trigger on Transpilation Audit Events
DROP TRIGGER IF EXISTS trg_immutable_transpilation_audit_events ON soc.siem_transpilation_audit_events;
CREATE TRIGGER trg_immutable_transpilation_audit_events
    BEFORE UPDATE OR DELETE ON soc.siem_transpilation_audit_events
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 6. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT SELECT ON soc.siem_transpilation_targets TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.sigma_transpiled_artifacts TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.siem_transpilation_audit_events TO govshield_runtime;
    END IF;
END $$;

COMMIT;
