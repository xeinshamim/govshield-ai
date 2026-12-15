# ADR-003: Sovereign Storage Stack (PostgreSQL + TimescaleDB + MinIO)

- **Status**: Accepted (Phase 2 Foundation)
- **Date**: 2026-12-12

## Context
Regulated financial and government institutions require tamper-evident audit logs, high-compression time-series event retention, and local S3-compatible forensic evidence storage without external cloud services.

## Decision
1. **PostgreSQL 16** for relational control-plane state (tenants, agents, alerts, incidents, detection rules) and **WORM append-only audit logs** enforced via database triggers (`audit_log_immutable()`).
2. **TimescaleDB** extension for `security_events` hypertables with native chunk compression and retention policies.
3. **MinIO** for forensic evidence bundles, PCAP captures, and bilingual PDF/JSON incident exports.

## Consequences
- Single relational + time-series database engine reduces operational burden in air-gapped environments.
- Database-level Row Level Security (RLS) enforces multi-tenant boundaries even if application queries omit a tenant predicate.
- Backup/DR targets: RPO ≤ 15 minutes (WAL archiving), RTO ≤ 1 hour.
