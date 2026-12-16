# GovShield AI — Independent VAPT Readiness Package (Phase 8)

- **Package Version:** 1.0 (Pilot Readiness Candidate)
- **Date:** 2026-12-16
- **Classification:** Controlled — Share Only Under Executed NDA & Rules of Engagement (RoE)
- **Compliance Disclaimer:** This package prepares GovShield AI for an independent third-party Vulnerability Assessment & Penetration Test (VAPT). **No independent VAPT has been executed yet**, and GovShield AI makes **no claim of external VAPT sign-off or ISO 27001 / BGD e-GOV CIRT certification** until accredited assessors deliver signed remediation verification reports.

---

## 1. Engagement Scope & Target Architecture

### In-Scope Systems (Staging / Isolated Pilot Environment ONLY)
1. **Public Corporate Portal (`apps/corporate-web`, Next.js 16):** Public informational routes (`/bn`, `/en`), contact intake form, CSP/HSTS/security headers, rate limiting.
2. **Enterprise Security Console (`apps/console` & 4 connected SOC/Forensic/Rule/CISO portals):** OIDC Authorization Code + PKCE (`S256`) login flow, RBAC/ABAC UI boundaries, session expiration & Back-Channel Logout handling, XSS/CSRF/clickjacking resistance.
3. **Sovereign Control Plane API (`services/api` FastAPI & root Express gateway `/api/v1/*`):**
   - Authentication: Keycloak OIDC JWT (`RS256`/`ES256` via JWKS) and Firebase Admin ID token verification (`iss`, `aud`, `exp`, distributed session revocation, fail-closed `401`/`503`).
   - Authorization: 6-role RBAC (`platform_superadmin`, `tenant_admin`, `soc_lead`, `soc_analyst`, `auditor_readonly`, `agent_ingestor`), mandatory MFA (`amr`/`acr`) for privileged roles, strict tenant ABAC.
   - Data & WORM Integrity: PostgreSQL 16 + TimescaleDB `NOBYPASSRLS` Row-Level Security (`001..013`), WORM audit chain (`verify_audit_worm_chain()`), RFC 6962 Merkle batch anchoring.
   - AI Governance: Sovereign AI gateway redaction, prompt-injection defense, and human-in-the-loop approval invariants (AI cannot execute privileged containment autonomously).
4. **Go High-Throughput Telemetry Ingest (`services/ingest`):** mTLS client certificate enforcement, request size/schema bounds, internal admin port `:9091` network isolation.
5. **Infrastructure & Supply Chain (`infrastructure/`):** Kubernetes NetworkPolicies, non-root `seccompProfile: RuntimeDefault` pod security, Helm `values-production.yaml` & `values-airgapped.yaml`, Harbor + Cosign + CycloneDX SBOM attestation verification, encrypted DR backup/restore scripts.

### Strictly Out-of-Scope
- Production government / CII / banking networks (never test against live agency systems).
- Physical social engineering or third-party cloud provider infrastructure outside the dedicated staging cluster.
- Active OT/SCADA industrial control network manipulation (GovShield OT connectors enforce passive tap mode only).

---

## 2. Trust Boundaries & Network Zones

| Zone | Components | Allowed Ingress | Allowed Egress |
| :--- | :--- | :--- | :--- |
| **Zone 0 — Public Edge** | Ingress Controller (TLS 1.3), `corporate-web` | HTTPS `:443` from allowlisted VAPT source IPs | None to DB/NATS/MinIO |
| **Zone 1 — Operator Portal & API** | `console`, `govshield-api`, `keycloak` | HTTPS `:443` (OIDC + MFA required) | PgBouncer `:6432`, Redis `:6379`, NATS TLS `:4222`, MinIO TLS `:9000` |
| **Zone 2 — Telemetry Ingest** | `govshield-ingest` (`:8443` mTLS, `:9091` internal admin) | Agent mTLS `:8443`; Prometheus scrape `:9091` only | NATS JetStream TLS `:4222` |
| **Zone 3 — Internal Workers & Data** | `govshield-correlator`, PostgreSQL 16/TimescaleDB, NATS JetStream, MinIO WORM, Redis | Strictly internal NetworkPolicy allowlist (zero public ingress) | Zero external internet egress |

