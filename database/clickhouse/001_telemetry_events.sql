-- GovShield AI — Sovereign ClickHouse Warm/Cold Telemetry Tier (ADR-009 Phase 2C Part 2)
-- Designed for 100k–450k+ EPS archival storage while keeping hot operational RBAC,
-- incidents, approvals, and WORM hash-chain audit logs isolated in PostgreSQL 16 + RLS.

CREATE DATABASE IF NOT EXISTS govshield_telemetry;

CREATE TABLE IF NOT EXISTS govshield_telemetry.events_raw
(
    tenant_id      UUID Codec(ZSTD(3)),
    event_id       UUID Codec(ZSTD(3)),
    agent_id       LowCardinality(String),
    schema_version LowCardinality(String),
    event_type     LowCardinality(String),
    severity_hint  LowCardinality(String),
    host_name      String Codec(ZSTD(3)),
    host_os        LowCardinality(String),
    host_arch      LowCardinality(String),
    occurred_at    DateTime64(3, 'UTC') Codec(Delta, ZSTD(3)),
    received_at    DateTime64(3, 'UTC') DEFAULT now64(3) Codec(Delta, ZSTD(3)),
    payload_json   String Codec(ZSTD(6)),
    traceparent    String DEFAULT '' Codec(ZSTD(3))
)
ENGINE = ReplicatedMergeTree(
    '/clickhouse/tables/{shard}/govshield_telemetry/events_raw',
    '{replica}'
)
PARTITION BY toYYYYMM(occurred_at)
PRIMARY KEY (tenant_id, toDate(occurred_at), event_type)
ORDER BY (tenant_id, toDate(occurred_at), event_type, event_id)
TTL toDateTime(occurred_at) + INTERVAL 30 DAY TO VOLUME 'cold_minio_worm',
    toDateTime(occurred_at) + INTERVAL 365 DAY DELETE
SETTINGS index_granularity = 8192, storage_policy = 'govshield_sovereign_tiered';

-- Per-tenant row-level isolation helper matching PostgreSQL RLS tenant boundary:
-- Session queries set: SET SQL_govshield_tenant_id = '<tenant-uuid>'
CREATE ROW POLICY IF NOT EXISTS govshield_tenant_isolation
ON govshield_telemetry.events_raw
FOR SELECT
USING (
    toString(tenant_id) = getSetting('SQL_govshield_tenant_id')
)
TO govshield_reader;
