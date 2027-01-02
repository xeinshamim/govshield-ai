# ADR-016: Cross-Platform Client Strategy & Native OIDC PKCE Architecture

- **Status:** Accepted
- **Date:** 2026-12-19
- **Owner:** GovShield AI Technologies — Identity & Client Platform Engineering
- **Phases Covered:** Phase 2 (Architecture), Phase 3 (UI/UX), Phase 4 (Cross-Platform Foundation), Phase 5 (Identity & Security)

---

## 1. Context

GovShield AI serves national SOC operators, forensic investigators, detection engineers, agency administrators, and executives across Web browsers, Windows, macOS, Linux, Android, iOS, and Tablet form factors. Native and installable clients must share the exact same backend APIs, tenant RLS boundaries, portal RBAC assignments, and WORM audit trail without embedding confidential client secrets or duplicating domain logic.

## 2. Problem Statement

Previously, Keycloak (`infrastructure/keycloak/govshield-realm.json`) registered only `govshield-console` (confidential Next.js BFF) and `govshield-api` (bearer-only resource server), while the web frontend lacked a compliant Web App Manifest (`manifest.webmanifest`) and a server-side client device registration and remote revocation registry.

Key risks addressed:
- Embedded OAuth client secrets inside desktop or mobile binaries can be extracted via reverse engineering, violating RFC 8252.
- Unmanaged client endpoints cannot be individually revoked if an analyst workstation or mobile device is lost or compromised.
- Web browsers lacked installable offline-resilient shell indicators for constrained operational networks.

## 3. Options Considered

1. **Separate native APIs & embedded client secrets** — Rejected. Violates OAuth 2.0 for Native Apps (RFC 8252), doubles API maintenance surface, and exposes static credentials inside distributable binaries.
2. **Shared Backend + PWA Installability + Native Public PKCE S256 OIDC Clients + Server Device Registry** — Selected. Maintains a single authoritative API surface while applying platform-appropriate credential isolation.

## 4. Architectural Decision

1. **Dedicated Public OIDC Clients in Keycloak:**
   - Register `govshield-desktop`, `govshield-android`, and `govshield-ios` in `infrastructure/keycloak/govshield-realm.json`.
   - Enforce `publicClient: true`, `pkce.code.challenge.method: S256`, `directAccessGrantsEnabled: false` (no ROPC password grant), and strict loopback (`127.0.0.1`) or OS-verified custom URI redirect rules.
2. **Progressive Web App (PWA) Foundation:**
   - Provide Web App Manifest (`public/manifest.webmanifest`), vector icon (`public/icon.svg`), standard & maskable PNGs (`192x192`, `512x512`, `apple-touch-icon.png`), plus `PWAInstallButton` and `OfflineIndicator` components.
   - Ensure service worker caching never caches authenticated API responses (`Cache-Control: no-store`).
3. **Server-Authoritative Device Registry & Revocation:**
   - Maintain `DeviceRegistryService`, `/api/v1/devices/*` APIs, and PostgreSQL table `soc.registered_client_devices` (Migration `015`) protected by `ENABLE` and `FORCE ROW LEVEL SECURITY`.
   - Bind device fingerprints, platform metadata, last-seen timestamps, and revocation status directly to `(tenant_id, user_sub)`.

## 5. Security & Operational Impact

| Client Form Factor | Auth Mechanism | Token Storage | Revocation Path |
|---|---|---|---|
| Web Console (Track A BFF) | Authorization Code + PKCE S256 | AES-256-GCM encrypted `HttpOnly` cookie | BFF logout + Keycloak Back-Channel Logout 1.0 |
| Desktop (Win/macOS/Linux) | System browser + PKCE S256 (RFC 8252) | Windows DPAPI / macOS Keychain / Linux Secret Service | `/api/v1/devices/:id/revoke` + `/api/v1/auth/logout-all` |
| Mobile (Android/iOS) | ASWebAuthenticationSession / Custom Tabs + PKCE | Android Keystore / iOS Keychain | `/api/v1/devices/:id/revoke` + Keycloak session kill |

- Compromised devices are revoked server-side alongside global session invalidation (`/api/v1/auth/logout-all` and Keycloak Back-Channel Logout 1.0).
- Native clients must respect the exact same `portalAccess` default-deny navigation payload returned by `/api/v1/navigation`.

## 6. Verification & Compliance Mapping

- **Static Verification:** Realm JSON schema checks, PWA manifest/icon checks, and unit tests for `DeviceRegistryService`.
- **External Gate (Live Environment Required):** Live Keycloak OIDC PKCE loopback handshake and mobile OS Keystore integration remain pending dedicated staging device runners.
- **Standards Alignment:** RFC 8252 (OAuth 2.0 for Native Apps), NIST SP 800-63B (AAL2/AAL3), ISO/IEC 27001 Annex A.8.1 & A.8.5.

## 7. Rollback / Reconsideration Conditions

Native OIDC clients in `govshield-realm.json` and `/api/v1/devices/*` routes are strictly additive. Disabling native client access requires only setting `"enabled": false` on the target Keycloak client without impacting web/BFF sessions or existing database records.