---

## 3. Authentication & Test Account Provisioning Policy

- **Zero Shared/Default Production Credentials:** Dedicated staging test accounts MUST be provisioned in the staging Keycloak `govshield` realm immediately prior to the engagement and revoked upon completion.
- **Required Test Matrix (Two Isolated Tenants: `vapt-tenant-alpha`, `vapt-tenant-beta`):**
  1. `vapt-alpha-analyst` (`soc_analyst`, Tenant Alpha, TOTP MFA enrolled)
  2. `vapt-alpha-lead` (`soc_lead`, Tenant Alpha, TOTP + WebAuthn MFA enrolled)
  3. `vapt-alpha-admin` (`tenant_admin`, Tenant Alpha, MFA enrolled)
  4. `vapt-alpha-auditor` (`auditor_readonly`, Tenant Alpha, MFA enrolled)
  5. `vapt-beta-analyst` (`soc_analyst`, Tenant Beta — for horizontal cross-tenant IDOR/RLS testing)
  6. `vapt-no-mfa-lead` (`soc_lead`, Tenant Alpha, MFA **not** satisfied — to verify server-side MFA fail-closed denial)
  7. `vapt-agent-mtls-alpha` (mTLS client cert bound to Tenant Alpha — to test cross-tenant telemetry spoofing rejection)

---

## 4. OWASP ASVS L2/L3 & GovShield Security Verification Checklist

| Domain | Verification Focus | Pre-VAPT Internal Status |
| :--- | :--- | :--- |
| **V2 Authentication** | `alg=none`, invalid sig, wrong `iss`/`aud`, expired `exp`, future `nbf`, refresh token rotation (`refreshTokenMaxReuse=0`), multi-instance session revocation, OIDC Back-Channel Logout `sid` revocation, fail-closed `401`/`503` | Unit/Integration `PASS`; Live Keycloak E2E `BLOCKED` |
| **V3 Session Management** | Short-lived access tokens (`<=900s`), idle timeout (`<=1800s`), zero raw Bearer tokens in logs, CSRF & cookie flags | Unit/Integration `PASS` |
| **V4 Access Control** | Horizontal cross-tenant isolation (API ABAC + PostgreSQL `NOBYPASSRLS` `FORCE RLS` + `WITH CHECK`), vertical privilege escalation, mandatory MFA for 4 privileged roles, WORM immutability (`audit_logs:delete`/`update` denied for all roles) | Code & SQL suite ready; Live PostgreSQL CI run `BLOCKED` |
| **V5 Validation & Injection** | Parameterized SQL, malformed UUID/SQLi GUC fail-closed (`govshield_active_tenant_uuid()`), JSON payload size limits (`128kb`), Sigma rule sandbox safety, prompt-injection controls | Unit/Integration `PASS` |
| **V7 Error Handling & Logging** | RFC 7807 Problem Details without stack trace leaks, zero token/secret logging, tamper-evident WORM hash chaining | Unit/Integration `PASS` |
| **V9/V14 Crypto & Supply Chain** | TLS 1.3 / zero plaintext `http://` in prod/airgapped values, Encrypt-then-MAC / `age` DR backups, pinned `@sha256:` base images, Cosign signature + CycloneDX SBOM attestation gate | Static & workflow verified; Live Harbor/Cosign `BLOCKED` |

---

## 5. Rules of Engagement (RoE) & Acceptance Gate

1. **Test Window & Escalation:** Defined staging maintenance window with live SOC/SRE on-call contact and instant kill-switch contact.
2. **Evidence Handling:** All findings, PoCs, and captured artifacts encrypted in transit and at rest; destroyed after remediation sign-off.
3. **Controlled Pilot Release Gate:**
   - **0 unresolved Critical findings**
   - **0 unresolved High findings**
   - All Medium findings either remediated or formally risk-accepted with time-bound remediation SLA by the CISO / Programme Director.
   - Independent re-test certificate signed by the accredited VAPT assessor before advancing to `READY FOR CONTROLLED PILOT`.
