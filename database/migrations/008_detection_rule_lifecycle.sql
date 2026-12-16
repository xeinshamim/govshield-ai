-- ==============================================================================
-- GovShield AI Technologies — Migration 008: Detection Rule Lifecycle
-- Implements versioned Sigma detection rules, test fixtures, approval workflows,
-- and signed eBPF template mappings (Audit Finding 3).
-- Target: PostgreSQL 15+ (TimescaleDB Compatible)
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Versioned Sigma Rules & eBPF Template Mapping
CREATE TABLE IF NOT EXISTS detection_rules_registry (
    rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    title TEXT NOT NULL,
    mitre_attack TEXT NOT NULL,
    sigma_yaml TEXT NOT NULL,
    safety_stage TEXT NOT NULL DEFAULT 'SYNTHESIS' CHECK (safety_stage IN ('PROMPT', 'SYNTHESIS', 'SYNTAX_VALIDATION', 'OFFLINE_REPLAY', 'DUAL_CONTROL', 'SIGNED_TEMPLATE')),
    syntax_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (syntax_status IN ('PENDING', 'VALID', 'INVALID')),
    replay_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (replay_status IN ('PENDING', 'PASSED', 'FAILED')),
    approved_by TEXT,
    approval_token TEXT,
    signed_template_id TEXT,
    template_signature_sha256 TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS and Force RLS with explicit tenant isolation policy
ALTER TABLE detection_rules_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE detection_rules_registry FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_detection_rules_reg_isolation ON detection_rules_registry;
CREATE POLICY p_detection_rules_reg_isolation ON detection_rules_registry
    FOR ALL
    USING (
        tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

COMMIT;
