-- =============================================================================
-- Migration 017: Enterprise IP Licensing, Model Cards, Shadow/Canary Rollouts,
--                Hash-Chained AI Inference Audit & Tenant AI FinOps Metering
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–016 untouched.
-- Enforces PostgreSQL Row-Level Security (RLS) + FORCE ROW LEVEL SECURITY on
-- every tenant-scoped table, and immutability on ai_inference_audit_events.
-- NOTE: ai_inference_audit_events stores ONLY digests & structured metadata —
--       never raw prompts, raw telemetry payloads, or unredacted PII.
-- =============================================================================

BEGIN;

-- 1. Commercial / Sovereign Offline Licenses Registry (GS2 Ed25519 + legacy GS1)
CREATE TABLE IF NOT EXISTS licenses (
    license_id TEXT PRIMARY KEY CHECK (license_id ~ '^[A-Za-z0-9._-]{6,128}$'),
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    product_id TEXT NOT NULL,
    license_version TEXT NOT NULL,
    token_format TEXT NOT NULL CHECK (token_format IN ('GS1', 'GS2')),
    signing_key_id TEXT NOT NULL DEFAULT '',
    organization TEXT NOT NULL,
    tier TEXT NOT NULL CHECK (tier IN ('pilot_poc', 'enterprise_connected', 'sovereign_airgapped')),
    region TEXT NOT NULL CHECK (region IN ('bd_primary', 'south_asia', 'gcc')),
    deployment_profile TEXT NOT NULL CHECK (deployment_profile IN ('connected', 'airgapped')),
    permitted_modules TEXT[] NOT NULL DEFAULT '{}',
    max_endpoints INT NOT NULL CHECK (max_endpoints >= 1 AND max_endpoints <= 1000000),
    hardware_mode TEXT NOT NULL DEFAULT 'none' CHECK (hardware_mode IN ('none', 'optional', 'strict', 'tpm2_ek_pub')),
    hardware_fingerprint_sha256 TEXT,
    revocation_epoch INT NOT NULL DEFAULT 0 CHECK (revocation_epoch >= 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked', 'superseded')),
    issued_at TIMESTAMPTZ NOT NULL,
    not_before TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (expires_at > issued_at)
);

CREATE INDEX IF NOT EXISTS idx_licenses_tenant_status
    ON licenses (tenant_key, status, expires_at DESC);

-- 2. License & Signing-Key Revocations
CREATE TABLE IF NOT EXISTS license_revocations (
    revocation_id TEXT PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    target_type TEXT NOT NULL CHECK (target_type IN ('license_id', 'signing_key_id')),
    target_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    revoked_by TEXT NOT NULL,
    revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_license_revocations_lookup
    ON license_revocations (target_type, target_id);

-- 3. AI Model Cards (Lifecycle Governance)
CREATE TABLE IF NOT EXISTS model_cards (
    card_id TEXT PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    model_id TEXT NOT NULL,
    model_version TEXT NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('ollama', 'vllm', 'deterministic', 'gemini')),
    safety_classification TEXT NOT NULL CHECK (safety_classification IN ('advisory_only', 'restricted_draft_only')),
    approval_status TEXT NOT NULL CHECK (approval_status IN ('draft', 'pending_review', 'approved', 'deprecated', 'revoked')),
    manifest_sha256 TEXT,
    card_payload JSONB NOT NULL,
    owner TEXT NOT NULL,
    approved_by TEXT,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, model_id, model_version)
);

CREATE INDEX IF NOT EXISTS idx_model_cards_tenant_status
    ON model_cards (tenant_key, approval_status, created_at DESC);

