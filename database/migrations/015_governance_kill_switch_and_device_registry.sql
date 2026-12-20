-- =============================================================================
-- Migration 015: AI Kill Switch, Dual-Control Critical Actions, Sovereign
-- Policy/Risk Registers (L1-L5), and Cross-Platform Client Device Registry
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–014 untouched.
-- Enforces:
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...)
--   - Separation-of-duties CHECK constraints on dual-control approvals
--   - Append-only WORM immutability triggers on audit tables (SQLSTATE 42501)
--   - Least-privilege grants to non-superuser NOBYPASSRLS role `govshield_runtime`
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Multi-level AI Kill Switch State Controls
CREATE TABLE IF NOT EXISTS soc.ai_kill_switch_controls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scope TEXT NOT NULL CHECK (scope IN ('GLOBAL', 'EXTERNAL_EGRESS', 'MODEL', 'FEATURE', 'AGENCY')),
    target TEXT NOT NULL,
    tenant_id UUID NULL,
    disabled BOOLEAN NOT NULL DEFAULT FALSE,
    reason TEXT NOT NULL CHECK (char_length(reason) >= 8),
    updated_by_uid TEXT NOT NULL,
    approval_id UUID NULL,
    break_glass_used BOOLEAN NOT NULL DEFAULT FALSE,
    retrospective_review_pending BOOLEAN NOT NULL DEFAULT FALSE,
    retrospective_reviewed_by_uid TEXT NULL,
    retrospective_reviewed_at TIMESTAMPTZ NULL,
    approved_alternative_model TEXT NULL,
    config_version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ai_kill_switch_scope_target UNIQUE (scope, target),
    CONSTRAINT chk_retro_reviewer_distinct CHECK (
        retrospective_reviewed_by_uid IS NULL OR retrospective_reviewed_by_uid <> updated_by_uid
    )
);

-- 2. Immutable AI Kill Switch Audit Ledger (SHA-256 Hash-Chained)
CREATE TABLE IF NOT EXISTS soc.ai_kill_switch_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    scope TEXT NOT NULL,
    target TEXT NOT NULL,
    tenant_id UUID NULL,
    action TEXT NOT NULL CHECK (action IN (
        'ACTIVATED', 'DEACTIVATED', 'BREAK_GLASS_ACTIVATED',
        'RETRO_REVIEW_COMPLETED', 'EXECUTION_BLOCKED', 'JOBS_CANCELLED'
    )),
    actor_uid TEXT NOT NULL,
    approval_id UUID NULL,
    reason TEXT NOT NULL,
    cancelled_jobs_count INTEGER NOT NULL DEFAULT 0 CHECK (cancelled_jobs_count >= 0),
    prev_hash TEXT NOT NULL,
    entry_hash TEXT NOT NULL UNIQUE
);

-- 3. Centralized Critical Action Dual-Control Proposals
CREATE TABLE IF NOT EXISTS soc.critical_action_proposals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action_type TEXT NOT NULL CHECK (action_type IN (
        'GLOBAL_AI_SHUTDOWN',
        'EXTERNAL_AI_EGRESS_SHUTDOWN',
        'GLOBAL_AI_REACTIVATION',
        'DETECTION_RULE_PUBLISH',
        'PRIVILEGED_POLICY_CHANGE'
    )),
    tenant_id UUID NULL,
    target_resource TEXT NOT NULL,
    scope TEXT NOT NULL,
    config_version BIGINT NOT NULL,
    payload_json JSONB NOT NULL,
    binding_sha256 TEXT NOT NULL CHECK (char_length(binding_sha256) = 64),
    justification TEXT NOT NULL CHECK (char_length(justification) >= 10),
    status TEXT NOT NULL CHECK (status IN (
        'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'EXECUTED', 'EXPIRED', 'INVALIDATED'
    )),
    requester_uid TEXT NOT NULL,
    requester_step_up_verified BOOLEAN NOT NULL DEFAULT TRUE,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    approver_uid TEXT NULL,
    approver_step_up_verified BOOLEAN NULL,
    decided_at TIMESTAMPTZ NULL,
    decision_notes TEXT NULL,
    executed_by_uid TEXT NULL,
    executed_at TIMESTAMPTZ NULL,
    CONSTRAINT chk_critical_action_sod CHECK (
        approver_uid IS NULL OR approver_uid <> requester_uid
    )
);

CREATE INDEX IF NOT EXISTS idx_critical_action_proposals_status_exp
    ON soc.critical_action_proposals (status, expires_at);

