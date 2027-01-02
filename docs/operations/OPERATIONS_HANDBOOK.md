# GovShield AI — Operations Handbook

- **Last Reconciled:** 2026-12-20
- **Classification:** L3 Confidential — Platform SRE, Infrastructure Operations & SOC Engineering
- **Companion Runbooks:** `docs/OPERATIONAL_RUNBOOKS.md`, `docs/runbooks/SLO_ALERTING_AND_OBSERVABILITY_RUNBOOK.md`, `docs/TROUBLESHOOTING.md`, `docs/ENVIRONMENT_VARIABLES.md`, `docs/operations/BACKUP_AND_DR_RUNBOOK.md`

---

## 1. Operational Port, Trust Zone & Health Endpoint Matrix

GovShield AI enforces strict trust-zone network segmentation between public DMZ surfaces (`Z1`), authenticated SOC consoles (`Z2`), backend control/ingest tiers (`Z3`), and sovereign data/command zones (`Z4`).

| Service | Trust Zone | Public / App Port | Internal Admin / Metrics Port | Health / Readiness Probes |
| :--- | :--- | :--- | :--- | :--- |
| `apps/corporate-web` (Next.js 15) | `Z1` Public DMZ | `:3000` (Read-only public web) | N/A | `GET /api/health` |
| `apps/console` (Next.js 15 BFF) | `Z2` VPN / Zero-Trust Ingress | `:3001` (OIDC PKCE + HttpOnly session) | N/A | `GET /api/health` |
| `services/ingest` (Go 1.23) | `Z3` Telemetry Edge | `:8081` (mTLS EventV0 ingest) | `:9091` (NetworkPolicy isolated) | `GET :9091/healthz`, `GET :9091/readyz`, `GET :9091/metrics` |
| `services/api` (FastAPI) | `Z3` Control Plane | `:8000` (OIDC JWT API) | `:8000/api/v1/metrics` (token-gated) | `GET /api/v1/health`, `GET /api/v1/livez`, `GET /api/v1/readyz` |
| `services/api` Correlator Worker | `Z3` Async Worker | N/A (NATS JetStream consumer) | `:9092` (metrics/probe) | Internal Kubernetes probe on `:9092` |
| Track B Hybrid Hub (`server.ts`) | Sandbox / Hybrid Hub | `:3000` (Express + Vite SPA) | `/metrics` (Bearer token-gated) | `GET /api/health/live`, `GET /api/health/ready`, `GET /api/health` |

---

## 2. Daily & Shift-Handover SRE Checklist

Operators on shift must verify these six baseline signals at shift start and before every maintenance window:

1. **Control Plane & Ingest Probes:** Confirm `/api/v1/readyz`, `:9091/readyz`, and `/api/health/ready` report HTTP `200` across all replicas.
2. **NATS JetStream Consumer Lag:** Inspect durable consumer backlog on `EVENTS_V0`; sustained growth indicates correlator backpressure or PostgreSQL write contention.
3. **PostgreSQL & PgBouncer Saturation:** Confirm active connections remain `< 75%` of pool limit, replication lag `< 1s`, and zero lock-wait chains on `alerts` or `audit_logs`.
4. **Redis Revocation & Kill-Switch Store:** Confirm Redis sentinel/cluster quorum is healthy. Remember: revocation checks **fail closed (`503`)** if Redis is unreachable — never disable revocation checks to bypass an outage.
5. **WORM Audit Integrity:** Verify the scheduled daily `verify_audit_worm_chain()` check returned `0` broken links.
6. **Encrypted Backup Freshness:** Confirm the last `dr-backup-cronjob` completed cleanly within the 6-hour RPO window and passed SHA-256/MAC validation.

---

## 3. Day-2 Operational Procedures

### 3.1 Zero-Downtime Upgrade Sequence
1. **Pre-Flight Backup:** Capture an encrypted pre-upgrade state archive:
   ```bash
   bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield
   ```
