-- =============================================================================
-- Migration 020: Privacy-Preserving Cross-Agency Federated Risk Benchmarking
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–019 untouched.
-- Supports:
--   - Explicit tenant-level agency opt-in consent & sector governance
--   - Tenant-local scalar-only normalized risk snapshots (0..100 ratios ONLY;
--     zero raw logs, IPs, hostnames, CVEs, or incident narratives)
--   - Fixed quarterly reporting epochs to prevent time-slice differencing
--   - Cohort k-anonymity hard floor (peer_count >= 3; policy default k >= 5)
--   - Per-tenant differential privacy (epsilon) budget ledger
--   - Non-punitive national aggregate read-model (no agency rankings/names)
--   - Hash-chained WORM audit ledger
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...)
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Agency Federation Consent Registry (Tenant-Scoped)
CREATE TABLE IF NOT EXISTS soc.federated_agency_consents (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL UNIQUE CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    sector_category TEXT NOT NULL CHECK (sector_category IN (
        'BANKING_FINANCE',
        'ENERGY_POWER',
        'TELECOM_DIGITAL',
        'HEALTHCARE',
        'PUBLIC_ADMIN',
        'CRITICAL_INFRA'
    )),
    opt_in_status TEXT NOT NULL DEFAULT 'OPTED_OUT' CHECK (opt_in_status IN (
        'OPTED_OUT',
        'OPTED_IN',
        'SUSPENDED'
    )),
    consent_version TEXT NOT NULL DEFAULT '1.0',
    authorized_metrics TEXT[] NOT NULL DEFAULT ARRAY[
        'criticalPatchSlaPct',
        'mfaEnforcedPct',
        'detectionMitreCoveragePct',
        'backupDrillReadinessPct',
        'alertTriageVelocityScore',
        'assuranceControlReadinessPct'
    ],
    purpose_scope TEXT NOT NULL CHECK (char_length(purpose_scope) >= 12),
    allow_differential_privacy BOOLEAN NOT NULL DEFAULT TRUE,
    approved_by_uid TEXT NOT NULL,
    approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_by_uid TEXT NULL,
    revoked_at TIMESTAMPTZ NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_federated_consents_sector_status
    ON soc.federated_agency_consents (sector_category, opt_in_status);

-- 2. Tenant-Local Normalized Scalar Snapshots (Zero Raw Data)
CREATE TABLE IF NOT EXISTS soc.federated_local_metric_snapshots (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    epoch_quarter TEXT NOT NULL CHECK (epoch_quarter ~ '^[0-9]{4}-Q[1-4]$'),
    sector_category TEXT NOT NULL CHECK (sector_category IN (
        'BANKING_FINANCE',
        'ENERGY_POWER',
        'TELECOM_DIGITAL',
        'HEALTHCARE',
        'PUBLIC_ADMIN',
        'CRITICAL_INFRA'
    )),
    critical_patch_sla_pct NUMERIC(5,2) NOT NULL CHECK (critical_patch_sla_pct BETWEEN 0 AND 100),
    mfa_enforced_pct NUMERIC(5,2) NOT NULL CHECK (mfa_enforced_pct BETWEEN 0 AND 100),
    detection_mitre_coverage_pct NUMERIC(5,2) NOT NULL CHECK (detection_mitre_coverage_pct BETWEEN 0 AND 100),
    backup_drill_readiness_pct NUMERIC(5,2) NOT NULL CHECK (backup_drill_readiness_pct BETWEEN 0 AND 100),
    alert_triage_velocity_score NUMERIC(5,2) NOT NULL CHECK (alert_triage_velocity_score BETWEEN 0 AND 100),
    assurance_control_readiness_pct NUMERIC(5,2) NOT NULL CHECK (assurance_control_readiness_pct BETWEEN 0 AND 100),
    source_digest_sha256 TEXT NOT NULL CHECK (source_digest_sha256 ~ '^[0-9a-f]{64}$'),
    submitted_by_uid TEXT NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, epoch_quarter)
);

