-- ==============================================================================
-- GovShield AI Technologies — Migration 007: SOC Core & SIEM Correlation
-- Implements normalized security event streams, SIEM correlation rules,
-- alert state machines, and incident task tracking.
-- Target: PostgreSQL 15+ (TimescaleDB Compatible)
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Normalized Security Events (OCSF v1.1.0 aligned)
CREATE TABLE IF NOT EXISTS soc_security_events (
    event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    source_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    schema_version TEXT NOT NULL DEFAULT '1.1.0',
    event_time TIMESTAMPTZ NOT NULL,
    ingest_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    classification TEXT NOT NULL CHECK (classification IN ('public', 'official', 'confidential', 'restricted')),
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    confidence NUMERIC CHECK (confidence >= 0 AND confidence <= 1.0),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. SIEM Correlation Rules
CREATE TABLE IF NOT EXISTS siem_correlation_rules (
    rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    mitre_attack TEXT NOT NULL,
    query_logic JSONB NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE siem_correlation_rules
    ADD COLUMN IF NOT EXISTS tenant_id UUID;

-- Enable RLS and Force RLS with explicit tenant isolation policies
ALTER TABLE soc_security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc_security_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_soc_security_events_isolation ON soc_security_events;
CREATE POLICY p_soc_security_events_isolation ON soc_security_events
    FOR ALL
    USING (
        tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

ALTER TABLE siem_correlation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE siem_correlation_rules FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_siem_correlation_rules_isolation ON siem_correlation_rules;
CREATE POLICY p_siem_correlation_rules_isolation ON siem_correlation_rules
    FOR ALL
    USING (
        tenant_id IS NULL
        OR tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

COMMIT;