2. **Verify Migration Integrity & Apply Forward-Only Schema Updates:**
   ```bash
   bash database/verify_migration_checksums.sh
   ./database/migrate.sh
   ```
   Confirm `SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;` returns **0 rows** before starting new application pods.
3. **Supply-Chain Verification:** Confirm every container image tag uses an immutable `@sha256:` digest, passes `cosign verify`, and carries a verified CycloneDX SBOM attestation (`.github/workflows/cd-release-rollback.yml`).
4. **Rolling Helm Deployment:** Execute Helm upgrade via `infrastructure/helm/govshield-platform/` with `values-production.yaml` (or `values-airgapped.yaml` in sovereign air-gapped enclaves) after dual-control environment approval.
5. **Post-Upgrade Smoke Checks:** Verify `kubectl rollout status`, `/api/v1/readyz`, OIDC session creation, telemetry ingestion, and `GET /api/v1/audit/verify-chain`.

### 3.2 Endpoint Agent Fleet Operations
- **Linux Endpoint Agent (`agents/linux-endpoint`):**
  - Canonical host deployment runs via hardened `systemd` unit (`deploy/govshield-agent.service`).
  - Automatically engages **CO-RE eBPF ringbuf** telemetry when Linux 5.8+ BTF, `CAP_BPF`/`CAP_PERFMON`, and compiled `.bpf.o` object are available.
  - Falls back cleanly and explicitly to userspace `/proc` diff monitoring + SHA-256 File Integrity Monitoring (FIM) with local encrypted/bounded disk spool (`GOVSHIELD_SPOOL_DIR`, mode `0700`) when running unprivileged or on older kernels.
- **Windows Endpoint Agent (`agents/windows-endpoint`):**
  - Operates in strictly **passive read-only mode** using `wevtutil.exe qe` polling across Sysmon, Security, System, and PowerShell operational channels plus SHA-256 FIM.
  - Spools events locally under `C:\ProgramData\GovShield\Spool` during network outages and ships via WiX v4 signed MSI installer.
- **Certificate Rotation (mTLS):** Agent client certificates rotate prior to expiry via Vault PKI / internal sovereign CA; keep dual-CA trust bundles active during 7-day overlap windows so remote branch hosts never lose telemetry delivery.

### 3.3 Secret & Key Rotation Cadence
| Secret / Credential | Recommended Rotation Cadence | Rotation Method |
| :--- | :--- | :--- |
| Agent mTLS Client Certificates | 30–90 days | Automated Vault PKI renewal with overlap window |
| `GOVSHIELD_METRICS_SCRAPE_TOKEN` | 90 days | Kubernetes Secret rollout + Prometheus scrape secret sync |
| `GOVSHIELD_LICENSE_VERIFICATION_KEY` | Annually or upon compromise | Dual-key verification window via Vault/SOPS |
| PostgreSQL `govshield_runtime` password | 90 days | PgBouncer dual-credential reload + K8s Secret rotation |
| DR `age` Backup Encryption Key | Annually (retain historical decryption keys offline) | Offline HSM/air-gapped escrow vault |

---

## 4. Observability, Alerting & Honest Verification Status

- **Prometheus & Alertmanager:** `ServiceMonitor` manifests and SLO alert rules live under `infrastructure/helm/govshield-platform/` and `infrastructure/monitoring/slo-alert-rules.yaml`.
- **Metrics Scrape Isolation:** Both `/metrics` on `server.ts` and `:9091/metrics` on `services/ingest` enforce bearer token authentication and Kubernetes `NetworkPolicy` isolation limited strictly to the `monitoring` namespace.
- **Structured Log Redaction:** All services emit JSON logs with automated redaction for `Authorization`, `Cookie`, `logout_token`, private keys, and session tokens.
- **Current Verification Status:** Manifests, health probes, and metrics endpoints are `UNIT_TESTED`/`IMPLEMENTED`; live Prometheus/Alertmanager firing and alert-routing drill is `BLOCKED` pending staging cluster execution.
