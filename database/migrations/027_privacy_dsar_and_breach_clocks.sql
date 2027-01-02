-- =============================================================================
-- Migration 027: DPO Privacy, DSAR, Cross-Border TIA & Breach Notification Clocks
-- (Module M3 — GOVSHIELD-DOC-166, DOC-201, DOC-202, DOC-203, DOC-204, DOC-205)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–026 untouched.
-- Implements:
--   - `soc.gov_dsar_requests` (pseudonymous requester_ref, SLA tracking)
--   - `soc.gov_transfer_impact_assessments` (shared DOC-166 / DOC-203 TIA)
--   - `soc.gov_breach_notifications` (regulatory clock tracking, legal-hold safe)
--   - `soc.gov_disposal_approvals` (dual-control + calls soc.assert_no_active_legal_hold)
--   - `soc.gov_privacy_audit` (append-only SHA-256 WORM hash-chained audit trail)
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Data Subject Access / Rights Requests (pseudonymous reference only)
CREATE TABLE IF NOT EXISTS soc.gov_dsar_requests (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    dsar_ref TEXT NOT NULL CHECK (dsar_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    requester_ref TEXT NOT NULL CHECK (char_length(requester_ref) BETWEEN 4 AND 128),
    request_type TEXT NOT NULL CHECK (
        request_type IN ('ACCESS', 'RECTIFICATION', 'ERASURE', 'RESTRICTION', 'PORTABILITY', 'OBJECTION')
    ),
    status TEXT NOT NULL DEFAULT 'RECEIVED' CHECK (
        status IN ('RECEIVED', 'VERIFYING', 'IN_PROGRESS', 'FULFILLED', 'REJECTED_EXEMPT', 'BLOCKED_LEGAL_HOLD')
    ),
    due_at TIMESTAMPTZ NULL,
    legal_basis_note TEXT NOT NULL CHECK (char_length(legal_basis_note) >= 6),
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, dsar_ref)
);

CREATE INDEX IF NOT EXISTS idx_gov_dsar_status
    ON soc.gov_dsar_requests (tenant_key, status, recorded_at DESC);

-- 2. Shared Cross-Border Transfer Impact Assessments (DOC-166 & DOC-203)
CREATE TABLE IF NOT EXISTS soc.gov_transfer_impact_assessments (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    tia_ref TEXT NOT NULL CHECK (tia_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    source_jurisdiction TEXT NOT NULL CHECK (char_length(source_jurisdiction) BETWEEN 2 AND 80),
    destination_jurisdiction TEXT NOT NULL CHECK (char_length(destination_jurisdiction) BETWEEN 2 AND 80),
    data_classification TEXT NOT NULL CHECK (
        data_classification IN ('PUBLIC', 'RESTRICTED', 'CONFIDENTIAL', 'SECRET', 'TOP_SECRET')
    ),
    safeguard_summary TEXT NOT NULL CHECK (char_length(safeguard_summary) >= 12),
    decision TEXT NOT NULL DEFAULT 'PROPOSED' CHECK (
        decision IN ('PROPOSED', 'APPROVED', 'CONDITIONALLY_APPROVED', 'PROHIBITED')
    ),
    submitted_by_sub TEXT NOT NULL CHECK (char_length(submitted_by_sub) BETWEEN 2 AND 128),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    approved_by_sub TEXT NULL CHECK (approved_by_sub IS NULL OR char_length(approved_by_sub) BETWEEN 2 AND 128),
    approved_at TIMESTAMPTZ NULL,
    CONSTRAINT chk_tia_four_eyes CHECK (
        approved_by_sub IS NULL OR approved_by_sub <> submitted_by_sub
    ),
    UNIQUE (tenant_key, tia_ref)
);

-- 3. Breach Notification Clock Tracking (DOC-204)
CREATE TABLE IF NOT EXISTS soc.gov_breach_notifications (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    notice_ref TEXT NOT NULL CHECK (notice_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    incident_id TEXT NULL CHECK (incident_id IS NULL OR char_length(incident_id) BETWEEN 4 AND 128),
    authority_target TEXT NOT NULL CHECK (char_length(authority_target) BETWEEN 2 AND 160),
    summary TEXT NOT NULL CHECK (char_length(summary) >= 12),
    status TEXT NOT NULL DEFAULT 'ASSESSING' CHECK (
        status IN ('ASSESSING', 'READY_TO_NOTIFY', 'NOTIFIED', 'NOT_REQUIRED')
    ),
    deadline_hours INTEGER NOT NULL DEFAULT 72 CHECK (deadline_hours BETWEEN 1 AND 720),
    deadline_note TEXT NOT NULL DEFAULT 'TBC — confirm statutory clock with qualified legal counsel.',
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notified_at TIMESTAMPTZ NULL,
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    UNIQUE (tenant_key, notice_ref)
);

-- 4. Secure Disposal Approvals (blocked by active legal hold via Migration 024)
CREATE TABLE IF NOT EXISTS soc.gov_disposal_approvals (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    resource_type TEXT NOT NULL CHECK (
        resource_type IN ('FORENSIC_CASE', 'EVIDENCE_ITEM', 'AUDIT_LOG_WINDOW', 'INCIDENT')
    ),
    resource_id TEXT NOT NULL CHECK (resource_id ~ '^[a-zA-Z0-9._:/-]{2,160}$'),
    retention_rule_ref TEXT NOT NULL CHECK (char_length(retention_rule_ref) BETWEEN 4 AND 128),
    status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('APPROVED', 'BLOCKED_LEGAL_HOLD', 'EXECUTED')),
    requested_by_sub TEXT NOT NULL CHECK (char_length(requested_by_sub) BETWEEN 2 AND 128),
    approved_by_sub TEXT NOT NULL CHECK (char_length(approved_by_sub) BETWEEN 2 AND 128),
    approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_disposal_four_eyes CHECK (approved_by_sub <> requested_by_sub)
);

-- 5. Append-Only WORM Privacy Audit Trail
CREATE TABLE IF NOT EXISTS soc.gov_privacy_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'DSAR_RECEIVED',
            'TIA_SUBMITTED',
            'TIA_APPROVED',
            'BREACH_CLOCK_STARTED',
            'DISPOSAL_APPROVED',
            'DISPOSAL_BLOCKED_LEGAL_HOLD'
        )
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_gov_privacy_audit_occurred
    ON soc.gov_privacy_audit (tenant_key, occurred_at DESC);

