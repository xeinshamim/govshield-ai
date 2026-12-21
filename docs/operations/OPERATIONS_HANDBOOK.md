# GovShield AI — Operations Handbook

**Last Reconciled:** 2026-12-20  
**Companion Runbooks:** `docs/OPERATIONAL_RUNBOOKS.md`, `docs/runbooks/SLO_ALERTING_AND_OBSERVABILITY_RUNBOOK.md`, `docs/TROUBLESHOOTING.md`, `docs/ENVIRONMENT_VARIABLES.md`

---

## 1. Operational Port & Health Endpoint Matrix

| Service | Public / App Port | Internal Admin / Metrics Port | Health / Readiness Probes |
| :--- | :--- | :--- | :--- |
| `services/ingest` (Go) | `:8081` (mTLS EventV0 ingest) | `:9091` (NetworkPolicy isolated) | `GET :9091/healthz`, `GET :9091/readyz`, `GET :9091/metrics` |
| `services/api` (FastAPI) | `:8000` (OIDC JWT API) | `:8000/api/v1/metrics` (token-gated) | `GET /api/v1/health`, `GET /api/v1/livez`, `GET /api/v1/readyz` |
| `services/api` Correlator Worker | N/A (NATS JetStream consumer) | `:9092` (metrics/probe) | Internal Kubernetes probe on `:9092` |
| `apps/console` (Next.js BFF) | `:3001` (VPN / Zero-Trust Ingress) | N/A | `GET /api/health` |
| `apps/corporate-web` (Next.js) | `:3000` (Public DMZ) | N/A | `GET /api/health` |
| Track B Hybrid Hub (`server.ts`) | `:3000` (Sandbox / Dev Hub) | N/A | `GET /api/health/live`, `GET /api/health/ready`, `GET /api/health` |

---

## 2. Day-2 Operational Procedures

1. **Zero-Downtime Upgrade Sequence:**
   - Capture pre-upgrade encrypted backup (`infrastructure/dr/backup-sovereign-state.sh`).
   - Run forward-only database migrations (`./database/migrate.sh`) and confirm `v_rls_policy_audit WHERE policy_count = 0` returns 0 rows.
   - Verify container Cosign signatures and CycloneDX attestations (`.github/workflows/cd-release-rollback.yml`).
   - Perform rolling Helm upgrade with immutable `@sha256:` image digests (`infrastructure/helm/govshield-platform/`).
2. **Endpoint Agent Fleet Operations:**
   - **Linux (`agents/linux-endpoint`):** Runs with CO-RE eBPF ringbuf when Linux 5.8+ BTF + `CAP_BPF`/`CAP_PERFMON` + compiled `.bpf.o` are present; falls back cleanly to userspace `/proc` diff + SHA-256 FIM with local disk spool (`GOVSHIELD_SPOOL_DIR`) when unprivileged.
   - **Windows (`agents/windows-endpoint`):** Passive read-only `wevtutil.exe qe` polling across Sysmon, Security, System, and PowerShell channels + SHA-256 FIM + local disk spool (`C:\ProgramData\GovShield\Spool`), packaged via WiX v4 MSI.
3. **Observability & SLO Alerting:**
   - Prometheus `ServiceMonitor` and Alertmanager rules live under `infrastructure/helm/govshield-platform/`.
   - **Current Verification Status:** Manifests and metrics endpoints are `UNIT_TESTED`/`IMPLEMENTED`; live Prometheus/Alertmanager firing and alert-routing drill is `BLOCKED` pending staging cluster execution.