-- 4. AI Model Shadow & Canary Rollout State
CREATE TABLE IF NOT EXISTS model_rollouts (
    rollout_id TEXT PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    model_id TEXT NOT NULL,
    candidate_version TEXT NOT NULL,
    baseline_version TEXT NOT NULL,
    stage TEXT NOT NULL CHECK (stage IN ('shadow', 'canary_5', 'canary_25', 'canary_100', 'rolled_back')),
    canary_percentage INT NOT NULL CHECK (canary_percentage IN (0, 5, 25, 100)),
    shadow_isolated BOOLEAN NOT NULL DEFAULT TRUE,
    fallback_engine TEXT NOT NULL DEFAULT 'sigma_deterministic_only',
    rollback_reason TEXT,
    approved_by TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_model_rollouts_tenant_stage
    ON model_rollouts (tenant_key, stage, updated_at DESC);

-- 5. Append-Only Hash-Chained AI Inference Audit Events (RFC 6962 Merkle-Compatible)
CREATE TABLE IF NOT EXISTS ai_inference_audit_events (
    seq_id BIGSERIAL PRIMARY KEY,
    event_id TEXT NOT NULL UNIQUE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    actor_sub TEXT NOT NULL,
    model_id TEXT NOT NULL,
    model_version TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    policy_version TEXT NOT NULL,
    inference_mode TEXT NOT NULL,
    rollout_stage TEXT NOT NULL DEFAULT 'primary' CHECK (
        rollout_stage IN ('primary', 'shadow', 'canary_5', 'canary_25', 'canary_100', 'rollback')
    ),
    input_sha256 TEXT NOT NULL CHECK (input_sha256 ~ '^[0-9a-f]{64}$'),
    output_sha256 TEXT NOT NULL CHECK (output_sha256 ~ '^[0-9a-f]{64}$'),
    injection_detected BOOLEAN NOT NULL DEFAULT FALSE,
    redacted_entities_count INT NOT NULL DEFAULT 0 CHECK (redacted_entities_count >= 0),
    fallback_used BOOLEAN NOT NULL DEFAULT FALSE,
    cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
    linked_governance_audit_id TEXT REFERENCES ai_governance_audit_ledger(audit_id) ON DELETE RESTRICT,
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL CHECK (entry_hash ~ '^[0-9a-f]{64}$'),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_inf_audit_tenant_seq
    ON ai_inference_audit_events (tenant_key, seq_id DESC);

CREATE OR REPLACE FUNCTION govshield_prevent_ai_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'ai_inference_audit_events is append-only; UPDATE and DELETE are prohibited';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ai_inference_audit_immutable ON ai_inference_audit_events;
CREATE TRIGGER trg_ai_inference_audit_immutable
    BEFORE UPDATE OR DELETE ON ai_inference_audit_events
    FOR EACH ROW EXECUTE FUNCTION govshield_prevent_ai_audit_mutation();

-- 6. Tenant AI FinOps Metering (Idempotent, separates measured vs estimated cost)
CREATE TABLE IF NOT EXISTS ai_usage_metering (
    metering_id BIGSERIAL PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    idempotency_key TEXT NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 160),
    model_id TEXT NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('ollama', 'vllm', 'deterministic', 'gemini')),
    feature TEXT NOT NULL,
    input_tokens INT NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
    output_tokens INT NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
    gpu_seconds NUMERIC(12, 4) NOT NULL DEFAULT 0 CHECK (gpu_seconds >= 0),
    latency_ms NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (latency_ms >= 0),
    cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
    fallback_used BOOLEAN NOT NULL DEFAULT FALSE,
    cost_basis TEXT NOT NULL CHECK (cost_basis IN ('measured', 'estimated', 'zero_local_rule')),
    measured_cost_usd NUMERIC(14, 6) CHECK (measured_cost_usd IS NULL OR measured_cost_usd >= 0),
    estimated_cost_usd NUMERIC(14, 6) CHECK (estimated_cost_usd IS NULL OR estimated_cost_usd >= 0),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_metering_tenant_time
    ON ai_usage_metering (tenant_key, recorded_at DESC);

-- 7. Enforce RLS + FORCE ROW LEVEL SECURITY across every new table
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'licenses',
        'license_revocations',
        'model_cards',
        'model_rollouts',
        'ai_inference_audit_events',
        'ai_usage_metering'
    ]
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS p_%I_tenant_isolation ON %I', tbl, tbl);
        EXECUTE format(
            'CREATE POLICY p_%I_tenant_isolation ON %I FOR ALL ' ||
            'USING (tenant_key = NULLIF(current_setting(''app.current_tenant_key'', true), '''') ' ||
            'OR tenant_id = govshield_active_tenant_uuid() ' ||
            'OR current_setting(''app.is_cirt_command'', true) = ''true'') ' ||
            'WITH CHECK (tenant_key = NULLIF(current_setting(''app.current_tenant_key'', true), '''') ' ||
            'OR tenant_id = govshield_active_tenant_uuid() ' ||
            'OR current_setting(''app.is_cirt_command'', true) = ''true'')',
            tbl, tbl
        );
    END LOOP;
END $$;

COMMIT;