-- 6. FORCE ROW LEVEL SECURITY
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'gov_dsar_requests',
        'gov_transfer_impact_assessments',
        'gov_breach_notifications',
        'gov_disposal_approvals'
    ]
    LOOP
        EXECUTE format('ALTER TABLE soc.%I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('ALTER TABLE soc.%I FORCE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS p_%s_isolation ON soc.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE POLICY p_%s_isolation ON soc.%I FOR ALL '
            'USING ('
            '  current_setting(''app.current_role'', true) = ''platform_superadmin'' '
            '  OR current_setting(''app.is_cirt_command'', true) = ''true'' '
            '  OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid()) '
            '  OR tenant_key = NULLIF(current_setting(''app.current_tenant_key'', true), '''') '
            ') '
            'WITH CHECK ('
            '  current_setting(''app.current_role'', true) = ''platform_superadmin'' '
            '  OR current_setting(''app.is_cirt_command'', true) = ''true'' '
            '  OR (tenant_id IS NOT NULL AND tenant_id = soc.govshield_active_tenant_uuid()) '
            '  OR tenant_key = NULLIF(current_setting(''app.current_tenant_key'', true), '''') '
            ');',
            tbl, tbl
        );
    END LOOP;
END $$;

ALTER TABLE soc.gov_privacy_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.gov_privacy_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_gov_privacy_audit_isolation ON soc.gov_privacy_audit;
CREATE POLICY p_gov_privacy_audit_isolation ON soc.gov_privacy_audit
    FOR ALL
    USING (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    )
    WITH CHECK (
        current_setting('app.current_role', true) = 'platform_superadmin'
        OR current_setting('app.is_cirt_command', true) = 'true'
        OR tenant_key = NULLIF(current_setting('app.current_tenant_key', true), '')
    );

-- 7. Trigger enforcing active legal-hold block on disposal approvals
CREATE OR REPLACE FUNCTION soc.enforce_disposal_legal_hold_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM soc.assert_no_active_legal_hold(NEW.tenant_key, NEW.resource_type, NEW.resource_id);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_disposal_legal_hold_guard ON soc.gov_disposal_approvals;
CREATE TRIGGER trg_disposal_legal_hold_guard
    BEFORE INSERT OR UPDATE ON soc.gov_disposal_approvals
    FOR EACH ROW EXECUTE FUNCTION soc.enforce_disposal_legal_hold_guard();

-- 8. Append-Only WORM Trigger
DROP TRIGGER IF EXISTS trg_immutable_gov_privacy_audit ON soc.gov_privacy_audit;
CREATE TRIGGER trg_immutable_gov_privacy_audit
    BEFORE UPDATE OR DELETE ON soc.gov_privacy_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 9. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_dsar_requests TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_transfer_impact_assessments TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.gov_breach_notifications TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.gov_disposal_approvals TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.gov_privacy_audit TO govshield_runtime;
        REVOKE DELETE ON soc.gov_dsar_requests, soc.gov_transfer_impact_assessments,
            soc.gov_breach_notifications, soc.gov_disposal_approvals FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.gov_privacy_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
