# GovShield AI — AI & Security Governance Framework

**Last Reconciled:** 2026-12-20  
**Companion References:** `docs/compliance/DATA_EVIDENCE_AND_ACCESS_GOVERNANCE.md`, `docs/compliance/NIST_ISO_CONTROL_MAPPING.md`, `docs/PHASE8_COMMERCIAL_ISO27001_GUIDE.md`

---

## 1. Sovereign AI Safety & Accountability Rules

1. **Advisory-Only Architecture:** All AI components (`services/api/app/ai/`, Track B `/api/v1/ai/*`) generate analyst briefs, rule drafts, or forensic synthesis proposals strictly as advisory artifacts. AI cannot autonomously deploy Sigma rules, revoke users, isolate endpoints, or issue OT/SCADA commands.
2. **Epistemic Separation:** Grounded AI outputs separate verified telemetry facts, evidence-backed conclusions, model hypotheses, recommendations, and uncertainty; uncited/hallucinated citations are stripped by `validate_and_ground_brief` (`UNIT_TESTED`).
3. **Prompt-Injection & Egress Defenses:**
   - Hostile telemetry payloads pass through the prompt-injection sanitizer before model invocation (`UNIT_TESTED`).
   - Sovereign egress allowlist blocks external cloud endpoints, cloud metadata IPs (`169.254.169.254`), HTTP redirects, and oversized model responses (`UNIT_TESTED`).
   - Sensitive data must never be transmitted to external AI providers without explicit data-governance approval.
4. **5-Level AI Kill Switch:**
   - Hierarchy: Global -> External Egress -> Model -> Feature -> Agency/Tenant, plus environment hard override (`UNIT_TESTED` in Track A & Track B).
   - Every kill-switch transition requires privileged admin RBAC + MFA and writes an immutable WORM audit record.
   - When disabled or unavailable, alert processing automatically degrades to deterministic rule-based evaluation.

---

## 2. Four-Eyes Human Approval & Separation of Duties

- High-impact actions (rule promotion, SOAR containment execution, break-glass review, role escalation) require:
  1. Authenticated requester submission (`POST /api/v1/approvals/requests` or `/api/v1/critical-actions/proposals`).
  2. Independent second MFA-verified approver (self-approval and target-user approval are cryptographically/logically blocked).
  3. Bounded expiration window and anti-replay validation prior to execution.
  4. Immutable WORM ledger record linking requester, approver, decision timestamp, and cryptographic action hash.

---

## 3. Compliance & Certification Posture (Non-Exaggeration Policy)

- **Implemented & Locally Tested Controls:** Technical readiness mappings for ISO/IEC 27001, NIST CSF/800-53, and Bangladesh Cyber Security / CII alignment are documented and partially evidenced via automated unit tests (`UNIT_TESTED`).
- **Not Claimed:** GovShield AI does **NOT** claim ISO 27001 certification, SOC 2 attestation, regulatory accreditation, or completed third-party VAPT sign-off. Formal certification requires live operational evidence, administrative ISMS controls, and accredited external audits (`NOT_EXECUTED`).
