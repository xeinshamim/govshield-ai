# GovShield AI — Installation Guide

This guide covers prerequisites, local installation per deployable unit, Docker containerized setup, and sovereign air-gapped staging for GovShield AI.

---

## 1. System Prerequisites

### Minimum Hardware Requirements
- **Development Workstation:** 4 CPU cores, 8 GB RAM, 20 GB free SSD storage.
- **Enterprise Pilot Cluster:** 16 CPU cores, 64 GB RAM, 500 GB NVMe storage (RAID 10 recommended).
- **Supported Operating Systems:** Ubuntu 22.04 LTS / 24.04 LTS, Debian 12, RHEL 9 / Rocky Linux 9, Windows 10/11 Pro (PowerShell 7+ or WSL2).

### Software Dependencies
- **Node.js:** v22.x LTS recommended (`node -v` >= 20.0.0)
- **Package Manager:** npm v10+ (`npm -v`)
- **Docker & Docker Compose:** Docker Engine v24.0+ and Compose v2.20+
- **Python (for `services/api`):** Python 3.11+
- **Go & Clang/libbpf (for `services/ingest` & `agents/linux-endpoint`):** Go 1.25+ (ingest), `clang` 14+, `libbpf-dev`

---

## 2. Clean-Checkout Local Installation

Because `apps/corporate-web` and `apps/console` maintain independent `package-lock.json` files excluded from the root `tsconfig.json`, install each unit explicitly:

```bash
# 1. Root Workspace (Express v1 API + Vite Preview Shell)
cp .env.example .env
npm install
npm run lint && npm test && npm run dev

# 2. Standalone Corporate Website (Port 3000)
cd apps/corporate-web
cp .env.example .env
npm ci
npm run typecheck && npm test && npm run build

# 3. Standalone Enterprise Security Console (Port 3001)
cd ../console
npm ci
npm run typecheck && npm test && npm run build
```

---

## 3. Docker Compose Platform Deployment

```bash
# Corporate Web standalone container
docker compose up --build -d

# Full sovereign platform stack (TimescaleDB, NATS, MinIO, Keycloak, Vault, API, Console)
docker compose -f infrastructure/docker/docker-compose.platform.yml up --build -d
docker compose -f infrastructure/docker/docker-compose.platform.yml ps
```

---

## 4. Sovereign Air-Gapped Installation

For zero-egress government or CII enclaves:

1. **Pre-Staging (Connected Staging Host):**
   ```bash
   bash infrastructure/airgap/build-airgap-bundle.sh /var/tmp/govshield-airgap-bundle
   ```
2. **Transfer & Cryptographic Verification (Inside Enclave):**
   ```bash
   bash infrastructure/airgap/verify-airgap-bundle.sh /mnt/usb/govshield-airgap-bundle
   ```
3. **Offline Cluster Launch:**
   ```bash
   docker compose -f infrastructure/docker/docker-compose.platform.yml up -d
   ```
