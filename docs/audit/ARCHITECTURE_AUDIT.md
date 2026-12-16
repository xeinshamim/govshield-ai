# GovShield AI — Repository & Architecture Audit

- **Audit Date:** 2026-12-16
- **Overall Status (Source/Local):** `PASS` (JS/TS & Python) / `BLOCKED` (Go & eBPF C compilation due to absent `go`/`clang`/`bpftool` in audit container)

---

## 1. Repository Topology & Service Boundaries

GovShield AI follows the dual-track architecture formalized in `docs/adr/ADR-008-canonical-sovereign-production-control-plane.md` and mapped in `docs/architecture/MODULE_DEPENDENCY_MAP.md`:

| Component | Path | Stack | Production Role | Verification Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sovereign Core API & Correlator** | `services/api/` | Python 3.11 / FastAPI / AsyncPG / NATS | Canonical Track A SIEM, Detection, AI Enclave, Forensics, Governance API | `PASS` (`72/72` unittest) |
| **Telemetry Ingest Gateway** | `services/ingest/` | Go 1.23 / TLS 1.3 mTLS / NATS JetStream | Canonical Track A high-throughput mTLS agent ingest (`:8081`) + admin (`:9091`) | `BLOCKED` (`go` absent) |
| **Enterprise Security Console** | `apps/console/` | Next.js 15 / React 19 / PKCE BFF | Canonical Track A 4-portal operator UI with encrypted HttpOnly OIDC cookies | `PASS` (`11/11` tests) |
| **Corporate Public Website** | `apps/corporate-web/` | Next.js 15 / React 19 | Isolated Z0 public site (bilingual BN/EN, nonce CSP, fail-closed SMTP) | `PASS` (`9/9` tests) |
| **Hybrid Portal / Preview Server** | `server.ts`, `src/` | Node 22 / Express / Vite / React 19 | Preview & Firebase-authenticated hybrid command/SOC portal | `PASS` (`54/54` tests + `vite build` + `tsc`) |
| **Linux Endpoint Agent + eBPF** | `agents/linux-endpoint/` | Go + eBPF C (`govshield_sensor.bpf.c`) | Passive Linux syscall/FIM telemetry collector (ABI preserved untouched) | `BLOCKED` (`go`/`clang`/`bpftool` absent) |
| **Windows Endpoint Agent** | `agents/windows-endpoint/` | Go + WiX MSI + GPO PowerShell + Sysmon XML | Passive Windows event/Sysmon telemetry collector (`LocalService`) | `BLOCKED` (`go`/`wix` absent) |
| **PostgreSQL / TimescaleDB DDL** | `database/migrations/001..013` | SQL + `database/migrate.sh` | Checksum-verified migrations with `FORCE ROW LEVEL SECURITY` + `WITH CHECK` | `PASS` (static) / `BLOCKED` (live `psql`) |
| **Infrastructure & Supply Chain** | `infrastructure/` | Helm, K8s, Docker Compose, Harbor, Keycloak, NATS | Sovereign 3-node HA, Air-Gap, Multi-DC, Monitoring, DR & Harbor release | `PASS` (`25/25` pre-flight) / `BLOCKED` (live K8s) |

---

## 2. Build, TypeScript Strictness & Hygiene Verification

- **TypeScript Strict Check:** `tsc --noEmit` (`lint_applet`) — `PASS` (`0` errors).
- **Production Bundle Build:** `vite build` (`compile_applet`) — `PASS`.
- **Native Node 22 ESM Boot:** `make smoke-boot` — `PASS`.
- **Firestore Rules Lint:** `npx eslint firestore.rules` — `PASS` (`0` errors).
- **Binary & Lockfile Hygiene:** Zero pre-compiled ELF/PE binaries committed in `agents/`; canonical `package-lock.json` present in root, `apps/console`, and `apps/corporate-web` with clean `postcss` overrides (no nested `postcss 8.4.x`).
- **Environment Separation:** Distinct templates maintained at `.env.example`, `config/environments/development.env.example`, `config/environments/staging.env.example`, and `config/environments/production.env.example`.

---

## 3. Architecture & Build Findings

### Finding `F-AUD-002` — Root `Dockerfile` Missing Runtime Configuration & Documentation Assets
- **Finding ID:** `F-AUD-002`
- **Severity:** `P0`
- **Affected component:** `/Dockerfile` (runner stage lines 28–31), `/src/server/firebaseAdmin.ts`
- **Actual evidence:** `src/server/firebaseAdmin.ts` synchronously read `../../firebase-applet-config.json` at module load, and `src/server/docsService.ts` reads allowlisted `*.md` docs (`README.md`, `ARCHITECTURE.md`, `SECURITY.md`, `DEPLOYMENT.md`, `PROJECT_STATUS.md`, `walkthrough.md`, `docs/*`), yet `/Dockerfile` runner stage only copied `dist`, `server.ts`, and `src`.
- **Root cause:** Incomplete multi-stage `COPY --from=builder` list in the root container build definition.
- **Business and security impact:** Any container built from `/Dockerfile` crashes immediately on startup with `ENOENT: no such file or directory, open '/app/firebase-applet-config.json'`.
- **Recommended remediation:** Copy `firebase-applet-config.json`, `docs/`, and allowlisted root markdown files into `/Dockerfile` runner stage, support `GOVSHIELD_FIREBASE_PROJECT_ID` env override in `firebaseAdmin.ts`, and enforce presence in `verify-production-release.sh`.
- **Implementation status:** Implemented (`Dockerfile`, `src/server/firebaseAdmin.ts`, `infrastructure/scripts/verify-production-release.sh`, `src/server/__tests__/securityRemediation.test.ts`).
- **Verification result:** `PASS` locally via `verify-production-release.sh` (`25/25`) and `npm test` (`54/54`); `BLOCKED` for live `docker build` (Docker daemon absent in container).
- **Remaining risk:** Low — requires one `docker build && docker run` smoke test in CI runner to confirm end-to-end container startup.

### Finding `F-AUD-008` — Go & eBPF Local Build/Test Toolchains Absent in Audit Container
- **Finding ID:** `F-AUD-008`
- **Severity:** `P2`
- **Affected component:** `services/ingest/`, `agents/linux-endpoint/`, `agents/windows-endpoint/`
- **Actual evidence:** `command -v go clang bpftool wix` returned empty in the local audit workspace. Source inspection of `services/ingest/cmd/ingest/main.go` confirms strict TLS 1.3 mTLS (`RequireAndVerifyClientCert`), SPIFFE SAN tenant/agent binding, bounded token-bucket rate limiting, dedicated `:9091` admin listener, and durable JetStream ack-before-dedup ordering.
- **Root cause:** Minimal Node/Python container image used for interactive development.
- **Business and security impact:** Go unit tests and eBPF CO-RE object compilation cannot be locally verified in this environment and depend on CI runners.
- **Recommended remediation:** Execute `ci-platform.yml` `ingest-go` and `linux-agent-ebpf` jobs on GitHub/self-hosted Linux runners with Go 1.23+, `clang`, and `libbpf-dev`.
- **Implementation status:** CI workflows configured (`ci-platform.yml`); local execution blocked by missing toolchain.
- **Verification result:** `BLOCKED` locally.
- **Remaining risk:** Medium until CI runner logs confirm `go test -race ./...` and eBPF CO-RE build pass on the current commit.
