# GovShield AI — Backend & Services Engineering Audit

- **Audit Date:** 2026-12-15
- **Services Audited:**
  1. Track A Python FastAPI Control Plane (`services/api/`)
  2. Root Node.js / Express Portal Backend (`server.ts`, `src/server/`)
  3. Enterprise Console BFF (`apps/console/src/app/api/`, `apps/console/src/lib/`)

---

## 1. Service-by-Service Engineering Evaluation

### A. Track A Core Control Plane API (`services/api/`)
- **Strengths:**
  - Fail-closed startup (`main.py:38-43`): refuses to start without `GOVSHIELD_DATABASE_URL` unless `GOVSHIELD_TESTING=1`.
  - Strict Pydantic v2 models with `ConfigDict(extra="forbid")` preventing mass assignment (`main.py:96-135`).
  - Pooled `psycopg_pool.ConnectionPool` (`min_size=2, max_size=20`, `statement_timeout=10000ms`) with per-transaction `SET LOCAL app.current_tenant_id` (`storage.py:171-225`).
  - Clean lifespan graceful shutdown draining `nats_consumer`, closing detection engine, rate limiter, repository, and approval registry (`main.py:138-161`).
  - Durable NATS JetStream pull consumer (`nats_consumer.py`) distinguishes permanent validation/auth errors (`msg.term()`) from transient DB failures (`msg.nak(delay=5)`), and runs blocking DB pipeline calls via `asyncio.to_thread()` so the asyncio loop does not freeze.
  - Sovereign AI advisor (`ai/service.py`) sanitizes prompt injections, validates JSON/citations, and automatically falls back to deterministic rule playbooks when local Ollama/vLLM is unavailable.
  - 43/43 Python unit & integration tests pass live (`EXIT 0`).
