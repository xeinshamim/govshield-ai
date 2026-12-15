-- GovShield AI Technologies — Migration 002: Persistent Dual-Control Human Approvals with Row-Level Security
-- Strictly forward-only migration compatible with n and n-1 Control Plane API versions.

BEGIN;

CREATE TABLE IF NOT EXISTS human_approvals (
    approval_id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    category TEXT NOT NULL CHECK (
        category IN ('production_deploy', 'privileged_operation', 'incident_response')
    ),
    action_name TEXT NOT NULL,
    target_resource TEXT NOT NULL,
    justification TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'approved', 'rejected', 'expired')
    ),
    requested_by_sub TEXT NOT NULL,
    requested_by_role TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    decided_by_sub TEXT,
    decided_by_role TEXT,
    decision_note TEXT,
    decided_at TIMESTAMPTZ,
    executed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_human_approvals_tenant_status_expires
    ON human_approvals (tenant_id, status, expires_at DESC);

ALTER TABLE human_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE human_approvals FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_human_approvals ON human_approvals;
CREATE POLICY tenant_isolation_human_approvals ON human_approvals
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

COMMIT;
