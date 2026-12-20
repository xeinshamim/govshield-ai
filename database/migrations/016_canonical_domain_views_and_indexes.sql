-- =============================================================================
-- Migration 016: Canonical Domain Views, Composite Indexes & Track B
-- PostgreSQL Tenant-Isolated Domain State Persistence (Phase 6 — TD-01/TD-02)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–015 untouched.
-- Reconciles overlapping domain tables across Migrations 001/002/003 and
-- 007–011/015 via PostgreSQL 16 `security_invoker = true` views so underlying
-- Row-Level Security (RLS) policies remain strictly enforced for every caller.
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Composite Tenant/Time Indexes on Domain Tables (Migrations 007–009)
CREATE INDEX IF NOT EXISTS idx_soc_security_events_tenant_time
    ON soc_security_events (tenant_id, event_time DESC);

CREATE INDEX IF NOT EXISTS idx_detection_rules_registry_tenant_stage
    ON detection_rules_registry (tenant_id, safety_stage, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_evidence_vault_records_tenant_case
    ON evidence_vault_records (tenant_id, case_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_threat_intel_indicators_tenant_type
    ON threat_intel_indicators (tenant_id, indicator_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_soar_playbooks_tenant_active
    ON soar_playbooks (tenant_id, is_active, created_at DESC);

-- 2. Canonical Unified Views (PostgreSQL 16 security_invoker = true)
--    Preserves caller RLS isolation on every underlying table.

-- 2a. Canonical Security Events (001 security_events + 007 soc_security_events)
CREATE OR REPLACE VIEW soc.v_canonical_security_events
WITH (security_invoker = true) AS
SELECT
    'track_a_telemetry'::TEXT AS source_table,
    event_id,
    tenant_id,
    agent_id AS source_id,
    event_type,
    schema_version,
    severity_hint AS severity,
    occurred_at AS event_time,
    received_at AS ingest_time,
    payload
FROM security_events
UNION ALL
SELECT
    'track_b_soc_ocsf'::TEXT AS source_table,
    event_id,
    tenant_id,
    source_id,
    event_type,
    schema_version,
    severity,
    event_time,
    ingest_time,
    payload
FROM soc_security_events;

-- 2b. Canonical Security Alerts (001 security_alerts + 003 alerts)
CREATE OR REPLACE VIEW soc.v_canonical_security_alerts
WITH (security_invoker = true) AS
SELECT
    'track_a_security_alerts'::TEXT AS source_table,
    alert_id AS id,
    tenant_id,
    rule_id,
    title_en,
    title_bn,
    severity,
    status,
    detected_at AS created_at
FROM security_alerts
UNION ALL
SELECT
    'enterprise_alerts'::TEXT AS source_table,
    id,
    organization_id AS tenant_id,
    rule_identifier AS rule_id,
    title_en,
    title_bn,
    severity,
    CASE WHEN is_contained THEN 'resolved' ELSE 'open' END AS status,
    created_at
FROM alerts;

-- 2c. Canonical Detection Rules (001 detection_rules + 008 detection_rules_registry)
CREATE OR REPLACE VIEW soc.v_canonical_detection_rules
WITH (security_invoker = true) AS
SELECT
    'track_a_detection_rules'::TEXT AS source_table,
    id,
    tenant_id,
    rule_id AS rule_code,
    title_en AS title,
    severity,
    sigma_yaml,
    CASE WHEN enabled THEN 'SIGNED_TEMPLATE' ELSE 'OFFLINE_REPLAY' END AS lifecycle_stage,
    created_at
FROM detection_rules
UNION ALL
SELECT
    'track_b_detection_registry'::TEXT AS source_table,
    rule_id AS id,
    tenant_id,
    rule_id::TEXT AS rule_code,
    title,
    'high'::TEXT AS severity,
    sigma_yaml,
    safety_stage AS lifecycle_stage,
    created_at
FROM detection_rules_registry;

-- 2d. Canonical Security Incidents & Cases (003 incidents + 011 security_investigation_cases)
CREATE OR REPLACE VIEW soc.v_canonical_incidents
WITH (security_invoker = true) AS
SELECT
    'enterprise_incidents'::TEXT AS source_table,
    id::TEXT AS incident_id,
    organization_id AS tenant_id,
    tracking_code,
    title_en,
    title_bn,
    severity,
    status,
    created_at,
    updated_at
FROM incidents
UNION ALL
SELECT
    'investigation_cases'::TEXT AS source_table,
    case_id AS incident_id,
    tenant_id,
    case_id AS tracking_code,
    title_en,
    title_bn,
    LOWER(severity) AS severity,
    status,
    created_at,
    updated_at
FROM security_investigation_cases;

-- 2e. Canonical Digital Evidence Records (003 evidence_records + 009 evidence_vault_records)
CREATE OR REPLACE VIEW soc.v_canonical_evidence_records
WITH (security_invoker = true) AS
SELECT
    'enterprise_evidence_records'::TEXT AS source_table,
    id AS evidence_id,
    organization_id AS tenant_id,
    evidence_tag AS case_reference,
    sha256_hash,
    COALESCE(legal_dossier_pdf_path, file_name) AS storage_ref,
    is_court_certified AS legal_hold,
    acquired_at AS created_at
FROM evidence_records
UNION ALL
SELECT
    'evidence_vault_records'::TEXT AS source_table,
    evidence_id,
    tenant_id,
    case_id AS case_reference,
    sha256_hash,
    object_storage_ref AS storage_ref,
    legal_hold,
    created_at
FROM evidence_vault_records;

-- 2f. Canonical Dual-Control Approvals (002 human_approvals + 003 approval_requests + 015 critical_action_proposals)
CREATE OR REPLACE VIEW soc.v_canonical_approvals
WITH (security_invoker = true) AS
SELECT
    'track_a_human_approvals'::TEXT AS source_table,
    approval_id AS id,
    tenant_id,
    action_name AS action_type,
    target_resource,
    status,
    requested_by_sub AS requester_id,
    decided_by_sub AS approver_id,
    expires_at,
    created_at
FROM human_approvals
UNION ALL
SELECT
    'enterprise_approval_requests'::TEXT AS source_table,
    id,
    organization_id AS tenant_id,
    action_type,
    target_resource,
    LOWER(status) AS status,
    requester_user_id::TEXT AS requester_id,
    approver_user_id::TEXT AS approver_id,
    expires_at,
    created_at
FROM approval_requests
UNION ALL
SELECT
    'critical_action_proposals'::TEXT AS source_table,
    id,
    tenant_id,
    action_type,
    target_resource,
    LOWER(status) AS status,
    requester_uid AS requester_id,
    approver_uid AS approver_id,
    expires_at,
    requested_at AS created_at
FROM soc.critical_action_proposals;

-- 3. Tenant-Isolated PostgreSQL Persistence Store for Track B Domain Repositories
--    Eliminates local filesystem JSON fallback in production (TD-01 / SEC-03).
CREATE TABLE IF NOT EXISTS soc.domain_state_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain_name TEXT NOT NULL CHECK (domain_name IN (
        'soc_siem',
        'forensics_vault',
        'detection_rules',
        'governance_compliance',
        'security_cases_asm',
        'ops_governance',
        'identity_governance',
        'governance_policy_risk',
        'device_registry'
    )),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    tenant_id UUID NULL,
    state_version BIGINT NOT NULL DEFAULT 1 CHECK (state_version >= 1),
    payload_json JSONB NOT NULL,
    payload_sha256 TEXT NOT NULL CHECK (char_length(payload_sha256) = 64),
    updated_by_uid TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_domain_state_snapshots_domain_tenant UNIQUE (domain_name, tenant_key)
);

CREATE INDEX IF NOT EXISTS idx_domain_state_snapshots_tenant_domain
    ON soc.domain_state_snapshots (tenant_key, domain_name, updated_at DESC);

ALTER TABLE soc.domain_state_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.domain_state_snapshots FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_domain_state_snapshots_tenant_isolation ON soc.domain_state_snapshots;
CREATE POLICY p_domain_state_snapshots_tenant_isolation ON soc.domain_state_snapshots
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid())
    );

-- 4. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT SELECT ON soc.v_canonical_security_events TO govshield_runtime;
        GRANT SELECT ON soc.v_canonical_security_alerts TO govshield_runtime;
        GRANT SELECT ON soc.v_canonical_detection_rules TO govshield_runtime;
        GRANT SELECT ON soc.v_canonical_incidents TO govshield_runtime;
        GRANT SELECT ON soc.v_canonical_evidence_records TO govshield_runtime;
        GRANT SELECT ON soc.v_canonical_approvals TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.domain_state_snapshots TO govshield_runtime;
    END IF;
END $$;

COMMIT;
