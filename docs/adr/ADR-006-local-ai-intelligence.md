# ADR-006: Sovereign Local AI Intelligence (`vLLM` / `Ollama`) & Deterministic Fallback

- **Status**: Accepted
- **Date**: 12 December 2026
- **Phase**: Phase 5 (Local AI Intelligence Service)

## Context
GovShield AI serves regulated banks, ministries, and critical infrastructure operating in connected on-premises and strictly air-gapped environments. Sending raw endpoint telemetry, process arguments, or alert data to external third-party cloud LLM APIs violates data sovereignty and air-gap invariants. At the same time, endpoint telemetry is attacker-controlled and susceptible to prompt injection, and GPU/LLM nodes can be temporarily unavailable during maintenance or air-gapped rollouts.

## Decision
1. **Model Abstraction Layer (`services/api/app/ai/providers.py`)**:
   - Define a unified `LocalInferenceProvider` protocol supporting:
     - **`vllm`**: Local OpenAI-compatible `/v1/chat/completions` endpoint.
     - **`ollama`**: Local `/api/chat` endpoint.
     - **`deterministic`**: Offline zero-latency rule-grounded playbook advisor (`DeterministicRuleAdvisor`).
2. **Sovereign Egress Allowlist (`services/api/app/ai/guardrails.py`)**:
   - Validate `GOVSHIELD_AI_BASE_URL` strictly against `http`/`https`, reject embedded credentials and link-local/metadata IP ranges, and enforce `GOVSHIELD_AI_ALLOWED_HOSTS` (default: `127.0.0.1,localhost,vllm,ollama,govshield-llm`).
3. **Prompt-Injection Guardrails & Evidence Grounding**:
   - Sanitize all telemetry strings inside `<UNTRUSTED_TELEMETRY>` by stripping control characters, neutralizing delimiter escapes, and redacting prompt-injection directives while surfacing `prompt_injection_detected` and `matched_patterns` to SOC analysts.
   - Validate structured JSON outputs, block destructive or autonomous-execution language, and intersect `cited_event_ids` strictly against the alert's verified `source_event_ids`.
4. **Resilient Deterministic Fallback & WORM Auditability**:
   - Any local LLM timeout, network error, malformed JSON, or guardrail violation degrades transparently to `DeterministicRuleAdvisor` (`inference_mode: "deterministic_fallback"`), guaranteeing 100% SOC availability.
   - Every invocation of `POST /api/v1/alerts/{alert_id}/analyze` enforces RBAC (`ai:analyze`), ABAC tenant isolation, MFA for `soc_lead`, and appends an immutable SHA-256 hash-chained `ai.analysis.generated` entry to the WORM audit ledger.
   - Output is permanently marked `advisory_only: true` and `human_approval_required: true`.

## Consequences
- Zero external cloud egress across both Connected On-Premises and Air-Gapped deployment profiles.
- Deterministic unit and integration testing without requiring a live GPU cluster in CI.
- Operators in `apps/console` receive bilingual (BN/EN) forensic briefs with explicit provenance (`local_llm`, `deterministic_only`, or `deterministic_fallback`) and prompt-injection telemetry alerts.
