# GovShield AI — Testing Strategy, Security Verification & QA Guide

- **Classification:** L2 Internal / Public Technical Reference — QA Automation, Security Engineering & Release Operations
- **Companion References:** `docs/production/PRODUCTION_READINESS_GATES.md`, `docs/ai/GOLDEN_EVALUATION_FRAMEWORK.md`, `docs/RELEASE_ROLLBACK_GOVERNANCE.md`

This document defines the automated testing pyramid, clean-checkout prerequisites, security/honesty verification suites, native boot smoke checks, and CI release gates across every deployable unit of GovShield AI.

---

## 1. Test Pyramid & Canonical Verification Commands

| Deployable Unit | Toolchain / Setup | Command | Scope Covered |
| :--- | :--- | :--- | :--- |
| **Root Typecheck, Security Lint & Contract Sync** | Root `node_modules` | `npm run lint && npm run lint:security && npm run tokens:check && npm run contracts:check` | Strict TypeScript (`tsc --noEmit`), Firestore rules & `.mjs` ESLint, static TS security scan across all 3 apps, Design System v2.0 3-app token parity, and Track A FastAPI/Zod contract sync |
| **Root Express, Portals & Console Contracts** | Root `node_modules` | `npm test` | Full Node.js test suite covering RBAC/ABAC, assigned-portal isolation, audit/security remediations, content honesty, Design System v2.0 parity, Architecture Excellence gates (`architectureExcellenceGates.test.ts`), Corporate Web, and Console PKCE/AES-GCM BFF contract tests |
| **Native Node 22 ESM Boot Smoke** | Node 22+ | `make smoke-boot` | Verifies `NODE_ENV=production node server.ts` boots cleanly, `/api/health` = `200`, unauth `/metrics` = `401`, auth `/metrics` = `200`, strict CSP/HSTS/`X-Frame-Options: DENY`, and clean `SIGTERM` |
| **Python Control Plane & Adversarial AI Eval** | Python 3.11+ | `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -v && PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 services/api/eval/run_eval.py` | **121 tests + 20-case adversarial AI eval**: RBAC/ABAC, RLS contracts, Sigma correlation, OIDC JWKS caching & JTI revocation, Redis/memory rate limiter, NATS JetStream consumer, 4-Eyes approvals, AI guardrails (incl. ChatML/Bengali injection, indirect RAG tool-call block, PEM/JWT redaction, SSRF egress guard), Ed25519 licensing v2, RFC 6962 Merkle WORM, ISO 27001 readiness, and encrypted DR backup/restore round-trip |
| **Go Ingest Gateway + Native Fuzzing** | Go 1.26+ | `cd services/ingest && go vet ./... && go test -race ./... && go test -fuzz=FuzzEventV0UnmarshalAndValidate -fuzztime=5s ./internal/schema` | `EventV0` fuzzing, bounded O(1) LRU dedup, mTLS SPIFFE/OU/CN tenant/agent enforcement (`403`), synchronous JetStream publish (`503` on broker error), gzip batch `/v0/ingest/batch`, `/readyz` |
| **Linux & Windows Endpoint Agents + Fuzzing** | Go 1.26+, `clang`, `libbpf-dev` | `cd agents/linux-endpoint && go test -race ./... && go test -fuzz=FuzzParseBridgeNDJSON -fuzztime=5s ./internal/ebpf && cd ../windows-endpoint && go test -race ./... && go test -fuzz=FuzzParseAndNormalizeWindowsEventXML -fuzztime=5s ./internal/sysmon` | Linux eBPF bridge NDJSON & Windows Sysmon Event XML fuzzing, `EventV0` alignment, bounded disk spool, mTLS hot-reload, CO-RE eBPF sensor compilation |
| **PostgreSQL/TimescaleDB Migrations & RLS** | PostgreSQL 16 + TimescaleDB | `bash database/verify_migration_checksums.sh && ./database/migrate.sh && bash database/tests/run_postgres_rls_tests.sh` | Verifies immutable SHA-256 checksums (`001`–`022`), asserts zero rows in `v_rls_policy_audit WHERE policy_count = 0`, tests `NOBYPASSRLS` cross-tenant isolation, and verifies `verify_audit_worm_chain()` |
| **Standalone Next.js Sub-Apps** | `npm ci` inside each app | `npm run typecheck && npm test && npm run build` | `apps/corporate-web` and `apps/console` standalone builds + unit/contract tests |
| **Full Local Verification Gate** | Root `node_modules` | `npm run verify:all` | Runs `lint`, `lint:security`, `tokens:check`, `contracts:check`, `test`, `build`, and `verify-production-release.sh` (pre-flight release verification) |

> **Fail-Closed Startup Note:** `services/api/app/main.py` fails closed at startup if `GOVSHIELD_DATABASE_URL` is absent unless `GOVSHIELD_TESTING=1` is explicitly set for isolated unit tests. Never set `GOVSHIELD_TESTING=1` in staging or production deployments.

---

## 2. Audit, Security & Architectural Regression Test Coverage

1. **`src/server/__tests__/auditRemediation.test.ts`:**
   - **`CRIT-05`:** Verifies `WormObjectStoreService` truthful `LOCAL_WORM_VAULT` / `objectLockSupported: false` status and production fail-closed guard when MinIO S3 Object Lock and pilot waiver are absent.
   - **`HIGH-01` / `HIGH-02`:** Verifies `requireAnyRole` rejects unauthorized roles (`403`) and admits authorized roles.
   - **`HIGH-03`:** Verifies `docsService` blocks public access to restricted internal docs (`security`, `runbooks`, `db-schema`) while permitting authenticated `loadRestrictedDocument` and omitting `filePath` from public catalog listings.
   - **`HIGH-04` / `HIGH-05` / `HIGH-10`:** Verifies `liveOpsService` production attestation key fail-closed guard, private/metadata IPv4/IPv6 SSRF blocking, valid model ID constraints, and prompt delimiter escape neutralization.
