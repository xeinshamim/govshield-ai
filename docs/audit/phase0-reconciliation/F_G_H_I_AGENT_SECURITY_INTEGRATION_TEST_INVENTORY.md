# Deliverables F, G, H & I — Agent, Security, Integration & Test Inventories

**Baseline:** Reconciled live repository state (`2027-01-01`).

---

## Deliverable F — Endpoint Agent & Device Inventory

| Platform / Target | Repository Evidence | Verified Capabilities | Current Status & Gaps |
|---|---|---|---|
| **Linux Endpoint (`agents/linux-endpoint/`, 20 files)** | Go agent + C CO-RE eBPF (`bpf/govshield_sensor.bpf.c`, `bpf/govshield_ebpf_bridge.c`), `fim.go`, `diskspool.go`, `mtls.go`, `bridge_fuzz_test.go`, `Dockerfile` | Ringbuf syscall telemetry (`execve`, `connect`, `unlinkat`), `/proc` userspace fallback, SHA-256 FIM, local disk spool, gzip mTLS batching | Source, unit tests & Go fuzz target verified; **requires CI `clang`/eBPF compile & live kernel 5.8+ sensor attach verification** |
| **Windows Endpoint (`agents/windows-endpoint/`, 17 files)** | Go passive collector (`sysmon/normalizer.go`), `fim.go`, `spool.go`, `mtls.go`, `deploy/govshield-windows-agent.wxs`, `install-govshield-windows-agent.ps1`, `sysmon-passive-config.xml`, `normalizer_fuzz_test.go` | Read-only `wevtutil.exe` collector (Sysmon, Security, System, PowerShell), SHA-256 FIM, WiX v4 MSI + GPO script | Source, unit tests & XML fuzz target verified; **requires Windows CI runner for MSI build & host EDR test** |
| **Desktop / Mobile (`macOS`, `Android`, `iOS`, `Windows Server`)** | `govshield-desktop`, `govshield-android`, `govshield-ios` PKCE OIDC clients in `govshield-realm.json`; device posture API (`015`, `governancePolicyDeviceRoutes.ts`) | OIDC native client definitions & posture registry table (`soc.registered_client_devices`) | **NOT IMPLEMENTED as native telemetry/EDR agents** (Phase 2 roadmap) |
| **Network / Cloud / IoT / OT / Automotive** | OT/ICS passive interlock UI (`ScadaIcsDefenseView.tsx`), live ASN/surface probes, PQC inventory | Passive evaluation policy & metadata schemas | **PARTIAL (`OT/ICS`) / NOT IMPLEMENTED (`Printers, Routers, Firewalls, Cloud Connectors, IoT, Automotive`)** (Phase 3 roadmap) |

---

## Deliverable G — Security Controls Inventory

| Control Domain | Verified Implementation | Scope / Enforcement Boundary |
|---|---|---|
| **Track A Identity & Revocation** | Keycloak OIDC PKCE `S256` (`apps/console` AES-256-GCM `HttpOnly` BFF cookie), `revokeRefreshToken: true`, `refreshTokenMaxReuse: 0`, Redis JTI revocation (`503` fail-closed), back-channel logout (`sid`) | Track A sovereign deployments; **live Keycloak IdP E2E pending external cluster** |
| **Track B Identity & Firebase Verification** | `firebase-admin` `verifyIdToken` (`RS256`, `iss`, `aud`, `exp`, `iat`) + `IdentityGovernanceService` + `RedisSessionRevocationBackend` (`503` fail-closed in strict mode) | Express preview hub; `checkRevoked=true` against Google REST API requires `GOOGLE_APPLICATION_CREDENTIALS` |
| **Authorization (RBAC / ABAC / Portals)** | `41`-role taxonomy (`NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A`), strict assigned-portal denial (`403`), zero standing vendor `platform_superadmin`, `M1/M7` vs `M2–M6` vendor write block (`CR-UIUX-03`), Firestore `isPlatformAdmin()` (`0` ESLint errors) | Enforced server-side across FastAPI & Express; PostgreSQL `FORCE ROW LEVEL SECURITY` (`001–032`) |
| **Approval & Audit Integrity** | Strict 4-Eyes SoD (no self-approval) on SOAR, rules, legal holds, break-glass; `64`-zero genesis WORM SHA-256 chain + Merkle verify; MinIO `COMPLIANCE` Object Lock | WORM DB triggers (`004`, `014`, `024`); verified by `contracts:check` |
| **AI Governance & Guardrails** | Kill-switch (`global`, `scoped`, `6` canonical features), data classification egress guard (`CONFIDENTIAL+` local enclave), 20-case adversarial safety benchmark (`golden_dataset_v1.json`) | Verified locally in `eval/run_eval.py` & Express gateway tests |
| **Static & Hygiene Gates** | `tsc --noEmit`, `lint-ts-security.mjs` (`317` files), `eslint firestore.rules`, `sync-design-tokens.mjs`, `verify-api-ownership.mjs`, 4-layer AI Studio attachment quarantine | All pass locally; SAST (`Semgrep`/`Gitleaks`), `Trivy`, `Syft`, `Cosign`, `ZAP` defined in `.github/workflows/devsecops-pipeline.yml` |

