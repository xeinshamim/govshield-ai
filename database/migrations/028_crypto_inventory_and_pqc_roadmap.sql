-- =============================================================================
-- Migration 028: Cryptographic Inventory & PQC Transition Tracker
-- (Module M4 — GOVSHIELD-DOC-158, DOC-207, DOC-235)
-- =============================================================================
-- Strictly additive forward migration preserving Migrations 001–027 untouched.
-- Implements:
--   - `soc.sec_crypto_assets` (algorithm/key metadata ONLY — never raw keys!)
--   - `soc.sec_cert_expiry_alerts` (certificate expiry watch & owner tracking)
--   - `soc.sec_pqc_migration_waves` (hybrid / post-quantum transition waves)
--   - `soc.gov_crypto_audit` (append-only SHA-256 WORM hash-chained audit trail)
--   - FORCE ROW LEVEL SECURITY with explicit USING (...) AND WITH CHECK (...).
--   - Least-privilege grants for `govshield_runtime` (NOBYPASSRLS).
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS soc;

-- 1. Cryptographic Asset Metadata Inventory (NEVER stores private key material)
CREATE TABLE IF NOT EXISTS soc.sec_crypto_assets (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    asset_ref TEXT NOT NULL CHECK (asset_ref ~ '^[A-Z0-9._:/-]{4,80}$'),
    service_name TEXT NOT NULL CHECK (char_length(service_name) BETWEEN 2 AND 160),
    usage_purpose TEXT NOT NULL CHECK (
        usage_purpose IN ('TLS_SERVER', 'MTLS_INTERNAL', 'CODE_SIGNING', 'AUDIT_HASHING', 'DB_ENCRYPTION', 'JWT_SIGNING', 'ESCROW_MANIFEST')
    ),
    algorithm TEXT NOT NULL CHECK (char_length(algorithm) BETWEEN 2 AND 80),
    key_length_bits INTEGER NOT NULL CHECK (key_length_bits BETWEEN 128 AND 16384),
    quantum_risk_class TEXT NOT NULL CHECK (
        quantum_risk_class IN ('LOW', 'MODERATE', 'HIGH', 'CRITICAL', 'TBC')
    ),
    pqc_readiness TEXT NOT NULL DEFAULT 'INVENTORIED' CHECK (
        pqc_readiness IN ('INVENTORIED', 'ASSESSED', 'HYBRID_PLANNED', 'HYBRID_DEPLOYED', 'PQC_MIGRATED', 'DECOMMISSIONED')
    ),
    fingerprint_sha256 TEXT NULL CHECK (fingerprint_sha256 IS NULL OR fingerprint_sha256 ~ '^[0-9a-f]{64}$'),
    expires_at TIMESTAMPTZ NULL,
    notes TEXT NOT NULL DEFAULT '' CHECK (
        notes !~* 'BEGIN [A-Z0-9 ]*PRIVATE KEY'
    ),
    evidence_status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK (
        evidence_status IN ('VERIFIED', 'PARTIALLY VERIFIED', 'PROPOSED', 'UNVERIFIED', 'NOT IMPLEMENTED', 'BLOCKED', 'TBC', 'NOT APPLICABLE')
    ),
    recorded_by_sub TEXT NOT NULL CHECK (char_length(recorded_by_sub) BETWEEN 2 AND 128),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, asset_ref)
);

CREATE INDEX IF NOT EXISTS idx_sec_crypto_assets_risk
    ON soc.sec_crypto_assets (tenant_key, quantum_risk_class, pqc_readiness);

-- 2. Certificate Expiry Alerts
CREATE TABLE IF NOT EXISTS soc.sec_cert_expiry_alerts (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    asset_id TEXT NOT NULL REFERENCES soc.sec_crypto_assets(id) ON DELETE CASCADE,
    alert_severity TEXT NOT NULL CHECK (alert_severity IN ('INFO', 'WARNING', 'CRITICAL')),
    days_remaining INTEGER NOT NULL CHECK (days_remaining >= -3650 AND days_remaining <= 36500),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'ROTATED', 'DISMISSED')),
    owner_role_ref TEXT NOT NULL CHECK (char_length(owner_role_ref) BETWEEN 2 AND 128),
    raised_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sec_cert_expiry_open
    ON soc.sec_cert_expiry_alerts (tenant_key, status, alert_severity);

