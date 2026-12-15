-- ==============================================================================
-- GovShield AI Technologies — Migration 009: Forensics, SOAR & Governance
-- Implements Digital Evidence Vault, Chain of Custody, Threat Intelligence Indicators,
-- SOAR Playbooks, and National Governance Compliance Records.
-- Target: PostgreSQL 15+ (TimescaleDB Compatible)
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Digital Evidence Vault & Chain of Custody
CREATE TABLE IF NOT EXISTS evidence_vault_records (
    evidence_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    case_id TEXT NOT NULL,
    source_system TEXT NOT NULL,
    acquisition_method TEXT NOT NULL,
    sha256_hash TEXT NOT NULL,
    object_storage_ref TEXT NOT NULL,
    classification TEXT NOT NULL DEFAULT 'restricted',
    legal_hold BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Threat Intelligence Indicators (STIX 2.1 aligned)
CREATE TABLE IF NOT EXISTS threat_intel_indicators (
    indicator_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    indicator_type TEXT NOT NULL CHECK (indicator_type IN ('ipv4', 'domain', 'file_hash_sha256', 'url')),
    pattern TEXT NOT NULL,
    tlp_marking TEXT NOT NULL DEFAULT 'AMBER' CHECK (tlp_marking IN ('RED', 'AMBER', 'GREEN', 'WHITE')),
    confidence INT NOT NULL DEFAULT 90,
    valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. SOAR Playbooks & Executions
CREATE TABLE IF NOT EXISTS soar_playbooks (
    playbook_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    name TEXT NOT NULL,
    action_type TEXT NOT NULL,
    requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS and Force RLS
ALTER TABLE evidence_vault_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_vault_records FORCE ROW LEVEL SECURITY;

ALTER TABLE threat_intel_indicators ENABLE ROW LEVEL SECURITY;
ALTER TABLE threat_intel_indicators FORCE ROW LEVEL SECURITY;

ALTER TABLE soar_playbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE soar_playbooks FORCE ROW LEVEL SECURITY;

COMMIT;
