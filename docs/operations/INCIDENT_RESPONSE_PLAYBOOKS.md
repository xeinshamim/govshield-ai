# GovShield AI — Incident Response Playbooks

- **Last Reconciled:** 2026-12-20
- **Classification:** L4 Restricted — National SOC, Incident Response Team & Agency Security Leads
- **Companion Runbooks:** `docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md`, `docs/runbooks/WORM_FORENSIC_CHAIN_OF_CUSTODY_DRILL.md`, `docs/guides/SOC_ANALYST_MANUAL.md`
- **Governance Mandate:** AI in GovShield AI is strictly advisory. All containment actions, session revocations, kill-switch toggles, forensic legal holds, and OT/SCADA interventions require authenticated human operator execution and MFA-verified four-eyes approval where applicable.

---

## 1. Playbook Index & Verified Control Surface

| Playbook | Trigger Condition | Governing Controls & Endpoints | Execution Status |
| :--- | :--- | :--- | :--- |
| **IR-01: Compromised Operator Account / Token Theft** | Suspicious privileged session, lost MFA device, or anomalous tenant access | Immediate session revocation (`POST /api/v1/auth/revoke` & OIDC Back-Channel Logout on Track A; `POST /api/v1/admin/sessions/revoke` on Track B), Keycloak credential reset, WORM audit review (`GET /api/v1/audit/verify-chain`). | `UNIT_TESTED` (live Keycloak E2E `BLOCKED`) |
| **IR-02: AI Hallucination / Prompt Injection / Enclave Anomaly** | Hostile telemetry injection, unexpected model behavior, or unapproved AI egress attempt | Activate 5-level AI Kill Switch (`POST /api/v1/ai/kill-switch/global` or `/scoped` on Track A; `/api/v1/ai/kill-switch/*` on Track B) — immediately aborts active AI inference and falls back to deterministic rules; review `audit_logs`. | `UNIT_TESTED` (live multi-replica Redis sync `BLOCKED`) |
| **IR-03: Endpoint Compromise / Ransomware / FIM Tamper** | High-severity `file_integrity`, Sysmon EID 1/7045, or eBPF `execve`/`unlinkat` alert | Analyst triages alert (`PATCH /api/v1/alerts/{id}/triage`), opens forensic case & preserves evidence hashes (WORM chain of custody), submits dual-control containment proposal (`POST /api/v1/approvals/requests`), second MFA-verified approver decides (`POST /api/v1/approvals/{id}/decide`), execute only after approval. | `UNIT_TESTED` (live endpoint containment `NOT_EXECUTED`) |
| **IR-04: WORM Audit Chain Tamper Alert** | `verify_audit_worm_chain()` returns non-zero break or Merkle verification fails | Freeze affected tenant writes, capture PostgreSQL + MinIO Object Lock forensic snapshot, escalate to National SOC CISO & Legal/Audit authorities, verify backup integrity via `restore-sovereign-state.sh` in isolated forensic sandbox. | `UNIT_TESTED` (live DB drill `BLOCKED`) |
| **IR-05: OT / SCADA Critical Infrastructure Alert** | Anomalous traffic or asset drift on CII/OT segment | **PASSIVE ONLY BY DEFAULT.** Never execute automated active response against industrial controllers; engage OT safety officer and manual out-of-band isolation procedures. | `IMPLEMENTED` (policy & SOAR guardrails `UNIT_TESTED`) |

---

## 2. Standard Incident Response Lifecycle (PICERL Alignment)

Every GovShield SOC incident follows a strict six-stage auditable workflow:
1. **Preparation:** Verified collector health, current Sigma rule baselines, active WORM Object Lock buckets, and rehearsed dual-control approver rosters.
2. **Identification & Triage:** Correlate alerts across endpoint, network, identity, and cloud telemetry; assign severity (`SEV-1` to `SEV-4`) and link to a formal Case ID.
3. **Containment (Human-Approved Only):** Execute minimum-blast-radius containment via dual-control approvals (`POST /api/v1/approvals/requests`) where privileged or disruptive.
4. **Eradication:** Remove persistence mechanisms (rogue systemd units, Windows services, compromised OAuth/OIDC sessions, malicious scheduled tasks) and rotate exposed credentials.
5. **Recovery:** Restore validated services from clean images or verified encrypted backups; monitor heightened telemetry for 72 hours for re-entry indicators.
6. **Lessons Learned & Hardening:** Export sealed forensic dossier, write new Sigma regression detections, and update playbooks within 5 business days.

---

## 3. Detailed Step-by-Step Playbooks

### Playbook IR-01 — Compromised Operator Account or Token Theft
**Objective:** Invalidate all active sessions, refresh tokens, and registered devices for a suspected compromised analyst or administrator within 5 minutes without losing audit evidence.

1. **Confirm Indicators:** Check anomalous source IP, impossible travel, unexpected portal access (`Z2`/`Z4`), or unauthorized `critical-actions` proposal attempts in the Audit Explorer.
2. **Immediate Session Revocation:**
   - Track A: Invoke `POST /api/v1/auth/revoke` with target `sub`/`sid` and trigger Keycloak Admin OIDC Back-Channel Logout to `/api/v1/auth/backchannel-logout`.
   - Track B: Invoke `POST /api/v1/admin/sessions/revoke` and revoke registered client devices via `POST /api/v1/devices/:deviceId/revoke`.