-- 4. Sovereign Policy Register (Master Spec §17.1)
CREATE TABLE IF NOT EXISTS soc.governance_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    policy_code TEXT NOT NULL UNIQUE,
    policy_name TEXT NOT NULL,
    purpose TEXT NOT NULL,
    scope TEXT NOT NULL,
    policy_owner TEXT NOT NULL,
    approving_authority TEXT NOT NULL,
    version TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'UNDER_REVIEW', 'DRAFT')),
    effective_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    review_date TIMESTAMPTZ NOT NULL,
    enforcement_mechanism TEXT NOT NULL,
    related_standards TEXT[] NOT NULL DEFAULT '{}',
    updated_by_uid TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Agency-Scoped Cybersecurity Risk Register (Master Spec §4.6, L1–L5)
CREATE TABLE IF NOT EXISTS soc.governance_risk_register (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    affected_system TEXT NOT NULL,
    classification TEXT NOT NULL CHECK (classification IN (
        'L1_PUBLIC', 'L2_INTERNAL', 'L3_CONFIDENTIAL', 'L4_RESTRICTED', 'L5_HIGHLY_RESTRICTED'
    )),
    likelihood SMALLINT NOT NULL CHECK (likelihood BETWEEN 1 AND 5),
    impact SMALLINT NOT NULL CHECK (impact BETWEEN 1 AND 5),
    residual_likelihood SMALLINT NOT NULL CHECK (residual_likelihood BETWEEN 1 AND 5),
    residual_impact SMALLINT NOT NULL CHECK (residual_impact BETWEEN 1 AND 5),
    existing_controls TEXT NOT NULL,
    treatment_plan TEXT NOT NULL,
    owner_uid TEXT NOT NULL,
    target_date TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('OPEN', 'MITIGATING', 'ACCEPTED', 'CLOSED')),
    accepted_by_uid TEXT NULL,
    accepted_at TIMESTAMPTZ NULL,
    acceptance_justification TEXT NULL,
    created_by_uid TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_governance_risk_register_tenant_status
    ON soc.governance_risk_register (tenant_id, status);

-- 6. Cross-Platform Registered Client Devices (Web, PWA, Windows, macOS, Linux, Android, iOS, Tablet)
CREATE TABLE IF NOT EXISTS soc.registered_client_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    uid TEXT NOT NULL,
    device_name TEXT NOT NULL,
    platform TEXT NOT NULL CHECK (platform IN (
        'WEB', 'PWA', 'WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS', 'TABLET'
    )),
    os_version TEXT NOT NULL,
    app_version TEXT NOT NULL,
    oidc_client_id TEXT NOT NULL,
    trust_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (trust_status IN ('ACTIVE', 'REVOKED')),
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ NULL,
    revoked_by_uid TEXT NULL,
    revoke_reason TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_registered_client_devices_tenant_uid
    ON soc.registered_client_devices (tenant_id, uid, trust_status);

-- 7. Enforce FORCE ROW LEVEL SECURITY with explicit USING & WITH CHECK predicates
ALTER TABLE soc.governance_risk_register ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.governance_risk_register FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_governance_risk_register_tenant_isolation ON soc.governance_risk_register;
CREATE POLICY p_governance_risk_register_tenant_isolation ON soc.governance_risk_register
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR tenant_id = soc.govshield_active_tenant_uuid()
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR tenant_id = soc.govshield_active_tenant_uuid()
    );

ALTER TABLE soc.registered_client_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.registered_client_devices FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_registered_client_devices_tenant_isolation ON soc.registered_client_devices;
CREATE POLICY p_registered_client_devices_tenant_isolation ON soc.registered_client_devices
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR tenant_id = soc.govshield_active_tenant_uuid()
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR tenant_id = soc.govshield_active_tenant_uuid()
    );

-- 8. Attach append-only WORM immutability trigger on soc.ai_kill_switch_audit
DROP TRIGGER IF EXISTS trg_immutable_ai_kill_switch_audit ON soc.ai_kill_switch_audit;
CREATE TRIGGER trg_immutable_ai_kill_switch_audit
    BEFORE UPDATE OR DELETE ON soc.ai_kill_switch_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 9. Least-privilege runtime role grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT SELECT, INSERT, UPDATE ON soc.ai_kill_switch_controls TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.ai_kill_switch_audit TO govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.ai_kill_switch_audit FROM govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.critical_action_proposals TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.governance_policies TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.governance_risk_register TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.registered_client_devices TO govshield_runtime;
    END IF;
END $$;

COMMIT;
