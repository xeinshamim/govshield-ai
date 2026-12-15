# ADR-002: NATS JetStream for Sovereign Event Streaming

- **Status**: Accepted (Phase 2 Foundation)
- **Date**: 2026-12-12

## Context
The ingestion layer must achieve 5,000 EPS sustained / 10,000 EPS burst with at-least-once delivery, backpressure, and per-tenant isolation on single-VM Docker Compose pilots as well as 3-node HA Kubernetes clusters in air-gapped environments.

## Decision
Use **NATS Server with JetStream** instead of Apache Kafka/ZooKeeper/KRaft.

## Subject Naming & Tenant Isolation
- Raw telemetry stream: `govshield.v0.tenants.<tenant_id>.events.<event_type>`
- Correlated alerts stream: `govshield.v0.tenants.<tenant_id>.alerts.<severity>`
- Dead-letter quarantine: `govshield.v0.tenants.<tenant_id>.dlq`

## Consequences
- Minimal RAM footprint (<150 MB baseline vs. multi-GB JVM heap) simplifies single-VM on-premises pilots and air-gapped operations.
- Built-in JetStream file storage provides durable replay, explicit acknowledgements, and deterministic backpressure without silent event drops.
