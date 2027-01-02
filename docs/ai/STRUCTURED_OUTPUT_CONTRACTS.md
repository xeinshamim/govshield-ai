# GovShield AI — Structured Output Contracts & Epistemic Verification

> **Standard ID:** `GS-AI-OUT-05`  
> **Enforcement Layer:** Server-side Zod (`src/server/`) and Pydantic v2 (`services/api/`) validators  
> **Principle:** Free-form unvalidated LLM prose is never trusted for operational workflows, rule generation, or UI rendering.

---

## 1. Strict Schema Validation & Zero Raw HTML

Every AI capability in GovShield AI operates against a versioned JSON schema contract:

1. **Constrained Decoding:** Local vLLM/Ollama servers use guided JSON decoding (`response_format: json_schema` / grammar constraints) to enforce structural validity at generation time.
2. **Server-Side Re-Validation:** Even with constrained decoding, the backend strictly parses and validates every response via Zod / Pydantic v2 before returning it to any client.
3. **XSS & Rendering Safety:** AI output strings are rendered exclusively as escaped React text nodes — **never** passed to `dangerouslySetInnerHTML`, `eval`, or raw SQL/shell templates.
4. **Fail-Closed Repair Limit:** If a model returns malformed JSON, the gateway attempts at most **1 deterministic retry** with strict schema error feedback; if still invalid, the request fails closed to the Deterministic Fallback Engine and increments `ai_schema_validation_failures_total`.

---

## 2. Canonical Epistemic Envelope

All analyst-facing AI responses MUST wrap their payload in the **GovShield Epistemic Envelope**, ensuring human analysts can immediately distinguish verified telemetry facts from model hypotheses:

```json
{
  "schemaVersion": "1.2.0",
  "provenance": {
    "mode": "LOCAL_LLM",
    "modelId": "govshield-sec-qwen2.5-14b-instruct",
    "promptVersion": "soc-triage-v2.3",
    "locale": "en",
    "generatedAt": "2026-12-20T09:15:42Z",
    "humanReviewRequired": true
  },
  "verifiedFacts": [
    {
      "statement": "Process /usr/bin/curl connected to 198.51.100.44:443 from host web-prod-04.",
      "citationId": "ocsf:evt_01J9X7K2",
      "confidence": "VERIFIED_TELEMETRY"
    }
  ],
  "evidenceSupportedConclusions": [
    {
      "statement": "Parent process nginx worker spawned an interactive shell prior to outbound transfer.",
      "supportingCitations": ["ocsf:evt_01J9X7K1", "ocsf:evt_01J9X7K2"]
    }
  ],
  "modelHypotheses": [
    {
      "hypothesis": "Consistent with post-exploitation web shell staging (MITRE T1505.003).",
      "confidenceBand": "MEDIUM",
      "requiresAnalystVerification": true
    }
  ],
  "recommendations": [
    {
      "action": "Capture memory and /var/www diff in AI Forensic Studio before isolating host.",
      "requiresFourEyesApproval": true,
      "automatedExecutionPermitted": false
    }
  ],
  "uncertaintyAndGaps": [
    "No full packet capture (PCAP) available for the 443 TLS payload; inspect web access logs."
  ]
}
```

---

## 3. Workflow-Specific Output Contracts

| AI Feature | Required Top-Level Keys | Hard Validation Constraints |
| :--- | :--- | :--- |
| **SOC Alert Triage** | `verifiedFacts`, `evidenceSupportedConclusions`, `modelHypotheses`, `recommendations`, `uncertaintyAndGaps`, `mitreTechniques` | Every `citationId` must exist in the input context bundle (anti-hallucination check) |
| **Sigma Rule Draft** | `sigmaYaml`, `mitreTags`, `positiveTestFixture`, `negativeTestFixture`, `falsePositiveNotes` | `sigmaYaml` must parse cleanly as valid YAML and pass schema linter |
| **Forensic Narrative** | `chronologicalEvents`, `referencedArtifactHashes`, `openQuestions` | Every SHA-256 hash in output must match an actual artifact attached to the `caseId` |
| **Executive CISO Brief** | `executiveSummary`, `topRiskDrivers`, `compliancePostureNote`, `actionItems` | Must never assert unverified certifications (e.g., "ISO 27001 Certified") |

---

## 4. Citation Grounding Verification

Before returning an AI triage or forensic response, the backend runs a deterministic **Citation Grounding Check**:
- Extracts every `citationId` (OCSF event IDs, alert IDs, artifact SHA-256 hashes) emitted by the model.
- Verifies each ID exists verbatim in the authorized input payload passed to the prompt.
- Strips any fabricated/ungrounded citation IDs, flags `groundingWarning: true`, and appends an explicit uncertainty notice for the analyst.
