# GovShield AI — Live Staging Validation Discovery & Controlled Pilot Execution Plan

- **Discovery Executed:** 2026-12-16 UTC
- **Probe Script:** `bash infrastructure/scripts/discover-staging-environment.sh`
- **Observed Host:** `Linux localhost 4.19.0-gvisor x86_64`, Debian GNU/Linux 12 (bookworm), `2` vCPU, `4.0 GiB` RAM, `377 GiB` disk, non-git sandboxed container.
- **Observed Present Local Tools:** `node v22.24.0`, `npm 10.9.9`, `python3 3.11.2`, `git 2.34.1` (not a git worktree), `curl 7.88.1`, `openssl 3.0.22`, `bash`.
- **Staging Dependencies Available Locally:** **`0 / 19` PRESENT | `19 / 19` ABSENT**
- **Current Honest Verdict:** **`READY FOR INTERNAL LAB`** *(Controlled Pilot Blocked — Live Staging Infrastructure Required)*

---

## 1. Step 1 — 19-Dependency Staging Readiness Matrix & Provisioning Guide

No endpoints, credentials, or infrastructure have been invented. Every unavailable dependency below includes concrete sovereign provisioning steps for the authorized staging/CI environment:

| # | Dependency | Status | Observed Evidence | How to Provision for Authorized Staging / CI |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Linux CI Runner** | **ABSENT** | `GITHUB_ACTIONS` unset; `gh` absent; workspace is not a git worktree | Push repo to authorized GitHub/GitLab sovereign org and attach Ubuntu 24.04 LTS self-hosted runners (or GitHub-hosted `ubuntu-24.04`) with outbound access restricted to approved registries/mirrors. |
| 2 | **Go 1.23+** | **ABSENT** | `go` not in `PATH` | Install Go `1.23.x` (verified tarball SHA-256) on the Linux CI runner or use `actions/setup-go@v5` in `.github/workflows/ci-platform.yml`. |
| 3 | **Docker Buildx** | **ABSENT** | `docker` CLI & `/var/run/docker.sock` absent (gVisor sandbox) | Provision Docker Engine + `docker-buildx-plugin` on dedicated VM/bare-metal CI builder (`docker buildx create --use --name govshield-builder`). |
| 4 | **clang & libbpf** | **ABSENT** | `clang`, `llc`, `/usr/include/bpf`, `/usr/lib*/libbpf*` absent | On Ubuntu 24.04/Debian 12 CI runner: `apt-get install -y clang llvm libbpf-dev linux-libc-dev gcc-multilib`. |
| 5 | **bpftool & Kernel BTF** | **ABSENT** | `bpftool` & `/sys/kernel/btf/vmlinux` absent (`4.19.0-gvisor`) | Run eBPF CO-RE build/load validation on a real Linux `>= 5.8` host with `CONFIG_DEBUG_INFO_BTF=y` and `linux-tools-common` / `bpftool` installed. |
| 6 | **Trivy** | **ABSENT** | `trivy` binary absent | Install Aqua Trivy from pinned release archive (verify SHA-256) or `aquasecurity/trivy-action` with mirrored offline vuln DB for air-gapped runners. |
| 7 | **Syft** | **ABSENT** | `syft` binary absent | Install Anchore Syft (`v1.x`, verified checksum) for CycloneDX SBOM generation (`syft packages ... -o cyclonedx-json`). |
| 8 | **Cosign** | **ABSENT** | `cosign` binary absent; `COSIGN_KEY` unset | Install Sigstore Cosign (`sigstore/cosign-installer@v3.7.0`) and provision an HSM/KMS or air-gapped sovereign signing keypair (`cosign generate-key-pair`, store private key only in Vault/CI protected secret). |
| 9 | **Harbor Registry** | **ABSENT** | `HARBOR_REGISTRY` & `HARBOR_ROBOT_USER` unset | Deploy Harbor v2.11+ with TLS 1.3 on sovereign staging VLAN, create project `govshield-staging` with tag immutability + Cosign signature policy enabled, and issue scoped robot account credentials. |
| 10 | **PostgreSQL 16** | **ABSENT** | `psql`, `pg_dump`, `pg_restore` absent; `DATABASE_URL` unset | Provision PostgreSQL 16 HA cluster (or CI service container `timescale/timescaledb:latest-pg16`), install `postgresql-client-16` on bastion/runner, enable WAL archiving (`archive_mode=on`) for PITR. |
| 11 | **TimescaleDB** | **ABSENT** | Requires live PostgreSQL 16 target | Use `timescale/timescaledb:latest-pg16` or install `timescaledb-2-postgresql-16` package and run `CREATE EXTENSION IF NOT EXISTS timescaledb;` prior to `database/migrate.sh`. |
| 12 | **Keycloak** | **ABSENT** | `KEYCLOAK_URL` & `GOVSHIELD_OIDC_ISSUER` unset | Deploy Keycloak 25+ over HTTPS with dedicated PostgreSQL DB, import `infrastructure/keycloak/govshield-realm.json`, configure TLS truststore, and provision staging MFA test accounts per `VAPT_READINESS_PACKAGE.md`. |
| 13 | **Kubernetes (3-Node Staging)** | **ABSENT** | `kubectl` & kubeconfig absent | Provision a 3-node staging Kubernetes/K3s cluster with Cilium or Calico CNI (enforcing NetworkPolicies), Pod Security Admission `restricted` namespace labels, and External Secrets Operator + Vault. |
| 14 | **Helm** | **ABSENT** | `helm` binary absent | Install Helm v3.15+ (verified checksum) on CI runner and staging bastion. |
| 15 | **MinIO (WORM Object Store)** | **ABSENT** | `mc` CLI & `GOVSHIELD_MINIO_ALIAS` unset | Deploy MinIO distributed/staging cluster with TLS + Object Lock (WORM Compliance/Governance retention) enabled, install `mc` client, and configure `mc alias set staging-minio ...`. |
| 16 | **NATS JetStream** | **ABSENT** | `nats` CLI & `NATS_URL` unset | Deploy 3-node NATS JetStream cluster with TLS (`tls://govshield-nats:4222`) via Helm chart (`values-production.yaml` / staging overlay) and install `nats` CLI for stream/consumer lag checks. |
| 17 | **Prometheus** | **ABSENT** | `promtool` & `PROMETHEUS_URL` unset | Deploy `kube-prometheus-stack` in `monitoring` namespace, apply `infrastructure/monitoring/servicemonitor-and-alerts.yaml`, and inject Bearer scrape secret for `:9091` (ingest) and `:9092` (correlator). |
| 18 | **Alertmanager** | **ABSENT** | `amtool` & `ALERTMANAGER_URL` unset | Configure Alertmanager receiver routes (SOC Pager/Webhook/Email) within `kube-prometheus-stack` and install `amtool` to verify alert firing & recovery. |
| 19 | **Windows MSI Build Env** | **ABSENT** | `wix` & `dotnet` absent (Linux container) | Attach a Windows Server 2022 / `windows-latest` CI runner with .NET 8 SDK + WiX Toolset v4 (`dotnet tool install --global wix`) and sovereign Authenticode signing access. |

