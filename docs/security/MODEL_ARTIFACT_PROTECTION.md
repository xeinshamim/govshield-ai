# AI Model Artifact Protection & Envelope Encryption

- **Module:** `services/api/app/ai/artifact_integrity.py`
- **Contract:** `packages/contracts/schemas/model_manifest_v1.schema.json`
- **ADR:** `docs/adr/ADR-019-signed-model-manifests-and-envelope-encryption.md`

## Pre-Load Verification Gate
Before any model weights or rule bundles load:
1. Validate `ModelManifest v1` schema and `allowed_profiles` (`connected` / `airgapped`).
2. Reject revoked `model_id` or `signing_key_id`.
3. Verify detached Ed25519 signature using public keys only.
4. Stream file SHA-256 digest and exact byte length (`hmac.compare_digest`).

## Envelope Encryption Interface
`EnvelopeKeyProvider` defines the adapter boundary for Vault Transit KMS, PKCS#11 HSM, or offline air-gapped key-wrap enclaves. The default `UnconfiguredEnvelopeKeyProvider` **fails closed** when encrypted artifacts lack an authorized key provider.

## Memory & GPU Limitations
`secure_cleanup_temp_artifact()` performs best-effort overwrite+fsync+unlink for temporary staging files. Userspace Python cannot guarantee absolute zeroization of immutable `bytes`, CoW filesystems, SSD wear-leveling, or GPU VRAM.
