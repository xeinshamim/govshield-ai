# GovShield AI — Inference Reliability, Caching & Backpressure Architecture

> **Standard ID:** `GS-AI-REL-03`  
> **Related ADR:** `ADR-020` (Unified Bilingual AI Guardrails, Cache & Backpressure)  
> **Goal:** Guarantee SOC console responsiveness during national-scale alert storms even when local GPU inference clusters are saturated or offline.

---

## 1. Failure-Domain Isolation Principle

**SOC triage and incident response MUST NEVER stall because an LLM is slow, overloaded, or disabled by the AI Kill Switch.**

GovShield AI treats AI inference as a **non-blocking, bounded enrichment tier** decoupled from core SIEM ingestion, Sigma alerting, forensic custody, and Four-Eyes SOAR governance.

```text
[SOC Console / API Request]
             │
             ▼
  [1. 5-Level AI Kill Switch Check (Pooled Redis — Fail-Closed)]
             │ (ACTIVE)
             ▼
  [2. Tenant Rate Limiter & Token Quota Gate (Atomic Redis Lua)]
             │ (WITHIN QUOTA)
             ▼
  [3. Tenant-Scoped Semantic / Hash Response Cache (TTL 15m)]
             │ (CACHE MISS)
             ▼
  [4. Concurrency Semaphore & Bounded Queue + Circuit Breaker]
             │ (GPU HEALTHY)               │ (OPEN / SATURATED)
             ▼                             ▼
  [Local vLLM / Ollama Cluster]   [Deterministic Rule-Based Fallback]
  (Strict Timeout: 15s / 30s)     (OCSF Summary + MITRE Lookup — <50ms)
```

---

## 2. Concurrency Limits & Timeout Budgets

| Workflow Class | Request Timeout | Max In-Flight / Pod | Queue Depth Cap | On Saturation |
| :--- | :---: | :---: | :---: | :--- |
| **Alert Triage Summary** | `12,000 ms` | `8` | `24` | Return deterministic OCSF summary + `degraded: true` |
| **Sigma YAML Draft Assist** | `20,000 ms` | `4` | `12` | Return `HTTP 429` (`Retry-After: 15`) |
| **Forensic Narrative Synthesis** | `30,000 ms` | `2` | `8` | Queue asynchronously or return `HTTP 503` with retry token |
| **Executive CISO Brief** | `25,000 ms` | `2` | `6` | Return deterministic KPI/risk ledger summary |

---

## 3. Circuit Breaker State Machine

Each inference backend (`local_vllm`, `local_ollama`, optional authorized provider) is wrapped in a per-provider circuit breaker:

1. **CLOSED (Healthy):** Requests flow normally; sliding 60-second window tracks error rate and p95 latency.
2. **OPEN (Tripped):** Triggers when `>= 5` consecutive timeouts/5xx errors occur OR error rate exceeds `40%` over `>= 10` requests. Immediately short-circuits to deterministic fallback for `30s` cooldown without consuming worker threads.
3. **HALF-OPEN (Probing):** Allows `2` canary probe requests after cooldown. If both succeed within latency SLA, transitions to `CLOSED`; otherwise returns to `OPEN` with exponential backoff (capped at `300s`).

---

## 4. Tenant-Isolated Response Caching

- Cache keys are deterministically derived using `SHA-256(tenantId + ":" + modelId + ":" + promptVersion + ":" + locale + ":" + canonicalInputHash)`.
- **Strict Tenant Isolation:** Cache entries are **never** shared across different `tenantId` values, preventing cross-agency timing or prompt-leakage side channels.
- **Invalidation:** Activating any AI Kill Switch scope (`GLOBAL`, `MODEL`, `FEATURE`, `AGENCY`) immediately increments the cache epoch version so stale AI responses cannot be served during a freeze.

---

## 5. Graceful Deterministic Fallback

When the local GPU cluster is offline, undergoing maintenance, or tripped by backpressure, SOC analysts still receive structured enrichment from the **Deterministic Fallback Engine**:
- Maps `class_uid` and `attacks[].technique.uid` to canonical bilingual (`en`/`bn`) MITRE ATT&CK triage checklists.
- Extracts observables (IPs, SHA-256 hashes, command flags) with zero external calls.
- Marks output provenance explicitly as `mode: "DETERMINISTIC_FALLBACK"` so analysts know no LLM tokens were generated.
