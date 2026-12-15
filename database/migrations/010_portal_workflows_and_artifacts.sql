-- ==============================================================================
-- GovShield AI Technologies — Migration 010: Portal Workflows, RLS & Artifacts
-- Adds durable tables for:
--   1. SOC Telemetry Connectors & Health
--   2. SOC Security Incidents & Alert Triage Audit Events
--   3. Detection Rule Test Fixtures & Release Runs
--   4. Forensic Case Timelines & Signed Dossier Exports
--   5. Executive Governance Compliance Attestations
-- Target: PostgreSQL 16 + TimescaleDB 2.x
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. SOC Telemetry Connectors Registry
CREATE TABLE IF NOT EXISTS soc_telemetry_connectors (
    connector_id TEXT PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    name TEXT NOT NULL,
    connector_type TEXT NOT NULL CHECK (
        connector_type IN (
            'syslog', 'windows_event', 'linux_audit', 'endpoint_telemetry',
            'network_security', 'firewall', 'ids_ips', 'edr', 'cloud_audit',
            'identity_idp', 'web_application', 'database_audit', 'ot_passive_tap'
        )
    ),
    auth_mode TEXT NOT NULL CHECK (auth_mode IN ('MTLS_CERT', 'SIGNED_BEARER', 'SYSLOG_TLS', 'PASSIVE_TAP')),
    retry_policy TEXT NOT NULL CHECK (retry_policy IN ('EXPONENTIAL_BACKOFF', 'FIXED_INTERVAL', 'DLQ_ONLY')),
    rate_limit_per_min INT NOT NULL CHECK (rate_limit_per_min >= 1 AND rate_limit_per_min <= 100000),
    ot_passive_enforced BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'DEGRADED', 'REVOKED')),
    last_ingested_at TIMESTAMPTZ,
    ingested_event_count BIGINT NOT NULL DEFAULT 0,
    quarantined_event_count BIGINT NOT NULL DEFAULT 0,
    provenance TEXT NOT NULL DEFAULT 'REAL' CHECK (provenance IN ('REAL', 'DEMO', 'SIMULATED', 'UNVERIFIED')),
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_ot_tap_passive_required CHECK (connector_type <> 'ot_passive_tap' OR ot_passive_enforced = TRUE)
);

CREATE INDEX IF NOT EXISTS idx_soc_connectors_tenant_status
    ON soc_telemetry_connectors (tenant_key, status, updated_at DESC);

-- 2. SOC Security Incidents Lifecycle
CREATE TABLE IF NOT EXISTS soc_security_incidents (
    incident_id TEXT PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    title_en TEXT NOT NULL,
    title_bn TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO')),
    priority TEXT NOT NULL CHECK (priority IN ('P1', 'P2', 'P3', 'P4')),
    status TEXT NOT NULL DEFAULT 'NEW' CHECK (
        status IN ('NEW', 'TRIAGING', 'CONTAINMENT', 'ERADICATION', 'RECOVERY', 'POST_INCIDENT_REVIEW', 'CLOSED')
    ),
    linked_alert_ids TEXT[] NOT NULL DEFAULT '{}',
    related_assets TEXT[] NOT NULL DEFAULT '{}',
    evidence_refs TEXT[] NOT NULL DEFAULT '{}',
    analyst_notes TEXT NOT NULL DEFAULT '',
    post_incident_summary TEXT NOT NULL DEFAULT '',
    assigned_to_uid TEXT NOT NULL DEFAULT '',
    closed_by_uid TEXT NOT NULL DEFAULT '',
    provenance TEXT NOT NULL DEFAULT 'REAL' CHECK (provenance IN ('REAL', 'DEMO', 'SIMULATED', 'UNVERIFIED')),
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_closed_requires_summary CHECK (status <> 'CLOSED' OR char_length(trim(post_incident_summary)) >= 8)
);

CREATE INDEX IF NOT EXISTS idx_soc_incidents_tenant_status_updated
    ON soc_security_incidents (tenant_key, status, updated_at DESC);

