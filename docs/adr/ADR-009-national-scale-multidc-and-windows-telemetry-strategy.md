# ADR-009: National-Scale Multi-DC Architecture, eBPF ABI v2, and Windows Telemetry Strategy

- **Status:** Implemented for **Phase 2A** (`govshield-correlator`), **Phase 2B Windows Telemetry** (`agents/windows-endpoint/` + Windows Sigma rules), **Phase 2C Part 1** (RFC 6962 Batch Merkle WORM Anchoring), & **Phase 2C Part 2** (Sovereign ClickHouse Warm/Cold Telemetry Tier + Multi-DC NATS/Helm Topology); **Linux eBPF ABI v2 (`MED-05`) Proposed** (Requires Kernel BTF CI & Infrastructure Approval)
- **Date:** 2026-12-15
- **Authors:** GovShield AI Principal Architecture & Sovereign Infrastructure Engineering
- **Supersedes / Extends:** Extends `ADR-008` (Canonical Sovereign Production Control Plane); closes audit planning items `P2.4`, `P2.5`, and `MED-05` design specification.
- **Implementation State:** **Phase 2A** (`services/api/app/workers/correlator_main.py` + `templates/correlator.yaml`), **Phase 2B Windows Collector & Rules** (`agents/windows-endpoint/` passive Go Sysmon/EVTX/FIM collector over `:8081` mTLS + 3 sovereign Windows Sigma rules `gs-win-*`), **Phase 2C Part 1** (`services/api/app/core/merkle.py` + opt-in `GOVSHIELD_MERKLE_BATCH_ANCHORING` + `POST /api/v1/audit/merkle/verify` + Console verifier), and **Phase 2C Part 2** (`database/clickhouse/001_telemetry_events.sql`, `infrastructure/nats/nats-supercluster.conf`, `services/api/app/repositories/telemetry_tier.py`, `values-multidc.yaml`, and pipeline/correlator cold-tier wiring) are **IMPLEMENTED** in repository code & IaC (subject to live ClickHouse/Multi-DC K8s staging verification). Linux **eBPF ABI v2** (`MED-05`, pending multi-kernel `clang` + `bpftool` CI matrix) remains **Proposed**; 312-byte eBPF ABI v1 is untouched.

---

## 1. Context & Problem Statement

Following Stage 2 Production Readiness Remediation, GovShield AI's canonical Track A stack (`services/ingest` Go Gateway, NATS JetStream, `services/api` FastAPI + PostgreSQL 16 with RLS + PgBouncer, `apps/console` Next.js 16, `agents/linux-endpoint` Go + eBPF Sentinel, and `apps/corporate-web`) is architecturally hardened for **controlled pilot deployments (100–500 endpoints)** and **single-DC medium production deployments (5,000–30,000 endpoints)** once staging verification gates pass.

Three deliberate architectural boundaries remain before enterprise heterogeneous fleets and national-scale deployment (100,000–300,000+ endpoints across Bangladesh ministries, financial institutions, and Critical Information Infrastructure):

1. **Linux-Only Endpoint Telemetry (`P2.4`):** Only `agents/linux-endpoint/` (Linux x86_64/arm64, kernel ≥ 5.10 with BTF/CO-RE) is implemented today. Government ministries, banks, and SOC workstations operate large Windows Server and Windows Desktop fleets requiring native telemetry without compromising Linux Sentinel simplicity or mTLS ingestion boundaries.
2. **eBPF Ring-Buffer ABI v1 Size Limit (`MED-05`):** The current Linux eBPF sensor (`agents/linux-endpoint/bpf/govshield_sensor.bpf.c`, bridged via `govshield_ebpf_bridge.c` and decoded by `internal/ebpf/consumer.go`) enforces a fixed **312-byte** C/Go binary struct capturing `execve` `filename` and IPv4 tuples, without full multi-argument `argv` vectors or native IPv6 address tuples. Expanding this struct requires coordinated C/Go ABI versioning and multi-kernel BTF matrix CI (`clang` + `go test -race`).
3. **Single-DC & Transactional Serialization Limits at National Scale (`P2.5`):** At 100,000–300,000+ endpoints (estimated 100k–450k+ EPS peak), running detection/correlation inside the API pods, appending per-event WORM hash-chain rows under PostgreSQL advisory locks, and storing 180–365 days of raw telemetry in a single-DC PostgreSQL primary will saturate WAL throughput, lock queues, and single-site disaster recovery tolerances.

---