---

## 2. Ordered Live Staging Execution Plan (Steps 2–9)

Execute each step sequentially ONLY on an authorized staging bastion / CI runner after `bash infrastructure/scripts/discover-staging-environment.sh` reports `ABSENT=0/19` for the relevant step.

### Step 2 — Live CI Validation (Gate 1)
- **Trigger:** Run `.github/workflows/ci-platform.yml` and `.github/workflows/devsecops-pipeline.yml` on the release commit.
- **Verify & Archive:** Go ingest/agent `go test -race` + CGO-free binaries, Linux eBPF `clang -target bpf` + `govshield_ebpf_bridge.c`, Windows WiX v4 `.msi`, TypeScript (`56/56`), Python (`76/76`), PostgreSQL migrations `001..013`, Trivy filesystem/IaC scan (`0` Critical/High), and `verify-production-release.sh` (`28/28`).

### Step 3 — Harbor & Software Supply Chain (Gate 2)
- **Command (on authorized builder with Harbor robot creds & Cosign key in secret store):**
  ```bash
  HARBOR_REGISTRY="<authorized-staging-harbor>/govshield-staging" \
  IMAGE_TAG="v<release>-rc1" \
  COSIGN_KEY="<vault-or-kms-key-ref>" \
    bash infrastructure/harbor/harbor-build-sign-push.sh
  ```
- **Verify & Archive:** Exact `@sha256:` immutable digests for `govshield-api`, `govshield-ingest`, `govshield-console`, `govshield-corporate-web`, `govshield-linux-agent`; Trivy `0` Critical/High; CycloneDX SBOM JSON; `cosign verify` & `cosign verify-attestation --type cyclonedx` exit `0`.

### Step 4 — Real PostgreSQL 16 + TimescaleDB Security Validation (Gate 3)
- **Commands:**
  ```bash
  DATABASE_URL="<staging-pg16-owner-url>" bash database/migrate.sh
  DATABASE_URL="<staging-pg16-owner-url>" bash database/tests/run_postgres_rls_tests.sh
  ```
- **Verify & Archive:** `POSTGRES_RLS_ISOLATION_SUITE_PASSED` under `SET LOCAL ROLE govshield_app` (`NOBYPASSRLS`), `0` broken WORM links, and WAL archiving / PITR configuration (`SHOW archive_mode; SHOW archive_command;`).

