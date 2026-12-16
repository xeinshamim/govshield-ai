# GovShield AI — Prioritized File-by-File Remediation Plan

- **Audit Date:** 2026-12-15
- **Execution Gate:** **STAGE 1 AUDIT COMPLETE — NO CODE MODIFIED.** Implementation of P0/P1/P2 phases below requires explicit user approval, especially items flagged `[REQUIRES ARCHITECTURAL APPROVAL]`.

---

## Phase P0 — Immediate Pilot-Unblocking Fixes (Required for Controlled Pilot `CONDITIONAL GO -> GO`)

| Order | Finding ID | Target Files | Exact Change Required | Verification & Regression Tests |
|---|---|---|---|---|
| **P0.1** | `CRIT-01` | `services/ingest/cmd/ingest/main.go`, `infrastructure/helm/govshield-platform/templates/deployments.yaml`, `infrastructure/helm/govshield-platform/templates/services.yaml`, `infrastructure/helm/govshield-platform/values.yaml` | Add dedicated internal admin listener (`GOVSHIELD_ADMIN_LISTEN_ADDR=:9091`) serving `/healthz`, `/readyz`, and fail-closed `/metrics`, keeping `:8081` strictly mTLS for `/v0/ingest*`. Point Kubelet liveness/readiness probes and `ServiceMonitor` to port `9091`. | Go unit test confirming admin port responds over HTTP while `:8081` enforces `RequireAndVerifyClientCert`; `helm template` & kind/staging pod readiness with `ingest.mtls.enabled=true`. |
| **P0.2** | `CRIT-02` | `services/ingest/cmd/ingest/main.go`, `services/ingest/cmd/ingest/main_test.go` | Move `deduper.MarkIfNew(...)` strictly **after** `publisher.PublishEvent(...)` succeeds in both `POST /v0/ingest` and `POST /v0/ingest/batch` (letting JetStream `Nats-Msg-Id` handle in-flight dedup). | Go `-race` test proving failed publish (`503`) followed by retry of identical `event_id` succeeds (`202`, `duplicate: false`). |
| **P0.3** | `HIGH-05` | `services/ingest/cmd/ingest/main.go`, `services/ingest/cmd/ingest/main_test.go` | Fail closed (`401`) on `/metrics` when `GOVSHIELD_METRICS_SCRAPE_TOKEN` is unset; reject shared bearer token when mTLS is enabled (or require explicit dev flag); add per-tenant & per-agent token-bucket rate limiter returning `429`. | Go `-race` negative tests for unauth `/metrics`, shared-token tenant isolation, and `429` burst throttling. |
| **P0.4** | `HIGH-01` | `src/server/v1Router.ts`, `src/server/__tests__/securityRemediation.test.ts` | Pass explicit least-privilege `allowedRoles` arrays (+ MFA on `cases/seal` and `operations/bulletins`) to `authorizeTenantAccess` on lines `4625, 4816, 4856, 4893, 4933, 4988`. | Node/TS negative RBAC tests proving `AUDITOR`/`VIEWER` receive `403` on all 6 endpoints. |
| **P0.5** | `HIGH-03` | `database/migrations/013_fix_migration_010_rls_and_guc.sql` *(additive — never edit applied migrations)*, `.github/workflows/ci-platform.yml` | Replace all 7 RLS policies from Migration `010` with explicit `USING (...) WITH CHECK (...)`, use safe `govshield_active_tenant_uuid()` (no raw `::uuid` casts), and unify `soc.set_request_tenant_context()` to set both `app.current_tenant_id` and `app.current_tenant_key`. | Live TimescaleDB CI test checking non-null `with_check` across 100% of RLS tables + non-UUID tenant slug safety. |
| **P0.6** | `HIGH-04` | `services/api/app/main.py`, `services/api/app/repositories/storage.py`, `services/api/tests/` | (1) Key pre-auth rate limits by verified peer IP / trusted proxy CIDR only (never hash unverified `Bearer` strings); (2) enforce streaming byte-count cap for chunked bodies; (3) add bounded cursor pagination (`limit <= 500`, `after_id`) to `GET /api/v1/alerts` and `GET /api/v1/audit/logs`, and stream/DB-verify `verify-chain`. | Python `unittest` negative tests for fake-Bearer rotation (`429`), chunked >256 KiB (`413`), and bounded pagination on alerts & audit logs. |
| **P0.7** | `HIGH-06` | `.github/workflows/ci-platform.yml`, `.github/workflows/devsecops-pipeline.yml` | Execute full 9-job CI pipeline on GitHub Actions runners (`go test -race`, `clang` eBPF compile, live TimescaleDB migrations x2 + RLS, `helm lint`/`template`, `apps/console` & `apps/corporate-web` builds, Trivy `CRITICAL,HIGH`) and archive green verification artifacts. | 9/9 CI jobs green on commit SHA. |

---

## Phase P1 — Small-Scale Production Hardening (`BLOCK -> CONDITIONAL GO / GO`)

