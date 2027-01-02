# GovShield AI — Model Artifact Protection & Envelope Encryption Standard

> **Standard ID:** `GS-SEC-MAP-03`  
> **Related ADR:** `ADR-019` (Signed Model Manifests & Envelope Encryption)  
> **Threat Model:** Model Weight Poisoning, Backdoor Trojaning in Supply Chain, Unauthorized Weight Exfiltration on Shared Storage

---

## 1. Defense-in-Depth for Sovereign AI Weights

Fine-tuned cybersecurity models (LoRA adapters, SOC triage checkpoints, Bengali/English security embeddings) represent sensitive institutional intellectual property and high-value supply-chain targets. A tampered model weight could suppress alerts for specific threat actors or introduce covert backdoors.

GovShield AI protects model artifacts through **two complementary cryptographic layers**:

1. **Signed Model Manifests (Integrity & Authenticity):** Every model directory contains an Ed25519-signed `model-manifest.json` binding exact SHA-256 hashes for all weight shards (`.safetensors` / `.gguf`), tokenizer configs, and chat templates.
2. **AES-256-GCM Envelope Encryption at Rest (Confidentiality):** Proprietary fine-tuned weights stored on shared object storage (MinIO/S3) are encrypted with a unique per-model Data Encryption Key (DEK), which is itself wrapped by an enclave Key Encryption Key (KEK) inside **HashiCorp Vault Transit** or a **PKCS#11 HSM**.

---

## 2. Cryptographic Verification Flow at Model Startup

```text
  [MinIO / Sovereign Air-Gapped Artifact Store]
         │
         ├── model-manifest.json + model-manifest.sig (Ed25519)
         ├── weights.safetensors.enc (AES-256-GCM ciphertext)
         └── wrapped-dek.bin (Wrapped by Vault Transit / HSM KEK)
         │
         ▼
  [InitContainer: govshield-model-verifier (Non-Root, Read-Only App)]
         │
         ├─ 1. Verify Ed25519 signature over model-manifest.json
         ├─ 2. Unwrap DEK via Vault Transit (mTLS + short-lived role token)
         ├─ 3. Decrypt weights into RAM-backed tmpfs (/dev/shm/models)
         ├─ 4. Compute streaming SHA-256 of decrypted shards vs. manifest
         └─ 5. FAIL CLOSED (exit 1) on any mismatch; wipe DEK from memory
         │
         ▼
  [vLLM / Ollama Runtime Container (Mounts /dev/shm/models Read-Only)]
```

---

## 3. Prohibited Model Formats

- **`.pkl` / Legacy PyTorch `pickle` Checkpoints (`torch.load` without `weights_only=True`) are STRICTLY PROHIBITED** due to arbitrary code execution during deserialization.
- Only **`safetensors`** and verified **`GGUF`** formats are permitted for production model serving.

---

## 4. Key Rotation & Compromised Artifact Response

1. **Annual / Quarterly KEK Rotation:** Rotate Vault Transit KEK (`vault write -f transit/keys/govshield-model-kek/rotate`) and re-wrap DEKs without re-encrypting multi-gigabyte weight files.
2. **Integrity Failure Response:** If `govshield-model-verifier` detects a hash mismatch:
   - Engage Level-3 Model Kill Switch immediately (`docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md`).
   - Quarantine the suspect object in MinIO WORM for forensic inspection.
   - Re-hydrate weights exclusively from the offline Cosign-verified master release media.
