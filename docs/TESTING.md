# GovShield AI — Testing Strategy & Verification Guide

This document defines the automated testing hierarchy, clean-checkout requirements, security test assertions, and quality gates across GovShield AI.

---

## 1. Test Pyramid & Canonical Commands

| Deployable Unit | Package Setup | Command | Scope Covered |
| :--- | :--- | :--- | :--- |
| **Root Server & Security Remediation** | Root `node_modules` | `npm test` (`npx tsx --test src/server/__tests__/securityRemediation.test.ts apps/corporate-web/tests/corporate-web.test.ts`) | F-01–F-10 security tests + Corporate Web validation/i18n |
| **Root Typecheck & Rules Lint** | Root `node_modules` | `npm run lint && npx eslint firestore.rules` | Strict TS compilation & Firebase Firestore security rule static checks |
| **Standalone Corporate Web** | `cd apps/corporate-web && npm ci` | `npm run typecheck && npm test` | Zod contact validation, sliding limiter, i18n integrity, Next 15 build |
| **Standalone Enterprise Console** | `cd apps/console && npm ci` | `npm run typecheck && npm test` | BFF proxy security, OIDC session hardening, Next 15 build |
| **Python Control Plane** | Python 3.11 | `python3 -m unittest discover -s services/api/tests -v` | RBAC/ABAC, RLS tenant isolation, Sigma, AI guardrails, 4-Eyes approvals |
| **Go Ingest & Endpoint Agent** | Go 1.23 | `go vet ./... && go test -race ./...` | Event Schema v0, dedup, bounded ring buffer, FIM, eBPF bridge wrapper |

> **Important (F-07):** Existing test files never imply execution success until dependencies for that standalone package (`npm ci` in `apps/console` and `apps/corporate-web`) are installed and the test runner exits `0`.

---

## 2. Security Remediation Suite (`src/server/__tests__/securityRemediation.test.ts`)

1. **F-01 Identity Governance & MFA / Break-Glass:**
   - Verifies arbitrary emails carry zero implicit super-admin privileges.
   - Verifies `grantRole` + `revokeRole` tamper-chained audit log and immediate revocation effect.
   - Verifies `issueBreakGlassGrant` enforces bounded TTL (`15–240` min), auto-expires, enforces separation-of-duties (issuer cannot self-review), and enforces cross-tenant isolation.
   - Verifies HMAC MFA step-up verification rejects missing, tampered, or expired assertions.
2. **F-04 Distributed Rate Limiter:**
   - Verifies shared store behavior across independent `RateLimiterService` instances (quota shared by `routeClass + tenantId + uid`).
   - Verifies strict fail-closed policy denies requests with `FAIL_CLOSED_DENIED` (mapped to HTTP `503`) when the distributed store is unavailable.
3. **F-02 / F-03 / F-10 Backup Vault & Isolated Restore Drill:**
   - Verifies `createBackupRequestSchema` rejects forged client `status: 'VERIFIED'`, `sha256Checksum`, or `verifiedAtIso`.
   - Verifies real SHA-256 read-back verification (`CHECKSUM_VERIFIED`) and isolated disposable restore drill (`RESTORE_TESTED` with measured RPO/RTO).
   - Verifies tampering an archive on disk causes the restore drill to fail (`status: 'FAILED'`, `checksumMatch: false`) with recorded evidence.
4. **F-05 Tactical Bulletins:**
   - Verifies tenant isolation between distinct tenants and idempotent per-UID bulletin acknowledgement.

---

## 3. Corporate Web Suite (`apps/corporate-web/tests/corporate-web.test.ts`)

Verifies enterprise inquiry Zod validation, CR/LF email header injection protection, sliding window rate limiting, i18n subroute preservation (`/bn` <-> `/en`), dictionary completeness, and absence of unverified certification claims or placeholder text.
