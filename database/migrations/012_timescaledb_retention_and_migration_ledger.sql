-- ==============================================================================
-- GovShield AI Technologies — Migration 012: TimescaleDB Compression,
-- Retention Policies, and Checksum-Verified Migration Ledger (MED-01, MED-02)
-- Target: PostgreSQL 16 + TimescaleDB 2.x
-- ==============================================================================

BEGIN;

-- 1. Checksum-verified migration ledger table (idempotent)
CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    checksum_sha256 TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    applied_by TEXT NOT NULL DEFAULT current_user
);

-- 2. Tune TimescaleDB chunk interval & enable columnar compression (when RLS allows) + retention on security_events
DO $$
DECLARE
    v_table_exists BOOLEAN := FALSE;
    v_is_hypertable BOOLEAN := FALSE;
    v_has_rls BOOLEAN := FALSE;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'timescaledb') THEN
        SELECT to_regclass('public.security_events') IS NOT NULL
          INTO v_table_exists;

        IF v_table_exists THEN
            SELECT c.relrowsecurity
              INTO v_has_rls
              FROM pg_class c
              JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public'
               AND c.relname = 'security_events';

            SELECT EXISTS (
                SELECT 1
                  FROM timescaledb_information.hypertables
                 WHERE hypertable_schema = 'public'
                   AND hypertable_name = 'security_events'
            )
              INTO v_is_hypertable;

            IF v_is_hypertable THEN
                -- Optimize chunk interval to 1 day for high-velocity SOC telemetry
                PERFORM set_chunk_time_interval('security_events', INTERVAL '1 day');

                -- TimescaleDB 2.x rejects columnstore compression on tables with Row-Level Security enabled.
                -- Never disable RLS on security_events; cold compressed archives reside in ClickHouse/MinIO S3 Object Lock.
                IF NOT COALESCE(v_has_rls, FALSE) THEN
                    ALTER TABLE security_events SET (
                        timescaledb.compress,
                        timescaledb.compress_segmentby = 'tenant_id, event_type',
                        timescaledb.compress_orderby = 'occurred_at DESC, event_id DESC'
                    );

                    -- Compress chunks older than 7 days (reduces disk footprint ~85-92%)
                    PERFORM add_compression_policy('security_events', INTERVAL '7 days', if_not_exists => TRUE);
                ELSE
                    RAISE NOTICE 'Skipping TimescaleDB columnstore compression on public.security_events because Row-Level Security is enabled (ADR-022).';
                END IF;

                -- Retain hot queryable telemetry for 365 days (cold archives reside in MinIO S3 Object Lock for 7 years)
                PERFORM add_retention_policy('security_events', INTERVAL '365 days', if_not_exists => TRUE);
            ELSE
                RAISE NOTICE 'Skipping TimescaleDB tuning on public.security_events because it is not a hypertable.';
            END IF;
        ELSE
            RAISE NOTICE 'Skipping TimescaleDB tuning on public.security_events because the table does not exist.';
        END IF;
    END IF;
END $$;

-- 3. RLS safety verification view (auditors can verify 0 tables have FORCE RLS without >=1 policy)
CREATE OR REPLACE VIEW v_rls_policy_audit AS
SELECT
    c.relname AS table_name,
    c.relrowsecurity AS rls_enabled,
    c.relforcerowsecurity AS force_rls_enabled,
    COUNT(p.polname) AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_policy p ON p.polrelid = c.oid
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relrowsecurity = TRUE
GROUP BY c.relname, c.relrowsecurity, c.relforcerowsecurity
ORDER BY policy_count ASC, c.relname ASC;

-- Grant read access on audit view to auditor & app roles if they exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_auditor') THEN
        GRANT SELECT ON v_rls_policy_audit TO govshield_auditor;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_app') THEN
        GRANT SELECT ON v_rls_policy_audit TO govshield_app;
    END IF;
END $$;

COMMIT;
