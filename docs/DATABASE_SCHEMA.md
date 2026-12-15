# GovShield AI — Database Schema & Data Models

This document details the PostgreSQL + TimescaleDB physical database schemas, Row-Level Security (RLS) policies, indexes, and WORM cryptographic audit tables.

---

## 1. Multi-Tenant Architecture & Row-Level Security (RLS)

All tenant-scoped tables enforce PostgreSQL Row-Level Security:

```sql
-- Enable Row Level Security on tenant-bound tables
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE telemetry_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;

-- Tenant Isolation Policy
CREATE POLICY tenant_isolation_policy ON alerts
    FOR ALL
    USING (tenant_id = CURRENT_SETTING('app.current_tenant_id', true));
```

Client sessions must set the current tenant context prior to executing transactional queries:
```sql
SET LOCAL app.current_tenant_id = 'sonali-bank-prd';
```

---

## 2. Core Tables Specification

### 2.1 `tenants`
Stores registered sovereign organizations, CII sectors, and cryptographic public keys.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(64) | PRIMARY KEY | Unique tenant slug (e.g. `bb-cirt-prd`). |
| `name_bn` | VARCHAR(255) | NOT NULL | Official Bengali name. |
| `name_en` | VARCHAR(255) | NOT NULL | Official English name. |
| `sector` | VARCHAR(64) | NOT NULL | CII Sector (`banking`, `power`, `telecom`, `gov`). |
| `status` | VARCHAR(32) | NOT NULL DEFAULT 'active' | Operational status (`active`, `suspended`, `onboarding`). |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Registration timestamp. |

### 2.2 `worm_audit_ledger`
Write-Once Read-Many (WORM) append-only Merkle chain. Updates and deletes are prohibited by database triggers and filesystem permissions.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `sequence_id` | BIGSERIAL | PRIMARY KEY | Monotonically increasing sequence number. |
| `event_id` | UUID | NOT NULL UNIQUE | Unique audit event UUID. |
| `timestamp` | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Tamper-proof UTC timestamp. |
| `principal_sub` | VARCHAR(128) | NOT NULL | Authenticated user or service subject. |
| `tenant_id` | VARCHAR(64) | NOT NULL | Tenant associated with action. |
| `action_code` | VARCHAR(64) | NOT NULL | E.g., `SOAR_EXECUTE`, `KEY_ROTATE`, `POLICY_UPDATE`. |
| `previous_hash` | CHAR(64) | NOT NULL | SHA-256 hash of sequence `N-1`. |
| `current_hash` | CHAR(64) | NOT NULL | SHA-256(`previous_hash` + `event_payload`). |
| `payload_json` | JSONB | NOT NULL | Canonicalized JSON representation of audit event. |

---

## 3. Indexes & Performance Optimization

```sql
-- Fast tenant & timestamp lookup for SIEM triage
CREATE INDEX idx_alerts_tenant_time ON alerts (tenant_id, created_at DESC);

-- Fast asset IP lookup
CREATE INDEX idx_assets_ip_address ON assets USING GIST (ip_inet inet_ops);

-- WORM audit sequence index
CREATE UNIQUE INDEX idx_worm_seq_hash ON worm_audit_ledger (sequence_id, current_hash);
```
