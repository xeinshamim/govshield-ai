# ADR-016: Cross-Platform Client Strategy & Native OIDC PKCE Architecture

- **Status:** Accepted
- **Date:** 2026-12-19
- **Phases Covered:** Phase 2 (Architecture), Phase 3 (UI/UX), Phase 4 (Cross-Platform Foundation), Phase 5 (Identity & Security)

## 1. Context
GovShield AI serves national SOC operators, investigators, detection engineers, agency administrators, and executives across Web browsers, Windows, macOS, Linux, Android, iOS, and Tablet form factors. Native clients must share the exact same backend APIs, tenant boundaries, and authorization policies without embedding confidential client secrets or duplicating business logic.

## 2. Problem
Previously, Keycloak (`infrastructure/keycloak/govshield-realm.json`) registered only `govshield-console` (confidential BFF) and `govshield-api` (bearer-only), while the web frontend lacked a compliant Web App Manifest (`manifest.webmanifest`) and server-side client device registration/revocation registry.

## 3. Options Considered
1. **Separate native APIs & embedded client secrets** — Rejected (violates OAuth 2.0 for Native Apps RFC 8252 and introduces secret-extraction risks).
2. **Shared Backend + PWA Installability + Native Public PKCE S256 OIDC Clients + Server Device Registry** — Selected.

## 4. Decision
1. Register dedicated public OIDC clients (`govshield-desktop`, `govshield-android`, `govshield-ios`) in `infrastructure/keycloak/govshield-realm.json` enforcing `publicClient: true`, `pkce.code.challenge.method: S256`, `directAccessGrantsEnabled: false`, and strict loopback/custom URI redirect rules.
2. Provide full Progressive Web App installability (`public/manifest.webmanifest`, `public/icon.svg`, PNG `192x192`, `512x512`, `maskable 512x512`, `apple-touch-icon.png`, and `PWAInstallButton` + `OfflineIndicator`).
3. Maintain server-authoritative cross-platform device tracking and remote revocation (`DeviceRegistryService`, `/api/v1/devices/*`, and PostgreSQL `soc.registered_client_devices` in Migration `015` with `FORCE ROW LEVEL SECURITY`).

## 5. Security & Operational Impact
- Native desktop/mobile applications authenticate exclusively via system browser Authorization Code + PKCE S256 and store tokens in OS-native credential vaults (Windows Credential Manager / DPAPI, macOS Keychain, Linux Secret Service, Android Keystore, iOS Keychain).
- Compromised devices can be revoked server-side alongside global session logout (`/api/v1/auth/logout-all` and Keycloak Back-Channel Logout 1.0).

## 6. Rollback / Reconsideration Conditions
Native OIDC clients in `govshield-realm.json` and `/api/v1/devices/*` routes are strictly additive; disabling native clients requires only setting `"enabled": false` on the individual Keycloak client without impacting web/BFF sessions.
