# GovShield AI — Enterprise Security Console (`apps/console`)

Authenticated, strictly decoupled Next.js 15 App Router SOC operations console backed by the Phase 3 Python FastAPI Control Plane (`services/api`).

## Architectural Boundaries

- **Strict Decoupling**: Completely isolated from the public corporate website (`apps/corporate-web`) and root preview portal. Never indexed by search engines (`robots.ts` + `X-Robots-Tag: noindex, nofollow`).
- **Encrypted HttpOnly BFF Session Policy**: OIDC PKCE tokens are sealed server-side in an AES-256-GCM encrypted `HttpOnly; SameSite=Lax; Secure` cookie (`govshield_console_session`) and are never written to `localStorage`, `sessionStorage`, or client-readable cookies. Signing out clears the BFF cookie immediately and terminates the session.
- **Hardened Server-Side BFF Proxy (`/api/console/*`)**:
  - Reads `GOVSHIELD_API_URL` exclusively from server-side `process.env` and validates against `GOVSHIELD_ALLOWED_UPSTREAM_HOSTS` (preventing SSRF).
  - Enforces `X-GovShield-Console: 1` + same-origin host checks on triage mutations (`PATCH /api/console/alerts/[alertId]/triage`).
  - Validates tenant UUIDs, alert UUIDs, triage target statuses, and analyst notes via Zod 4 before forwarding to `services/api`.
- **Air-Gap Compatible**: Bundles `@fontsource/hind-siliguri`, `@fontsource/plus-jakarta-sans`, and `@fontsource/jetbrains-mono` locally with zero third-party CDN requests.

## Local Development & Verification

```bash
# Install dependencies
npm --prefix apps/console install

# TypeScript strict check
npm --prefix apps/console run typecheck

# Unit & security contract tests
npm --prefix apps/console test

# Production standalone build
npm --prefix apps/console run build

# Start locally on port 3001 (requires services/api running on port 8000)
GOVSHIELD_API_URL=http://127.0.0.1:8000 npm --prefix apps/console run dev
```

## Full-Stack Platform Launch

Run via `infrastructure/docker/docker-compose.platform.yml` (`govshield-console` exposed on `127.0.0.1:3001`).
