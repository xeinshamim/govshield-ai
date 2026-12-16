-- ==============================================================================
-- GovShield AI Technologies — Migration 011: Security Cases & ASM Surface Findings
-- Adds tables for:
--   1. Security Investigation Cases & Timeline Log
--   2. Attack Surface Management (ASM) Findings & TLS Assessments
--   3. AI Model Governance & Prompt Defense Audit Ledger
-- Target: PostgreSQL 16 + TimescaleDB 2.x
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Security Investigation Cases
CREATE TABLE IF NOT EXISTS security_investigation_cases (
    case_id TEXT PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    title_en TEXT NOT NULL,
    title_bn TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
        category IN (
            'RANSOMWARE_OUTBREAK', 'C2_BEACONING', 'DATA_EXFILTRATION',
            'CREDENTIAL_COMPROMISE', 'WEB_APPLICATION_ATTACK', 'OT_SCADA_ANOMALY',
            'INSIDER_THREAT', 'PHISHING_CAMPAIGN'
        )
    ),
    severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO')),
    priority TEXT NOT NULL CHECK (priority IN ('P1_CRITICAL', 'P2_HIGH', 'P3_MEDIUM', 'P4_LOW')),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (
        status IN ('OPEN', 'INVESTIGATING', 'CONTAINED', 'REMEDIATED', 'CLOSED')
    ),
    summary TEXT NOT NULL,
    linked_alert_ids TEXT[] NOT NULL DEFAULT '{}',
    linked_evidence_ids TEXT[] NOT NULL DEFAULT '{}',
    linked_asset_identifiers TEXT[] NOT NULL DEFAULT '{}',
    mitre_techniques TEXT[] NOT NULL DEFAULT '{}',
    lead_investigator_uid TEXT NOT NULL DEFAULT '',
    sealed_dossier_sha256 TEXT,
    sealed_at TIMESTAMPTZ,
    provenance TEXT NOT NULL DEFAULT 'REAL' CHECK (provenance IN ('REAL', 'DEMO', 'SIMULATED', 'UNVERIFIED')),
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_cases_tenant_status
    ON security_investigation_cases (tenant_key, status, updated_at DESC);

-- 2. Attack Surface Findings Registry
CREATE TABLE IF NOT EXISTS asm_surface_findings (
    finding_id TEXT PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    target_domain_or_ip TEXT NOT NULL,
    asset_criticality TEXT NOT NULL CHECK (asset_criticality IN ('CRITICAL_CII', 'HIGH', 'MEDIUM', 'LOW')),
    risk_tier TEXT NOT NULL CHECK (risk_tier IN ('EMERGENCY', 'HIGH', 'ELEVATED', 'LOW')),
    risk_score INT NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
    open_ports INT[] NOT NULL DEFAULT '{}',
    tls_cipher_suite TEXT NOT NULL,
    tls_valid_until TIMESTAMPTZ NOT NULL,
    exposure_types TEXT[] NOT NULL DEFAULT '{}',
    authorization_grant_id TEXT NOT NULL,
    assessment_digest_sha256 TEXT NOT NULL,
    provenance TEXT NOT NULL DEFAULT 'REAL' CHECK (provenance IN ('REAL', 'DEMO', 'SIMULATED', 'UNVERIFIED')),
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_asm_findings_tenant_risk
    ON asm_surface_findings (tenant_key, risk_tier, created_at DESC);

-- 3. AI Model Governance & Prompt Defense Ledger
CREATE TABLE IF NOT EXISTS ai_governance_audit_ledger (
    audit_id TEXT PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    decision_type TEXT NOT NULL CHECK (
        decision_type IN ('THREAT_TRIAGE_ASSIST', 'FORENSIC_SUMMARY', 'SIGMA_RULE_DRAFT', 'VULN_EXPLOIT_ASSESS')
    ),
    prompt_context_sha256 TEXT NOT NULL,
    output_sha256 TEXT NOT NULL,
    prompt_injection_detected BOOLEAN NOT NULL DEFAULT FALSE,
    sanitized_threat_patterns TEXT[] NOT NULL DEFAULT '{}',
    grounded_telemetry_ids TEXT[] NOT NULL DEFAULT '{}',
    confidence_score INT NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
    human_approved BOOLEAN NOT NULL DEFAULT FALSE,
    human_approver_uid TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_gov_audit_tenant_time
    ON ai_governance_audit_ledger (tenant_key, created_at DESC);

-- Enable RLS and Force RLS with explicit tenant isolation policies
ALTER TABLE security_investigation_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_investigation_cases FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_sec_cases_isolation ON security_investigation_cases;
CREATE POLICY p_sec_cases_isolation ON security_investigation_cases
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

ALTER TABLE asm_surface_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE asm_surface_findings FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_asm_findings_isolation ON asm_surface_findings;
CREATE POLICY p_asm_findings_isolation ON asm_surface_findings
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

ALTER TABLE ai_governance_audit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_governance_audit_ledger FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_ai_gov_ledger_isolation ON ai_governance_audit_ledger;
CREATE POLICY p_ai_gov_ledger_isolation ON ai_governance_audit_ledger
    FOR ALL
    USING (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
        OR tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

COMMIT;