## 2. Decision Part A — eBPF Sensor ABI v2 (`MED-05`)

### 2.1 Versioned Ring-Buffer Wire Header
Do **not** mutate the existing 312-byte ABI v1 record in-place without an explicit version discriminator. Introduce a versioned ring-buffer envelope:

- `abi_version` (`u16`): `1` (legacy 312-byte struct) or `2` (expanded record).
- `record_len` (`u16`): exact payload byte length verified by the Go consumer before decoding.
- `event_type` (`u16`), `flags` (`u16`): bitmask indicating truncation (`FLAG_ARGV_TRUNCATED`), IPv6 presence (`FLAG_IPV6`), or cgroup/namespace resolution status.
- **Multi-Arg `argv` Capture:** Bounded loop (`#pragma unroll`, max 8 arguments × 64 bytes = 512 bytes, total bounded buffer ≤ 1024 bytes) reading `const char *const *argv` via `bpf_probe_read_user_str` with strict verifier-safe bounds checks and NUL-delimited packing.
- **Dual-Stack IPv4/IPv6 Socket Telemetry:** Unified 16-byte `src_ip[16]` / `dst_ip[16]` + `address_family` (`AF_INET` / `AF_INET6`) capturing `tcp_v6_connect` alongside `tcp_v4_connect`.

### 2.2 Mandatory Verification Gate Before Merging ABI v2
- Static compile-time assertion (`_Static_assert(sizeof(struct govshield_event_v2) == EXPECTED_SIZE, "ABI mismatch")`) in C paired with a Go `unsafe.Sizeof` / binary decode table-driven test.
- Verified with `clang -O2 -g -target bpf` + `bpftool` verifier load + `go test -race ./...` across a minimum kernel matrix: Ubuntu 22.04 LTS (5.15), Ubuntu 24.04 LTS (6.8), and RHEL 9 / Rocky 9 (5.14 backport BTF).

---

## 3. Decision Part B — Native Windows Endpoint Telemetry Collector (`P2.4`)

### 3.1 Architecture & Isolation
Build a dedicated, separate deployable unit under `agents/windows-endpoint/` (never bolted onto `agents/linux-endpoint/`).

- **Language & Packaging:** Go (`windows/amd64` + `windows/arm64`) compiled as a native Windows Service (`golang.org/x/sys/windows/svc`), packaged as an Authenticode-signed MSI (`WiX v4`) with Group Policy (GPO) / SCCM / Intune silent deployment templates and Cosign + CycloneDX SBOM provenance.
- **Telemetry Sources (Passive / Read-Only by Default):**
  - **Windows ETW (Event Tracing for Windows):** `Microsoft-Windows-Kernel-Process`, `Microsoft-Windows-Kernel-Network`, `Microsoft-Windows-PowerShell` (ScriptBlock Logging 4104), and `Microsoft-Windows-Threat-Intelligence` (where ELAM-signed driver approval exists).
  - **Sysmon Event Channel Adapter (Phase 1 Fast-Track):** Native Windows Event Log (`EvtSubscribe`) ingestion of `Microsoft-Windows-Sysmon/Operational` (Event IDs 1, 3, 7, 8, 10, 11, 12–14, 22) + Windows Security Log (4624, 4625, 4672, 4688, 4697, 7045).
  - **File Integrity Monitoring (FIM):** `ReadDirectoryChangesW` with SHA-256 hashing over sovereign watchlists (`C:\Windows\System32\drivers\etc`, IIS/Exchange webroots, Scheduled Tasks, Run keys).
- **Zero-Change Ingestion Contract:** Normalize all Windows telemetry into the existing canonical **OCSF `EventV0`** JSON contract (`packages/contracts/`) and ship over the existing `:8081` **mTLS** Go Ingestion Gateway (`services/ingest/`) with the same tenant-bound X.509 client certificate SAN (`urn:govshield:tenant:<tenant_id>`), disk-backed BoltDB/SQLite offline spool, and exponential backoff.
- **Operational Safety:** Strictly passive monitoring by default. No autonomous host isolation, process termination, or registry mutation without signed, human-approved SOAR workflow authorization (consistent with GovShield security doctrine).

---

## 4. Decision Part C — National-Scale Multi-DC Sovereign Architecture (`P2.5`)

Designed for **100,000–300,000+ endpoints** (planning target: 150k sustained / 450k burst EPS) across sovereign Bangladesh facilities (e.g., Tier-IV National Data Center Kaliakoir + secondary Tier-III/IV sovereign DC in Jessore/Dhaka).

