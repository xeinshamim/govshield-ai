-- ==============================================================================
-- GovShield AI Technologies — Phase 4 Real PostgreSQL 16 + TimescaleDB RLS Suite
-- Verifies strict multi-tenant Row-Level Security (RLS) enforcement under a real
-- non-superuser, NOBYPASSRLS role (`govshield_app`) across:
--   1. Role privilege & RLS catalog invariants (NOSUPERUSER, NOBYPASSRLS, FORCE RLS)
--   2. Fail-closed empty tenant context (0 rows visible)
--   3. Fail-closed SQL injection / malformed UUID GUC context (0 rows visible)
--   4. Tenant A SELECT isolation (sees Alpha only, 0 Beta rows)
--   5. Cross-tenant INSERT rejection via WITH CHECK (SQLSTATE 42501)
--   6. Cross-tenant UPDATE & DELETE isolation (0 rows affected)
--   7. Same-tenant INSERT/UPDATE normal operation
--   8. Tenant B SELECT isolation & integrity verification (untampered Beta rows)
--   9. WORM audit ledger chain integrity (`verify_audit_worm_chain()`)
--
-- Wrapped in BEGIN ... ROLLBACK so execution is repeatable and leaves zero test rows.
-- ==============================================================================

\set ON_ERROR_STOP on

BEGIN;

-- 1. Verify least-privilege application role exists and CANNOT bypass RLS
DO $$
DECLARE
    v_super BOOLEAN;
    v_bypass BOOLEAN;
    v_unprotected_count INT;
BEGIN
    SELECT rolsuper, rolbypassrls
      INTO v_super, v_bypass
      FROM pg_roles
     WHERE rolname = 'govshield_app';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL: Role govshield_app does not exist (run migrations 001..013 first).';
    END IF;
    IF v_super THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL: govshield_app MUST NOT be a PostgreSQL superuser.';
    END IF;
    IF v_bypass THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL: govshield_app MUST have NOBYPASSRLS.';
    END IF;

    -- Confirm Migration 010/013 critical tenant tables have BOTH RLS and FORCE RLS enabled
    SELECT count(*)
      INTO v_unprotected_count
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname IN (
           'soc_telemetry_connectors',
           'soc_security_incidents',
           'soc_alert_triage_events',
           'detection_rule_test_runs',
           'forensic_case_timelines',
           'forensic_export_dossiers',
           'governance_compliance_attestations'
       )
       AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity);

    IF v_unprotected_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL: % critical tenant tables lack ENABLE+FORCE ROW LEVEL SECURITY.', v_unprotected_count;
    END IF;

    -- Confirm Migration 014/016 runtime role (govshield_runtime) and soc.domain_state_snapshots FORCE RLS (DEF-012)
    SELECT rolsuper, rolbypassrls
      INTO v_super, v_bypass
      FROM pg_roles
     WHERE rolname = 'govshield_runtime';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL: Role govshield_runtime does not exist (run migrations 014..016 first).';
    END IF;
    IF v_super OR v_bypass THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL: govshield_runtime MUST be NOSUPERUSER and NOBYPASSRLS.';
    END IF;

    SELECT count(*)
      INTO v_unprotected_count
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'soc'
       AND c.relname IN (
           'ai_kill_switch_controls',
           'critical_action_proposals',
           'governance_policies',
           'governance_risk_register',
           'registered_client_devices',
           'domain_state_snapshots'
       )
       AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity);

    IF v_unprotected_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL: % critical soc.* tables lack ENABLE+FORCE ROW LEVEL SECURITY.', v_unprotected_count;
    END IF;
END $$;

-- 2. Seed two isolated tenants and tenant-scoped rows (as migration owner before switching role)
INSERT INTO tenants (id, slug, name, sector, deployment_profile)
VALUES
    ('11111111-1111-4111-8111-1111111111a1'::uuid, 'rls-test-alpha', 'RLS Test Alpha Agency', 'government', 'connected'),
    ('22222222-2222-4222-8222-2222222222b2'::uuid, 'rls-test-beta',  'RLS Test Beta Bank',    'banking',    'connected')
ON CONFLICT (id) DO NOTHING;

-- Temporarily enable command context only for test fixture seeding
SELECT set_config('app.is_cirt_command', 'true', true);

