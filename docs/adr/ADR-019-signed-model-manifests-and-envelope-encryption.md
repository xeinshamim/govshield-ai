# ADR-019: Signed AI Model Manifests & Envelope Encryption Interface

- **Status:** Accepted (Phase 1 & 3 Implementation)
- **Date:** 2026-12-22
- **Owner:** GovShield AI Technologies — AI Security & Cryptography

## Context
GovShield AI deploys local sovereign LLM weights (via Ollama / vLLM) and rule bundles inside critical infrastructure enclaves. Loading unsigned, unverified, or tampered artifacts creates supply-chain, integrity, and model-poisoning risks.

## Decision
1. Every deployable model or rule artifact bundle must be accompanied by a canonical **`ModelManifest` (`v1`)** containing `model_id`, `model_version`, `artifact_type`, `license_tier`, `sha256_digest`, `byte_size`, `created_at`, `signing_key_id`, `encryption` metadata (`none` or `envelope_aes256gcm`), and an **Ed25519 detached signature**.
2. Before any runtime loads a model artifact, `verify_model_artifact_integrity()` validates:
   - Schema conformance and non-revoked `model_id`/`signing_key_id`.
   - Ed25519 signature over canonical manifest JSON (public-key-only).
   - Streaming SHA-256 digest and exact byte size match against the artifact bytes.
   - Provenance and allowed deployment profile.
3. Define a pluggable **`EnvelopeKeyProvider`** interface supporting:
   - Cloud/Enterprise KMS (Vault Transit / HSM PKCS#11 adapter boundary).
   - Air-gapped offline key-wrapping enclave adapter.
   - Never hardcode master keys or embed unencrypted DEKs in code, images, or manifests.
4. Provide explicit secure-cleanup hooks for temporary decrypted staging buffers/files (best-effort zeroization where OS/Python runtime allows, acknowledging Python immutable `bytes` and GPU VRAM limitations honestly).

## Limitations & Security Realism
Once weights are decrypted into GPU VRAM/RAM for inference, a privileged host administrator with kernel/DMA access can inspect memory. Full confidential GPU compute (e.g., NVIDIA H100 CC / Intel TDX) is out of scope for this codebase and documented as a hardware-level residual risk.
