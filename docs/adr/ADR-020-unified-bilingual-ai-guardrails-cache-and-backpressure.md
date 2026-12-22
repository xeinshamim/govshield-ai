# ADR-020: Unified Bilingual AI Guardrails, Tenant-Isolated Caching & Backpressure

- **Status:** Accepted (Phase 1, 4 & 5 Implementation)
- **Date:** 2026-12-22
- **Owner:** GovShield AI Technologies — AI Platform Engineering

## Context
GovShield AI previously operated divergent guardrails across Track A (`services/api/app/ai/guardrails.py`, English-only injection patterns, no PII redaction) and Track B (`src/server/sovereignAiGateway.ts`, PII redaction present, limited injection patterns). Neither track enforced bounded GPU concurrency queues, tenant-isolated Redis inference caching, or strict JSON Schema / OCSF validation across all providers.

## Decision
1. **Unified Bilingual PII Redaction & Prompt-Injection Defense (Track A + Track B):**
   - Redact PEM private keys, Latin & Bengali NIDs (10/13/17 digits), BD mobile numbers, email addresses, RFC1918 private IPs, JWT tokens, credentials/API keys/bearer tokens, and bank account/RTGS numbers prior to inference.
   - Detect and neutralize English, Bengali, and mixed BN-EN prompt-injection patterns plus indirect injection embedded in RAG snippets and tool outputs using explicit untrusted boundary markers.
   - Enforce input string length, payload key count, event count, and nesting caps.
2. **Constrained Structured Output (`forensic_brief_ocsf_v1`):**
   - Validate all model responses against a versioned strict schema with enum/type/length/depth bounds, grounding `cited_event_ids` strictly to alert source IDs, keeping `advisory_only: true` and `human_approval_required: true`, and ensuring safe fallback if validation fails.
3. **Tenant-Isolated AI Caching (`services/api/app/ai/cache.py`):**
   - Cache keys incorporate SHA-256 of `(tenant_id, model_id, model_version, prompt_version, policy_version, retrieval_context_hash, normalized_input_hash)`.
   - Never share cache entries across tenants; reject caching outputs flagged with prompt injection or unsafe policy errors; degrade gracefully when Redis is unavailable.
4. **GPU Inference Reliability & Backpressure (`services/api/app/ai/reliability.py`):**
   - Enforce bounded in-flight concurrency, bounded wait queue, fail-fast admission control (`queue_full` backpressure), bounded retries for transient failures, timeout/cancellation hooks, and pluggable GPU memory/OOM health probes.
5. **Deterministic Fallback Disclosure:**
   - Clearly label deterministic rule fallbacks using existing Sigma-compatible rules (`services/api/rules/`). Explicitly disclose that **no YARA scanning engine is currently implemented**.
