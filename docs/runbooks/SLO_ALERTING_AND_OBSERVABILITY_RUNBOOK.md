# GovShield AI — SLO, Alerting & Sovereign Observability Runbook (Phase 11)

- **Classification:** L3 Confidential — SRE & Platform Operations
- **Prometheus Alert Rules:** `infrastructure/monitoring/slo-alert-rules.yaml`

## 1. Service Level Objectives (SLOs)

| Service / Capability | SLI Definition | Target SLO | Error Budget (30d) |
| :--- | :--- | :--- | :--- |
| **Control Plane API Availability** | Non-5xx responses on `/api/health` & `/api/v1/*` | **99.95%** | 21.6 minutes |
| **API Control Plane Latency** | p95 HTTP request latency | **< 400 ms** | — |
| **Telemetry Ingest Pipeline** | Go Ingest → NATS JetStream → Correlator end-to-end delivery | **99.90%** | 43.2 minutes |
| **Session Revocation Propagation** | Time from Logout / Back-Channel Logout to 401 across all replicas | **< 2 seconds** | 0 stale accepts |
| **AI Kill Switch Enforcement** | Time from activation to blocking new AI executions | **< 1 second** | 0 unblocked runs |
| **DR Recovery Point / Time** | Encrypted backup cadence & verified restore drill | **RPO ≤ 6h / RTO ≤ 30m** | — |

## 2. Metrics & Scrape Security
- `/metrics` on root Express (`server.ts`) and Go Ingest admin port (`:9091`) fail closed (`401`) without `GOVSHIELD_METRICS_SCRAPE_TOKEN`.
- NetworkPolicies restrict Prometheus scraping strictly to the `monitoring` namespace.
- Structured JSON logs redact `Authorization`, `Cookie`, `logout_token`, and private keys.

## 3. Alert Response Procedures
- **`GovShieldApiHighErrorRate` / `GovShieldApiLatencyP95Breach`:** Inspect PgBouncer pool saturation, PostgreSQL slow queries, and Redis revocation connectivity; scale `api` replicas or roll back via `cd-release-rollback.yml`.
- **`GovShieldAuthRevocationStoreUnavailable`:** Fail-closed `503` behavior is intentional (security-over-availability). Restore Redis cluster health immediately; do NOT disable revocation checks.
- **`GovShieldAiKillSwitchActivated`:** Treat as high-visibility operational state; confirm valid ticket/approval ID with National SOC Director.
- **`GovShieldDrBackupStale`:** Inspect `dr-backup-cronjob` logs, verify `age` encryption key mount and MinIO TLS reachability, and trigger a manual encrypted backup immediately.