INSERT INTO soc_security_incidents (
    incident_id, tenant_id, tenant_key, title_en, title_bn, severity, priority, status, analyst_notes, created_by
) VALUES
    ('INC-RLS-ALPHA-001', '11111111-1111-4111-8111-1111111111a1'::uuid, 'rls-test-alpha',
     'Alpha Agency Ransomware Alert', 'আলফা সংস্থা র‍্যানসমওয়্যার সতর্কতা', 'CRITICAL', 'P1', 'TRIAGING', 'alpha-original', 'rls-seeder'),
    ('INC-RLS-BETA-001',  '22222222-2222-4222-8222-2222222222b2'::uuid, 'rls-test-beta',
     'Beta Bank SWIFT Anomaly', 'বিটা ব্যাংক সুইফট অসঙ্গতি', 'HIGH', 'P2', 'NEW', 'beta-original', 'rls-seeder');

INSERT INTO soc_alert_triage_events (
    tenant_key, alert_id, from_status, to_status, actor_uid, triage_notes, correlation_id
) VALUES
    ('rls-test-alpha', 'ALERT-RLS-ALPHA-001', 'NEW', 'TRIAGING', 'analyst-alpha', 'alpha triage', 'corr-alpha-1'),
    ('rls-test-beta',  'ALERT-RLS-BETA-001',  'NEW', 'TRIAGING', 'analyst-beta',  'beta triage',  'corr-beta-1');

-- Seed Migration 016 soc.domain_state_snapshots fixtures under platform_superadmin context
SELECT set_config('app.current_role', 'platform_superadmin', true);
INSERT INTO soc.domain_state_snapshots (
    domain_name, tenant_key, tenant_id, state_version, payload_json, payload_sha256, updated_by_uid
) VALUES
    ('soc_siem', 'rls-test-alpha', '11111111-1111-4111-8111-1111111111a1'::uuid, 1,
     '{"tenant":"alpha","marker":"alpha-snapshot-original"}'::jsonb, repeat('a', 64), 'rls-seeder'),
    ('soc_siem', 'rls-test-beta',  '22222222-2222-4222-8222-2222222222b2'::uuid, 1,
     '{"tenant":"beta","marker":"beta-snapshot-original"}'::jsonb,  repeat('b', 64), 'rls-seeder');
SELECT set_config('app.current_role', '', true);

-- Clear command override and switch to real NOBYPASSRLS application role
SELECT set_config('app.is_cirt_command', 'false', true);
SET LOCAL ROLE govshield_app;

-- 3. Execute comprehensive RLS isolation assertions under govshield_app
DO $$
DECLARE
    v_alpha_id UUID := '11111111-1111-4111-8111-1111111111a1'::uuid;
    v_beta_id  UUID := '22222222-2222-4222-8222-2222222222b2'::uuid;
    v_count INT;
    v_affected INT;
    v_blocked BOOLEAN;
    v_notes TEXT;
    v_resolved_uuid UUID;
