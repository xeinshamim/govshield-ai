# Cryptographic License Operations (`GS2` Ed25519)

- **Format:** `GS2.<kid>.<base64url_canonical_payload>.<base64url_ed25519_sig>`
- **Contract:** `packages/contracts/schemas/license_v2.schema.json`
- **Public Verification Config:** `GOVSHIELD_LICENSE_PUBLIC_KEYS_JSON='{"k2026-01":"<pubkey>"}'`
- **Legacy Compatibility:** `GS1` HMAC-SHA256 is deprecated and can be disabled via `GOVSHIELD_ALLOW_LEGACY_GS1_LICENSE=false`.
- **Go Ingest Enforcement:** Enabled via `GOVSHIELD_REQUIRE_LICENSE=true` and `GOVSHIELD_LICENSE_TOKEN` (`services/ingest/internal/license/verifier.go`).

## Key Rotation & Revocation
1. Generate a new Ed25519 key pair strictly inside GovShield AI Technologies' offline HSM/signing enclave.
2. Add the new **public** key under a fresh `kid` (e.g., `k2027-01`) alongside active keys in `GOVSHIELD_LICENSE_PUBLIC_KEYS_JSON`.
3. Issue renewed `GS2` tokens referencing `k2027-01`.
4. To revoke a key or license immediately, add its ID to `license_revocations` (Migration `017`) / `GOVSHIELD_REVOKED_LICENSE_IDS` or increment `min_revocation_epoch`.

## Hardware Binding & Clock Rollback
- Linux host identity signals (`/etc/machine-id`, `/var/lib/dbus/machine-id`, `/sys/class/dmi/id/product_uuid`) are normalized via `normalize_hardware_fingerprint()`.
- TPM 2.0 endorsement key binding (`tpm2_ek_pub`) requires attached `/dev/tpmrm0` hardware (**BLOCKED** in sandbox).
- Monotonic high-water timestamps enforce anti-clock-rollback with a 5-minute tolerance.
