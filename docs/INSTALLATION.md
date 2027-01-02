# GovShield AI — Installation & Sovereign Staging Guide

- **Classification:** L2 Public / Technical Operations — Platform Engineers, System Integrators & Pilot Evaluators
- **Companion References:** `docs/ENVIRONMENT_VARIABLES.md`, `docs/MIGRATIONS.md`, `docs/guides/AIRGAPPED_SOVEREIGN_DEPLOYMENT_GUIDE.md`, `docs/deployment/CONTAINER_AND_RELEASE_GUIDE.md`

This guide covers hardware sizing, software prerequisites, clean-checkout local installation across every deployable unit, hardened Docker Compose setup, Kubernetes Helm deployment, and strictly air-gapped sovereign enclave staging.

---

## 1. Hardware Sizing & Operating System Prerequisites

### Recommended Compute & Storage Profiles
| Deployment Tier | CPU | RAM | Storage | Network Posture |
| :--- | :--- | :--- | :--- | :--- |
| **Developer Workstation** | 4 vCPU | 8 GB | 25 GB SSD | Localhost loopback |
| **Single-VM Authorized Pilot (30–60 Days)** | 16 vCPU | 64 GB | 500 GB NVMe (RAID 10) | Isolated Agency Lab VLAN |
| **3-Node Sovereign Production HA Cluster** | 3 x 32 vCPU | 3 x 128 GB | 3 x 2 TB NVMe + Dedicated MinIO WORM Pool | Segmented Z1/Z2/Z3/Z4 + Zero-Egress Option |
| **Optional On-Prem Sovereign AI GPU Node** | 16 vCPU | 64 GB | 500 GB NVMe + 1–2 x 24–80 GB VRAM GPU | Air-gapped internal inference VLAN (`vLLM`/`Ollama`) |

### Supported Operating Systems & Software Toolchains
- **Server / Cluster Hosts:** Ubuntu 22.04 LTS / 24.04 LTS, Debian 12, RHEL 9 / Rocky Linux 9 (Linux Kernel `>= 5.8` with BTF enabled recommended for CO-RE eBPF endpoint telemetry).
- **Developer Workstations:** Linux, macOS, or Windows 10/11 Pro (WSL2 + PowerShell 7+).
- **Node.js:** v22.x LTS (`node -v` >= 20.0.0) and npm v10+.
- **Python (Track A `services/api`):** Python 3.11+ with `venv` / `pip`.
- **Go & eBPF Build Tools (`services/ingest`, `agents/*`):** Go 1.23+, `clang` 14+, `llvm`, `libbpf-dev`.
- **Containers & Orchestration:** Docker Engine v24.0+, Docker Compose v2.20+, Kubernetes 1.29+, Helm 3.14+, `cosign`, `syft`, `trivy`.

---

## 2. Clean-Checkout Local Installation (All Deployable Units)

Because `apps/corporate-web` and `apps/console` maintain independent `package-lock.json` manifests excluded from the root `tsconfig.json`, install and verify each deployable unit explicitly:

```bash
# 1. Root Workspace (Track B Express v1 API + Vite Preview Shell + Master Docs Hub)
cp .env.example .env
npm ci
npm run lint && npm run lint:security && npm run tokens:check && npm test
npm run dev

# 2. Standalone Public Corporate Website (Track A Zone Z1 — Port 3000)
cd apps/corporate-web
cp .env.example .env
npm ci
npm run typecheck && npm test && npm run build

# 3. Standalone Enterprise SOC Console BFF (Track A Zone Z2 — Port 3001)
cd ../console
npm ci
npm run typecheck && npm test && npm run build

# 4. Track A Python Control Plane API (Port 8000)
cd ../../services/api
python3 -m venv .venv
source .venv/bin/activate
pip install --disable-pip-version-check -r requirements.txt
GOVSHIELD_TESTING=1 python3 -m unittest discover -s tests -v
```

