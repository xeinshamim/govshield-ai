# GovShield AI — Model Rollout, Shadow Evaluation & Rollback Standard

> **Standard ID:** `GS-AI-REL-04`  
> **Scope:** Controlled promotion and emergency rollback of local LLM checkpoints, LoRA adapters, and prompt templates  
> **Approval Requirement:** Four-Eyes MFA Sign-Off (`PLATFORM_SUPER_ADMIN` / AI Governance Lead)

---

## 1. Progressive Model Promotion Lifecycle

No model checkpoint or system prompt change is ever hot-swapped directly into live SOC triage. Every update progresses through five gated stages:

| Stage | Traffic Scope | Minimum Duration | Exit Gate Criteria |
| :--- | :--- | :---: | :--- |
| **1. Offline Qualification** | Golden Evaluation Dataset (`en` + `bn`) | Automated CI | ≥ 98% JSON contract compliance, 100% prompt-injection block rate, 0 critical hallucinations |
| **2. Shadow Mode** | 100% mirrored read-only copy (responses discarded from UI) | 48 hours | Latency p95 ≤ baseline + 15%, zero OOM/CUDA errors, parity diff reviewed |
| **3. Internal Lab Canary** | 5% traffic restricted to internal SOC lab tenant | 72 hours | Analyst thumbs-up/quality score ≥ baseline, token cost within FinOps budget |
| **4. Controlled Agency Rollout** | 25% → 50% → 100% across opt-in agencies | 7 days | Zero P1/P2 safety incidents, stable GPU VRAM & queue depth |
| **5. Production Baseline** | 100% active serving; prior version retained warm for 14 days | Ongoing | Monthly drift re-evaluation against Golden Evaluation Dataset |

---

## 2. Cryptographic Pre-Load Verification

Before vLLM or Ollama loads a promoted model weight file inside an air-gapped or connected enclave:

1. Verify `model-manifest.json` Ed25519 signature against the institutional AI Governance public key.
2. Verify SHA-256 digest of every `.safetensors` / `.gguf` shard against the signed manifest.
3. Verify `prompt_version` hash matches the approved Git commit recorded in `model_governance_registry`.
4. **Fail-Closed Rule:** Any hash mismatch halts container startup (`exit 1`) and emits a `CRITICAL` supply-chain integrity alert to the Command Portal.

---

## 3. Automated & Manual Rollback Triggers

Trigger an **immediate rollback** to the last known-good `(modelId, promptVersion)` pair if any of the following conditions occur:

- **Safety Breach:** Any verified prompt-injection bypass, unredacted PII emission, or hallucinated active containment instruction.
- **Schema Regression:** Structured JSON validation failure rate exceeds `2.0%` over a 10-minute sliding window.
- **Latency / Saturation:** p95 inference latency exceeds `2.5x` SLA target or circuit breaker trips ≥ 3 times in 15 minutes.
- **Bilingual Quality Degradation:** Bengali (`bn`) output shows garbled UTF-8 encoding, language-switching corruption, or semantic drift reported by SOC analysts.

---

## 4. Emergency Rollback Procedure (< 2 Minutes)

```bash
# Step 1: Immediately engage Level-3 Model Kill Switch for the faulty candidate
curl -sS -X POST "https://cmd.agency.gov.bd/api/v1/ai/kill-switch/engage" \
  -H "Authorization: Bearer ${ADMIN_MFA_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "scope": "MODEL",
    "target": "govshield-sec-qwen2.5-14b-v2.5-rc1",
    "reason": "Structured JSON validation regression detected during canary"
  }'

# Step 2: Revert Helm AI deployment values to previous pinned image/model digest
helm rollback govshield-ai --namespace govshield-prod --wait

# Step 3: Verify deterministic health and restored baseline model version
curl -sS "https://cmd.agency.gov.bd/api/v1/platform/readiness" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}"
```

### Mandatory Post-Rollback Actions
1. Preserve failed prompts/outputs (redacted of agency secrets) in the Golden Regression Suite so the defect cannot recur.
2. Record a Post-Incident Review entry referencing the exact Kill-Switch audit event ID.
3. Require fresh Four-Eyes sign-off before re-attempting promotion.