| Order | Finding ID | Target Files | Exact Change Required | Architectural Approval? |
|---|---|---|---|---|
| **P1.1** | `HIGH-08` | `docs/adr/ADR-008-canonical-production-control-plane.md`, `README.md`, `DEPLOYMENT.md` | Formalize **Track A** (`services/ingest` + `services/api` + `apps/console` + `agents/linux-endpoint`) as sole sovereign production runtime; mark Root Express (`server.ts`, `infrastructure/k8s/production-stack.yaml`) as development/prototype portal or schedule controlled feature migration. | **YES — [REQUIRES ARCHITECTURAL APPROVAL]** |
| **P1.2** | `HIGH-02` | `src/server/{soar,threatVuln,registry,caseAsm,operations,identityGovernance}Service.ts` *(if Root Express remains active)* OR retire `infrastructure/k8s/production-stack.yaml` | Wire remaining 6 Express services to PostgreSQL (`007`/`011`) with fail-closed startup and remove `.govshield-data` JSON file writes — OR retire Root Express from Kubernetes production per `P1.1`. | **YES — [REQUIRES ARCHITECTURAL APPROVAL]** |
| **P1.3** | `HIGH-07` | `infrastructure/helm/govshield-platform/templates/{networkpolicies,deployments}.yaml`, `values.yaml` | Add Prometheus monitoring & Ingress Controller selectors + Vault (`8200`) / OTel (`4317`/`4318`) egress rules to `networkpolicies.yaml`; wire `GOVSHIELD_NATS_TLS_*` secret mounts and `https://` internal endpoints in `deployments.yaml` / `values.yaml`. | Recommended (minor config) |
| **P1.4** | `MED-01` | `services/api/app/core/oidc.py`, `services/api/app/main.py`, `apps/console/src/lib/oidcSession.ts` | Back `revoke_jti`/`is_jti_revoked` with Redis TTL keys + add signed OIDC Back-Channel Logout endpoint; fail closed in `apps/console` when `GOVSHIELD_OIDC_REDIRECT_URI` is unset in production. | **YES — [REQUIRES ARCHITECTURAL APPROVAL]** (adds Redis auth dependency) |
| **P1.5** | `MED-02` | `services/ingest/internal/stream/publisher.go`, `services/api/app/workers/nats_consumer.py`, `values.yaml` | Parameterize `GOVSHIELD_NATS_STREAM_REPLICAS` (default `3` in Helm, `1` in single-node dev) and unify `duplicate_window=10m` across Go & Python. | No |
| **P1.6** | `MED-03` | `services/api/app/workers/nats_consumer.py`, `services/api/app/repositories/storage.py` | Process fetched NATS batches concurrently with bounded `asyncio.Semaphore` and bulk `INSERT` / `COPY` for `security_events`; add PgBouncer guidance/manifest before HPA > 4 replicas. | **YES — [REQUIRES ARCHITECTURAL APPROVAL]** |
| **P1.7** | `MED-04`, `MED-05`, `MED-08`, `MED-07` (web) | `package.json`, `bun.lock` (delete), `agents/linux-endpoint/cmd/agent/main.go`, `apps/console/src/lib/i18n.ts`, `apps/console/README.md`, `apps/corporate-web/src/app/api/contact/route.ts` | Delete `bun.lock` & fix TS peer-dep mismatch; use fresh 5s timeout context on agent shutdown `flushRing()` + sensible default Linux FIM paths; align Console copy with BFF `HttpOnly` cookie; fail closed (`503`) on `corporate-web` `/api/contact` in prod if SMTP/sink unconfigured. | No |

---

## Phase P2 — Enterprise & National-Scale Hardening

| Order | Finding ID | Target Area | Key Deliverable | Architectural Approval? |
|---|---|---|---|---|
| **P2.1** | `MED-06` | `apps/console/next.config.ts`, `apps/corporate-web/next.config.ts`, `vite.config.ts` | Add Console HSTS & `object-src 'none'`, migrate to nonce CSP (`middleware.ts`), and split oversized Vite bundles (<250 kB gzipped). | No |
| **P2.2** | `MED-07`, `LOW-01` | All `Dockerfile`s, `values-production.yaml`, `cd-release-rollback.yml` | Pin all `FROM` base images and Helm chart app images to immutable `@sha256:` digests; enable `externalSecrets` and `drBackup` by default in `values-production.yaml`. | No |
| **P2.3** | `LOW-02`, `LOW-03` | `database/migrate.sh`, staging load & DR harnesses | Add pre-migration snapshot/rollback policy, live TimescaleDB compression/retention tests, 24h networked k6/Go soak test, and timed live DR backup/restore drill verifying RPO/RTO & WORM chain. | No |
| **P2.4** | `MED-05` (eBPF), `INFO-01` | `agents/linux-endpoint/bpf/`, Windows collector strategy, External VAPT & ISO 27001 | Expand eBPF event struct for multi-arg `argv` + IPv6 (`dst_ipv6`); define Windows endpoint telemetry architecture; complete independent VAPT & accredited ISO/IEC 27001 audit. | **YES — [REQUIRES ARCHITECTURAL APPROVAL]** |
| **P2.5** | National Scale | Multi-DC BD Architecture (`100k–300k+` endpoints) | Decouple stateless `govshield-correlator` worker fleet, add ClickHouse/sharded TimescaleDB cold tier, batch Merkle WORM anchoring, and active-active multi-DC sovereign failover drills. | **YES — [REQUIRES ARCHITECTURAL APPROVAL]** |
