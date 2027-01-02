# ADR-002: NATS JetStream for Sovereign Event Streaming

- **Status:** Accepted (Phase 2 Foundation — Reconciled through Phase 11)
- **Date:** 2026-12-12
- **Decision Makers:** CTO & Chief Architect, Telemetry & Infrastructure Engineering
- **Related ADRs:** `ADR-001` (Dual Runtime), `ADR-003` (Sovereign Storage), `ADR-005` (Dual Deployment Profiles)

---

## 1. Context & Workload Requirements

GovShield AI's telemetry pipeline connects thousands of Linux and Windows endpoints through `services/ingest` to the `services/api` Sigma correlation workers and TimescaleDB persistence tier. The streaming broker must satisfy four demanding sovereign deployment criteria simultaneously:

1. **Throughput & Burst Resilience:** Design target of 5,000 EPS sustained / 10,000 EPS burst with durable at-least-once delivery, explicit `PubAck` semantics, and deterministic backpressure (never silently dropping events during PostgreSQL maintenance or traffic spikes).
2. **Low Operational Footprint for Pilots & Air-Gapped Enclaves:** Must deploy cleanly inside a single hardened VM via Docker Compose (`infrastructure/docker/docker-compose.platform.yml`) for 30–60 day bank/ministry pilots AND scale cleanly to a 3-node Raft HA Kubernetes cluster via Helm (`infrastructure/helm/govshield-platform/`).
3. **Hard Multi-Tenant Subject Isolation:** Every ministry or bank agency's telemetry must be logically partitioned at the messaging layer with strict subject permissions and dead-letter quarantine.
4. **Zero JVM Dependency:** Avoiding multi-GB JVM heaps and complex ZooKeeper/KRaft partition-rebalance operations reduces operational failure modes for lean government SRE teams.

---

## 2. Decision

Adopt **NATS Server with JetStream** (file-backed Raft replication in HA clusters) as the canonical sovereign event streaming backbone instead of Apache Kafka or RabbitMQ.

### Canonical Subject Naming & Tenant Isolation Topology
- **Raw telemetry stream (`GOVSHIELD_TELEMETRY`):** `govshield.v0.tenants.<tenant_id>.events.<event_type>`
- **Correlated alerts stream:** `govshield.v0.tenants.<tenant_id>.alerts.<severity>`
- **Dead-letter quarantine (schema/poison messages):** `govshield.v0.tenants.<tenant_id>.dlq`

### Delivery & Acknowledgment Contract
1. **Synchronous Publish Confirmation:** `services/ingest` waits for JetStream `PubAck` before returning HTTP `202 Accepted` and before recording the event ID in its bounded LRU deduplication cache. If NATS is unavailable, ingest fails closed with HTTP `503 Service Unavailable`, signaling endpoint agents to retain events safely in local disk spool (`GOVSHIELD_AGENT_SPOOL_DIR`).
2. **Durable Pull Consumers (`govshield-api-correlator`):** Workers pull bounded batches, preserve W3C `traceparent` headers, and explicitly signal:
   - `ack()` after successful database persistence and Sigma evaluation.
   - `nak(delay=5s)` on transient database/pool saturation errors.
   - `term()` + DLQ publication on permanent schema corruption so a single malformed payload never blocks the stream.

---

## 3. Alternatives Considered

| Option | Pros | Rejection Rationale |
| :--- | :--- | :--- |
| **Apache Kafka (KRaft)** | Industry-standard massive scale, rich ecosystem | High baseline RAM/CPU overhead (multi-GB JVM per broker), heavier air-gap upgrade and partition-rebalance complexity for single-VM pilots |
| **Redis Streams** | Lightweight, already used for revocation/rate limiting | Mixing high-volume durable telemetry streams into the latency-critical auth-revocation Redis cluster violates failure-domain isolation |
| **Direct HTTP Ingest -> PostgreSQL** | Fewer moving parts | Couples endpoint bursts directly to relational DB locks; causes telemetry loss during DB maintenance or schema upgrades |

---

## 4. Consequences & Operational Invariants

- **Minimal Footprint:** Baseline NATS JetStream memory usage (`<150 MB` in pilot mode) fits comfortably alongside TimescaleDB, Keycloak, and MinIO on a single pilot host.
- **Built-In Replay & Forensics:** JetStream file storage enables deterministic replay of recent telemetry windows into new Sigma detection rules during incident hunts.
- **Security Posture:** Production deployments enforce TLS 1.3 transport encryption, token/NKey authentication via Vault `ExternalSecret`, and Kubernetes `NetworkPolicy` allowing NATS connections strictly from `govshield-ingest` and `govshield-api` pods.
- **Monitoring:** Readiness probes (`/readyz`) and Prometheus alerts (`GovShieldNatsConsumerDisconnected`, `GovShieldNatsConsumerRetryBacklog`) detect broker disconnect or consumer lag before disk retention limits are reached.