-- 3. Post-Quantum Cryptography (PQC) Migration Waves
CREATE TABLE IF NOT EXISTS soc.sec_pqc_migration_waves (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    wave_code TEXT NOT NULL CHECK (wave_code ~ '^[A-Z0-9._-]{3,64}$'),
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 6 AND 200),
    target_algorithm TEXT NOT NULL CHECK (char_length(target_algorithm) BETWEEN 2 AND 100),
    target_quarter TEXT NOT NULL CHECK (char_length(target_quarter) BETWEEN 4 AND 24),
    status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK (
        status IN ('PROPOSED', 'PILOT', 'IN_PROGRESS', 'COMPLETED', 'DEFERRED')
    ),
    owner_role_ref TEXT NOT NULL CHECK (char_length(owner_role_ref) BETWEEN 2 AND 128),
    hsm_dependency_note TEXT NOT NULL DEFAULT 'TBC — requires accredited HSM ceremony approval.',
    created_by_sub TEXT NOT NULL CHECK (char_length(created_by_sub) BETWEEN 2 AND 128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_key, wave_code)
);

-- 4. Append-Only WORM Crypto Governance Audit Trail
CREATE TABLE IF NOT EXISTS soc.gov_crypto_audit (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9._:-]{4,128}$'),
    tenant_key TEXT NOT NULL CHECK (tenant_key ~ '^[a-zA-Z0-9_-]{3,128}$'),
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'CRYPTO_ASSET_RECORDED',
            'CRYPTO_METADATA_SCAN_REQUESTED',
            'CERT_EXPIRY_ALERT_CREATED',
            'PQC_WAVE_CREATED'
        )
    ),
    actor_sub TEXT NOT NULL CHECK (char_length(actor_sub) BETWEEN 2 AND 128),
    detail TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prev_hash TEXT NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
    entry_hash TEXT NOT NULL UNIQUE CHECK (entry_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_gov_crypto_audit_occurred
    ON soc.gov_crypto_audit (tenant_key, occurred_at DESC);

-- 5. FORCE ROW LEVEL SECURITY
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'sec_crypto_assets',
        'sec_cert_expiry_alerts',
        'sec_pqc_migration_waves'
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

ALTER TABLE soc.gov_crypto_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE soc.gov_crypto_audit FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_gov_crypto_audit_isolation ON soc.gov_crypto_audit;
CREATE POLICY p_gov_crypto_audit_isolation ON soc.gov_crypto_audit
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

-- 6. Append-Only WORM Trigger
DROP TRIGGER IF EXISTS trg_immutable_gov_crypto_audit ON soc.gov_crypto_audit;
CREATE TRIGGER trg_immutable_gov_crypto_audit
    BEFORE UPDATE OR DELETE ON soc.gov_crypto_audit
    FOR EACH ROW EXECUTE FUNCTION soc.prevent_immutable_record_mutation();

-- 7. Least-Privilege Runtime Role Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'govshield_runtime') THEN
        GRANT USAGE ON SCHEMA soc TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.sec_crypto_assets TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.sec_cert_expiry_alerts TO govshield_runtime;
        GRANT SELECT, INSERT, UPDATE ON soc.sec_pqc_migration_waves TO govshield_runtime;
        GRANT SELECT, INSERT ON soc.gov_crypto_audit TO govshield_runtime;
        REVOKE DELETE ON soc.sec_crypto_assets, soc.sec_cert_expiry_alerts,
            soc.sec_pqc_migration_waves FROM govshield_runtime;
        REVOKE UPDATE, DELETE ON soc.gov_crypto_audit FROM govshield_runtime;
    END IF;
END $$;

COMMIT;
