# ADR-018: Asymmetric Ed25519 Hardware-Bound Offline Licensing (`GS2`)

- **Status:** Accepted (Phase 1–2 Implementation)
- **Date:** 2026-12-22
- **Owner:** GovShield AI Technologies — Security Architecture
- **Supersedes (for new licenses):** Symmetric HMAC-SHA256 `GS1` signing in `services/api/app/commercial/licensing.py` (retained strictly for deprecated backward compatibility)

## Context
Existing `GS1` license verification uses a symmetric HMAC-SHA256 secret (`GOVSHIELD_LICENSE_VERIFICATION_KEY`). In on-premises or air-gapped customer deployments, placing a symmetric secret on the customer host enables anyone with host access to both verify and forge license entitlements.

## Decision
1. Introduce **`GS2`** asymmetric offline licensing tokens signed exclusively offline by GovShield AI Technologies using **Ed25519** (`GS2.<kid>.<b64url_canonical_payload>.<b64url_signature>`).
2. Deployed runtime instances (`govshield-api` and `govshield-ingest`) hold **only public verification keys** keyed by `kid` (`GOVSHIELD_LICENSE_PUBLIC_KEYS_JSON`), enabling seamless key rotation and revocation without sharing signing material.
3. Enforce entitlement claims server-side: `product_id`, `license_id`, `license_version`, `tenant_id`, `organization`, `tier`, `region`, `deployment_profile`, `modules`, `max_endpoints`, `issued_at`, `not_before`, `expires_at`, optional `hardware_binding` (SHA-256 hash of normalized Linux host/TPM identity), and `revocation_epoch`.
4. Enforce **revocation lists** (`license_id` / `kid`), **monotonic anti-clock-rollback** checks via persisted high-water timestamp hooks, and **fail-closed** errors that never leak key material or stack traces.
5. Keep `GS1` readable only when explicitly enabled via `GOVSHIELD_ALLOW_LEGACY_GS1_LICENSE=true` during migration windows; disable by default for new sovereign deployments.
6. Implement the Go `govshield-ingest` verifier (`services/ingest/internal/license/`) using Go stdlib `crypto/ed25519` (zero external dependencies) and Python using `cryptography.hazmat.primitives.asymmetric.ed25519` (already transitive via `PyJWT[crypto]`).

## Security Realism Statement
Cryptographic licensing prevents offline forgery and detects tampering. It cannot provide absolute protection against a malicious root operator controlling the physical host or hypervisor. Licensing operates alongside legal contracts, sovereign support keys, and physical controls.

## Consequences
- **Positive:** Private signing key never leaves GovShield AI Technologies' offline HSM/signing enclave; rotation via `kid` is zero-downtime.
- **Limitation:** Live TPM 2.0 attestation (`/dev/tpmrm0`) requires physical/virtual TPM hardware; abstract provider interfaces are implemented and unit-tested, while hardware validation is explicitly tracked as `BLOCKED` until target hardware is attached.