### Verify Local Health Endpoints
```bash
# Root Track B Hub
curl -fsS http://127.0.0.1:3000/api/health

# Track A Corporate Web
curl -fsS http://127.0.0.1:3000/api/health

# Track A Console BFF
curl -fsS http://127.0.0.1:3001/api/health

# Track A FastAPI Control Plane
curl -fsS http://127.0.0.1:8000/api/v1/health
```

---

## 3. Hardened Docker Compose Platform Deployment (Stage 1 Pilot)

Use the hardened sovereign platform compose stack for single-VM lab pilots:

```bash
# 1. Configure sovereign secrets & environment variables (never use placeholder secrets)
cp .env.example .env

# 2. Launch full Track A sovereign platform stack
# (PostgreSQL 16 + TimescaleDB, NATS JetStream, MinIO WORM, Redis, Keycloak 26, Ingest, API, Console)
docker compose -f infrastructure/docker/docker-compose.platform.yml up --build -d

# 3. Verify all container healthchecks turn healthy
docker compose -f infrastructure/docker/docker-compose.platform.yml ps

# 4. Apply checksum-locked database migrations & verify zero-orphan RLS
bash database/verify_migration_checksums.sh
./database/migrate.sh
```

---

## 4. Production 3-Node HA Kubernetes Deployment (Stage 2 Helm)

1. Provision sovereign PostgreSQL 16 + TimescaleDB, MinIO S3 Object Lock (`COMPLIANCE` mode), Redis Sentinel, NATS JetStream 3-node cluster, and Vault secret store (`ExternalSecret` bindings).
2. Import `infrastructure/keycloak/govshield-realm.json` into Keycloak 26 and verify TOTP/WebAuthn MFA enforcement.
3. Validate Helm chart manifests before deployment:
   ```bash
   helm lint infrastructure/helm/govshield-platform \
     -f infrastructure/helm/govshield-platform/values-production.yaml
   ```
4. Deploy using immutable `@sha256:` image digests verified by `cosign verify` via `.github/workflows/cd-release-rollback.yml` (dual-control approval required).

---

## 5. Sovereign Air-Gapped Enclave Installation (Profile B — Zero Egress)

For zero-egress government ministries, central banks, and CII enclaves:

1. **Build Signed Offline Bundle (On Connected Staging Host):**
   ```bash
   bash infrastructure/airgap/build-airgap-bundle.sh /var/tmp/govshield-airgap-bundle
   ```
   Captures immutable OCI container image tarballs, CycloneDX SBOMs, Cosign verification keys, Helm chart archive, checksummed SQL migrations, and optional local LLM model weight digests.
2. **Physical Media Transfer & Cryptographic Verification (Inside Enclave):**
   ```bash
   bash infrastructure/airgap/verify-airgap-bundle.sh /mnt/usb/govshield-airgap-bundle
   ```
   Fails closed if any SHA-256 manifest entry or Cosign signature fails verification.
3. **Import Into Private Harbor & Launch With Air-Gap Overlay:**
   ```bash
   # Docker Compose pilot inside air-gapped enclave:
   GOVSHIELD_DEPLOYMENT_PROFILE=airgapped \
     docker compose -f infrastructure/docker/docker-compose.platform.yml up -d

   # Or Kubernetes HA cluster with strict zero-egress NetworkPolicies:
   helm upgrade --install govshield infrastructure/helm/govshield-platform \
     -n govshield-system --create-namespace \
     -f infrastructure/helm/govshield-platform/values-production.yaml \
     -f infrastructure/helm/govshield-platform/values-airgapped.yaml
   ```

---

## 6. Post-Install Security Verification Checklist

- [ ] `bash database/verify_migration_checksums.sh` returns `0` errors across `001`–`022`.
- [ ] `SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;` returns `0` rows.
- [ ] `SELECT * FROM verify_audit_worm_chain();` returns `0` invalid rows.
- [ ] Unauthenticated `GET /metrics` returns HTTP `401`; authenticated scrape with `GOVSHIELD_METRICS_SCRAPE_TOKEN` returns HTTP `200`.
- [ ] OIDC PKCE `S256` login with MFA succeeds and global logout revokes access across all replicas immediately.
- [ ] Encrypted backup dry-run passes: `DRY_RUN=1 bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield`.
