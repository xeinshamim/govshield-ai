-- =============================================================================
-- Migration 014: Harden RLS Runtime Role & Enforce Append-Only Immutability
-- =============================================================================
-- Preserves Migrations 001–013 history untouched (strictly additive).
-- Remediates GAP-006:
--   1. Creates dedicated non-superuser, NOBYPASSRLS runtime role `govshield_runtime`
--      so application queries can NEVER bypass FORCE ROW LEVEL SECURITY.
--   2. Revokes UPDATE and DELETE privileges on immutable forensic, audit,
--      attestation, and triage ledger tables from runtime roles.
--   3. Attaches BEFORE UPDATE OR DELETE database triggers raising SQLSTATE 42501
--      so even privileged roles cannot silently tamper with WORM/audit rows.
-- =============================================================================

BEGIN;

-- 1. Create dedicated non-superuser, NOBYPASSRLS runtime role when absent
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        CREATE ROLE govshield_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
    ELSE
        ALTER ROLE govshield_runtime NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END $$;

-- Ensure govshield_app (when not cluster bootstrap superuser) cannot bypass RLS
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_app' AND NOT rolsuper) THEN
        ALTER ROLE govshield_app NOBYPASSRLS;
    END IF;
END $$;

-- 2. Immutable WORM/Audit Mutation Blocker Trigger Function
CREATE OR REPLACE FUNCTION soc.prevent_immutable_record_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'GovShield WORM/Audit Immutability Violation: % on %.% is strictly prohibited.',
        TG_OP, TG_TABLE_SCHEMA, TG_TABLE_NAME
        USING ERRCODE = '42501';
END;
$$;

-- 3. Attach append-only immutability triggers to forensic/audit/attestation/triage tables
DO $$
DECLARE
    tbl TEXT;
    immutable_tables TEXT[] := ARRAY[
        'forensic_export_dossiers',
        'governance_compliance_attestations',
        'ai_governance_audit_ledger',
        'soc_alert_triage_events',
        'forensic_case_timelines',
        'detection_rule_test_runs'
    ];
BEGIN
    FOREACH tbl IN ARRAY immutable_tables LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = tbl
        ) THEN
            EXECUTE format('DROP TRIGGER IF EXISTS trg_immutable_%I ON public.%I', tbl, tbl);
            EXECUTE format(
                'CREATE TRIGGER trg_immutable_%I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation()',
                tbl, tbl
            );
        END IF;
    END LOOP;
END $$;

-- 4. Revoke UPDATE/DELETE on immutable tables and grant least-privilege access to govshield_runtime
DO $$
DECLARE
    tbl TEXT;
    immutable_tables TEXT[] := ARRAY[
        'forensic_export_dossiers',
        'governance_compliance_attestations',
        'ai_governance_audit_ledger',
        'soc_alert_triage_events',
        'forensic_case_timelines',
        'detection_rule_test_runs'
    ];
    mutable_tables TEXT[] := ARRAY[
        'soc_telemetry_connectors',
        'soc_security_incidents',
        'security_investigation_cases',
        'asm_surface_findings'
    ];
BEGIN
    GRANT USAGE ON SCHEMA public TO govshield_runtime;
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'soc') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA soc TO govshield_runtime;
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA soc TO govshield_runtime;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
               WHERE n.nspname = 'soc' AND p.proname = 'set_request_tenant_context_v2') THEN
        GRANT EXECUTE ON FUNCTION soc.set_request_tenant_context_v2(UUID, TEXT, UUID) TO govshield_runtime;
    END IF;

    FOREACH tbl IN ARRAY immutable_tables LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = tbl
        ) THEN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_app') THEN
                EXECUTE format('REVOKE UPDATE, DELETE ON public.%I FROM govshield_app', tbl);
                EXECUTE format('GRANT SELECT, INSERT ON public.%I TO govshield_app', tbl);
            END IF;
            EXECUTE format('REVOKE UPDATE, DELETE ON public.%I FROM govshield_runtime', tbl);
            EXECUTE format('GRANT SELECT, INSERT ON public.%I TO govshield_runtime', tbl);
        END IF;
    END LOOP;

    FOREACH tbl IN ARRAY mutable_tables LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = tbl
        ) THEN
            EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO govshield_runtime', tbl);
        END IF;
    END LOOP;
END $$;

COMMIT;