### 4.1 Decoupled Ingestion & Correlation Plane
- **Regional Edge Ingest Gateways (`services/ingest`):** Stateless HPA pools behind L4 TLS passthrough load balancers terminating endpoint mTLS; publish to local **NATS JetStream** 5-node cluster (RF=3, NVMe Raft storage) linked to the peer DC via NATS JetStream **Leaf Nodes / Supercluster Gateways** for cross-DC stream mirroring.
- **Dedicated `govshield-correlator` Worker Fleet:** Extract the NATS JetStream consumer (`services/api/app/workers/nats_consumer.py`) out of the interactive API deployment into an independently autoscaled Kubernetes Deployment (KEDA scaled on NATS JetStream consumer lag) so ingestion spikes cannot starve analyst SOC UI/API latency.

### 4.2 Tiered Sovereign Storage & Batch Merkle WORM Anchoring
- **Hot Control-Plane & Case Store (PostgreSQL 16 HA + Patroni + PgBouncer):** Dedicated exclusively to multi-tenant RBAC, incidents, cases, approvals, playbooks, asset inventory, and audit metadata — preserving full PostgreSQL RLS (`with_check`) isolation. Streaming synchronous replication locally + asynchronous WAL archiving (pgBackRest encrypted) to the peer sovereign DC (RPO ≤ 15s, RTO ≤ 15m).
- **Warm/Cold High-Volume Telemetry Store (ClickHouse Cluster or Partitioned TimescaleDB Tier):** Route high-cardinality raw OCSF endpoint telemetry (`events`) into daily/hourly partitioned columnar storage (ClickHouse ReplicatedMergeTree with tenant shard/sort keys `(tenant_id, toDate(occurred_at), event_id)` and ZSTD compression, achieving ~10–15× storage reduction over row-oriented Postgres) with automated tiering to sovereign MinIO S3 Object Lock (WORM Compliance Mode) after 30–90 days and 365+ day retention per Bangladesh regulatory requirements.
- **Batch Merkle-Tree WORM Chaining:** Replace per-event PostgreSQL advisory-lock serialization on the audit/evidence hash chain with **tenant-scoped micro-batch Merkle roots** (e.g., 1,000 events or 1-second windows): each leaf retains its deterministic SHA-256 digest and Merkle inclusion proof, while the batch root chains sequentially into PostgreSQL and signs via sovereign HSM / KMS. This preserves mathematical tamper-evidence while removing single-row lock contention above 10,000 EPS.

### 4.3 Multi-DC Governance, Sovereignty & Readiness Gates
- **Data Residency:** 100% of telemetry, forensic evidence, AI inference payloads, backups, and HSM keys remain physically within sovereign Bangladesh data centers; zero egress to foreign SaaS or external LLM endpoints without explicit documented governance approval.
- **Compliance Alignment Targets (Evidence-Gated, Never Self-Certified):** Cyber Security Act (CSA 2023), Bangladesh Bank ICT Security Guidelines, and BGD e-GOV CIRT national incident reporting schemas (`STIX 2.1` / `TAXII 2.1` federation).
- **Mandatory Load & Chaos Sign-Off Before National Rollout:**
  1. Sustained 72-hour soak test at target EPS with zero dropped JetStream messages and p99 ingest-to-alert latency < 5s.
  2. Live DC-failover chaos drill (simulated primary DC network partition + Patroni promotion + NATS gateway failover + MinIO cross-site replication verification).
  3. Cross-tenant isolation penetration test across PostgreSQL RLS, ClickHouse row policies, NATS subjects, and MinIO bucket prefixes.

---

## 5. Consequences & Migration Path

- **Zero Breaking Changes Today:** Existing pilot and medium-production deployments continue running unmodified on `ADR-008` Track A without ClickHouse, multi-DC NATS, or Windows agents.
- **Incremental Adoption Order:**
  1. **Phase 2A:** Deploy `govshield-correlator` as a separate K8s Deployment using the existing `services/api` image (configuration split only).
  2. **Phase 2B:** Implement `agents/windows-endpoint/` (Sysmon + Security Log ETW -> OCSF `EventV0` over `:8081` mTLS) and eBPF ABI v2 (`MED-05`) with full `clang` + BTF kernel matrix CI.
  3. **Phase 2C:** Introduce ClickHouse telemetry tier, batch Merkle WORM anchoring, and dual-DC Patroni + NATS Supercluster topology with formal DR failover sign-off.
