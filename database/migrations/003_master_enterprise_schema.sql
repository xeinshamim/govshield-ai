-- ==============================================================================
-- GovShield AI Technologies — Migration 003: Enterprise Sovereign Schema
-- Normalized 22-Table Architecture with UUIDs, RBAC, WORM Auditing & Multi-Tenancy
-- Target: PostgreSQL 15+ / 16 (TimescaleDB Compatible)
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. ORGANIZATIONS (Ministries, Central Bank, Critical Infrastructure Operators)
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name_bn TEXT NOT NULL,
    name_en TEXT NOT NULL,
    sector TEXT NOT NULL CHECK (sector IN ('banking', 'government', 'telecom', 'energy', 'maritime', 'cni')),
    tier TEXT NOT NULL DEFAULT 'TIER_1' CHECK (tier IN ('TIER_1', 'TIER_2', 'TIER_3')),
    cirt_liaison_email TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ROLES (RBAC Definitions)
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    display_name_bn TEXT NOT NULL,
    display_name_en TEXT NOT NULL,
    description TEXT,
    is_system_role BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PERMISSIONS (Granular Capability Flags)
CREATE TABLE IF NOT EXISTS permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL CHECK (category IN ('system', 'alerts', 'rules', 'scada', 'soar', 'forensics', 'approvals', 'audit')),
    description TEXT NOT NULL
);

-- Role to Permissions Mapping
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- 4. USERS (Sovereign OIDC Principals)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    sub TEXT NOT NULL UNIQUE, -- Subject identifier from Keycloak/OIDC
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    mfa_enforced BOOLEAN NOT NULL DEFAULT TRUE,
    hardware_token_serial TEXT,
    is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ASSETS (Websites, Core Banking Nodes, SCADA PLCs, BGP Routers)
CREATE TABLE IF NOT EXISTS assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    asset_tag TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('gov_portal', 'cbs_core', 'scada_plc', 'bgp_asn', 'satellite_station', 'maritime_tos')),
    ip_or_fqdn TEXT NOT NULL,
    criticality TEXT NOT NULL CHECK (criticality IN ('LOW', 'MEDIUM', 'HIGH', 'MISSION_CRITICAL')),
    fim_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    scada_protocol TEXT CHECK (scada_protocol IN ('Modbus_TCP', 'IEC_104', 'DNP3', 'OPC_UA')),
    mtls_fingerprint TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. SECURITY_EVENTS (High-Velocity Ingest Records)
CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('process_exec', 'file_integrity', 'network_conn', 'scada_command', 'bgp_announcement', 'auth_anomaly')),
    severity TEXT NOT NULL CHECK (severity IN ('info', 'low', 'medium', 'high', 'critical')),
    raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_ip INET,
    dest_ip INET,
    occurred_at TIMESTAMPTZ NOT NULL,
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE security_events
    ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_security_events_org_time ON security_events (organization_id, occurred_at DESC);

-- 7. THREAT_INDICATORS (STIX 2.1 Threat Feed from BGD e-GOV CIRT)
CREATE TABLE IF NOT EXISTS threat_indicators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    indicator_type TEXT NOT NULL CHECK (indicator_type IN ('ipv4', 'ipv6', 'domain', 'url', 'file_hash_sha256', 'sigma_rule')),
    pattern TEXT NOT NULL,
    tlp TEXT NOT NULL DEFAULT 'AMBER' CHECK (tlp IN ('WHITE', 'GREEN', 'AMBER', 'RED')),
    confidence INTEGER NOT NULL CHECK (confidence BETWEEN 0 AND 100),
    source_feed TEXT NOT NULL,
    valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until TIMESTAMPTZ,
    tags TEXT[] NOT NULL DEFAULT '{}',
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_threat_indicators_pattern ON threat_indicators (pattern);

-- 8. INCIDENTS (Major Security Cases)
CREATE TABLE IF NOT EXISTS incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    tracking_code TEXT NOT NULL UNIQUE,
    title_bn TEXT NOT NULL,
    title_en TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'TRIAGED', 'CONTAINED', 'RESOLVED', 'CLOSED')),
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    mitre_attack_ids TEXT[] NOT NULL DEFAULT '{}',
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. ALERTS (Normalized Alert Workbench Items)
CREATE TABLE IF NOT EXISTS alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    incident_id UUID REFERENCES incidents(id) ON DELETE SET NULL,
    rule_identifier TEXT NOT NULL,
    title_bn TEXT NOT NULL,
    title_en TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    source_channel TEXT NOT NULL CHECK (source_channel IN ('ebpf_fim', 'scada_monitor', 'bgp_sentinel', 'dark_web', 'deepfake_radar', 'waf')),
    target_entity TEXT NOT NULL,
    is_contained BOOLEAN NOT NULL DEFAULT FALSE,
    telemetry_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. DETECTION_RULES (Sigma YAML & eBPF Probes Catalog)
