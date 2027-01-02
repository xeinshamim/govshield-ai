# Document 9 — National Cybersecurity AI Governance, AI Safety, Model Risk Management, Agent Security & Human Oversight

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-09` |
| **Specification Reference** | `Stranex Core.pdf` pp. 221–240 |
| **Status** | `VERIFIED` (Code guardrails, kill switch, evaluation gate & audit chain) / `UNVERIFIED` (Live on-prem GPU/vLLM cluster `TBC-19`) |
| **Cross-References** | `docs/ai/`, `docs/governance/AI_AND_SECURITY_GOVERNANCE.md`, `services/api/app/ai/`, `src/server/sovereignAiGateway.ts`, `src/server/aiKillSwitchService.ts` |

## 1. Non-Negotiable AI Prohibitions
AI inside GovShield AI is strictly an **analyst decision-support tool** and **MUST NEVER**:
1. Independently declare a National `SEV-1` incident (`AUTH-06`).
2. Modify, delete, or overwrite forensic evidence or WORM audit records (`ATEST-12`).
3. Publish detection rules directly to production without human testing & 4-eyes approval (`AUTH-12`).
4. Execute privileged SOAR containment, account lockouts, or OT/SCADA industrial control commands (`hard 403` interlock).
5. Transmit `RESTRICTED`, `CONFIDENTIAL`, `SECRET`, or `TOP_SECRET` government data to external cloud AI providers (`AUTH-15`; egress OFF by default).

## 2. Implemented AI Governance Controls (`VERIFIED`)

| Control Area | Implementation Evidence | Verification Status |
| :--- | :--- | :--- |
| **Model Inventory & Model Cards** | `GET /api/v1/ai/model-cards`, `docs/ai/MODEL_CARD_STANDARD.md`, `database/migrations/017` | `VERIFIED` |
| **Model Rollout & Golden Eval Gate** | `POST /api/v1/ai/rollouts/promote` & `/rollback`, `docs/ai/GOLDEN_EVALUATION_FRAMEWORK.md` (`>=20` adversarial eval gate) | `VERIFIED` |
| **5-Level Emergency AI Kill Switch** | `GET /api/v1/ai/kill-switch/status`, `POST /global` & `/scoped`, `src/server/aiKillSwitchService.ts`, `ADR-017` | `VERIFIED` |
| **Prompt Injection & PII Redaction** | `services/api/app/ai/` sanitizer + `test_prompt_injection_sanitizer_detects_and_redacts_hostile_telemetry` | `VERIFIED` |
| **Hallucination & Citation Grounding** | `test_validate_and_ground_brief_filters_hallucinated_citations_and_blocks_unsafe_output` | `VERIFIED` |
| **Sovereign Egress Allowlist** | Blocks cloud & metadata endpoints (`test_sovereign_egress_allowlist_blocks_cloud_and_metadata_endpoints`) | `VERIFIED` |
| **WORM AI Inference Audit Trail** | `GET /api/v1/ai/audit/chain`, `ai_inference_audit_events` hash chain | `VERIFIED` |
| **AI FinOps & Backpressure** | `GET /api/v1/ai/finops/summary`, `GET /api/v1/ai/reliability/metrics`, `docs/ai/INFERENCE_RELIABILITY_AND_BACKPRESSURE.md` | `VERIFIED` |
| **Local-First Deterministic Fallback** | Automatic fallback when vLLM/Ollama unavailable (`test_vllm_and_ollama_adapters_and_automatic_deterministic_fallback`) | `VERIFIED` |

## 3. Epistemic Labeling Standard for AI-Generated Findings
Every AI-assisted triage brief or forensic synthesis MUST clearly distinguish:
1. **Verified Facts** (directly anchored to signed telemetry/hash/DB record ID).
2. **Evidence-Supported Conclusions** (logical inference linked to cited artifacts).
3. **Model-Generated Hypotheses** (unconfirmed analytical possibilities).
4. **Recommendations** (advisory next steps requiring human execution).
5. **Uncertainty & Confidence Bounds** (explicit missing data or ambiguity).

## 4. Model Risk Governance & Human Oversight
- **AI Governance Authority:** NCGB (`G-01`), GISO (`G-05`), and Gov Data Gov (`G-06`).
- **Rollout Gate:** Dual-control approval (`PRIV-17`) required before promoting new model weights or prompt versions (`docs/ai/MODEL_ROLLOUT_AND_ROLLBACK.md`).
- **Signed Model Artifacts:** `ADR-019` and `docs/security/MODEL_ARTIFACT_PROTECTION.md` enforce SHA-256 verification and envelope encryption.

---

<!-- SOURCE-ADDENDUM-START: DOC_09 -->
## Source Specification Reconciliation Addendum — Document 9 (`DOC-09`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT NINE` (lines `6,423`–`6,971`, `549` source lines). Internal specification title: *National Cybersecurity AI Governance, AI Safety, Model Risk Management, Agent Security & Human Oversight Framework*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D09-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `9A` | National AI Governance Charter | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |
| `9B` | AI Use-Case and Model Registry | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |
| `9C` | AI Model Risk Management Framework | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |
| `9D` | AI Security and Agent Control Architecture | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |
| `9E` | Human Oversight and Privileged Action Policy | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |
| `9F` | AI Kill Switch and Emergency Control Plan | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |
| `9G` | AI Evaluation and Testing Framework | `G-05 / I-05 / RL-N08` | `TBC` | Mapped to `DOC-09` baseline |
| `9H` | AI Forensic and Rule Builder Governance | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |
| `9I` | AI Incident Response and Third-Party Governance | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |
| `9J` | National AI Governance Master Register | `G-05 / I-05 / RL-N08` | `PROPOSED` | Mapped to `DOC-09` baseline |

### D09-ADD.2 Mandatory Governance Registers, Inventories & Matrices (1 Captured)

- Test methodology

### D09-ADD.3 SOP, Playbook & Procedure Coverage Checklist (10 Captured)

- [ ] Provider assessment
- [ ] Data-processing requirements
- [ ] Document 9J — National AI Governance Master Register
- [ ] Controls
- [ ] Models
- [ ] Owners
- [ ] Evidence
- [ ] Approvals
- [ ] Dependencies
- [ ] Deliver editable DOCX, XLSX and PDF documents where appropriate, with editable architecture diagrams.

### D09-ADD.4 Operational Templates, Forms & Checklists (2 Captured)

- AI-generated reports
- Logging

### D09-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (16 Captured)

- [ ] Document 9H — AI Forensic and Rule Builder Governance
- [ ] Evidence protection
- [ ] Detection rule approval
- [ ] Human review
- [ ] Auditability
- [ ] Document 9I — AI Incident Response and Third-Party Governance
- [ ] Incident playbooks
- [ ] Provider assessment
- [ ] Data-processing requirements
- [ ] Document 9J — National AI Governance Master Register
- [ ] Controls
- [ ] Models
- [ ] Owners
- [ ] Evidence
- [ ] Approvals
- [ ] Dependencies

> **Non-Claim Safeguard (`DOC-09`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_09 -->
