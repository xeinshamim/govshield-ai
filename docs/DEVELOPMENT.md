# GovShield AI — Development Guide & Engineering Workflow

This guide details code standards, package-manager discipline, automated testing routines, and verification procedures across all deployable units in GovShield AI.

---

## 1. Core Engineering Principle

**UNDERSTAND → INSPECT → PLAN → APPROVE → IMPLEMENT → TEST → VERIFY → DOCUMENT**

All contributions must preserve strict server-side authorization, tenant isolation, cryptographic evidence provenance, and TypeScript strictness. Never fabricate `VERIFIED` or `REAL` statuses from client fallbacks, `localStorage`, or timers.

---

## 2. Package-Specific Commands (Clean Checkout Safe)

### 2.1 Root Workspace (`/`)
Uses `package.json` (`npm` / Node 22+). Covers `server.ts`, `src/`, and Firestore security rules.

```bash
npm ci
npm run lint                 # tsc --noEmit
npx eslint firestore.rules   # Firebase security rule static analyzer
npm test                     # 42 tests: security, audit remediation, portals & Console PKCE contracts
npm run build                # Vite client bundle
make smoke-boot              # Native Node 22 ESM production boot smoke check (node server.ts)
npm run dev                  # Express + Vite middleware on http://localhost:3000
```

### 2.2 Standalone Corporate Website (`apps/corporate-web`)
Maintains an independent `package-lock.json` on Node 22.

```bash
cd apps/corporate-web
npm ci
npm run typecheck
npm test
npm run build
```

### 2.3 Standalone Enterprise Security Console (`apps/console`)
Maintains an independent `package-lock.json` on Node 22.

```bash
cd apps/console
npm ci
npm run typecheck
npm test
npm run build
```

### 2.4 Python API & Go/eBPF Services
```bash
# Python Control Plane (43 unit tests)
PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -v

# Go Ingest & Linux Endpoint Agent
cd services/ingest && go vet ./... && go test -race ./...
cd agents/linux-endpoint && make test && make all
```

> **Binary Policy (F-09):** `make -C agents/linux-endpoint clean` removes compiled outputs before commits. Pre-compiled ELF/eBPF binaries must never be committed to source control; CI generates release binaries with `SHA256SUMS` and provenance metadata.

---

## 3. Coding & Security Standards

### 3.1 TypeScript & API Contracts
- Strict mode enabled (`strict: true`). Disallowed: `any`, `@ts-ignore`, swallowed exceptions, or hardcoded privileged emails/secrets.
- Reject client-asserted verification fields (`status`, `sha256Checksum`, `verifiedAtIso`) using Zod `.strict()` / `z.never()`.

### 3.2 Provenance & Fail-Closed UI Discipline
- Every operational card and DTO must declare `provenance` (`REAL` | `DEMO` | `SIMULATED` | `UNVERIFIED`), `source`, `environment`, and `fetchedAtIso`.
- On API/network failure, surfaces must render `UNVERIFIED` (never fabricate a healthy `REAL` or `VERIFIED` fallback).
- Demo baselines must be tagged `DEMO` and disabled when `NODE_ENV === 'production'` / `import.meta.env.PROD`.

### 3.3 Security & Tenant Isolation
- Never trust client-provided tenant identifiers without `authorizeTenantAccess()` verification against server-side tenant memberships or verified claims.
- Enforce `requirePrivilegedMfa` on administrative role grants, break-glass issuance/review, and sovereign backup/restore actions.

---

## 4. Verification Checklist

1. `npm run lint` (`tsc --noEmit`) exits `0`.
2. `npx eslint firestore.rules` exits `0`.
3. `npm test` passes all assertions.
4. `apps/corporate-web` and `apps/console` clean-install checks pass in CI.
5. `PROJECT_STATUS.md` and docs reflect actual measured evidence statuses only.