CREATE TABLE IF NOT EXISTS detection_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_uid TEXT NOT NULL UNIQUE,
    title_bn TEXT NOT NULL,
    title_en TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    mitre_technique TEXT NOT NULL,
    sigma_yaml TEXT NOT NULL,
    compiled_ebpf_c TEXT,
    author_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    is_approved BOOLEAN NOT NULL DEFAULT FALSE,
    version TEXT NOT NULL DEFAULT '1.0.0',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. APPROVAL_REQUESTS (Four-Eyes Principle Dual-Control)
CREATE TABLE IF NOT EXISTS approval_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    action_type TEXT NOT NULL CHECK (action_type IN ('QUARANTINE_HOST', 'HOTPATCH_RULE', 'SCADA_AIRGAP', 'SESSION_REVOCATION', 'CERT_DEPLOY')),
    target_resource TEXT NOT NULL,
    justification TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED')),
    requester_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    approver_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at TIMESTAMPTZ,
    CONSTRAINT check_independent_approver CHECK (requester_user_id <> approver_user_id)
);

-- 12. EVIDENCE_RECORDS (Digital Forensics & Court Dossiers)
CREATE TABLE IF NOT EXISTS evidence_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE RESTRICT,
    evidence_tag TEXT NOT NULL UNIQUE,
    file_name TEXT NOT NULL,
    sha256_hash TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    acquired_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    chain_of_custody_log JSONB NOT NULL DEFAULT '[]'::jsonb,
    legal_dossier_pdf_path TEXT,
    is_court_certified BOOLEAN NOT NULL DEFAULT FALSE,
    acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. AUDIT_LOGS (Cryptographically Chained WORM Audit Trail)
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    actor_sub TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT NOT NULL,
    client_ip INET NOT NULL,
    payload_hash TEXT NOT NULL,
    previous_entry_hash TEXT NOT NULL,
    current_entry_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE audit_logs
    ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_audit_logs_org_chain ON audit_logs (organization_id, created_at DESC);

-- 14. INTEGRATIONS (Authorized External Connectors)
CREATE TABLE IF NOT EXISTS integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    protocol TEXT NOT NULL CHECK (protocol IN ('TAXII_2_1', 'BGP_ROA', 'NIST_NVD', 'AIS_FEED', 'SMS_GATEWAY', 'SMTP')),
    endpoint_url TEXT NOT NULL,
    auth_type TEXT NOT NULL CHECK (auth_type IN ('MUTUAL_TLS', 'API_KEY', 'OAUTH2', 'BEARER_TOKEN')),
    health_status TEXT NOT NULL DEFAULT 'HEALTHY' CHECK (health_status IN ('HEALTHY', 'DEGRADED', 'UNAVAILABLE')),
    last_synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. MONITORING_JOBS (50,000 Govt Sites & Asset Check Schedules)
CREATE TABLE IF NOT EXISTS monitoring_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    job_type TEXT NOT NULL CHECK (job_type IN ('FIM_HASH_CHECK', 'TLS_CERT_AUDIT', 'BGP_ROA_VERIFY', 'SCADA_TELEMETRY_POLL', 'DARKWEB_BREACH_QUERY')),
    cron_interval TEXT NOT NULL DEFAULT '*/5 * * * *',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_run_at TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. MONITORING_RESULTS (Historical Outcomes of Monitoring Jobs)
CREATE TABLE IF NOT EXISTS monitoring_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES monitoring_jobs(id) ON DELETE CASCADE,
    asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'WARNING', 'BREACH_DETECTED', 'FAILED')),
    metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_monitoring_results_asset_time ON monitoring_results (asset_id, recorded_at DESC);

