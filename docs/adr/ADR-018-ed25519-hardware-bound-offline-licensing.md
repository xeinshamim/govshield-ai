# ADR-018: Asymmetric Ed25519 Hardware-Bound Offline Licensing (`GS2`)

- **Status:** Accepted (Phase 1–2 Implementation)
- **Date:** 2026-12-22
- **Owner:** GovShield AI Technologies — Security Architecture
- **Supersedes (for new licenses):** Symmetric HMAC-SHA256 `GS1` signing in `services/api/app/commercial/licensing.py` (retained strictly for deprecated backward compatibility)

---

## 1. Context

Existing `GS1` license verification uses a symmetric HMAC-SHA256 secret (`GOVSHIELD_LICENSE_VERIFICATION_KEY`). In on-premises or air-gapped institutional deployments, placing a symmetric verification secret on the customer host allows anyone with host filesystem or environment access to both verify and forge arbitrary license entitlements (endpoint quotas, enabled modules, expiry dates, or tiers).

## 2. Requirements

1. **Zero Call-Home / Air-Gap Compatibility:** License verification must operate 100% offline with zero outbound internet dependencies.
2. **Asymmetric Trust Boundary:** Customer clusters must hold only public verification keys (`Ed25519`), while private signing keys remain exclusively inside GovShield AI Technologies' offline HSM/signing enclave.
3. **Key Rotation & Revocation:** Support multi-key verification by key ID (`kid`), explicit revocation lists, and monotonic clock-rollback detection.
4. **Cross-Language Parity:** Identical canonical token verification across both Python (`services/api`) and Go (`services/ingest`).

## 3. Architectural Decision

1. **Asymmetric `GS2` Token Format:**
   - Format: `GS2.<kid>.<b64url_canonical_payload>.<b64url_signature>` signed offline with **Ed25519**.
   - Deployed runtimes (`govshield-api` and `govshield-ingest`) load **only public verification keys** via `GOVSHIELD_LICENSE_PUBLIC_KEYS_JSON` keyed by `kid`, enabling zero-downtime key rotation and instant key retirement.
2. **Server-Side Entitlement Claims:**
   - Verified claims: `product_id`, `license_id`, `license_version`, `tenant_id`, `organization`, `tier`, `region`, `deployment_profile`, `modules`, `max_endpoints`, `issued_at`, `not_before`, `expires_at`, optional `hardware_binding` (SHA-256 hash of normalized Linux host/TPM identity), and `revocation_epoch`.
3. **Revocation, Anti-Rollback & Fail-Closed Hygiene:**
   - Enforce revocation lists (`license_id` / `kid`), persisted high-water timestamp checks to detect backward system-clock tampering, and fail-closed verification errors that never leak raw key material or stack traces.
4. **Legacy `GS1` Deprecation:**
   - Keep `GS1` readable only when explicitly opted in via `GOVSHIELD_ALLOW_LEGACY_GS1_LICENSE=true` during controlled migration windows; disabled by default for new sovereign deployments.
5. **Cross-Runtime Implementation:**
   - **Go (`services/ingest/internal/license/`):** Uses Go stdlib `crypto/ed25519` (zero external dependencies).
   - **Python (`services/api/app/commercial/licensing.py`):** Uses `cryptography.hazmat.primitives.asymmetric.ed25519` (already transitive via `PyJWT[crypto]`).

## 4. Security Realism Statement

Cryptographic offline licensing prevents third-party forgery and detects tampering of entitlement tokens. It does **not** provide absolute protection against a malicious root operator who controls the physical host, kernel, or hypervisor and patches runtime binaries. Offline licensing operates as one layer alongside commercial contracts, signed container provenance (Cosign), and physical datacenter controls.

## 5. Verification & Consequences

- **Positive:** Private signing keys never leave GovShield AI Technologies' offline enclave; rotation via `kid` is zero-downtime; Go and Python verifiers share deterministic test vectors.
- **Limitation (Honest Status):** Live TPM 2.0 hardware attestation (`/dev/tpmrm0`) requires physical or virtual TPM hardware; abstract provider interfaces are implemented and unit-tested, while live hardware attestation remains explicitly tracked as `BLOCKED` until target institutional hardware is attached.

## 6. Rollback / Migration Plan

Existing deployments running `GS1` can enable `GOVSHIELD_ALLOW_LEGACY_GS1_LICENSE=true` during transition while issuing `GS2` envelopes out-of-band. Once all tenants confirm `GS2` validation in `/api/v1/compliance/license/verify`, legacy `GS1` support is disabled permanently via configuration.