CREATE INDEX IF NOT EXISTS idx_federated_snapshots_epoch_sector
    ON soc.federated_local_metric_snapshots (epoch_quarter, sector_category);

-- 3. Differential Privacy Budget Ledger (Per-Epoch Epsilon Cap)
CREATE TABLE IF NOT EXISTS soc.federated_dp_budget_ledger (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    epoch_quarter TEXT NOT NULL CHECK (epoch_quarter ~ '^[0-9]{4}-Q[1-4]$'),
    scope_key TEXT NOT NULL,
    epsilon_cap NUMERIC(6,3) NOT NULL DEFAULT 4.000 CHECK (epsilon_cap > 0 AND epsilon_cap <= 10.000),
    epsilon_spent NUMERIC(6,3) NOT NULL DEFAULT 0.000 CHECK (epsilon_spent >= 0 AND epsilon_spent <= epsilon_cap),
    query_count INTEGER NOT NULL DEFAULT 0 CHECK (query_count >= 0),
    last_mechanism TEXT NOT NULL DEFAULT 'LAPLACE' CHECK (last_mechanism IN ('LAPLACE', 'NONE')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (epoch_quarter, scope_key)
);

-- 4. Published Privacy-Safe Cohort Benchmarks (No Tenant IDs / No Rankings)
CREATE TABLE IF NOT EXISTS soc.federated_published_cohorts (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    epoch_quarter TEXT NOT NULL CHECK (epoch_quarter ~ '^[0-9]{4}-Q[1-4]$'),
    sector_scope TEXT NOT NULL CHECK (sector_scope IN (
        'ALL_SECTORS',
        'BANKING_FINANCE',
        'ENERGY_POWER',
        'TELECOM_DIGITAL',
        'HEALTHCARE',
        'PUBLIC_ADMIN',
        'CRITICAL_INFRA'
    )),
    min_cohort_threshold INTEGER NOT NULL DEFAULT 5 CHECK (min_cohort_threshold >= 3),
    peer_count INTEGER NOT NULL CHECK (peer_count >= 3 AND peer_count >= min_cohort_threshold),
    dp_applied BOOLEAN NOT NULL DEFAULT TRUE,
    dp_epsilon_spent NUMERIC(6,3) NOT NULL DEFAULT 0 CHECK (dp_epsilon_spent >= 0),
    percentiles_json JSONB NOT NULL,
    anti_differencing_sig TEXT NOT NULL CHECK (anti_differencing_sig ~ '^[0-9a-f]{64}$'),
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_federated_published_epoch
    ON soc.federated_published_cohorts (epoch_quarter, sector_scope, published_at DESC);

-- 5. Hash-Chained WORM Federated Benchmark Audit Events (Append-Only)
CREATE TABLE IF NOT EXISTS soc.federated_benchmark_audit_events (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    scope_ref TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    event_type TEXT NOT NULL,
    actor_uid TEXT NOT NULL,
    detail TEXT NOT NULL,
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

-- 6. FORCE ROW LEVEL SECURITY on tenant-owned tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'federated_agency_consents',
        'federated_local_metric_snapshots'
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

-- 7. Append-Only WORM Trigger on Benchmark Audit Events
DROP TRIGGER IF EXISTS trg_immutable_federated_audit_events ON soc.federated_benchmark_audit_events;
CREATE TRIGGER trg_immutable_federated_audit_events
    BEFORE UPDATE OR DELETE ON soc.federated_benchmark_audit_events
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 8. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT SELECT, INSERT, UPDATE ON soc.federated_agency_consents TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.federated_local_metric_snapshots TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.federated_dp_budget_ledger TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.federated_published_cohorts TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.federated_benchmark_audit_events TO govshield_runtime;
    END IF;
END $$;

COMMIT;
