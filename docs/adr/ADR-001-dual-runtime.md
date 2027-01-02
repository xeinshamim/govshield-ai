# ADR-001: Dual Runtime Architecture (Go Endpoint/Ingest + Python API/Detection)

- **Status:** Accepted (Phase 2 Foundation — Reconciled through Phase 11)
- **Date:** 2026-12-12
- **Decision Makers:** CTO & Chief Architect, Core Platform Engineering, Endpoint Systems Engineering
- **Related ADRs:** `ADR-002` (NATS JetStream), `ADR-006` (Sovereign Local AI), `ADR-008` (Track A vs Track B Runtime Boundary)

---

## 1. Context & Operational Constraints

GovShield AI must operate reliably across two sharply contrasting execution environments inside regulated banks, government ministries, and Critical Information Infrastructure (CII) datacenters:

1. **Host & Edge Telemetry Plane:** Production Linux servers, Windows domain controllers, and branch-office gateways cannot tolerate heavy JVM or interpreted Python runtimes consuming hundreds of megabytes of RAM or introducing garbage-collection latency spikes on live workloads. At the same time, the central telemetry intake gateway must sustain thousands of events per second over TLS 1.3 mutual authentication (mTLS) with strict certificate-to-tenant identity binding and O(1) bounded deduplication.
2. **Control Plane, Detection & Sovereign AI Plane:** Detection engineers, SOC analysts, and governance auditors require rapid Sigma YAML rule parsing, multi-SIEM rule transpilation, STIX/TAXII threat intelligence enrichment, Pydantic v2 strict schema enforcement, PostgreSQL Row-Level Security orchestration, and seamless integration with sovereign local LLM runtimes (`vLLM` / `Ollama`).

A single-language monolith would either bloat host agents and ingest gateways (if built in Python/Node.js) or severely slow detection engineering, YAML rule semantics, and AI guardrail development (if built entirely in Go/Rust).

---

## 2. Decision

Adopt a **strictly contract-bounded Dual Runtime Architecture** across Track A:

1. **Go 1.23+ Runtime for High-Throughput Data & Endpoint Plane:**
   - **Linux Endpoint Agent (`agents/linux-endpoint`):** Compiled static Go binary with CO-RE eBPF ringbuf telemetry (`execve`, `connect`, `unlinkat`) and graceful userspace `/proc` + SHA-256 File Integrity Monitoring (FIM) fallback, backed by bounded local disk spooling (`GOVSHIELD_SPOOL_DIR`).
   - **Windows Endpoint Agent (`agents/windows-endpoint`):** Passive read-only `wevtutil.exe qe` collector across Sysmon, Security, System, and PowerShell channels + SHA-256 FIM, packaged via WiX v4 MSI.
   - **Telemetry Ingest Gateway (`services/ingest`):** Native Go HTTP/mTLS gateway (`:8081` mTLS intake, `:9091` isolated admin/metrics), SPIFFE/OU/CN certificate binding, bounded LRU deduplication recorded strictly post-`PubAck`, and synchronous NATS JetStream publishing.
2. **Python 3.11+ / FastAPI / Pydantic v2 Runtime for Control Plane & Intelligence:**
   - **Control Plane API & Correlator (`services/api`):** FastAPI REST API (`:8000`) and durable NATS pull consumer worker (`:9092`) implementing Sigma rule correlation, OIDC JWKS validation, Redis JTI revocation, four-eyes approval workflows, ISO/IEC 27001 operational readiness exports, and sovereign AI advisory orchestration.

---

## 3. Inter-Service Contract & Security Boundaries

- **Canonical Telemetry Schema:** All events crossing from Go (`agents/*` -> `services/ingest`) into NATS JetStream and consumed by Python (`services/api`) conform strictly to `packages/contracts/schemas/event-v0.schema.json` (`EventV0`, `0.1.0`).
- **Distributed Tracing:** Both runtimes validate and propagate W3C `traceparent` headers over HTTP and NATS message headers so every alert traces deterministically back to the originating endpoint event.
- **Zero Shared Memory / Zero Direct Database Access from Ingest:** `services/ingest` never touches PostgreSQL directly; it validates, authenticates mTLS identity, deduplicates post-ack, and publishes to NATS JetStream, keeping database attack surface isolated behind `services/api`.

---

## 4. Consequences & Trade-Offs

### Positive Outcomes
- Endpoint CPU/RAM design targets (`<2% CPU`, `<100 MB RAM`) are achievable via compiled static Go binaries with zero runtime VM overhead.
- Sigma YAML parsing, STIX/TAXII mapping, Pydantic v2 (`extra="forbid"`) validation, and local `vLLM`/`Ollama` integrations benefit directly from the mature Python security/AI ecosystem.
- Independent horizontal scaling: `services/ingest` scales purely on mTLS connection count and EPS bursts without duplicating Python control-plane memory.

### Operational Trade-Offs & Mitigations
- **Dual Toolchain CI Requirement:** CI/CD pipelines must build and test both Go (`go vet`, `go test -race`, native fuzzing) and Python (`unittest`, `eval/run_eval.py`). Mitigated via pinned multi-stage Dockerfiles (`golang:1.23-*`, `python:3.11-slim@sha256:...`) and unified CI workflows (`.github/workflows/ci-platform.yml`).
- **Schema Drift Risk:** Mitigated via automated contract checks (`npm run contracts:check`), Go fuzzers (`FuzzEventV0UnmarshalAndValidate`), and shared JSON Schema fixtures under `packages/contracts/`.
