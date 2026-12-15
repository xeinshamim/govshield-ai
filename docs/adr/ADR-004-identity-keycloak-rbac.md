# ADR-004: Identity, Access Control & Console Isolation (Keycloak OIDC + RBAC/ABAC + MFA)

- **Status**: Accepted (Phase 2 Foundation)
- **Date**: 2026-12-12

## Context
GovShield AI separates its unauthenticated public corporate website (`apps/corporate-web`) from its authenticated enterprise security console (`apps/console`, Phase 5) and backend APIs (`services/api`).

## Decision
1. Deploy **Keycloak** on-premises as the sovereign OIDC Identity Provider supporting local accounts and customer LDAP/AD/SAML federation.
2. Enforce **RBAC + ABAC** (`tenant_id`, `clearance_scope`, `role`) on every API route in `services/api`.
3. Mandate **MFA (TOTP/WebAuthn)** for `tenant_admin`, `soc_lead`, and `platform_superadmin` roles.
4. Public corporate web routes never share session cookies, OIDC tokens, or backend database pools with the enterprise console.

## Consequences
- Eliminates credential and token blast radius between public internet visitors and internal SOC operators.
- Supports offline/air-gapped authentication with zero external identity cloud dependencies.
