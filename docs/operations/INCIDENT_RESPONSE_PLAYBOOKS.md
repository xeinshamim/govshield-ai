# GovShield AI — Incident Response Playbooks

**Last Reconciled:** 2026-12-20  
**Companion Runbooks:** `docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md`, `docs/runbooks/WORM_FORENSIC_CHAIN_OF_CUSTODY_DRILL.md`  
**Governance Mandate:** AI is strictly advisory. All containment actions, session revocations, kill-switch toggles, and OT/SCADA interventions require authenticated human operator execution and MFA-verified four-eyes approval where applicable.

---

## 1. Playbook Index & Verified Control Surface

| Playbook | Trigger Condition | Governing Controls & Endpoints | Execution Status |
| :--- | :--- | :--- | :--- |
| **IR-01: Compromised Operator Account / Token Theft** | Suspicious privileged session, lost MFA device, or anomalous tenant access | Immediate session revocation (`POST /api/v1/auth/revoke` & OIDC Back-Channel Logout on Track A; `POST /api/v1/admin/sessions/revoke` on Track B), Keycloak credential reset, WORM audit review (`GET /api/v1/audit/verify-chain`). | `UNIT_TESTED` (live Keycloak E2E `BLOCKED`) |
| **IR-02: AI Hallucination / Prompt Injection / Enclave Anomaly** | Hostile telemetry injection, unexpected model behavior, or unapproved AI egress attempt | Activate 5-level AI Kill Switch (`POST /api/v1/ai/kill-switch/global` or `/scoped` on Track A; `/api/v1/ai/kill-switch/*` on Track B) — immediately aborts active AI inference and falls back to deterministic rules; review `audit_logs`. | `UNIT_TESTED` (live multi-replica Redis sync `BLOCKED`) |
| **IR-03: Endpoint Compromise / Ransomware / FIM Tamper** | High-severity `file_integrity`, Sysmon EID 1/7045, or eBPF `execve`/`unlinkat` alert | Analyst triages alert (`PATCH /api/v1/alerts/{id}/triage`), opens forensic case & preserves evidence hashes (WORM chain of custody), submits dual-control containment proposal (`POST /api/v1/approvals/requests`), second MFA-verified approver decides (`POST /api/v1/approvals/{id}/decide`), execute only after approval. | `UNIT_TESTED` (live endpoint containment `NOT_EXECUTED`) |
| **IR-04: WORM Audit Chain Tamper Alert** | `verify_audit_worm_chain()` returns non-zero break or Merkle verification fails | Freeze affected tenant writes, capture PostgreSQL + MinIO Object Lock forensic snapshot, escalate to National SOC CISO & Legal/Audit authorities, verify backup integrity via `restore-sovereign-state.sh` in isolated forensic sandbox. | `UNIT_TESTED` (live DB drill `BLOCKED`) |
| **IR-05: OT / SCADA Critical Infrastructure Alert** | Anomalous traffic or asset drift on CII/OT segment | **PASSIVE ONLY BY DEFAULT.** Never execute automated active response against industrial controllers; engage OT safety officer and manual out-of-band isolation procedures. | `IMPLEMENTED` (policy & SOAR guardrails `UNIT_TESTED`) |
