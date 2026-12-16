# GovShield AI — Infrastructure, Kubernetes, Helm & CI/CD Audit

- **Audit Date:** 2026-12-15
- **Artifacts Audited:** `/Dockerfile`, `/docker-compose.yml`, `/docker-compose.dev.yml`, `/infrastructure/docker/docker-compose.platform.yml`, `/infrastructure/k8s/production-stack.yaml`, `/infrastructure/helm/govshield-platform/**`, `/.github/workflows/**`, `/.gitlab-ci.yml`
- **Live Execution Status:** `bash -n` on all DR/air-gap/pilot/migration scripts **PASSED**. **`helm lint`, `helm template`, and `docker build` are `NOT VERIFIED` live** (`helm` and `docker` absent in container — `HIGH-06`).

---

## 1. Confirmed Infrastructure Strengths

1. **Pod Security Standards (`Restricted`) & Container Hardening (`values.yaml:35-49`):** Enforces `runAsNonRoot: true`, `runAsUser: 1001`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: [ALL]`, `seccompProfile: RuntimeDefault`, and `automountServiceAccountToken: false`.
2. **3-Node HA Scheduling & Resilience (`deployments.yaml:19-59`, `pdb.yaml`, `hpa.yaml`):** Configures `RollingUpdate` (`maxUnavailable: 0`), `topologySpreadConstraints` (`maxSkew: 1`), pod anti-affinity, PDB (`minAvailable: 2`), and CPU/memory HPAs for `api` (3–12) and `ingest` (3–20).
3. **Comprehensive DevSecOps Pipelines (`.github/workflows/ci-platform.yml`, `devsecops-pipeline.yml`):** Includes Gitleaks secret scanning, Semgrep SAST, Anchore Syft CycloneDX/SPDX SBOM, Trivy `CRITICAL,HIGH` exit-1 gating, Cosign attestation, live TimescaleDB RLS check, Go race tests, eBPF clang compilation, and Helm air-gap `0.0.0.0/0` rejection.
4. **Sovereign Air-Gap & Kernel Hardening Tooling (`infrastructure/airgap/`, `infrastructure/hardening/linux-kernel/`):** Provides offline bundle builder/verifier, Linux sysctl hardening, and auditd rules.

---

## 2. Detailed Infrastructure Findings

### Finding `CRIT-01` — Kubernetes mTLS Ingest Probe Deadlock (`CrashLoopBackOff`) When `ingest.mtls.enabled: true`
- **Unique ID:** `CRIT-01`
- **Title:** Plain HTTP Kubelet Probes Target Strict mTLS Port `:8081` on `govshield-ingest`, Guaranteeing Infinite `CrashLoopBackOff`
- **Severity:** `CRITICAL`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:**
  - `/infrastructure/helm/govshield-platform/templates/deployments.yaml`
  - `/infrastructure/helm/govshield-platform/values.yaml`
  - `/services/ingest/cmd/ingest/main.go`
- **Exact code references:**
  - `infrastructure/helm/govshield-platform/values.yaml:109-116`: `ingest.mtls.enabled: true`, `listenAddr: ":8081"`
  - `services/ingest/cmd/ingest/main.go:500-525`: binds `:8081` with `srv.ListenAndServeTLS` and `ClientAuth: tls.RequireAndVerifyClientCert`
  - `infrastructure/helm/govshield-platform/templates/deployments.yaml:189-202`:
    ```yaml
    livenessProbe:
      httpGet:
        path: /healthz
        port: http   # <-- plain HTTP (no scheme: HTTPS, no mTLS client cert!)
    readinessProbe:
      httpGet:
        path: /readyz
        port: http
    ```
- **Technical evidence:** Kubernetes `httpGet` probes default to `scheme: HTTP` and Kubelet cannot present an X.509 client certificate to satisfy `tls.RequireAndVerifyClientCert`. When `govshield-ingest` starts with the default `values.yaml`, every Kubelet probe fails with HTTP-to-HTTPS / TLS handshake rejection.
- **Impact:** 100% of `govshield-ingest` pods remain `0/1 Ready` and enter `CrashLoopBackOff` immediately upon Helm deployment; zero endpoint telemetry can be ingested.
- **Exploitability or failure scenario:** An SRE runs `helm install govshield infrastructure/helm/govshield-platform` for a pilot deployment; within 60 seconds all 3 `govshield-ingest` replicas fail liveness probes and restart continuously, blocking the entire deployment.
- **Recommended remediation:** Add a separate internal admin HTTP listener (`GOVSHIELD_ADMIN_LISTEN_ADDR=:9091`, bound to ClusterIP/internal-only port) in `services/ingest/cmd/ingest/main.go` serving `/healthz`, `/readyz`, and token-authenticated `/metrics`, while keeping `:8081` strictly dedicated to TLS 1.3 mTLS `/v0/ingest*`. Update `deployments.yaml` and `services.yaml` to target port `admin` (`9091`) for Kubelet probes and Prometheus scraping.
- **Required regression tests:** Go test verifying admin listener serves `/healthz` + `/readyz` over HTTP while `:8081` enforces `RequireAndVerifyClientCert`; Helm unit/kind cluster smoke test with `ingest.mtls.enabled=true` asserting `3/3 Ready`.
- **Verification criteria:** `govshield-ingest` reaches `Ready` in Kubernetes with `ingest.mtls.enabled=true` and passes mTLS negative test (client without cert rejected on `:8081`).

### Finding `HIGH-07` — NetworkPolicy Blind Spots Block Prometheus/Ingress/Vault/OTel & Plaintext East-West Internal Defaults
- **Unique ID:** `HIGH-07`
- **Title:** Helm NetworkPolicies Block Observability/Vault/Ingress Traffic Under Default-Deny, and Internal Service URLs Default to Plaintext HTTP/NATS
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:**
  - `/infrastructure/helm/govshield-platform/templates/networkpolicies.yaml`
  - `/infrastructure/helm/govshield-platform/templates/deployments.yaml`
  - `/infrastructure/helm/govshield-platform/values.yaml`
- **Exact code references:**
  - `networkpolicies.yaml:3-15` (`govshield-default-deny-all`)
  - `networkpolicies.yaml:128-138` (`govshield-api-netpol` allows ingress only from `govshield-console` and `govshield-ingest` — blocks Prometheus scraping `/api/v1/metrics` from monitoring namespace!)
  - `networkpolicies.yaml:84-93` (`govshield-ingest-netpol` omits Prometheus ingress)
  - `networkpolicies.yaml:40-68, 139-200` (zero egress rules for OTel Collector `4317`/`4318` or HashiCorp Vault `8200`)
  - `values.yaml:28, 83, 85, 88, 116, 137, 187, 189`: plaintext `http://govshield-vault:8200`, `http://govshield-keycloak:8080`, `http://govshield-minio:9000`, `nats://govshield-nats:4222`
  - `deployments.yaml:87-94, 136-143`: never wires `GOVSHIELD_NATS_TLS_CA`/`CERT`/`KEY` env vars or mounts NATS TLS certificates even though both Go and Python support NATS TLS!
