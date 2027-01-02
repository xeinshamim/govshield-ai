# GovShield AI — SLO, Alerting & Sovereign Observability Runbook (Phase 11)

- **Classification:** L3 Confidential — SRE & Platform Operations
- **Owner:** Platform Reliability Engineering & National SOC Operations
- **Prometheus Alert Rules:** `infrastructure/monitoring/slo-alert-rules.yaml`
- **Companion References:** `docs/operations/OPERATIONS_HANDBOOK.md`, `docs/operations/BACKUP_AND_DR_RUNBOOK.md`, `docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md`

---

## 1. Service Level Objectives (SLOs) & Error Budgets

GovShield AI operates under explicit, measurable reliability targets across its control plane, telemetry ingestion pipeline, identity revocation layer, AI safety controls, and disaster recovery posture:

| Service / Capability | SLI Definition | Target SLO | Error Budget (30d) | Burn-Rate Escalation |
| :--- | :--- | :--- | :--- | :--- |
| **Control Plane API Availability** | Non-5xx HTTP responses on `/api/health` & `/api/v1/*` | **99.95%** | 21.6 minutes | Page SRE if 1h burn rate > 14.4x |
| **API Control Plane Latency** | p95 HTTP request latency (excluding bulk forensic downloads) | **< 400 ms** | — | Warn > 350 ms for 5m; Page > 600 ms for 5m |
| **Telemetry Ingest Pipeline** | Go Ingest (`:8081`) -> NATS JetStream -> Correlator end-to-end delivery | **99.90%** | 43.2 minutes | Page on JetStream lag > 50k msgs for 5m |
| **Session Revocation Propagation** | Time from Logout / Back-Channel Logout to HTTP `401` across all replicas | **< 2 seconds** | 0 stale accepts | SEV-1 if Redis revocation store unreachable |
| **AI Kill Switch Enforcement** | Time from activation to blocking new AI executions across pods | **< 1 second** | 0 unblocked runs | SEV-1 on propagation failure or split-brain |
| **DR Recovery Point / Time** | Encrypted backup cadence & verified restore drill | **RPO <= 6h / RTO <= 30m** | — | Page if last valid backup > 7h old |

---

## 2. Sovereign Metrics, Scrape Security & Log Redaction

Observability infrastructure must never widen the platform's attack surface or expose sensitive telemetry:

1. **Authenticated Metrics Scraping (Fail-Closed):**
   - `/metrics` on root Express (`server.ts`) and Go Ingest admin port (`:9091/metrics`) and FastAPI `/api/v1/metrics` fail closed with HTTP `401` unless a valid `GOVSHIELD_METRICS_SCRAPE_TOKEN` Bearer credential is supplied.
2. **Strict NetworkPolicy Isolation:**
   - Kubernetes `NetworkPolicy` restricts Prometheus scraping traffic exclusively to pods carrying label `app.kubernetes.io/part-of: prometheus-sovereign` inside the `monitoring` namespace.
   - Admin metrics ports (`:9091`, `:9092`) are never exposed on Ingress controllers or LoadBalancers.
3. **Structured JSON Logging & Secret Scrubbing:**
   - All services emit structured JSON logs (`timestamp`, `level`, `service`, `trace_id`, `tenant_id`, `actor_sub`, `event`, `duration_ms`).
   - Automated log middleware strips and redacts `Authorization`, `Cookie`, `Set-Cookie`, `logout_token`, `x-api-key`, PEM private keys, and PII patterns before stdout/collector emission.
4. **Zero External Telemetry Exfiltration:**
   - OpenTelemetry traces, Prometheus metrics, and Loki/ELK logs remain strictly inside the sovereign datacenter observability stack.

---

## 3. Alert Response Procedures (Runbook Mapping)

### `GovShieldApiHighErrorRate` / `GovShieldApiLatencyP95Breach`
- **Severity:** Critical (`page-sre-primary`)
- **Triage Steps:**
  1. Check `kubectl get pods -n govshield-system` for CrashLoopBackOff or OOMKilled pods.
  2. Inspect PgBouncer active/waiting client pool saturation and PostgreSQL `pg_stat_activity` for lock contention.
  3. Inspect Redis revocation latency; elevated Redis RTT adds directly to authenticated API p95 latency.
  4. Verify whether a recent Helm release preceded the spike (`helm history govshield -n govshield-system`).
- **Mitigation:** Scale `services/api` HPA replicas within safe DB connection bounds, or trigger controlled rollback via `.github/workflows/cd-release-rollback.yml`.

### `GovShieldAuthRevocationStoreUnavailable`
- **Severity:** SEV-1 Critical (`page-sre-primary` + `page-secops-lead`)
- **Important Security Invariant:** Fail-closed HTTP `503` behavior on authenticated requests is **intentional (security-over-availability)** so revoked operator sessions can never slip through during a Redis outage.
- **Triage Steps:**
  1. **DO NOT** disable revocation checks or deploy an auth bypass.
  2. Inspect Redis Sentinel / Cluster quorum (`redis-cli ping`, sentinel failover logs, PVC disk usage).
  3. Restore Redis primary/quorum health and confirm `redis_up == 1` across all API pods.
  4. Verify newly revoked test tokens immediately return HTTP `401` (`token_revoked`).

### `GovShieldAiKillSwitchActivated`
- **Severity:** High Operational Visibility (`notify-soc-director` + `notify-ciso`)
- **Triage Steps:**
  1. Query `GET /api/v1/ai/kill-switch/status` to identify active scope (`GLOBAL`, `EXTERNAL_EGRESS`, `MODEL`, `FEATURE`, `AGENCY`) and `actor_sub`.
  2. Cross-check justification and dual-control proposal ID (or `breakGlass: true` flag) with the National SOC Director.
  3. Confirm deterministic Sigma playbooks (`govshield-rule-playbook-v1`) are handling analyst triage without disruption.

### `GovShieldIngestBacklogHigh`
- **Severity:** High (`page-sre-primary`)
- **Triage Steps:**
  1. Inspect NATS JetStream stream info (`EVENTS_V0` pending messages and ack-wait redeliveries).
  2. Check Correlator Worker health probe (`:9092`) and database batch-insert latency.
  3. Confirm endpoint agents are cleanly using local disk spool (`GOVSHIELD_SPOOL_DIR`) without event loss.

### `GovShieldDrBackupStale`
- **Severity:** High (`page-sre-primary` + `notify-dba`)
- **Triage Steps:**
  1. Inspect `kubectl logs -n govshield-system -l job-name=dr-backup-cronjob --tail=200`.
  2. Verify `age` public recipient key mount, PostgreSQL backup credentials, and MinIO TLS endpoint reachability.
  3. Execute an immediate manual encrypted backup (`bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield`) and validate its SHA-256/MAC manifest.

---

## 4. Quarterly Alerting & Observability Verification Drill

1. Verify `promtool check rules infrastructure/monitoring/slo-alert-rules.yaml` returns `0` errors.
2. Trigger a controlled synthetic alert in staging to verify Alertmanager routing to SRE pager and SOC command channel.
3. Confirm `/metrics` returns HTTP `401` without bearer token and HTTP `200` with valid `GOVSHIELD_METRICS_SCRAPE_TOKEN`.
4. Archive drill timestamps and evidence hashes in the SRE Operations Ledger.
