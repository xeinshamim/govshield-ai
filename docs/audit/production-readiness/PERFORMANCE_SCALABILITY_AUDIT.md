# GovShield AI — Performance, Load & Scalability Audit

- **Audit Date:** 2026-12-15
- **Target Scales Assessed:**
  - Pilot: 100–500 endpoints (~100–500 EPS steady, ~1,500 EPS burst)
  - Small Production: 500–5,000 endpoints (~500–5,000 EPS steady, ~15,000 EPS burst)
  - Enterprise Production: 5,000–30,000 endpoints (~5,000–30,000 EPS steady, ~75,000 EPS burst)
  - National Scale (Bangladesh): 100,000–300,000+ endpoints (~100,000–300,000+ EPS steady, ~1,000,000 EPS burst)

---

## 1. Benchmark Evidence vs. Real-World Reality

### Live Benchmark Executed During Audit
Command: `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 services/api/benchmarks/load_benchmark.py --events 2000 --tenants 3`
- **Result (`EXIT 0`):** 2,000 events processed (`1,901` unique, `99` duplicates), `297` alerts generated, `0` errors, **`33,850.99 EPS`**, p50 `0.0164 ms`, p99 `0.1818 ms`, `worm_chain_all_valid: true`.
- **CRITICAL CAVEAT:** This benchmark runs strictly in-process against **`InMemorySovereignRepository`** (Python dicts in RAM) with **zero network I/O, zero TLS handshakes, zero NATS JetStream persistence, zero PostgreSQL/TimescaleDB disk writes, and zero advisory-lock contention**. It measures pure Python Sigma rule CPU speed ONLY and **MUST NOT** be cited as proof of production or national-scale throughput.

---

## 2. Bottleneck & Scalability Analysis

| Tier / Component | Current Architecture | Bottleneck Identified | Estimated Safe Ceiling (Current Code) | Blocking Findings |
|---|---|---|---|---|
| **Go Ingest Gateway** (`services/ingest`) | Go HTTP + TLS 1.3 mTLS + synchronous `js.PublishMsg` per event in batch (`main.go:389`) | Sequential sync `PublishMsg` inside batch loop (100 RTTs per batch instead of `PublishMsgAsync` pipeline); no per-client rate limiting | ~2,000–5,000 EPS/pod (networked JetStream) | `CRIT-02`, `HIGH-05`, `MED-02` |
| **NATS JetStream** | Auto-created `GOVSHIELD_TELEMETRY` with `Replicas: 1` | Single-replica stream fails HA; synchronous consumer pull | ~10k–30k EPS (single stream, non-HA) | `MED-02` |
| **Python Control Plane Consumer** (`services/api`) | Embedded inside FastAPI API pods; serial `for msg in msgs: await process_message(msg)` (`nats_consumer.py:242`); 1 DB `INSERT` per event; per-tenant `pg_advisory_xact_lock` on `audit_logs` | **Primary System Bottleneck.** Serial per-message RTTs (2–5 ms) + single-row inserts + tenant-wide advisory lock on every alert audit write | **~150–400 EPS/pod** against real PostgreSQL | **`MED-03`** |
| **PostgreSQL / TimescaleDB** | Single primary DB (`min_size=2, max_size=20` per pod); unbounded `GET /api/v1/audit/logs` (`storage.py:514`); unverified chunk compression | Unbounded audit reads OOM API pods; single primary cannot sustain >15k–30k single-row inserts/sec without bulk `COPY` & sharding | ~500–3,000 EPS (current single-row inserts) | `HIGH-04`, `MED-03`, `LOW-02` |
| **Root Express Portal** (`server.ts`) | 6 services in-memory / sync `fs.writeFileSync` | Event-loop blocking on disk writes; split-brain across K8s replicas (`emptyDir`) | Single-node dev/demo only | **`HIGH-02`** |
| **Root Vite Frontend** (`src/`) | 4 bundles >500 kB (`index` 777 kB, `SectorModulesPanel` 761 kB) | Slow initial load over government/district WANs | Acceptable on LAN; slow on <5 Mbps WAN | `MED-06` |