- **Technical evidence:** Direct inspection of `networkpolicies.yaml`, `values.yaml`, and `deployments.yaml`.
- **Impact:** Under zero-trust default-deny: (a) Prometheus alerts (`servicemonitor-and-alerts.yaml`) and OTel tracing silently fail to collect metrics/traces; (b) East-west traffic carrying OIDC tokens, WORM evidence, Vault credentials, and telemetry travels in plaintext inside the cluster network unless a service mesh (Cilium/Istio mTLS) is externally layered.
- **Exploitability or failure scenario:** After deploying the Helm chart, Grafana dashboards show zero data because `govshield-default-deny-all` drops all Prometheus scrape packets; meanwhile, a compromised pod on the same Kubernetes node can sniff plaintext `nats://` telemetry and `http://govshield-keycloak:8080` token exchanges if CNI encryption is absent.
- **Recommended remediation:**
  1. Add explicit configurable `monitoringNamespaceSelector` ingress rules (Prometheus -> `api`/`ingest` metrics ports), `ingressNamespaceSelector` rules, and egress rules to OTel Collector (`4317`/`4318`) and Vault (`8200`).
  2. Add TLS mount support in `deployments.yaml` for NATS (`GOVSHIELD_NATS_TLS_*`), Vault (`https://`), Keycloak (`https://`), and MinIO (`https://`), or mandate CNI/service-mesh mTLS (e.g., Cilium WireGuard / Istio STRICT) as an explicit deployment gate.