-- 3. SOC Alert Triage & Correlation History (Append-Only)
CREATE TABLE IF NOT EXISTS soc_alert_triage_events (
    id BIGSERIAL PRIMARY KEY,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    alert_id TEXT NOT NULL,
    from_status TEXT NOT NULL,
    to_status TEXT NOT NULL,
    actor_uid TEXT NOT NULL,
    triage_notes TEXT NOT NULL DEFAULT '',
    linked_incident_id TEXT,
    correlation_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_soc_triage_tenant_alert
    ON soc_alert_triage_events (tenant_key, alert_id, created_at DESC);

-- 4. Detection Rule Test Fixture Runs (Phase 4)
CREATE TABLE IF NOT EXISTS detection_rule_test_runs (
    run_id TEXT PRIMARY KEY,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    rule_id TEXT NOT NULL,
    rule_digest_sha256 TEXT NOT NULL CHECK (rule_digest_sha256 ~ '^[0-9a-f]{64}$'),
    passed BOOLEAN NOT NULL,
    positive_matches INT NOT NULL,
    positive_total INT NOT NULL,
    false_positives INT NOT NULL,
    negative_total INT NOT NULL,
    test_report_sha256 TEXT NOT NULL CHECK (test_report_sha256 ~ '^[0-9a-f]{64}$'),
    executed_by_uid TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_detection_runs_tenant_rule
    ON detection_rule_test_runs (tenant_key, rule_id, created_at DESC);

-- 5. Forensic Case Timelines & Signed Dossiers (Phase 5)
CREATE TABLE IF NOT EXISTS forensic_case_timelines (
    entry_id TEXT PRIMARY KEY,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    case_id TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    source_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    evidence_sha256 TEXT NOT NULL,
    recorded_by_uid TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_forensic_timeline_tenant_case
    ON forensic_case_timelines (tenant_key, case_id, occurred_at ASC);

CREATE TABLE IF NOT EXISTS forensic_export_dossiers (
    dossier_id TEXT PRIMARY KEY,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    case_id TEXT NOT NULL,
    worm_object_uri TEXT NOT NULL,
    dossier_sha256 TEXT NOT NULL CHECK (dossier_sha256 ~ '^[0-9a-f]{64}$'),
    approved_by_uid TEXT NOT NULL,
    exported_by_uid TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_forensic_dossiers_tenant_case
    ON forensic_export_dossiers (tenant_key, case_id, created_at DESC);

-- 6. Executive Governance Attestations (Phase 8 / CII / ISO 27001 / BB-ICT)
CREATE TABLE IF NOT EXISTS governance_compliance_attestations (
    attestation_id TEXT PRIMARY KEY,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    framework TEXT NOT NULL,
    readiness_score NUMERIC(5,2) NOT NULL CHECK (readiness_score >= 0 AND readiness_score <= 100),
    controls_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    hmac_signature TEXT NOT NULL,
    attested_by_uid TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gov_attestations_tenant_time
    ON governance_compliance_attestations (tenant_key, created_at DESC);

-- 7. Strict Multi-Tenant Row-Level Security (RLS) on all new tables
ALTER TABLE soc_telemetry_connectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc_telemetry_connectors FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_soc_connectors ON soc_telemetry_connectors
    USING (
        tenant_key = current_setting('app.current_tenant_key', true)
        OR (tenant_id IS NOT NULL AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    );

ALTER TABLE soc_security_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc_security_incidents FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_soc_incidents ON soc_security_incidents
    USING (
        tenant_key = current_setting('app.current_tenant_key', true)
        OR (tenant_id IS NOT NULL AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    );

ALTER TABLE soc_alert_triage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc_alert_triage_events FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_soc_triage ON soc_alert_triage_events
    USING (tenant_key = current_setting('app.current_tenant_key', true));

ALTER TABLE detection_rule_test_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE detection_rule_test_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_detection_runs ON detection_rule_test_runs
    USING (tenant_key = current_setting('app.current_tenant_key', true));

ALTER TABLE forensic_case_timelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE forensic_case_timelines FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_forensic_timelines ON forensic_case_timelines
    USING (tenant_key = current_setting('app.current_tenant_key', true));

ALTER TABLE forensic_export_dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE forensic_export_dossiers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_forensic_dossiers ON forensic_export_dossiers
    USING (tenant_key = current_setting('app.current_tenant_key', true));

ALTER TABLE governance_compliance_attestations ENABLE ROW LEVEL SECURITY;
ALTER TABLE governance_compliance_attestations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_gov_attestations ON governance_compliance_attestations
    USING (tenant_key = current_setting('app.current_tenant_key', true));

COMMIT;
