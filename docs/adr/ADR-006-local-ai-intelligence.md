# ADR-006: Sovereign Local AI Intelligence (`vLLM` / `Ollama`) & Deterministic Fallback

- **Status:** Accepted (Phase 5 — Reconciled through Phase 11)
- **Date:** 12 December 2026
- **Phase:** Phase 5 (Local AI Intelligence Service) & Phase 11 (AI Governance Hardening)
- **Decision Makers:** CTO & Chief Architect, AI/ML Infrastructure Lead, National SOC Security Lead
- **Related ADRs:** `ADR-001` (Dual Runtime), `ADR-005` (Air-Gap Deployment), `ADR-017` (5-Level AI Kill Switch)

---

## 1. Context & Threat Landscape

GovShield AI serves regulated banks, government ministries, and Critical Information Infrastructure (CII) operators running in both connected on-premises datacenters and strictly air-gapped national enclaves. Introducing AI-assisted alert triage and forensic summarization creates four non-negotiable security and reliability challenges:

1. **Data Sovereignty & Zero Unauthorized Egress:** Transmitting raw endpoint process arguments, internal IP topologies, citizen/official PII, or classified alert telemetry to external third-party cloud LLM APIs violates data residency law and air-gap security mandates.
2. **Adversarial Telemetry & Indirect Prompt Injection:** Attackers directly control process command lines, filenames, HTTP User-Agents, DNS queries, and Windows Event Log payloads. Hostile telemetry can embed English, Bengali, or Unicode-obfuscated prompt-injection instructions designed to hijack AI summaries, hide malicious activity, or coerce tool calls.
3. **Human Accountability & Non-Autonomous Safety:** AI models can hallucinate IOCs or overstate confidence. In national cybersecurity and OT/SCADA environments, AI must **never** independently execute host isolation, firewall changes, credential revocations, or industrial controller commands.
4. **GPU Availability & Air-Gap Resilience:** Local GPU inference servers may be offline during maintenance, saturated during major national cyberattacks, or absent in initial CPU-only pilots. SOC alert triage must never fail when an LLM server is slow or unreachable.

---

## 2. Decision

1. **Unified Local-First Model Abstraction Layer (`services/api/app/ai/providers.py`):**
   - Implement a strict `LocalInferenceProvider` protocol defaulting to sovereign local execution:
     - **`vllm`**: Local OpenAI-compatible `/v1/chat/completions` endpoint for multi-GPU production clusters.
     - **`ollama`**: Local `/api/chat` endpoint for compact single-node sovereign pilots and air-gapped appliances.
     - **`deterministic`**: Offline zero-latency rule-grounded playbook advisor (`DeterministicRuleAdvisor` / `govshield-rule-playbook-v1`).
   - External cloud AI providers are **disabled by default** and cannot be invoked unless explicitly authorized by tenant governance policy and permitted by the `EXTERNAL_EGRESS` kill-switch gate.

2. **Sovereign Egress SSRF Allowlist (`services/api/app/ai/guardrails.py`):**
   - Validate `GOVSHIELD_AI_BASE_URL` strictly against `http`/`https`, reject embedded credentials (`user:pass@host`), block link-local/cloud-metadata IPv4/IPv6 ranges (`169.254.169.254`, `fe80::/10`, `fd00::/8`), and enforce `GOVSHIELD_AI_ALLOWED_HOSTS` (default: `127.0.0.1,localhost,vllm,ollama,govshield-llm`).

3. **Defense-in-Depth Prompt-Injection Guardrails & Evidence Grounding:**
   - Normalize untrusted telemetry with Unicode **NFKC**, strip zero-width/bidi control characters, redact sensitive PII/tokens/PEM keys prior to inference, and wrap all telemetry strictly inside `<UNTRUSTED_TELEMETRY>` delimiters with escape neutralization.
   - Detect bilingual (English + Bengali) direct and indirect prompt-injection patterns (including ChatML/role-delimiter spoofing and RAG tool-call injection), exclude poisoned requests from response caching, and surface `prompt_injection_detected` and `matched_patterns` visibly to SOC analysts.
   - Enforce strict JSON Schema output validation (`docs/ai/STRUCTURED_OUTPUT_CONTRACTS.md`), block autonomous-execution directives, clearly separate **Verified Facts** from **Model Hypotheses** and **Recommendations**, and intersect `cited_event_ids` strictly against the alert's verified `source_event_ids`.

4. **5-Level Fail-Closed AI Kill Switch & Deterministic Fallback:**
   - Integrate `AiKillSwitchRegistry` (`GLOBAL`, `EXTERNAL_EGRESS`, `MODEL`, `FEATURE`, `AGENCY`) before every inference request.
   - Any kill-switch activation, GPU pressure rejection, timeout, network error, malformed JSON, or guardrail violation degrades transparently to `DeterministicRuleAdvisor` (`inference_mode: "deterministic_fallback"`), preserving 100% SOC operational continuity.

5. **RBAC/ABAC, MFA & WORM Auditability:**
   - Every invocation of `POST /api/v1/alerts/{alert_id}/analyze` or `/ai-brief` enforces RBAC (`ai:analyze`), server-side ABAC tenant isolation, MFA for elevated roles, idempotent FinOps metering (`ai_usage_metering`), and an immutable SHA-256 hash-chained `ai.analysis.generated` WORM audit digest (zero raw PII stored).
   - Output metadata is permanently stamped `advisory_only: true` and `human_approval_required: true`.

---

## 3. Verification & Evaluation Gates

- **20-Case Adversarial Golden Evaluation (`services/api/eval/run_eval.py`):** CI enforces a mandatory `100%` pass rate covering English/Bengali prompt injection, ChatML delimiter escape, indirect RAG tool-call blocking, PEM/JWT/NID PII redaction, SSRF host rejection, and deterministic fallback behavior.

---

## 4. Consequences

- **Guaranteed Sovereignty:** Zero external cloud egress across both Connected On-Premises and Air-Gapped deployment profiles by default.
- **Zero-GPU CI & Pilot Compatibility:** Deterministic fallback enables full automated unit/integration testing in CPU-only CI runners and resilient SOC operation during GPU outages.
- **Transparent Analyst Experience:** Operators in `apps/console` receive structured bilingual (`bn`/`en`) forensic briefs displaying exact provenance (`local_llm`, `deterministic_only`, or `deterministic_fallback`), cited source event IDs, and prompt-injection telemetry warnings.
