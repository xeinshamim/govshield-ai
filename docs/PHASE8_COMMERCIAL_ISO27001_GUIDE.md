# GovShield AI Technologies — Phase 8 Commercialization, ISO/IEC 27001 Readiness & Regional Expansion Guide

Date: 12 December 2026 · Scope: Gate G7 Enablement (`services/api/app/commercial/`, `apps/console/`, `infrastructure/helm/govshield-platform/`)

## 1. Honest Readiness & Claims Policy
- GovShield's ISO/IEC 27001:2022 Annex A endpoint (`GET /api/v1/compliance/iso27001`) exports **operational control evidence and readiness tracking only** (`readiness_tracking_only: true`).
- It explicitly carries bilingual non-certification disclaimers and never claims accredited third-party ISO/IEC 27001 certification.

## 2. Offline & Connected Commercial License Entitlement (`services/api/app/commercial/licensing.py`)
- Signed entitlement tokens use canonical envelope `GS1.<base64url_payload>.<base64url_hmac_sha256>` verified via constant-time `hmac.compare_digest` against a secret injected solely from `GOVSHIELD_LICENSE_VERIFICATION_KEY` (Kubernetes Secret `license-verification-key` managed by Vault/SOPS).
- **Enforced checks**:
  1. Valid HMAC-SHA256 signature (zero external internet call required — air-gap ready).
  2. Strict `tenant_id` binding matching the caller's ABAC tenant scope.
  3. Deployment profile match (`connected` or `airgapped`) and regional match (`bd_primary`, `south_asia`, `gcc`).
  4. Non-expired `expires_at > issued_at` timestamp and bounded `max_endpoints` quota (`1–1,000,000`).
  5. Every verification appends an immutable `license.entitlement.verified` WORM audit ledger entry.

## 3. ISO/IEC 27001:2022 Annex A Operational Control Mapping
`GET /api/v1/compliance/iso27001?tenant_id=...&region=bd_primary|south_asia|gcc` evaluates live Control Plane evidence across 7 core Annex A controls (`A.5.15`, `A.5.24`, `A.5.36`, `A.8.5`, `A.8.15`, `A.8.16`, `A.8.24`), checks MFA-authenticated RBAC (`audit_logs:read`), verifies WORM SHA-256 chain integrity, calculates triage SLA compliance, and commits a `compliance.iso27001.exported` WORM entry.

## 4. Regional Expansion Helm Overlays
- **Bangladesh Primary (`bd_primary`)**: Default `values.yaml` (`Dhaka / Chattogram` sovereign custody).
- **South Asia Expansion (`south_asia`)**: `infrastructure/helm/govshield-platform/values-south-asia.yaml`.
- **GCC Sovereign Enterprise (`gcc`)**: `infrastructure/helm/govshield-platform/values-gcc.yaml` (pairs with `values-airgapped.yaml` and zero-egress NetworkPolicies).