---

## 3. Detailed Scalability Finding

### Finding `LOW-03` — Absence of Networked Multi-Replica Load, Soak, Chaos & Live DR Recovery Evidence
- **Unique ID:** `LOW-03`
- **Title:** No Networked End-to-End Load/Soak Testing, Chaos Fault-Injection, or Timed DR Restore Drill Evidence Exists
- **Severity:** `LOW` (Elevated to **Release Gate Blocker** for Small/Enterprise/National Production)
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/services/api/benchmarks/load_benchmark.py`, `/infrastructure/dr/backup-sovereign-state.sh`, `/infrastructure/dr/restore-sovereign-state.sh`
- **Exact code references:**
  - `services/api/benchmarks/load_benchmark.py`: executes strictly in-memory (`GOVSHIELD_TESTING=1`)
  - `.github/workflows/ci-platform.yml:160-162`: executes `DRY_RUN=1` only on DR backup and air-gap scripts
- **Technical evidence:** Zero k6, Locust, Vegeta, or Artillery load scripts exist targeting real networked `ingest -> NATS -> api -> TimescaleDB`; zero chaos failover logs (NATS node kill, PG primary failover) or timed RPO/RTO restore logs exist in the repository.
- **Impact:** Operational SLOs (e.g., 99.9% availability, <5s alert latency, RPO <= 15m, RTO <= 60m) are theoretical design targets rather than empirically measured guarantees.
- **Exploitability or failure scenario:** Under real pilot or enterprise traffic spikes, untested connection-pool exhaustion (`max_size=20` x `12` API pods = `240` PG connections exceeding PostgreSQL default `max_connections=100`!) crashes the database with `FATAL: sorry, too many clients already`.
  - *(Note: `deployments.yaml` HPA scales `api` up to `12` replicas × `20` pool connections = `240` connections — PgBouncer or tuned `max_connections` is mandatory before scaling past 4 API replicas!)*
- **Recommended remediation:**
  1. Add PgBouncer (transaction pooling compatible with `SET LOCAL` per transaction) in front of TimescaleDB before enabling `api` HPA > 4 replicas.
  2. Build a staging k6/Go networked load harness exercising `Agent -> Go Ingest (mTLS) -> 3-node NATS -> Correlator -> TimescaleDB` for a 24-hour soak test.
  3. Execute and archive a live timed DR backup & restore drill (recording actual RPO, RTO, and WORM chain verification post-restore).
- **Required regression tests:** Automated staging soak test (1h minimum for release candidate) asserting zero dropped events, consumer lag <500 msgs, p99 latency <2s, and zero connection-pool errors.
- **Verification criteria:** Signed staging load report + signed DR restore drill report archived under `docs/evidence/`.

---

## 4. National-Scale (100,000–300,000+ Endpoints) Architectural Gap Summary

To reach national-scale Bangladesh deployment (100k–300k+ endpoints, 100k–300k+ EPS sustained), the platform will require future architectural evolution beyond P0/P1 fixes:
1. **Dedicated Horizontally Scalable Correlator Tier:** Split `NATSTelemetryConsumer` out of FastAPI control-plane pods into a dedicated Go/Rust or multi-worker Python ingestion/correlation fleet using async NATS batch pulls and PostgreSQL `COPY` / batched inserts.
2. **Columnar / Sharded Telemetry Backend:** Pair PostgreSQL (control-plane state, RBAC, approvals, alerts) with ClickHouse or multi-node sharded TimescaleDB + S3/MinIO cold Parquet tiers for 300k+ EPS raw telemetry retention.
3. **Merkle-Batch WORM Anchoring:** Replace per-event `pg_advisory_xact_lock` on `audit_logs` with periodic per-tenant Merkle-tree root anchoring to eliminate lock serialization at >1,000 audit writes/sec.
4. **Active-Active Multi-Site Sovereign DC Topology:** Deploy across 2+ Tier-III/IV sovereign Bangladesh data centers (e.g., NDC Kaliakoir + regional DR site) with synchronous/semi-sync metadata replication, NATS Leaf/Supercluster routing, and automated failover drills.
