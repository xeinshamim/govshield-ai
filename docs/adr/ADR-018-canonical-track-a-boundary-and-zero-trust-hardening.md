# ADR-018: Canonical Track A Production Boundary, Automated Cross-App Governance, and Zero-Trust Runtime Hardening

- **Status:** Accepted
- **Date:** 2026-12-28
- **Decision Makers:** GovShield AI Principal Architecture & Security Engineering Group
- **Related ADRs:** ADR-008 (Canonical Sovereign Production Control Plane), ADR-009 (National-Scale Multi-DC & Windows Telemetry Strategy)

---

## 1. Context

GovShield AI operates a multi-language sovereign cybersecurity repository containing:
1. **Track A — Sovereign Production Control Plane:**
   - Python FastAPI Core API (`services/api`)
   - Go High-Throughput mTLS Ingest Gateway (`services/ingest`)
   - Linux eBPF CO-RE Agent (`agents/linux-endpoint`) and Windows Sysmon/ETW Passive Agent (`agents/windows-endpoint`)
   - Next.js 15 Enterprise Security Console (`apps/console`) and Public Corporate Website (`apps/corporate-web`)
   - PostgreSQL/TimescaleDB with mandatory `FORCE ROW LEVEL SECURITY` (`database/migrations/001..022`), NATS JetStream, Redis distributed revocation, Keycloak OIDC + WebAuthn/TOTP MFA, and Kubernetes Helm charts (`infrastructure/helm/govshield-platform`).
2. **Track B — Interactive Reference & Preview Shell:**
   - Root Vite/React + Express workspace (`/src`, `/server.ts`) used for live interactive product previews, architectural validation harnesses, and deterministic local verification.

Without strict automated boundary enforcement, multi-app sovereign platforms face four recurring architectural risks:
- Design-system drift across standalone Next.js and Vite stylesheets.
- Contract drift between Track A FastAPI route/enum definitions and TypeScript frontend/BFF clients.
- Untrusted parser vulnerabilities in telemetry ingestion (`EventV0` JSON, Linux eBPF bridge NDJSON, Windows Event XML) and adversarial prompt/SSRF attacks against AI triage pipelines.
- Plaintext internal database links, software-only signing keys, and unisolated container runtimes in high-assurance sovereign clusters.

---

## 2. Decision

### 2.1 Sole Sovereign Production Runtime Boundary
- **Track A** is formally reaffirmed as the **sole sovereign production deployment runtime**.
- **Track B** (`/server.ts` and root Vite SPA) must never be deployed as a national SOC production control plane; it serves exclusively as a self-contained preview, design-verification, and developer harness.
- Both Next.js applications (`apps/console`, `apps/corporate-web`) retain **self-contained standalone Dockerfiles** (`output: "standalone"` with isolated `package-lock.json`) to guarantee deterministic air-gapped OCI builds without monorepo build-context coupling.

### 2.2 Automated Single-Source Token & Contract Synchronization
- **Design Tokens:** `/design-tokens/tokens.v2.json` is the canonical source of truth for Design System v2.0 tokens. `/scripts/sync-design-tokens.mjs --check` enforces 100% parity across `/src/index.css`, `/apps/console/src/app/globals.css`, and `/apps/corporate-web/src/app/globals.css` in CI and release pre-flight.
- **API Route & Enum Contracts:** `/services/api/scripts/export_openapi.py` extracts the authoritative FastAPI route inventory into `/packages/contracts/schemas/govshield-api-routes.contract.json`. `/scripts/verify-openapi-contracts.mjs` enforces alignment across all critical Track A endpoints and shared Zod/Python domain enums (`AlertSeverity`, `AlertStatus`, `TriageTargetStatus`, `PilotTrack`, `ComplianceRegion`).

### 2.3 Multi-Language Static Security Gates, Native Fuzzing & Adversarial AI Evaluation
- **TypeScript Security Gate:** `/scripts/lint-ts-security.mjs` scans all `.ts`/`.tsx` modules across root, `apps/console`, and `apps/corporate-web` for unsafe dynamic code execution, dangerous HTML injection, insecure `javascript:` URLs, and unguarded `target="_blank"` links.
- **Python & Go Static Standards:** `/services/api/pyproject.toml` pins `[tool.ruff]` and `[tool.mypy]` standards; `/.golangci.yml` enforces `gosec`, `staticcheck`, `govet`, and `errcheck` across Go services.
- **Continuous Parser Fuzzing:** Native Go `testing.F` fuzz suites protect all three untrusted telemetry boundaries (`FuzzEventV0UnmarshalAndValidate`, `FuzzParseBridgeNDJSON`, `FuzzParseAndNormalizeWindowsEventXML`) and execute time-bounded smoke passes in CI.
- **Adversarial AI Safety Suite:** `/services/api/eval/golden_dataset_v1.json` enforces a 20-case deterministic safety evaluation gate covering prompt injection, Bengali role hijacking, indirect RAG tool-execution smuggling, PEM/JWT secret redaction, hallucination grounding, and SSRF egress blocking.

### 2.4 Zero-Trust Runtime & Cryptographic Hardening in Helm
The sovereign Helm chart (`infrastructure/helm/govshield-platform`) introduces `zeroTrustRuntime`:
- **Hardware / Vault Transit Signing (`zeroTrustRuntime.cryptoSigning`):** Production overlays default to `vault-transit` and air-gapped overlays default to `hsm-pkcs11` with 90-day key rotation metadata (`GOVSHIELD_CRYPTO_SIGNING_PROVIDER`, `GOVSHIELD_VAULT_TRANSIT_KEY`, `GOVSHIELD_CRYPTO_KEY_ROTATION_DAYS`) so signing material for WORM audit Merkle roots and offline licenses is externalized from pod filesystems.
- **Optional Sandbox Isolation (`zeroTrustRuntime.sandboxRuntime`):** Supports Kubernetes `runtimeClassName: gvisor` (or Kata Containers) on `govshield-api` pods when enabled on hardened cluster node pools.
- **Database Transport Enforcement (`zeroTrustRuntime.internalMtls`):** Production and air-gapped overlays enforce `PGSSLMODE=verify-full` alongside NATS TLS and Go Ingest mTLS.

---

## 3. Consequences

- **Positive:**
  - Eliminates cross-app CSS token drift and API contract drift while preserving air-gapped standalone Dockerfiles.
  - Hardens untrusted telemetry parsers and AI triage pipelines against malformed inputs, prompt injection, and SSRF.
  - Elevates Kubernetes deployment posture with externalized cryptographic signing metadata, verified database TLS (`verify-full`), and ready-to-enable gVisor sandboxing.
- **Trade-offs & Operational Requirements:**
  - Any route change in `services/api/app/` requires updating the contract snapshot via `python3 services/api/scripts/export_openapi.py --write`.
  - Enabling `zeroTrustRuntime.sandboxRuntime.enabled=true` requires cluster nodes to expose the configured `RuntimeClass` (`gvisor` or `kata`).
  - Full cryptographic signing cutover to `vault-transit` or `hsm-pkcs11` requires operator provisioning of the Vault Transit mount or PKCS#11 HSM slot during cluster commissioning.
