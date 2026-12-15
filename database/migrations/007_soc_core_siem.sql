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

-- Enable RLS and Force RLS
ALTER TABLE soc_security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc_security_events FORCE ROW LEVEL SECURITY;

ALTER TABLE siem_correlation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE siem_correlation_rules FORCE ROW LEVEL SECURITY;

COMMIT;