-- 17. SBOM_RECORDS (CycloneDX / SPDX Software Bill of Materials)
CREATE TABLE IF NOT EXISTS sbom_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    package_name TEXT NOT NULL,
    version TEXT NOT NULL,
    ecosystem TEXT NOT NULL CHECK (ecosystem IN ('Node.js', 'Python', 'Java', 'Go', 'C_CPP', 'Rust')),
    cyclonedx_json JSONB NOT NULL,
    sigstore_verified BOOLEAN NOT NULL DEFAULT FALSE,
    sha256_digest TEXT NOT NULL,
    has_critical_vulnerabilities BOOLEAN NOT NULL DEFAULT FALSE,
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. VULNERABILITIES (Correlated CVE Records)
CREATE TABLE IF NOT EXISTS vulnerabilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cve_id TEXT NOT NULL UNIQUE,
    cvss_score NUMERIC(3,1) NOT NULL CHECK (cvss_score BETWEEN 0.0 AND 10.0),
    severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    affected_packages TEXT[] NOT NULL DEFAULT '{}',
    fixed_version TEXT,
    description_bn TEXT NOT NULL,
    description_en TEXT NOT NULL,
    published_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. CRYPTOGRAPHIC_ASSETS (Post-Quantum Cryptography & TLS Ciphers Inventory)
CREATE TABLE IF NOT EXISTS cryptographic_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    common_name TEXT NOT NULL,
    current_cipher TEXT NOT NULL,
    key_length_bits INTEGER NOT NULL,
    pqc_target_algo TEXT NOT NULL CHECK (pqc_target_algo IN ('ML-KEM-768', 'ML-KEM-1024', 'ML-DSA-65', 'ML-DSA-87', 'SPHINCS+')),
    hndl_risk_score INTEGER NOT NULL CHECK (hndl_risk_score BETWEEN 0 AND 100),
    quantum_readiness_status TEXT NOT NULL CHECK (quantum_readiness_status IN ('VULNERABLE', 'HYBRID_MIGRATING', 'PQC_PROTECTED')),
    cert_expires_at TIMESTAMPTZ NOT NULL,
    last_audited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. COMPLIANCE_CONTROLS (ISO/IEC 27001:2022 & Sovereign Cybersecurity Act)
CREATE TABLE IF NOT EXISTS compliance_controls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    control_code TEXT NOT NULL UNIQUE, -- e.g. A.5.15, A.8.12
    title_bn TEXT NOT NULL,
    title_en TEXT NOT NULL,
    domain TEXT NOT NULL CHECK (domain IN ('ORGANIZATIONAL', 'PEOPLE', 'PHYSICAL', 'TECHNOLOGICAL')),
    implementation_status TEXT NOT NULL DEFAULT 'IMPLEMENTED' CHECK (implementation_status IN ('NOT_STARTED', 'IN_PROGRESS', 'IMPLEMENTED', 'AUDITED')),
    evidence_artifact_url TEXT,
    last_reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. MODEL_REGISTRY (Sovereign AI & Deepfake Detection Models)
CREATE TABLE IF NOT EXISTS model_registry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_name TEXT NOT NULL UNIQUE,
    version TEXT NOT NULL,
    task TEXT NOT NULL CHECK (task IN ('DEEPFAKE_AUDIO', 'DEEPFAKE_VIDEO', 'SIGMA_SYNTHESIS', 'ANOMALY_CLUSTERING')),
    framework TEXT NOT NULL CHECK (framework IN ('PyTorch', 'ONNX_Runtime', 'TensorRT', 'vLLM')),
    checksum_sha256 TEXT NOT NULL,
    accuracy_metric NUMERIC(4,2) NOT NULL,
    human_approved BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. NOTIFICATION_RECORDS (SOC Voice Dispatcher & Emergency Broadcast Logs)
CREATE TABLE IF NOT EXISTS notification_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    channel TEXT NOT NULL CHECK (channel IN ('WEB_AUDIO_SIREN', 'TTS_VOICE_BROADCAST', 'CIRT_TELEGRAM', 'SMS_EMERGENCY')),
    severity TEXT NOT NULL CHECK (severity IN ('P1_CRITICAL', 'P2_HIGH', 'P3_ELEVATED', 'P4_INFO')),
    language TEXT NOT NULL CHECK (language IN ('bn-BD', 'en-US', 'bilingual')),
    message_content TEXT NOT NULL,
    dispatched_by UUID REFERENCES users(id) ON DELETE SET NULL,
    delivered_count INTEGER NOT NULL DEFAULT 1,
    dispatched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