- **Required regression tests:** `helm template` assertion validating monitoring ingress rules and NATS TLS mounts; live Kubernetes connectivity test confirming Prometheus scrapes return `200` while unauthorized pods remain blocked.
- **Verification criteria:** Prometheus scrapes succeed under `govshield-default-deny-all`; zero plaintext credentials or telemetry traverse pod networks.

### Finding `MED-07` (Infrastructure Portion) — Mutable Default Image Tags & Disabled Default Secret/DR Automation
- **Unique ID:** `MED-07`
- **Title:** Helm `values.yaml` Uses Mutable Tags Without SHA-256 Digests, and Disables ExternalSecrets & DR Backup CronJob by Default
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/infrastructure/helm/govshield-platform/values.yaml`
- **Exact code references:**
  - `values.yaml:75-78, 102-105, 127-130, 180-182`: `digest: ""` on all images (`govshield/api:0.2.0`, `govshield/ingest:0.1.0`, `govshield/console:0.1.0`, `govshield/dr-tools:1.0.0`)
  - `values.yaml:24-25`: `externalSecrets.enabled: false`
  - `values.yaml:175-176`: `drBackup.enabled: false`
- **Technical evidence:** Direct inspection of `values.yaml`.
- **Impact:** Mutable tags allow silent registry substitution (supply-chain tampering); operators deploying defaults run without automated secret rotation or scheduled DR backups.
- **Recommended remediation:** Provide a `values-production.yaml` overlay enforcing pinned `@sha256:...` digests, `externalSecrets.enabled: true`, `drBackup.enabled: true`, and `ingress.enabled: true` with TLS 1.3; populate image digests automatically in `.github/workflows/cd-release-rollback.yml`.
- **Required regression tests:** CI policy gate rejecting empty `image.digest` in `values-production.yaml` / `values-airgapped.yaml`.
- **Verification criteria:** All production Helm renders emit immutable `@sha256:` image references.

### Finding `LOW-01` — Unpinned Base Container Images Across Dockerfiles
- **Unique ID:** `LOW-01`
- **Title:** Dockerfiles Reference Mutable Base Image Tags (`node:22-slim`, `python:3.11-slim`, `golang:1.23-alpine`) Without SHA-256 Digest Pinning
- **Severity:** `LOW`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/Dockerfile`, `/services/api/Dockerfile`, `/services/ingest/Dockerfile`, `/agents/linux-endpoint/Dockerfile`, `/apps/console/Dockerfile`, `/apps/corporate-web/Dockerfile`
- **Exact code references:** `Dockerfile:5,12` (`FROM node:22-slim`), plus Track A Dockerfiles referencing floating minor tags without `@sha256:` digests.
- **Technical evidence:** Direct inspection of `/Dockerfile` and sibling Dockerfiles.
- **Impact:** Non-reproducible container builds and upstream base-image drift between staging and production builds.
- **Recommended remediation:** Pin all `FROM` base images to immutable `@sha256:` digests and automate monthly digest updates via Renovate/Dependabot with Trivy verification.
- **Required regression tests:** Hadolint / CI check flagging unpinned `FROM` lines.
- **Verification criteria:** Zero unpinned `FROM` tags across all production Dockerfiles.