---

## Deliverable H — Integration Inventory

| Category | Integrated / Configured Systems | Readiness State |
|---|---|---|
| **Sovereign Data & Messaging** | PostgreSQL `16` + TimescaleDB, PgBouncer, ClickHouse (`001_telemetry_events.sql`), Redis `7`, NATS JetStream (TLS Supercluster conf), MinIO (`S3` Object Lock) | Schemas, clients, Helm templates & network policies present; **live staging wiring pending** |
| **IAM, Secrets & Registry** | Keycloak (`govshield-realm.json`), HashiCorp Vault (`ExternalSecrets` + Vault Transit crypto signing metadata), Harbor (`harbor-build-sign-push.sh`) | Configs & dry-run Harbor script verified; **live Vault/Keycloak/Harbor cluster pending** |
| **Observability & Runtime Defense** | Prometheus `ServiceMonitor`, Alertmanager (`slo-alert-rules.yaml`), OpenTelemetry (`traceparent`), Falco/OPA manifests | Manifests present; live telemetry soak pending |
| **AI Model Runtimes** | Local Sovereign (`Ollama` / `vLLM`), `@google/genai` (governed server-side gateway with classification filter) | Provider abstraction & kill-switch verified; live inference depends on runtime env/keys |
| **Enterprise External Adapters (`021`, `031`)** | Multi-SIEM rule transpiler (`Splunk`, `Elastic`, `QRadar`, `Sentinel`, `Sigma`), Sovereign ERP Budget/Insurance & HRIS Clearance ledgers (`031`), STIX/TAXII threat feeds | Schema + Track A/B adapter contracts verified; external ERP/HRIS/SIEM connectors operate as governance adapters/stubs |

---

## Deliverable I — Automated Test & Verification Inventory

| Suite / Gate | Command | Live Execution Result (Reconciled) | Scope Covered |
|---|---|---|---|
| **Node.js / TypeScript Full Test Suite** | `npm test` | **PASS — `251 / 251` (`0` fail)** across `47` root server + `4` sub-app test files (`14/14` Console BFF tests) | Auth, RBAC, 41-role CCR, `M1–M7` governance, portals, WORM, AI contracts, UI/a11y, release pack, hygiene |
| **Python API Unit & Safety Eval** | `GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests` | **`149` pass, `0` fail (`4` skipped `fastapi` optional in container; `153` total)** | OIDC/MFA, Keycloak realm, idempotency, 41-role matrix, Phase 1 Core Hardening (`032`, rule validation, custody SHA-256), Phase 10 regression, `eval/run_eval.py` |
| **Cross-Track Contracts & API Ownership** | `npm run contracts:check` | **PASS** (`102` FastAPI routes / `84` paths, `5` portals, `19` Express↔FastAPI overlaps governed by `ADR-024`) | OpenAPI snapshot, Zod enums, 64-zero genesis, `ADR-024` matrix |
| **Security & Token Sync Gates** | `npm run lint && npm run lint:security && npm run tokens:check && npm run build` | **PASS (`0` errors)** | TypeScript strict check, TS/TSX security lint, `firestore.rules`, Design System v2.0 tokens, Vite production build |
| **Migration Checksums & Release Pre-Flight** | `bash database/verify_migration_checksums.sh && bash infrastructure/scripts/verify-production-release.sh` | **PASS (`32/32` checksums, `0` pre-flight issues)** | `001–016` protected + `017–032` additive SHA-256, 7 Dockerfiles, 9 overlays, lockfiles, Node 22, hygiene quarantine |
| **Go, eBPF, Live PG RLS, Playwright, ZAP, k6, Trivy/Syft/Cosign** | Remote `.github/workflows/ci-platform.yml` & `devsecops-pipeline.yml` | **DEFINED IN CI — NOT EXECUTABLE LOCALLY** (binaries/daemons absent in sandbox) | Race/fuzz tests, clang eBPF, Windows WiX MSI, `verify_postgres_rls_isolation.sql`, WCAG E2E, DAST, k6 SLO |
