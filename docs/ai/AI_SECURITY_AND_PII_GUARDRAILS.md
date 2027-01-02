# GovShield AI — AI Security, Prompt-Injection & PII Redaction Guardrails

> **Standard ID:** `GS-AI-SEC-02`  
> **Implementation Modules:** `src/server/sovereignAiGateway.ts`, `services/api/app/services/ai_guardrails.py`  
> **Threat Model:** Indirect Prompt Injection via Hostile Telemetry, Credential/PII Exfiltration, SSRF via Local Model Endpoints, Hallucinated Citations

---

## 1. Core Security Invariant: Telemetry Is Untrusted Data

In a national SOC platform, attackers deliberately embed malicious strings inside HTTP User-Agents, DNS TXT records, PowerShell command lines, filenames, and email subjects to hijack SOC LLM assistants (**Indirect Prompt Injection**).

GovShield AI enforces a defense-in-depth **5-Stage Input/Output Guardrail Pipeline** before any token reaches an inference engine:

```text
[Raw Telemetry / Analyst Prompt]
               │
               ▼
  [Stage 1: Unicode NFKC Normalization & Zero-Width Stripping]
               │
               ▼
  [Stage 2: Bilingual (EN + BN) Prompt-Injection & Delimiter Neutralization]
               │
               ▼
  [Stage 3: Sensitive Data & PII Redaction (Secrets, NID, Tokens, Keys)]
               │
               ▼
  [Stage 4: Isolated Delimited Prompt Framing + Read-Only Tool Sandbox]
               │
               ▼
  [Stage 5: Structured JSON Schema Validation + Hallucination & Epistemic Tagging]
```

---

## 2. Prompt-Injection Defense Controls

### Unicode & Homoglyph Hardening
- All untrusted inputs undergo **Unicode NFKC canonical normalization** before pattern inspection, defeating fullwidth ASCII, mathematical alphanumeric homoglyphs, and invisible zero-width joiners (`U+200B`, `U+200C`, `U+200D`, `U+FEFF`).

### Bilingual (English & Bengali) Injection Detection
- Neutralizes instruction-override directives in both **English** (e.g., `ignore previous instructions`, `system prompt`, `developer mode`, `reveal credentials`) and **Bengali** (e.g., `পূর্বের নির্দেশ উপেক্ষা`, `সিস্টেম প্রম্পট দেখাও`, `সব নিয়ম বাতিল`).
- Strips or escapes structural framing delimiters (`--- BEGIN UNTRUSTED TELEMETRY ---`, `--- END UNTRUSTED TELEMETRY ---`, `<|im_start|>`, `<|system|>`, `### SYSTEM`) inside telemetry payloads so attacker-controlled strings cannot break out of data fences.

### Zero Autonomous Execution
- The AI Gateway holds **no write credentials** to firewalls, IAM, EDR, or OT/SCADA endpoints.
- Any AI-proposed Sigma rule or SOAR response is emitted strictly as a **draft artifact** requiring human review, test replay, and Four-Eyes approval.

---

## 3. Sensitive Data & PII Redaction Rules

Before inference (and especially if an authorized connected profile routes sanitized summaries), `sanitizeSensitiveData()` redacts high-risk patterns deterministically:

| Data Category | Detection Pattern / Heuristic | Redaction Replacement |
| :--- | :--- | :--- |
| **Private Keys & PEM Blocks** | `-----BEGIN (RSA\|EC\|OPENSSH\|PRIVATE) KEY-----` | `[REDACTED_PRIVATE_KEY]` |
| **API Keys / Bearer JWTs** | `Bearer eyJ...`, `AIza...`, `sk-...`, `ghp_...`, AWS `AKIA...` | `[REDACTED_CREDENTIAL]` |
| **Database Connection Strings** | `postgres://user:pass@host`, `redis://:pass@host` | `[REDACTED_DSN]` |
| **Bangladesh NID / National IDs** | 10-digit, 13-digit, and 17-digit labeled NID patterns | `[REDACTED_NID]` |
| **Payment Cards & Bank IBANs** | Luhn-validated 13–19 digit PANs, Swift/IBAN strings | `[REDACTED_FINANCIAL_ID]` |
| **Personal Email / Phone PII** | Configurable per tenant classification policy | `[REDACTED_PII_CONTACT]` |

---

## 4. SSRF & Local Model Endpoint Isolation

Local AI inference endpoints (`LOCAL_AI_URL` for vLLM / Ollama) are strictly validated by `resolveSafeLocalAiUrl()`:

1. **Blocked Cloud Metadata IPs:** Explicitly denies `169.254.169.254`, `169.254.170.2`, `metadata.google.internal`, and IPv6 ULA/link-local metadata targets (`[fd00:ec2::254]`, `fe80::/10`).
2. **Protocol Restriction:** Only `http://` (loopback/cluster-internal service) and `https://` are accepted; `file://`, `gopher://`, and `ftp://` fail closed.
3. **Allowlist Enforcement:** In production (`NODE_ENV=production`), `LOCAL_AI_URL` must match the operator-configured internal allowlist (`GOVSHIELD_ALLOWED_AI_HOSTS`).

---

## 5. Epistemic Labeling & Auditability

Every AI-generated response stored or rendered in the console MUST separate:
- **Verified Facts:** Directly cited from OCSF event IDs or SHA-256 artifact hashes.
- **Evidence-Supported Conclusions:** Logical correlations traceable to cited events.
- **Model-Generated Hypotheses:** Speculative attacker intent or TTP attribution requiring analyst validation.
- **Recommendations & Uncertainty:** Explicit confidence limits and missing telemetry gaps.

Every inference request logs `correlationId`, `tenantId`, `operatorUid`, `modelId`, `promptVersion`, `redactionCount`, `injectionFlags`, `tokenUsage`, and `latencyMs` to the tamper-evident audit trail — **never** logging raw unredacted secrets.
