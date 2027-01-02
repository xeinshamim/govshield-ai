# GovShield AI — Detection Engineering, Sigma & Multi-SIEM Transpiler Guide

> **Classification:** Engineering & SOC Detection Standard (Z2-SOC)  
> **Target Audience:** Detection Engineers, Threat Hunters, SOC Managers  
> **Portal Route:** `/console/rules` (AI Rule Builder & Detection Workbench)  
> **Runtime Boundary:** Isolated pySigma Subprocess (`/opt/pysigma-venv`, LGPL-3.0 Isolation)

---

## 1. Detection-as-Code Governance Model

In GovShield AI, detection logic is treated as safety-critical production code. Whether drafted manually by a detection engineer or assisted by local LLM inference, **no Sigma rule can enter production directly**. Every rule must pass a deterministic four-stage state machine:

```text
  [1. DRAFT] ──► Schema Lint + Fixture Replay (Positive & Negative Events)
       │
       ▼
  [2. IN_REVIEW] ──► Mandatory Peer Review (Reviewer UID != Author UID)
       │
       ▼
  [3. APPROVED] ──► Multi-SIEM Transpilation (pySigma Isolated Subprocess)
       │
       ▼
  [4. PUBLISHED] ──► Versioned Release + One-Click Rollback Snapshot
```

### Mandatory Enforcement Invariants

- **Separation of Duties:** The rule author (`createdBy`) is blocked server-side (`HTTP 403`) from approving or publishing their own rule.
- **Pre-Publish Fixture Testing:** Every rule requires at least one **Positive Test Event** (must trigger) and one **Negative Benign Event** (must NOT trigger) executed against the deterministic Sigma evaluator before submission for peer review.
- **License & Process Isolation:** `pySigma` and vendor backends run inside an isolated Python virtualenv subprocess (`services/pysigma_worker/`) to maintain clean LGPL-3.0 licensing separation and prevent untrusted YAML parsing from impacting the core API event loop. If `/opt/pysigma-venv` is absent, transpilation fails closed with `pysigma-runtime-unavailable`.

---

## 2. Standard Sigma YAML Rule Structure

All rules authored in **AI Rule Builder** conform to the Sigma v2 specification with mandatory MITRE ATT&CK and OCSF alignment tags:

```yaml
title: Suspicious Encoded PowerShell Execution From Non-Interactive Service
id: 9f4d8c2a-3b1e-4d5a-8e7b-12a34b56c789
status: test
description: Detects PowerShell spawned by web or database services with Base64 encoded command flags.
author: GovShield Detection Engineering
date: 2026/12/20
tags:
  - attack.execution
  - attack.t1059.001
  - ocsf.class.process_activity
logsource:
  category: process_creation
  product: windows
detection:
  parent_service:
    ParentImage|endswith:
      - '\w3wp.exe'
      - '\nginx.exe'
      - '\sqlservr.exe'
  encoded_powershell:
    Image|endswith:
      - '\powershell.exe'
      - '\pwsh.exe'
    CommandLine|contains:
      - ' -enc '
      - ' -EncodedCommand '
      - 'FromBase64String'
  condition: parent_service and encoded_powershell
falsepositives:
  - Authorized maintenance scripts launched under documented change tickets
level: high
```

---

## 3. Multi-SIEM Transpilation Pipeline

Agencies operating hybrid SOC estates (combining GovShield AI with existing Splunk, Elastic/Lucene, Microsoft Sentinel KQL, or QRadar deployments) use the **Multi-SIEM Transpiler** (`/api/v1/transpiler/*`) to compile approved Sigma YAML rules into target query languages.

### Supported Target Backends & Artifacts

| Target Backend Key | Query Language | Output Format | Pipeline Mapping |
| :--- | :--- | :--- | :--- |
| `splunk` | SPL (Splunk Processing Language) | Saved Search / Alert Query | CIM + OCSF field pipeline |
| `elasticsearch_lucene` | Lucene / EQL | Detection Rule JSON | ECS (Elastic Common Schema) |
| `sentinel_kql` | KQL (Kusto Query Language) | Analytics Rule Query | SecurityEvent / Sysmon / OCSF |
| `qradar_aql` | AQL (Ariel Query Language) | Custom Rule Filter | QRadar Normalized Properties |
| `govshield_native` | Native SQL / TimescaleDB | Parameterized Rule AST | Native OCSF 1.1 columns |

### Transpilation & Review API Workflow

```bash
# 1. Transpile Sigma YAML to target SIEM syntax
curl -sS -X POST "https://soc.agency.gov.bd/api/v1/transpiler/transpile" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "ruleId": "rule_ps_encoded_01",
    "targetBackend": "splunk",
    "sigmaYaml": "title: Encoded PowerShell...\n..."
  }'

# 2. Submit compiled artifact for peer review
curl -sS -X POST "https://soc.agency.gov.bd/api/v1/transpiler/artifacts/${ARTIFACT_ID}/review" \
  -H "Authorization: Bearer ${REVIEWER_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "decision": "APPROVED",
    "notes": "Verified SPL field aliases and confirmed zero false positives on staging replay."
  }'

# 3. Record controlled deployment gate sign-off
curl -sS -X POST "https://soc.agency.gov.bd/api/v1/transpiler/artifacts/${ARTIFACT_ID}/deploy" \
  -H "Authorization: Bearer ${REVIEWER_MFA_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "targetEnvironment": "agency-staging-siem",
    "changeTicket": "CHG-2026-4412"
  }'
```

---

## 4. False-Positive Tuning & Rollback Procedure

If a newly published detection rule causes excessive alert volume in production:

1. **Immediate Suppression / Rollback:** Open the rule's Version History in `/console/rules` and revert to the previous validated version (`POST /api/v1/rules/:id/rollback`). Rollback writes an immutable audit event with operator rationale.
2. **Capture Noisy Samples:** Export 5–10 representative benign OCSF events causing the false positive.
3. **Add Negative Fixtures:** Append those benign events to the rule's negative regression suite so future edits cannot reintroduce the same noise.
4. **Refine Selection Logic:** Narrow process parent paths, service accounts, or signed binary hashes rather than disabling the entire MITRE technique detection.
5. **Re-submit Through Peer Review:** Every tuning edit generates a new immutable minor version (`v1.0 -> v1.1`) requiring second-engineer approval.

---

## 5. Quality Checklist Before Submitting a Rule for Review

- [ ] Unique UUIDv4 `id` and descriptive `title` following `Verb + Technique + Target` convention.
- [ ] Valid MITRE ATT&CK tactic & technique tags (`attack.tXXXX`).
- [ ] Tested against at least 1 true-positive and 1 benign negative OCSF/Sysmon fixture.
- [ ] Documented `falsepositives` section with operational triage guidance for L1 analysts.
- [ ] No overly broad wildcards (`*` leading/trailing on high-cardinality fields) that degrade TimescaleDB or target SIEM query latency.
