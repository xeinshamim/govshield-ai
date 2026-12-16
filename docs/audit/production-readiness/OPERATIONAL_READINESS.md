# GovShield AI — Operational & SRE Readiness Assessment

- **Audit Date:** 2026-12-15
- **Scope:** Observability, Alerting, Incident Runbooks, Backup/DR, Graceful Shutdown, Capacity Management, and Failure Isolation.

---

## 1. Observability & Telemetry Maturity

| Pillar | Present Artifacts | Operational Gaps |
|---|---|---|
| **Metrics (Prometheus)** | `/metrics` in `server.ts`, `/api/v1/metrics` in `services/api`, `/metrics` in `services/ingest`; `infrastructure/monitoring/servicemonitor-and-alerts.yaml` | 1. **`CRIT-01`**: `govshield-ingest` `/metrics` shares mTLS `:8081` port.<br>2. **`HIGH-05`**: `govshield-ingest` `/metrics` fails open if scrape token unset.<br>3. **`HIGH-07`**: `govshield-default-deny-all` blocks Prometheus namespace scrapes to `api` & `ingest`. |
| **Dashboards & SLOs** | `infrastructure/monitoring/grafana-soc-slo-dashboard.json` | Defined in repo, but metrics cannot populate in K8s until `CRIT-01` + `HIGH-07` are resolved. |
| **Distributed Tracing** | W3C `traceparent` propagated across Express, FastAPI (`main.py:247-257`), Go Ingest (`main.go:267-275`), NATS headers, and Python consumer (`nats_consumer.py:112-121`); `infrastructure/monitoring/otel-collector-config.yaml` | App services propagate `traceparent` headers in logs/HTTP, but do not yet emit live OTLP spans via OpenTelemetry SDKs, and `networkpolicies.yaml` blocks egress to OTel Collector (`4317`/`4318`) (`HIGH-07`). |
| **Structured Logging** | Python `logging`, Go `log.Printf`, Express/Next.js JSON logs | Go Ingest & Agent still use unstructured `log.Printf` rather than JSON `log/slog` (reduces SIEM/Loki log-parsing reliability). |
| **Health & Readiness Probes** | `/api/v1/livez` + `/api/v1/readyz` (API checks DB, Redis, NATS); `/healthz` + `/readyz` (Ingest checks NATS); `/api/health` (Console/Express) | `govshield-ingest` probes deadlocked under default mTLS (`CRIT-01`). |

---

## 2. Backup, Disaster Recovery & Continuity Assessment

- **What Exists:**
  - `infrastructure/dr/backup-sovereign-state.sh` and `restore-sovereign-state.sh` (pass `bash -n` syntax validation; support `age` or `openssl` Encrypt-then-MAC encryption for PostgreSQL, MinIO WORM, Keycloak, and NATS).
  - `infrastructure/helm/govshield-platform/templates/dr-backup-cronjob.yaml` (6-hour schedule, 30-day retention).
- **Operational Gaps Blocking Production Sign-Off:**
  1. `drBackup.enabled: false` by default in `values.yaml:176` (`MED-07`).
  2. Zero live restore drill evidence verifying actual RPO, RTO, or post-restore `verify_audit_worm_chain()` integrity (`LOW-03`).
  3. No PgBouncer / DB connection-cap guard when `api` HPA scales from 3 to 12 replicas (`12 × 20 = 240` connections vs PG default `100` — `LOW-03`).

---

## 3. Graceful Shutdown & Cascading Failure Analysis

- **FastAPI (`services/api`):** Cleanly cancels/drains NATS consumer, closes Redis rate limiter, detection engine, and PG pools (`main.py:154-160`). However, because `NATSTelemetryConsumer` runs in-process inside API pods, a massive telemetry backlog can compete with interactive SOC analyst API requests for Python threads and DB pool slots (`MED-03`).
- **Go Ingest (`services/ingest`):** Clean `SIGINT`/`SIGTERM` HTTP shutdown (10s) and NATS drain (`main.go:516-536`), **HOWEVER** transient NATS unavailability causes silent permanent telemetry drops on retry due to premature deduplication (`CRIT-02`).
- **Linux Endpoint Agent (`agents/linux-endpoint`):** Clean `SIGTERM` handling, **HOWEVER** final `flushRing()` passes an already-cancelled `ctx` into `mtlsClient.SendBatch(ctx, batch)`, causing immediate flush failure on every clean shutdown (`MED-05`).
- **Root Express (`server.ts`):** 6 services lose state or split-brain on pod restarts/scaling (`HIGH-02`).
