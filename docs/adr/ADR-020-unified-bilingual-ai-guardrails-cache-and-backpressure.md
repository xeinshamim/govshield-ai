# ADR-020: Unified Bilingual AI Guardrails, Tenant-Isolated Caching & Backpressure

- **Status:** Accepted (Phase 1, 4 & 5 Implementation)
- **Date:** 2026-12-22
- **Owner:** GovShield AI Technologies — AI Platform Engineering

---

## 1. Context

GovShield AI previously operated divergent guardrails across Track A (`services/api/app/ai/guardrails.py`, originally English-only injection patterns without PII redaction) and Track B (`src/server/sovereignAiGateway.ts`, PII redaction present with limited injection patterns). Neither track enforced bounded GPU concurrency queues, tenant-isolated Redis inference caching, or strict JSON Schema / OCSF validation across all providers.

Because GovShield AI processes untrusted endpoint telemetry, HTTP logs, and user-authored notes in both English and Bengali (including Unicode confusables and zero-width obfuscation), inconsistent guardrails create direct indirect-prompt-injection and PII leakage risks.

## 2. Architectural Decision

### 2.1 Unified Bilingual PII Redaction & Prompt-Injection Defense (Track A + Track B)

- **Unicode Normalization:** Apply NFKC normalization and strip invisible/control characters before matching injection signatures so confusable obfuscation cannot bypass detectors.
- **Pre-Inference PII Redaction:** Redact PEM private keys, Latin & Bengali National IDs (10/13/17 digits), Bangladesh mobile numbers, email addresses, RFC1918 private IPs, JWT tokens, bearer/API credentials, and bank account/RTGS numbers prior to LLM invocation.
- **Bilingual Injection Detection:** Detect and neutralize English, Bengali, and mixed BN-EN prompt-injection attempts (including indirect injection embedded in RAG snippets and telemetry fields) wrapped inside explicit untrusted boundary delimiters.
- **Payload Caps:** Enforce strict bounds on input string length, object key counts, event batch counts, and JSON nesting depth.

### 2.2 Constrained Structured Output (`forensic_brief_ocsf_v1`)

- Validate all model responses against a strict versioned schema with enum, length, and depth bounds.
- Ground `cited_event_ids` strictly to source alert event IDs present in the request (discarding hallucinated IDs).
- Force `advisory_only: true` and `human_approval_required: true` server-side regardless of model output; degrade safely to deterministic fallback if schema validation fails.

### 2.3 Tenant-Isolated AI Caching (`services/api/app/ai/cache.py`)

- Cache keys are SHA-256 hashes over `(tenant_id, model_id, model_version, prompt_version, policy_version, retrieval_context_hash, normalized_input_hash)`.
- Never share cache entries across tenants.
- Never cache responses flagged with prompt injection or policy violations.
- Degrade cleanly to uncached inference when Redis is unavailable.

### 2.4 GPU Inference Reliability & Backpressure (`services/api/app/ai/reliability.py`)

- Enforce bounded in-flight concurrency, bounded wait queues, fail-fast admission control (`queue_full` backpressure), bounded retries for transient errors, timeout/cancellation hooks, and pluggable GPU memory/OOM health probes.

### 2.5 Honest Deterministic Fallback Disclosure

- Deterministic rule fallbacks rely exclusively on existing Sigma-compatible rules (`services/api/rules/`).
- Explicitly disclose that **no YARA binary scanning engine is currently implemented**, and deterministic fallback does not replicate generative LLM synthesis.

## 3. Verification & Evaluation

- Verified locally via `services/api/eval/run_eval.py` (20/20 adversarial bilingual BN/EN & injection cases passing) and unit tests in `services/api/tests/` and `src/server/__tests__/`.
- Live throughput and latency curves under 5k–10k EPS with local vLLM/Ollama GPU hardware remain an external staging verification requirement.

## 4. Rollback / Reconsideration Conditions

Guardrail patterns, cache TTLs, and concurrency limits are externally configurable via environment parameters without schema migrations, enabling rapid tuning against newly observed adversarial techniques.