### Step 5 — Live Keycloak OIDC & MFA Validation (Gate 4)
- **Validate against authorized staging Keycloak (`govshield` realm):**
  - Authorization Code + PKCE (`S256`) login via `govshield-console`.
  - TOTP & WebAuthn MFA enrollment and `amr`/`acr` (`aal2`/`aal3`) enforcement on `platform_superadmin`, `tenant_admin`, `soc_lead`, `auditor_readonly`.
  - Refresh token single-use rotation (`refreshTokenMaxReuse=0`: replaying a rotated refresh token invalidates the session).
  - OIDC Back-Channel Logout 1.0 (`sid` revocation) and `POST /api/v1/admin/sessions/revoke` multi-instance Redis propagation.
  - Cross-tenant API denial verified across two isolated staging tenants.

### Step 6 — 3-Node Staging Kubernetes Deployment & Rollback Drill (Gate 5)
- **Approval Required Before Destructive Rollback Drill:** Confirm staging maintenance window approval with platform SRE.
- **Deploy:** Trigger `.github/workflows/cd-release-rollback.yml` with `environment=staging`, `image_registry=<authorized-harbor>`, and immutable `@sha256:` digests.
- **Verify:** Pre-deploy Cosign signature & CycloneDX attestation step passes; `helm upgrade --install` succeeds; all pods `Running`/`Ready` with non-root `RuntimeDefault` seccomp; NetworkPolicies drop unauthorized pod-to-DB/correlator traffic; `/api/health`, `/healthz`, `/readyz`, `:9091/metrics`, `:9092/readyz` healthy; controlled `helm rollback` drill restores prior release cleanly and uploads hashed `deployment-evidence.json` + `.sha256`.

### Step 7 — Live Encrypted Disaster Recovery Drill (Gate 6a)
- **Approval Required:** Confirm isolated clean-room staging restore target namespace/DB so active staging data is not unintentionally overwritten.
- **Commands:**
  ```bash
  GOVSHIELD_DATABASE_URL="<staging-pg16-url>" \
  GOVSHIELD_KEYCLOAK_DATABASE_URL="<staging-kc-pg16-url>" \
  GOVSHIELD_MINIO_ALIAS="staging-minio" \
  GOVSHIELD_MINIO_BUCKET="govshield-forensics" \
  GOVSHIELD_DR_PASSPHRASE_FILE="/run/secrets/dr-passphrase" \
    bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield-staging-drill

  GOVSHIELD_RESTORE_DATABASE_URL="<staging-cleanroom-pg16-url>" \
  GOVSHIELD_RESTORE_KEYCLOAK_DATABASE_URL="<staging-cleanroom-kc-pg16-url>" \
  GOVSHIELD_RESTORE_MINIO_ALIAS="staging-minio-dr" \
  GOVSHIELD_RESTORE_MINIO_BUCKET="govshield-forensics-dr" \
  GOVSHIELD_REQUIRE_WORM_VERIFY=1 \
  GOVSHIELD_DR_PASSPHRASE_FILE="/run/secrets/dr-passphrase" \
    bash infrastructure/dr/restore-sovereign-state.sh <archive.tar.gz.enc> /tmp/govshield-dr-verify
  ```
- **Verify & Archive:** `HMAC-SHA256` verified pre-decryption, `SHA256SUMS.txt` verified, `verify_audit_worm_chain()` returns `0` broken links, actual measured `RTO_SECONDS` (`target <= 3600s`) and measured RPO (`target <= 6h`).

### Step 8 — 60-Minute Staging Endurance & Observability Drill (Gate 6b)
- **Command:**
  ```bash
  python3 infrastructure/benchmarks/staging_endurance_test.py \
    --base-url "https://<authorized-staging-api>" \
    --duration-seconds 3600 --concurrency 50 --burst-multiplier 2 \
    --mode api_mixed --bearer-token "$GOVSHIELD_STAGING_TOKEN" \
    --output-json /tmp/staging-endurance-60m.json
  ```
- **Verify & Archive:** `classification == "STAGING_60M_ENDURANCE"`, `p50/p95/p99` latencies, `< 1%` (target `< 0.1%`) 5xx rate, zero OOMKills in `kubectl top pods`, Prometheus scraping `:9091` & `:9092`, and controlled Alertmanager test alert firing + auto-recovery.

### Step 9 — Independent Third-Party VAPT (Gate 7)
- Deliver `docs/audit/VAPT_READINESS_PACKAGE.md` under executed NDA & Rules of Engagement to an accredited CREST/OSCP/BGD e-GOV CIRT-recognized assessor.
- Track all Critical/High/Medium/Low findings, remediate **100% of Critical and High findings**, and obtain a signed independent re-test report before changing verdict to `READY FOR CONTROLLED PILOT`.
