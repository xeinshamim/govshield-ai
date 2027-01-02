# ADR-004: Identity, Access Control & Console Isolation (Keycloak OIDC + RBAC/ABAC + MFA)

- **Status:** Accepted (Phase 2 Foundation — Reconciled through Phase 11)
- **Date:** 2026-12-12
- **Decision Makers:** CTO & Chief Architect, Cybersecurity Architecture Lead, IAM Lead
- **Related ADRs:** `ADR-008` (Track A/B Runtime Architecture), `ADR-017` (AI Kill Switch & Dual Control)

---

## 1. Context & Threat Model

GovShield AI operates across distinct network trust zones with vastly different exposure profiles:
- **Zone Z1 (Public DMZ):** `apps/corporate-web` serves unauthenticated public visitors, procurement evaluators, and security researchers over the public internet.
- **Zone Z2 (Enterprise SOC Console):** `apps/console` serves authenticated SOC analysts, forensic investigators, and agency administrators over sovereign VPN or Zero-Trust private ingress.
- **Zone Z3/Z4 (Control Plane & Command):** `services/api` and sovereign databases process classified alerts, forensic dossiers, and emergency kill-switch commands.

Exposing administrative authentication, session cookies, or database pools on the public corporate domain creates severe session-fixation, credential-stuffing, and lateral-movement risks. Furthermore, government ministries and scheduled banks require on-premises identity sovereignty with zero dependency on external foreign SaaS identity providers, while still supporting federation with existing agency LDAP / Active Directory / SAML 2.0 directories.

---

## 2. Decision

1. **Sovereign On-Premises Identity Provider (Keycloak 26):**
   - Deploy **Keycloak 26** inside the sovereign enclave using version-controlled realm policy (`infrastructure/keycloak/govshield-realm.json`).
   - Support local sovereign operator accounts alongside read-only federation to agency LDAP, Active Directory, or SAML 2.0 identity stores.
2. **Confidential OIDC PKCE (`S256`) BFF Architecture (`apps/console`):**
   - Browser clients never hold raw OIDC refresh tokens or opaque secrets in `localStorage` or `sessionStorage`.
   - `apps/console` implements a Backend-for-Frontend (BFF) OIDC Authorization Code + PKCE (`S256`) flow, sealing tokens inside AES-256-GCM encrypted `HttpOnly; Secure; SameSite=Lax` cookies.
3. **Server-Enforced RBAC + ABAC + Default-Deny Portal Mapping:**
   - Every endpoint in `services/api` and Track B `server.ts` verifies cryptographic JWT signatures via cached JWKS (`PyJWKClient`), checks issuer/audience/expiration, checks distributed Redis JTI/SID revocation, and enforces both **Role-Based Access Control (RBAC)** and **Attribute-Based Access Control (ABAC)** (`tenant_id`, `clearance_scope`, `assigned_portals`).
   - Default-deny enforcement applies everywhere: missing role or portal grants result in immediate HTTP `403 Forbidden`.
4. **Mandatory Hardware/TOTP MFA (`AAL2`) & Instant Global Revocation:**
   - Enforce `amr`/`acr` MFA claims (TOTP or FIDO2/WebAuthn hardware tokens) for privileged roles (`tenant_admin`, `soc_lead`, `platform_superadmin`) and all high-impact mutations (four-eyes approvals, AI kill switch, break-glass grants, forensic exports).
   - Implement **OpenID Connect Back-Channel Logout 1.0** (`/api/v1/auth/backchannel-logout` & `/api/auth/backchannel-logout`) backed by fail-closed Redis revocation so compromised sessions return HTTP `401 token_revoked` across all API replicas within `< 2 seconds`.
5. **Hard Z1/Z2 Isolation:**
   - `apps/corporate-web` shares zero session cookies, zero OIDC tokens, zero internal API keys, and zero backend database connections with `apps/console` or `services/api`.

---

## 3. Consequences & Security Guarantees

- **Eliminated Public-to-Admin Blast Radius:** A vulnerability or DDoS against the public corporate website (`Z1`) cannot harvest SOC operator cookies or pivot directly into Control Plane APIs (`Z3`).
- **True Air-Gap Operability:** Authentication, MFA verification, token refresh, and back-channel revocation operate 100% inside the sovereign enclave with zero internet access.
- **Security-Over-Availability Fail-Closed Policy:** If the Redis revocation store becomes unreachable, authenticated control-plane endpoints fail closed (`HTTP 503`) rather than accepting potentially revoked operator tokens.
- **Auditability:** Every sign-in, MFA elevation, failed authorization attempt, session revocation, and break-glass elevation writes an immutable entry to the WORM audit ledger.