BEGIN
    -- [Case 1] Fail-closed with empty tenant context
    PERFORM soc.set_request_tenant_context_v2(NULL, '', NULL);
    SELECT count(*) INTO v_count
      FROM soc_security_incidents
     WHERE incident_id IN ('INC-RLS-ALPHA-001', 'INC-RLS-BETA-001');
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 1]: Empty tenant context leaked % incident row(s).', v_count;
    END IF;

    SELECT count(*) INTO v_count
      FROM soc_alert_triage_events
     WHERE alert_id IN ('ALERT-RLS-ALPHA-001', 'ALERT-RLS-BETA-001');
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 1]: Empty tenant context leaked % triage row(s).', v_count;
    END IF;

    -- [Case 2] Fail-closed on SQL injection / malformed UUID GUC values
    PERFORM soc.set_request_tenant_context_v2(NULL, ''' OR ''1''=''1', NULL);
    PERFORM set_config('app.current_tenant_id', 'not-a-valid-uuid; DROP TABLE tenants;--', true);
    v_resolved_uuid := govshield_active_tenant_uuid();
    IF v_resolved_uuid IS NOT NULL THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 2]: Malformed UUID GUC resolved to non-NULL value: %', v_resolved_uuid;
    END IF;
    SELECT count(*) INTO v_count
      FROM soc_security_incidents
     WHERE incident_id IN ('INC-RLS-ALPHA-001', 'INC-RLS-BETA-001');
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 2]: SQL injection GUC leaked % incident row(s).', v_count;
    END IF;

    -- [Case 3] Tenant A SELECT isolation
    PERFORM soc.set_request_tenant_context_v2(v_alpha_id, 'rls-test-alpha', v_alpha_id);
    SELECT count(*) INTO v_count
      FROM soc_security_incidents
     WHERE incident_id IN ('INC-RLS-ALPHA-001', 'INC-RLS-BETA-001');
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 3]: Tenant A expected 1 incident row, saw %.', v_count;
    END IF;

    SELECT count(*) INTO v_count
      FROM soc_security_incidents
     WHERE incident_id = 'INC-RLS-BETA-001';
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 3]: Tenant A read Tenant B incident row!';
    END IF;

    SELECT count(*) INTO v_count
      FROM soc_alert_triage_events
     WHERE alert_id = 'ALERT-RLS-BETA-001';
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 3]: Tenant A read Tenant B triage row!';
    END IF;

    -- [Case 4] Cross-tenant INSERT blocked by WITH CHECK (insufficient_privilege / 42501)
    v_blocked := FALSE;
    BEGIN
        INSERT INTO soc_security_incidents (
            incident_id, tenant_id, tenant_key, title_en, title_bn, severity, priority, status, created_by
        ) VALUES (
            'INC-RLS-FORGED-BETA', v_beta_id, 'rls-test-beta',
            'Forged Cross-Tenant Incident', 'জাল ঘটনা', 'CRITICAL', 'P1', 'NEW', 'attacker-alpha'
        );
    EXCEPTION WHEN insufficient_privilege THEN
        v_blocked := TRUE;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 4]: Cross-tenant INSERT into soc_security_incidents was NOT blocked by WITH CHECK!';
    END IF;

    v_blocked := FALSE;
    BEGIN
        INSERT INTO soc_alert_triage_events (
            tenant_key, alert_id, from_status, to_status, actor_uid, correlation_id
        ) VALUES (
            'rls-test-beta', 'ALERT-RLS-FORGED', 'NEW', 'CLOSED', 'attacker-alpha', 'corr-forged'
        );
    EXCEPTION WHEN insufficient_privilege THEN
        v_blocked := TRUE;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 4]: Cross-tenant INSERT into soc_alert_triage_events was NOT blocked by WITH CHECK!';
    END IF;

    -- [Case 5] Cross-tenant UPDATE & DELETE affect 0 rows
    UPDATE soc_security_incidents
       SET analyst_notes = 'CROSS-TENANT-TAMPERED'
     WHERE incident_id = 'INC-RLS-BETA-001';
    GET DIAGNOSTICS v_affected = ROW_COUNT;
    IF v_affected <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 5]: Tenant A updated % Tenant B row(s)!', v_affected;
    END IF;

    DELETE FROM soc_security_incidents
     WHERE incident_id = 'INC-RLS-BETA-001';
    GET DIAGNOSTICS v_affected = ROW_COUNT;
    IF v_affected <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 5]: Tenant A deleted % Tenant B row(s)!', v_affected;
    END IF;

    -- [Case 6] Same-tenant INSERT and UPDATE succeed normally
    INSERT INTO soc_security_incidents (
        incident_id, tenant_id, tenant_key, title_en, title_bn, severity, priority, status, created_by
    ) VALUES (
        'INC-RLS-ALPHA-002', v_alpha_id, 'rls-test-alpha',
        'Legitimate Alpha Incident', 'বৈধ আলফা ঘটনা', 'MEDIUM', 'P3', 'NEW', 'analyst-alpha'
    );
    UPDATE soc_security_incidents
       SET analyst_notes = 'alpha-verified'
     WHERE incident_id = 'INC-RLS-ALPHA-002';
    GET DIAGNOSTICS v_affected = ROW_COUNT;
    IF v_affected <> 1 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 6]: Same-tenant UPDATE expected 1 row, affected %.', v_affected;
    END IF;

    -- [Case 7] Tenant B SELECT isolation and untampered row integrity
    PERFORM soc.set_request_tenant_context_v2(v_beta_id, 'rls-test-beta', v_beta_id);
    SELECT count(*) INTO v_count
      FROM soc_security_incidents
     WHERE incident_id IN ('INC-RLS-ALPHA-001', 'INC-RLS-ALPHA-002');
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 7]: Tenant B read % Tenant A row(s)!', v_count;
    END IF;

    SELECT analyst_notes INTO v_notes
      FROM soc_security_incidents
     WHERE incident_id = 'INC-RLS-BETA-001';
    IF v_notes IS DISTINCT FROM 'beta-original' THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 7]: Tenant B row was tampered or unreadable (got: %).', v_notes;
    END IF;
END $$;

-- 4. Verify Migration 016 soc.domain_state_snapshots RLS isolation under govshield_runtime (DEF-012)
RESET ROLE;
SET LOCAL ROLE govshield_runtime;

DO $$
DECLARE
    v_alpha_id UUID := '11111111-1111-4111-8111-1111111111a1'::uuid;
    v_beta_id  UUID := '22222222-2222-4222-8222-2222222222b2'::uuid;
    v_count INT;
    v_affected INT;
    v_blocked BOOLEAN;
    v_marker TEXT;
BEGIN
    PERFORM set_config('app.current_role', 'soc_analyst', true);

    -- Empty tenant context must see 0 rows in soc.domain_state_snapshots
    PERFORM soc.set_request_tenant_context_v2(NULL, '', NULL);
    SELECT count(*) INTO v_count
      FROM soc.domain_state_snapshots
     WHERE tenant_key IN ('rls-test-alpha', 'rls-test-beta');
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 8a]: Empty context leaked % soc.domain_state_snapshots row(s).', v_count;
    END IF;

    -- Tenant A sees only Alpha snapshot
    PERFORM soc.set_request_tenant_context_v2(v_alpha_id, 'rls-test-alpha', v_alpha_id);
    SELECT count(*) INTO v_count
      FROM soc.domain_state_snapshots
     WHERE tenant_key IN ('rls-test-alpha', 'rls-test-beta');
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 8b]: Tenant A expected 1 snapshot row, saw %.', v_count;
    END IF;

    -- Cross-tenant INSERT into soc.domain_state_snapshots blocked by WITH CHECK (42501)
    v_blocked := FALSE;
    BEGIN
        INSERT INTO soc.domain_state_snapshots (
            domain_name, tenant_key, tenant_id, state_version, payload_json, payload_sha256, updated_by_uid
        ) VALUES (
            'forensics_vault', 'rls-test-beta', v_beta_id, 1,
            '{"forged":true}'::jsonb, repeat('f', 64), 'attacker-alpha'
        );
    EXCEPTION WHEN insufficient_privilege THEN
        v_blocked := TRUE;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 8c]: Cross-tenant INSERT into soc.domain_state_snapshots was NOT blocked by WITH CHECK!';
    END IF;

    -- Cross-tenant UPDATE affects 0 rows
    UPDATE soc.domain_state_snapshots
       SET payload_json = '{"tampered":true}'::jsonb
     WHERE tenant_key = 'rls-test-beta';
    GET DIAGNOSTICS v_affected = ROW_COUNT;
    IF v_affected <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 8d]: Tenant A updated % Tenant B snapshot row(s)!', v_affected;
    END IF;

    -- Tenant B sees its own untampered snapshot and 0 Alpha snapshots
    PERFORM soc.set_request_tenant_context_v2(v_beta_id, 'rls-test-beta', v_beta_id);
    SELECT count(*) INTO v_count
      FROM soc.domain_state_snapshots
     WHERE tenant_key = 'rls-test-alpha';
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 8e]: Tenant B read % Tenant A snapshot row(s)!', v_count;
    END IF;

    SELECT payload_json->>'marker' INTO v_marker
      FROM soc.domain_state_snapshots
     WHERE domain_name = 'soc_siem' AND tenant_key = 'rls-test-beta';
    IF v_marker IS DISTINCT FROM 'beta-snapshot-original' THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 8e]: Tenant B snapshot tampered or unreadable (got: %).', v_marker;
    END IF;
END $$;

-- 5. Verify WORM audit chain integrity has 0 broken links
RESET ROLE;
DO $$
DECLARE
    v_broken INT;
BEGIN
    SELECT count(*) INTO v_broken
      FROM verify_audit_worm_chain()
     WHERE is_valid = FALSE;
    IF v_broken <> 0 THEN
        RAISE EXCEPTION 'RLS_TEST_FAIL [Case 9]: WORM audit chain has % invalid link(s).', v_broken;
    END IF;
END $$;

ROLLBACK;

SELECT 'POSTGRES_RLS_ISOLATION_SUITE_PASSED' AS verification_status;