- **Defects Confirmed:**
  - `HIGH-04`: Rate-limit bypass via arbitrary `Bearer` header hashing before JWT verification + client-spoofable `X-Forwarded-For`; `Content-Length`-only payload cap bypassed by chunked encoding; unbounded `GET /api/v1/audit/logs` & `verify-chain` SQL query; missing pagination on `GET /api/v1/alerts` (silent `LIMIT 200`).
  - `MED-01`: Process-local `_REVOKED_JTIS` set with no Redis sync or backchannel-logout endpoint.
  - `MED-02`: `nats_consumer.py:200-208` creates `GOVSHIELD_TELEMETRY` stream with default 1 replica and 2m duplicate window (drifting from Go publisher's 10m window).
  - `MED-03`: Serial message loop in `_consume_loop` (`for msg in msgs: await self.process_message(msg)`) + per-tenant `pg_advisory_xact_lock` on `audit_logs` creates severe throughput ceiling under real networked DB latency.

### B. Root Node.js / Express Backend (`server.ts`, `src/server/`)
- **Strengths:**
  - Native Node 22 ESM execution (`NODE_ENV=production node server.ts`) boots cleanly (`make smoke-boot` passed live: `/api/health`=200, `/metrics`=401/200, restricted docs=404).
  - 42/42 Node/TS tests pass live (`EXIT 0`), `tsc --noEmit` passes (`EXIT 0`), `npm audit` shows 0 vulnerabilities.
  - Core SOC, Forensic, Detection, and Governance stores wire `pgClientManager` with parameterized SQL.
- **Defects Confirmed:**
  - `HIGH-01`: 6 mutation endpoints in `src/server/v1Router.ts` (`4625, 4816, 4856, 4893, 4933, 4988`) omit role-level RBAC (`allowedRoles`).
  - `HIGH-02`: 6 services lack PostgreSQL persistence (see detailed finding below).
  - `HIGH-08`: Overlaps with Track A Python API with divergent RBAC/Auth/Schema contracts.

---

## 2. Detailed Backend Findings

### Finding `HIGH-02` — Non-Durable In-Memory & Local-Disk JSON Persistence Across 6 Express Services Breaks Multi-Replica HA
- **Unique ID:** `HIGH-02`
- **Title:** Six Root Express Services Rely on Pure In-Memory Maps or Synchronous Local-Disk JSON Files, Causing Split-Brain and Data Loss Under Multi-Replica Kubernetes
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:**
  - `/src/server/soarService.ts` (in-memory only)
  - `/src/server/threatVulnService.ts` (in-memory only)
  - `/src/server/registryService.ts` (in-memory only)
  - `/src/server/caseAsmService.ts` (local `.govshield-data/` JSON via `fs.writeFileSync`)
  - `/src/server/operationsService.ts` (local `.govshield-data/` JSON via `fs.writeFileSync`)
  - `/src/server/identityGovernanceService.ts` (local `.govshield-data/` JSON via `fs.writeFileSync`)
  - `/infrastructure/k8s/production-stack.yaml:84, 146-153`
- **Exact code references:**
  - `src/server/soarService.ts`, `threatVulnService.ts`, `registryService.ts`: zero `pgClientManager` imports; state lives in module-level Maps/arrays.
  - `src/server/caseAsmService.ts`, `operationsService.ts`, `identityGovernanceService.ts`: persist state via synchronous `fs.writeFileSync` into `.govshield-data/*.json`.
  - `infrastructure/k8s/production-stack.yaml:84, 146-153`: deploys `replicas: 4` (HPA up to `16`) with per-pod `emptyDir` mounted at `/app/.govshield-data`.
- **Technical evidence:** Even though PostgreSQL tables already exist in Migration `007_soar_playbooks_and_approvals.sql` and Migration `011_security_cases_and_asm.sql`, the corresponding Express services were never wired to PostgreSQL. Synchronous `fs.writeFileSync` also blocks the Node.js event loop on every write.
- **Impact:** Under any multi-replica deployment (4–16 pods) or container restart: (a) SOAR playbooks, pending response approvals, vulnerability records, and asset registries vanish completely; (b) Security cases, ASM scans, bulletins, and identity governance updates written to Pod A are invisible on Pods B–D and permanently destroyed on pod eviction/redeployment.
- **Exploitability or failure scenario:** An incident commander creates a SOAR containment approval on Pod 1; the second approver's request lands on Pod 2 and returns `404 Not Found`. During a rolling upgrade, all active SOAR approvals and investigation cases stored in `emptyDir` are permanently lost.
- **Recommended remediation:** Either (Option A — recommended per `HIGH-08`) retire Root Express from production and implement needed SOAR/Case/ASM features inside Track A `services/api` backed directly by PostgreSQL Migrations `007` and `011`; OR (Option B) refactor all 6 Express services to use `pgClientManager` repositories with fail-closed startup requiring `DATABASE_URL` in production and zero local JSON writes.
- **Required regression tests:** Multi-instance persistence integration test verifying records created on Service Instance A are immediately readable on Service Instance B via PostgreSQL after Instance A restarts.
- **Verification criteria:** Zero in-memory-only or local-filesystem-JSON domain stores remain in any production-deployable backend service.

### Finding `MED-03` — Serial NATS Pull-Loop Processing & Per-Tenant Advisory Lock Contention in `services/api`
- **Unique ID:** `MED-03`
- **Title:** Serial Per-Message Processing in `NATSTelemetryConsumer` and `pg_advisory_xact_lock` Serialization Cap Production Throughput
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/services/api/app/workers/nats_consumer.py`, `/services/api/app/repositories/storage.py`
- **Exact code references:**
  - `services/api/app/workers/nats_consumer.py:232-249` (`for msg in msgs: await self.process_message(msg)`)
  - `services/api/app/repositories/storage.py:222-246` (single-row `INSERT INTO security_events` per message)
  - `services/api/app/repositories/storage.py:440-443` (`SELECT pg_advisory_xact_lock(hashtext(%s))` per `append_audit_log`)
- **Technical evidence:** Although `NATSTelemetryConsumer` pulls up to `batch_size=64` messages per JetStream fetch, line 242 awaits each message strictly sequentially (`await self.process_message(msg)`). Each message opens a DB connection, sets RLS GUC, inserts 1 event, runs detection, potentially inserts an alert, and acquires a tenant-wide PostgreSQL advisory lock to append a hash-chained `audit_logs` row.
- **Impact:** At a realistic 2–5 ms networked DB round-trip, a single API pod's NATS consumer is bounded to ~150–400 EPS (far below the 33,851 EPS achieved by the in-memory `load_benchmark.py`). High-volume tenants triggering alerts contend heavily on `pg_advisory_xact_lock('audit:<tenant_id>')`, causing NATS consumer lag and `ack_wait=30s` redelivery storms.
- **Exploitability or failure scenario:** A burst of 5,000 events/sec from 1,000 pilot endpoints triggers 500 alerts/sec; serial consumer processing plus advisory-lock contention causes NATS `ack_wait` timeouts, duplicate redeliveries, and delayed SOC alerting (>60 seconds lag).
- **Recommended remediation:**
  1. Refactor `NATSTelemetryConsumer` to process fetched batches with bounded concurrency (`asyncio.Semaphore`) and bulk-insert `security_events` via PostgreSQL `COPY` / multi-row `INSERT ... ON CONFLICT DO NOTHING`.
  2. Decouple high-frequency telemetry ingestion from control-plane HTTP API pods into a dedicated horizontally scalable worker deployment (`govshield-correlator`), and batch WORM audit Merkle/hash-chain commits per tenant window rather than locking per individual event.
- **Required regression tests:** Networked load test against live TimescaleDB + NATS JetStream measuring sustained EPS, consumer lag, and p99 alert latency under multi-tenant burst traffic.
- **Verification criteria:** Sustained >=2,500 EPS per correlator replica against networked TimescaleDB with zero `ack_wait` redeliveries and p99 alert latency <2s.
