# GovShield AI — Testing Strategy & Verification Guide

This document defines the automated testing suites, clean-checkout requirements, native boot smoke verification, and CI gates across GovShield AI.

---

## 1. Test Pyramid & Canonical Commands

| Deployable Unit | Toolchain / Setup | Command | Scope Covered |
| :--- | :--- | :--- | :--- |
| **Root Typecheck & Rules Lint** | Root `node_modules` | `npm run lint && npx eslint .` | Strict TypeScript (`tsc --noEmit`) & Firestore security rule static checks |
| **Root Express, Portals & Console Contracts** | Root `node_modules` | `npm test` | **129 tests across 28 suites**: `auditRemediation.test.ts`, `securityRemediation.test.ts`, `contentHonestyAudit.test.ts`, Phase 1–9 license/model/guardrails/backpressure/FinOps suites, SOC/Forensic/Detection/Governance/SOAR/Case-ASM suites, Metrics, Corporate Web, Release Acceptance Pack, and Console PKCE/AES-GCM BFF contract tests |
| **Native Node 22 ESM Boot Smoke** | Node 22+ | `make smoke-boot` | Verifies `NODE_ENV=production node server.ts` boots cleanly, `/api/health` = `200`, unauth `/metrics` = `401`, auth `/metrics` = `200`, strict CSP/HSTS/`X-Frame-Options: DENY`, and clean `SIGTERM` |
| **Python Control Plane** | Python 3.11+ | `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -v` | **92 tests**: RBAC/ABAC, RLS contracts, Sigma correlation, OIDC JWKS caching & JTI revocation, Redis/memory rate limiter, NATS JetStream consumer (`ack`/`term`/`nak` + `traceparent`), 4-Eyes approvals, AI guardrails, Ed25519 licensing v2, RFC 6962 Merkle WORM, ISO 27001 readiness, and encrypted DR backup/restore round-trip |
| **Go Ingest Gateway** | Go 1.23+ | `cd services/ingest && go vet ./... && go test -race ./...` | `EventV0`, bounded O(1) LRU dedup, mTLS SPIFFE/OU/CN tenant/agent enforcement (`403`), synchronous JetStream publish (`503` on broker error), gzip batch `/v0/ingest/batch`, `/readyz` |
| **Linux Endpoint Agent & Passive Windows Collector** | Go 1.23+, `clang`, `libbpf-dev` | `cd agents/linux-endpoint && go test -race ./... && make ebpf` | `EventV0` alignment, bounded disk spool, flush slice preservation, mTLS hot-reload, CO-RE eBPF sensor compilation, plus passive Windows collector (`agents/windows-endpoint`) |
| **PostgreSQL/TimescaleDB Migrations & RLS** | PostgreSQL 16 + TimescaleDB | `bash database/verify_migration_checksums.sh && ./database/migrate.sh` | Verifies immutable SHA-256 checksums (`001`–`016` + `017` additive), asserts zero rows in `v_rls_policy_audit WHERE policy_count = 0`, and verifies `verify_audit_worm_chain()` |
| **Standalone Next.js Sub-Apps** | `npm ci` inside each app | `npm run typecheck && npm test && npm run build` | `apps/corporate-web` (`9` tests + static Next.js build) and `apps/console` (`13` PKCE/AES-GCM BFF contract tests) |

> **Important**: `services/api/app/main.py` fails closed at startup if `GOVSHIELD_DATABASE_URL` is absent unless `GOVSHIELD_TESTING=1` is explicitly set for isolated unit tests.

---

## 2. Audit & Security Remediation Test Coverage

1. **`src/server/__tests__/auditRemediation.test.ts`**:
   - `CRIT-05`: Verifies `WormObjectStoreService` truthful `LOCAL_WORM_VAULT` / `objectLockSupported: false` status and production fail-closed guard when MinIO S3 Object Lock and waiver are absent.
   - `HIGH-01`/`HIGH-02`: Verifies `requireAnyRole` rejects unauthorized roles (`403`) and admits authorized roles.
   - `HIGH-03`: Verifies `docsService` blocks public access to restricted internal docs (`security`, `runbooks`, `db-schema`) while permitting authenticated `loadRestrictedDocument`.
   - `HIGH-04`/`HIGH-05`/`HIGH-10`: Verifies `liveOpsService` production attestation key fail-closed guard, private/metadata IPv4/IPv6 SSRF blocking, valid Gemini model ID, and prompt delimiter escape neutralization.
2. **`src/server/__tests__/contentHonestyAudit.test.ts`**:
   - Scans Track A (`apps/corporate-web`), Track B (`src/site`, `src/localization`, `src/data/masterPlanData.ts`), Docs Portal (`HelpCenterPortal.tsx`), and Console Views (`ScadaIcsDefenseView.tsx`, `SatelliteMaritimeView.tsx`) to block fabricated performance SLAs, dummy hotlines, false compliance certifications, autonomous AI/OT contradictions, and raw backend database path leaks, while asserting PQC readiness and Passive-Only OT interlock disclosures.
3. **`services/api/tests/test_hardening_remediation.py`**:
   - Verifies thread-safe cached `PyJWKClient` reuse, JTI revocation enforcement, dedicated `licensing:verify` RBAC permission, bounded memory caps in `DetectionEngine` and `SlidingWindowRateLimiter`, and `NATSTelemetryConsumer` `ack`/`term`/`nak(delay=5)` + W3C `traceparent` preservation.
4. **`apps/console/tests/console-contracts.test.ts`**:
   - Verifies OIDC PKCE `S256` challenge generation, AES-256-GCM encrypted `HttpOnly` cookie sealing/unsealing, tamper rejection, and SSRF upstream host allowlisting.
