# GovShield AI — Deployment Readiness Assessment

- **Audit Date:** 2026-12-15
- **Scope:** Evaluation of Connected On-Premises, Air-Gapped On-Premises, Pilot, and Multi-Node Kubernetes deployment workflows.

---

## 1. Deployment Artifacts & Readiness Status

| Deployment Target | Primary Artifact | Current Readiness | Key Blockers / Gaps |
|---|---|---|---|
| **Local Development** | `npm run dev` + `docker-compose.dev.yml` + Python `unittest` | **READY (`GO`)** | Remove stray `bun.lock` & align `npm ci` peer-deps (`MED-04`). |
| **Track A Docker Compose (Pilot Lab)** | `infrastructure/docker/docker-compose.platform.yml` | **CONDITIONAL** | Fix `CRIT-02` (ingest dedup loss), `HIGH-04` (API rate limit/audit query), `HIGH-05` (ingest metrics/shared token); verify live container boot (`HIGH-06`). |
| **Track A 3-Node HA Helm (Connected & Air-Gapped)** | `infrastructure/helm/govshield-platform/` | **BLOCKED** | **`CRIT-01`** guarantees `govshield-ingest` CrashLoopBackOff when `ingest.mtls.enabled: true`; **`HIGH-07`** blocks Prometheus/OTel/Vault under default-deny NetworkPolicies & leaves east-west plaintext; **`MED-02`** single-replica NATS stream; **`MED-07`** unpinned digests & disabled DR/ExternalSecrets defaults. |
| **Root Express K8s Blueprint** | `infrastructure/k8s/production-stack.yaml` + `/Dockerfile` | **DO NOT DEPLOY TO PROD (`BLOCK`)** | **`HIGH-01`** (6 un-RBAC'd mutation routes), **`HIGH-02`** (6 non-durable in-memory/local-JSON services across 4–16 pods with `emptyDir`), **`HIGH-08`** (architectural overlap with Track A). |
| **Corporate Website** | `apps/corporate-web/Dockerfile` + `/docker-compose.yml` | **CONDITIONAL** | Fix `MED-07` (fail closed if SMTP unset in prod), `MED-06` (CSP), verify live `npm run build` (`HIGH-06`). |
| **Air-Gapped Offline Bundle** | `infrastructure/airgap/{build,verify}-airgap-bundle.sh` | **PARTIAL (`NOT VERIFIED` live)** | Syntax passes (`bash -n`), `DRY_RUN=1` in CI; requires real offline image tar + Trivy DB + model weight bundle execution on air-gapped staging VM (`HIGH-06`). |

---

## 2. Environment Variable & Secret Hygiene Audit

- **Confirmed Good:**
  - Zero hardcoded production passwords, API keys, or private keys detected in application code or Helm templates.
  - Helm `deployments.yaml` sources sensitive keys (`database-url`, `redis-url`, `nats-token`, `metrics-scrape-token`, `ingest-shared-token`, `console-session-secret`, `license-verification-key`, `ai-api-key`) from `existingSecretName` (`secretKeyRef`) or `ExternalSecret` (`external-secrets.yaml`).
  - `services/api/app/main.py` fails closed at startup if `GOVSHIELD_DATABASE_URL` is absent (`GOVSHIELD_TESTING` unset).
- **Gaps Requiring Closure Before Pilot/Prod:**
  1. `GOVSHIELD_OIDC_REDIRECT_URI` is optional in `apps/console/src/lib/oidcSession.ts` — must be mandatory in `NODE_ENV=production` (`MED-01`).
  2. `GOVSHIELD_NATS_TLS_CA`, `GOVSHIELD_NATS_TLS_CERT`, `GOVSHIELD_NATS_TLS_KEY` are supported in Go/Python code but **not wired** in Helm `deployments.yaml` (`HIGH-07`).
  3. `GOVSHIELD_NATS_STREAM_REPLICAS` does not exist yet — stream replicas hardcoded to `1` (`MED-02`).
  4. `GOVSHIELD_METRICS_SCRAPE_TOKEN` fails open when unset in `services/ingest` (`HIGH-05`).
  5. `GOVSHIELD_ADMIN_LISTEN_ADDR` is missing in `services/ingest` to decouple Kubelet probes from mTLS port `:8081` (`CRIT-01`).

---

## 3. Release & Rollback Pipeline Readiness

- `.github/workflows/cd-release-rollback.yml` exists for release/rollback orchestration, and `.github/workflows/devsecops-pipeline.yml` generates CycloneDX + SPDX SBOMs, runs Trivy `CRITICAL,HIGH` exit-1 checks, and signs SBOM checksums via Cosign when `COSIGN_PRIVATE_KEY` is configured.
- **Missing Before Enterprise Production:**
  - Automated image digest promotion into `values-production.yaml` (`MED-07`).
  - Automated database rollback or pre-migration snapshot gate in `database/migrate.sh` (`LOW-02`).
  - Cosign image signature verification via Kyverno/OPA Gatekeeper admission policy on target Kubernetes clusters.
