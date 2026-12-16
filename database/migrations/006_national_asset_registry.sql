-- ==============================================================================
-- GovShield AI Technologies — Migration 006: National Digital Asset Registry
-- Implements Organization Inventory, Domain Registry, Source Provenance,
-- Verification Workflows (`DISCOVERED` -> `CANDIDATE` -> `PENDING REVIEW` -> `VERIFIED`),
-- and Explicit Testing Authorization Grants.
-- Target: PostgreSQL 15+ (TimescaleDB Compatible)
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Organizations Registry (Ministries, Banks, Utilities, CII)
CREATE TABLE IF NOT EXISTS asset_registry_organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name_bn TEXT NOT NULL,
    name_en TEXT NOT NULL,
    org_type TEXT NOT NULL CHECK (org_type IN ('ministry', 'bank', 'telecom', 'energy', 'utility', 'university', 'cns', 'private')),
    sector TEXT NOT NULL,
    is_cii BOOLEAN NOT NULL DEFAULT FALSE,
    verification_status TEXT NOT NULL DEFAULT 'CANDIDATE' CHECK (verification_status IN ('DISCOVERED', 'CANDIDATE', 'PENDING_REVIEW', 'VERIFIED', 'DISPUTED', 'STALE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Domains & Digital Assets
CREATE TABLE IF NOT EXISTS asset_registry_domains (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES asset_registry_organizations(id) ON DELETE CASCADE,
    hostname TEXT NOT NULL UNIQUE,
    canonical_url TEXT NOT NULL,
    asset_type TEXT NOT NULL CHECK (asset_type IN ('root_domain', 'subdomain', 'website', 'public_api', 'ip_range', 'asn', 'dns_zone')),
    verification_status TEXT NOT NULL DEFAULT 'CANDIDATE' CHECK (verification_status IN ('DISCOVERED', 'CANDIDATE', 'PENDING_REVIEW', 'VERIFIED', 'REJECTED', 'DISPUTED', 'STALE')),
    authorization_status TEXT NOT NULL DEFAULT 'NOT_REQUESTED' CHECK (authorization_status IN ('NOT_REQUESTED', 'PENDING', 'APPROVED', 'SUSPENDED', 'REVOKED', 'EXPIRED')),
    last_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Source Registry & Provenance Tracking
CREATE TABLE IF NOT EXISTS asset_registry_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain_id UUID NOT NULL REFERENCES asset_registry_domains(id) ON DELETE CASCADE,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    trust_level TEXT NOT NULL CHECK (trust_level IN ('OFFICIAL_REGULATOR', 'INSTITUTIONAL_PORTAL', 'THIRD_PARTY_DISCOVERY', 'MANUAL_ENTRY')),
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    raw_payload_hash TEXT NOT NULL,
    CONSTRAINT fk_domain FOREIGN KEY (domain_id) REFERENCES asset_registry_domains(id)
);

-- 4. Authorization Grants (Execution-time permission checks)
CREATE TABLE IF NOT EXISTS asset_authorization_grants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain_id UUID NOT NULL REFERENCES asset_registry_domains(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES asset_registry_organizations(id) ON DELETE CASCADE,
    authorized_activities TEXT[] NOT NULL,
    explicit_exclusions TEXT[],
    written_auth_reference TEXT NOT NULL,
    document_hash TEXT NOT NULL,
    requester TEXT NOT NULL,
    approver TEXT NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    expiration_time TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('PENDING', 'APPROVED', 'SUSPENDED', 'REVOKED', 'EXPIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE asset_registry_organizations
    ADD COLUMN IF NOT EXISTS tenant_id UUID;

-- Enable RLS and Force RLS with explicit tenant isolation policies
ALTER TABLE asset_registry_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_registry_organizations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_asset_reg_orgs_isolation ON asset_registry_organizations;
CREATE POLICY p_asset_reg_orgs_isolation ON asset_registry_organizations
    FOR ALL
    USING (
        tenant_id = govshield_active_tenant_uuid()
        OR id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        tenant_id = govshield_active_tenant_uuid()
        OR id = govshield_active_tenant_uuid()
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

ALTER TABLE asset_registry_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_registry_domains FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_asset_reg_domains_isolation ON asset_registry_domains;
CREATE POLICY p_asset_reg_domains_isolation ON asset_registry_domains
    FOR ALL
    USING (
        organization_id = govshield_active_tenant_uuid()
        OR EXISTS (
            SELECT 1 FROM asset_registry_organizations o
            WHERE o.id = asset_registry_domains.organization_id
              AND o.tenant_id = govshield_active_tenant_uuid()
        )
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        organization_id = govshield_active_tenant_uuid()
        OR EXISTS (
            SELECT 1 FROM asset_registry_organizations o
            WHERE o.id = asset_registry_domains.organization_id
              AND o.tenant_id = govshield_active_tenant_uuid()
        )
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

ALTER TABLE asset_registry_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_registry_sources FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_asset_reg_sources_isolation ON asset_registry_sources;
CREATE POLICY p_asset_reg_sources_isolation ON asset_registry_sources
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM asset_registry_domains d
            JOIN asset_registry_organizations o ON o.id = d.organization_id
            WHERE d.id = asset_registry_sources.domain_id
              AND (d.organization_id = govshield_active_tenant_uuid() OR o.tenant_id = govshield_active_tenant_uuid())
        )
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM asset_registry_domains d
            JOIN asset_registry_organizations o ON o.id = d.organization_id
            WHERE d.id = asset_registry_sources.domain_id
              AND (d.organization_id = govshield_active_tenant_uuid() OR o.tenant_id = govshield_active_tenant_uuid())
        )
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

ALTER TABLE asset_authorization_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_authorization_grants FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS p_asset_auth_grants_isolation ON asset_authorization_grants;
CREATE POLICY p_asset_auth_grants_isolation ON asset_authorization_grants
    FOR ALL
    USING (
        organization_id = govshield_active_tenant_uuid()
        OR EXISTS (
            SELECT 1 FROM asset_registry_organizations o
            WHERE o.id = asset_authorization_grants.organization_id
              AND o.tenant_id = govshield_active_tenant_uuid()
        )
        OR current_setting('app.is_cirt_command', true) = 'true'
    )
    WITH CHECK (
        organization_id = govshield_active_tenant_uuid()
        OR EXISTS (
            SELECT 1 FROM asset_registry_organizations o
            WHERE o.id = asset_authorization_grants.organization_id
              AND o.tenant_id = govshield_active_tenant_uuid()
        )
        OR current_setting('app.is_cirt_command', true) = 'true'
    );

COMMIT;
