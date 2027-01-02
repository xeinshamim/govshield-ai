# ADR-019: Signed AI Model Manifests & Envelope Encryption Interface

- **Status:** Accepted (Phase 1 & 3 Implementation)
- **Date:** 2026-12-22
- **Owner:** GovShield AI Technologies — AI Security & Cryptography

---

## 1. Context

GovShield AI deploys local sovereign LLM weights (via Ollama / vLLM) and curated Sigma detection rule bundles inside banking, government, and critical national infrastructure enclaves. Loading unsigned, unverified, or tampered model artifacts exposes sovereign SOC deployments to supply-chain compromise, backdoored weights, stealthy prompt-override poisoning, and unauthorized model substitution.

## 2. Threat Model

- **Artifact Tampering in Transit or Air-Gap Transfer:** USB/optical transfer media modified between build pipeline and air-gapped registry.
- **Model Downgrade / Rollback Attacks:** Re-introducing a deprecated or known-vulnerable model version.
- **Unauthorized Decryption / Key Leakage:** Embedding static AES keys or unencrypted Data Encryption Keys (DEKs) inside container images or Helm values.

## 3. Architectural Decision

1. **Canonical Signed `ModelManifest` (`v1`):**
   - Every deployable model or rule artifact bundle must be paired with a canonical JSON manifest containing: `model_id`, `model_version`, `artifact_type`, `license_tier`, `sha256_digest`, `byte_size`, `created_at`, `signing_key_id`, `encryption` metadata (`none` or `envelope_aes256gcm`), and an **Ed25519 detached signature**.
2. **Pre-Load Verification Gate (`verify_model_artifact_integrity()`):**
   - Before any runtime loads an artifact, verification enforces all four checks fail-closed:
     1. Strict schema conformance and non-revoked `model_id` / `signing_key_id`.
     2. Ed25519 signature verification over canonical manifest JSON using public keys only.
     3. Streaming SHA-256 digest and exact byte-size match against the artifact payload on disk.
     4. Provenance metadata and allowed deployment profile (`connected` vs `air_gapped`).
3. **Pluggable `EnvelopeKeyProvider` Boundary:**
   - Supports enterprise KMS adapters (HashiCorp Vault Transit Engine / HSM PKCS#11 interface boundary) and air-gapped offline key-wrapping enclave adapters.
   - Prohibits hardcoded master keys, committed KEKs, or plaintext DEKs inside source code, images, or manifests.
4. **Temporary Decrypted Buffer Cleanup:**
   - Exposes explicit secure-cleanup hooks (`finally`-guarded removal and overwrite of staging files) while honestly documenting OS/Python immutable `bytes` and GPU VRAM zeroization constraints.

## 4. Verification Pipeline

```text
Offline Build Enclave -> SHA-256 Artifact Digest -> Ed25519 Sign Manifest
        |
        v (Air-Gap Transfer Bundle)
Sovereign Runtime -> Verify Ed25519 Signature -> Verify Revocation List
                  -> Stream SHA-256 & Byte Size -> Unwrap DEK via KMS/HSM -> Load Model
```

## 5. Limitations & Security Realism

Once weights are decrypted into host RAM or GPU VRAM for active inference, a privileged host administrator with kernel or DMA access can inspect memory. Full hardware-enforced confidential GPU compute (e.g., NVIDIA H100 Confidential Computing or Intel TDX) is outside the scope of this software codebase and is documented as a hardware-level residual risk requiring physical enclave security.

## 6. Rollback / Reconsideration Conditions

Manifest signature verification is gated cleanly at model load time. Revoking a compromised signing key requires rotating `signing_key_id` out of the public keyring and re-signing approved artifacts offline without altering database schemas.