2. **`src/server/__tests__/contentHonestyAudit.test.ts`:**
   - Scans Track A (`apps/corporate-web`), Track B (`src/site`, `src/localization`, `src/data/masterPlanData.ts`), Docs Portal (`HelpCenterPortal.tsx` + `helpCenterArticles.tsx`), and Console Views (`ScadaIcsDefenseView.tsx`, `SatelliteMaritimeView.tsx`) to block fabricated performance SLAs, dummy hotlines, false compliance certifications, autonomous AI/OT contradictions, and raw backend database path leaks, while asserting PQC readiness and Passive-Only OT interlock disclosures.
3. **`src/server/__tests__/architectureExcellenceGates.test.ts`:**
   - Enforces Design System v2.0 single-source token sync across all 3 apps (`345/345` tokens), Track A FastAPI route & shared enum contract parity, zero static TS security lint violations, native Go parser fuzz suite presence, 20-case adversarial AI golden eval dataset, ADR-018 zero-trust Helm runtime posture, and modularization ceilings across `services/api/app/main.py` (`<= 1,200` lines), `src/server/v1Router.ts` (`<= 5,000` lines), and all major UI panels (`HelpCenterPortal <= 1,400` lines).
4. **`src/server/__tests__/corporateDocsLiveData.test.ts` & `docsAndCorporateCompleteness.test.ts`:**
   - Verifies live data integrity in Help Center articles (zero demo placeholder leakage), verifies every `MASTER_DOCS_CATALOG` entry resolves to a real non-stub Markdown file on disk, verifies every Help Center `relatedDocIds` pointer exists, and verifies all corporate website pages exist and appear in `sitemap.ts`.
5. **`services/api/tests/test_hardening_remediation.py`:**
   - Verifies thread-safe cached `PyJWKClient` reuse, JTI revocation enforcement, dedicated `licensing:verify` RBAC permission, bounded memory caps in `DetectionEngine` and `SlidingWindowRateLimiter`, and `NATSTelemetryConsumer` `ack`/`term`/`nak(delay=5)` + W3C `traceparent` preservation.
6. **`apps/console/tests/console-contracts.test.ts` & `apps/corporate-web/tests/corporate-web.test.ts`:**
   - Verifies OIDC PKCE `S256` challenge generation, AES-256-GCM encrypted `HttpOnly` cookie sealing/unsealing, tamper rejection, SSRF upstream host allowlisting, and corporate site bilingual SEO/routing invariants.

---

## 3. Environment-Specific Execution Matrix & Honest Status Reporting

To prevent false confidence, test execution results always distinguish between tests executed locally vs. tests requiring staging/CI infrastructure:

| Test Category | Local Sandbox / Dev Host | Staging / Linux CI Runner | Release Requirement |
| :--- | :--- | :--- | :--- |
| TypeScript, ESLint, `lint:security`, `tokens:check`, `contracts:check` | Executable & Verified | Enforced on every PR | Mandatory Pass |
| Node.js `npm test` + Vite & Next.js Builds | Executable & Verified | Enforced on every PR | Mandatory Pass |
| Python `services/api` Unit Tests + 20-case AI Eval | Executable when Python 3.11+ available | Enforced on every PR | Mandatory `100%` Pass |
| Go `go test -race` + Native Fuzzing (`ingest`, `linux-endpoint`, `windows-endpoint`) | Requires Go 1.23+ toolchain | Enforced on Linux CI runner | Mandatory Pass (`G-03`) |
| Live PostgreSQL 16 + TimescaleDB + `NOBYPASSRLS` Isolation Tests | Requires local PG 16 instance | Enforced via `postgres-migrations-and-rls` CI job | Mandatory Pass (`G-04`) |
| Container Build, Trivy Scan, Syft SBOM, Cosign Verify, Helm Lint | Requires Docker/Trivy/Syft/Cosign/Helm | Enforced on Build/CD runner | Mandatory Pass (`G-05`) |
| Playwright + axe-core WCAG 2.2 AA Browser Audit | Requires Chromium binary | Enforced on UI QA runner | Mandatory Pass |
| 60-Minute Staging Endurance & Live DR Restore Drill | Blocked (requires staging cluster) | Executed pre-release (`G-07`, `G-08`) | Mandatory Pass |

---

## 4. Writing New Tests (Engineering Rules)

1. **Zero Security Downgrades:** Never weaken authentication, RBAC, tenant isolation, or fail-closed production guards to make a test pass.
2. **Deterministic & Self-Contained Unit Tests:** Unit tests must never depend on public internet access, hardcoded external API keys, or non-deterministic system clocks.
3. **Negative Testing Mandatory:** Every new API endpoint, RBAC guard, or schema change must include negative tests verifying unauthorized roles receive `403`, unauthenticated requests receive `401`, cross-tenant IDs are blocked, and malformed inputs return `400`/`422`.
4. **Honesty Check Before Commit:** Run `npm test` (including `contentHonestyAudit.test.ts`) after any edit to corporate copy, localization dictionaries, or documentation portal articles.