3. **Identity Provider Quarantine:** Disable the user account in Keycloak 26, invalidate active TOTP/WebAuthn factors if hardware loss is suspected, and force credential re-enrollment through out-of-band identity verification.
4. **Forensic Scope Review:** Export all WORM `audit_logs` entries performed by `actor_sub` over the prior 72 hours and verify chain integrity (`GET /api/v1/audit/verify-chain`).
5. **Blast-Radius Rollback:** Revert any unapproved rule changes, case closures, or tenant configuration updates made during the compromise window.

---

### Playbook IR-02 — AI Hallucination, Prompt Injection, or Enclave Anomaly
**Objective:** Halt unsafe or compromised AI inference immediately while preserving full deterministic SOC alerting and triage continuity.

1. **Detect & Classify:** Triggered by spike in `injection_detected=true` digests, analyst escalation of fabricated IOCs, schema-contract failures, or unexpected egress alert on `govshield-ai` namespace.
2. **Engage 5-Level AI Kill Switch:**
   - **Scoped Halt (First Choice):** Activate `FEATURE`, `MODEL`, `AGENCY`, or `EXTERNAL_EGRESS` kill switch with mandatory justification (`>= 8` characters).
   - **Global Halt (SEV-1):** Submit `GLOBAL_AI_SHUTDOWN` four-eyes proposal or invoke `breakGlass: true` if active data-leakage risk exists (automatically flags mandatory retrospective review).
3. **Verify Fail-Closed Fallback:** Confirm analyst workspaces continue operating via deterministic Sigma playbooks (`govshield-rule-playbook-v1`) and blocked AI endpoints return fail-closed status.
4. **Preserve Evidence:** Capture `ai_inference_audit_events` metadata digests and network policy flow logs (never export raw L4/L5 PII into external tickets).
5. **Controlled Recovery:** Patch prompt guardrail/model version, pass `100%` of `services/api/eval/run_eval.py`, and obtain fresh dual-control `GLOBAL_AI_REACTIVATION` approval.

---

### Playbook IR-03 — Endpoint Compromise, Ransomware, or FIM Tamper
**Objective:** Contain host compromise rapidly while preserving court-admissible forensic volatile and disk evidence.

1. **Triage & Correlate:** Inspect `file_integrity` SHA-256 drift alerts, Linux eBPF `execve`/`unlinkat` chains, or Windows Sysmon Event IDs `1` (Process Creation), `3` (Network Connection), `11` (File Create), and `7045` (Service Installed).
2. **Open Case & Preserve Evidence First:**
   - Update alert status via `PATCH /api/v1/alerts/{id}/triage` (`in_progress`) and bind to a Case.
   - Collect volatile memory/process tree/log bundles and upload to MinIO S3 Object Lock WORM storage with verified SHA-256 hash before destructive remediation.
3. **Submit Dual-Control Containment Request:**
   - Propose host isolation or credential revocation via `POST /api/v1/approvals/requests` (include host ID, evidence hash, and operational impact assessment).
   - Wait for an **independent** MFA-verified approver (`approver_sub != requester_sub`) to sign off via `POST /api/v1/approvals/{id}/decide`.
4. **Execute & Verify Containment:** Execute the approved containment plan (note: when an external EDR/firewall connector is not provisioned, GovShield truthfully records `PLAN_APPROVED_NO_CONNECTOR` and supplies exact operator isolation instructions for out-of-band execution).
5. **Eradicate & Hunt Laterally:** Pivot on observed binary SHA-256 hashes, parent command lines, and C2 IPs across the agency's telemetry to identify patient zero and lateral spread.

---

### Playbook IR-04 — WORM Audit Chain Tamper Alert
**Objective:** Respond to any cryptographic discontinuity in `audit_logs` or MinIO WORM storage as a National SEV-1 integrity emergency.

1. **Immediate Freeze:** Pause non-essential administrative mutations on the affected tenant and record exact breaking sequence ID from `verify_audit_worm_chain()`.
2. **Out-of-Band Snapshot:** Capture read-only PostgreSQL WAL segments, `pg_stat_activity`, Kubernetes audit logs, and MinIO bucket Object Lock metadata into an independent air-gapped forensic storage volume.
3. **Escalate:** Notify National CISO, Platform Security Lead, and Legal/Regulatory Oversight within **15 minutes**.
4. **Isolated Verification:** Restore the latest pre-break encrypted backup via `infrastructure/dr/restore-sovereign-state.sh` inside a completely isolated forensic sandbox and diff row hashes to determine the exact tamper window and actor vector.

---

### Playbook IR-05 — OT / SCADA Critical Infrastructure Alert
**Objective:** Protect human life safety and physical industrial continuity across power, water, telecom, and transport CII networks.

1. **Hard Safety Rule — PASSIVE ONLY BY DEFAULT:** GovShield AI **never** dispatches automated active blocking, packet injection, PLC reset, or active vulnerability scanning against OT/ICS/SCADA networks.
2. **Verify Out-of-Band:** Cross-check passive SPAN/TAP anomaly alerts with the facility's OT Plant Control Room engineer before recommending any network change.
3. **IT/OT Boundary Containment:** If ransomware or IT-side lateral movement threatens the Purdue Level 3.5 DMZ, contain strictly on the **IT side** of the data diode / firewall boundary via dual-control approval.
4. **Physical Safety Authority:** Any operational change on Purdue Levels 0–2 requires explicit written authorization from the designated OT Safety Officer under plant emergency procedures.
