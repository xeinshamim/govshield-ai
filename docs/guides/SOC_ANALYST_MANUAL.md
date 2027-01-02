# GovShield AI — SOC Analyst Operations Manual

> **Classification:** Operational Standard Operating Procedure (Z2-SOC)  
> **Target Audience:** L1/L2/L3 SOC Analysts, Incident Responders, Shift Leads  
> **Portal Route:** `/console/soc` (Enterprise Operations Console)  
> **Enforcement Model:** Server-verified RBAC, PostgreSQL Row-Level Security (RLS), Four-Eyes Dual Control

---

## 1. Operational Mission & Trust Boundaries

The **SOC Analyst Console** (`/console/soc`) is the primary Z2 operational workspace for continuous monitoring, alert triage, incident case management, threat intelligence enrichment, attack surface management (ASM), and human-authorized Security Orchestration, Automation, and Response (SOAR).

### Non-Negotiable Safety Rules

1. **Tenant Isolation:** Every query, alert state transition, case update, and SOAR proposal is strictly scoped to the authenticated operator's server-verified `tenantId`. Cross-tenant access attempts fail closed with `HTTP 403`.
2. **Human Accountability over AI:** AI triage assistants summarize OCSF fields and propose investigative hypotheses. AI outputs distinguish **Verified Facts**, **Evidence-Supported Conclusions**, **Model Hypotheses**, **Recommendations**, and **Uncertainty**. AI never executes containment actions autonomously.
3. **Passive-Only OT/SCADA Interlock:** Industrial control system telemetry (Modbus, DNP3, IEC-104) is strictly read-only via SPAN or unidirectional data diode. Any active write or isolation request targeting OT/ICS assets is hard-blocked server-side with `HTTP 403`.
4. **Honest SOAR Connector Posture:** When no external firewall, EDR, or IAM enforcement connector is bound, approving a SOAR playbook transitions its status to `PLAN_APPROVED_NO_CONNECTOR` and writes an immutable entry to the WORM audit ledger — never fabricating external execution success.

---

## 2. End-to-End Alert & Incident Lifecycle

```text
[Endpoint eBPF / Windows Sysmon / Network / ASM Probe]
                         │
                         ▼ (mTLS + Ed25519 Signed Batch)
        [Go Ingest Gateway (Z3) -> OCSF 1.1 Schema Validation]
                         │
                         ▼ (NATS JetStream Durable Stream)
        [Sigma Detection Engine + Threat Intel IOC Enrichment]
                         │
                         ▼
        [Alert Queue (status: OPEN)] ──► L1 Triage (ACK / IN_PROGRESS)
                         │
         ┌───────────────┴────────────────┐
         ▼                                ▼
  [FALSE_POSITIVE /               [Promote to Incident Case]
   BENIGN_RESOLVED]                       │
  (Mandatory Rationale)                   ▼
                         [L2/L3 Investigation + Forensic Evidence]
                                          │
                                          ▼
                         [SOAR Containment Proposal (Proposer)]
                                          │
                                          ▼ (Independent Reviewer + MFA)
                         [Four-Eyes Approval -> Execute / PLAN_APPROVED_NO_CONNECTOR]
                                          │
                                          ▼
                         [Post-Incident Review & WORM Closure]
```

### Alert Severity & Response Targets

| Severity | Priority | Initial Triage Target | Escalation Requirement | Mandatory Fields on Closure |
| :--- | :---: | :---: | :--- | :--- |
| **CRITICAL** | P1 | 15 minutes | Immediate Incident Case + SOC Manager notification | Root cause, MITRE ATT&CK technique, containment status, evidence hash |
| **HIGH** | P2 | 30 minutes | Promote to Incident Case if confirmed true positive | Rationale, affected asset IDs, remediation ticket |
| **MEDIUM** | P3 | 4 hours | Group into thematic hunt or existing case | Disposition rationale, tuning recommendation if noisy |
| **LOW / INFO** | P4 | 24 hours | Aggregate for weekly detection tuning | Disposition tag |

---

## 3. OCSF 1.1 Normalized Event Inspection

All endpoint and network events ingested by `services/ingest/` are normalized into **Open Cybersecurity Schema Framework (OCSF) v1.1** records prior to storage in TimescaleDB. Analysts should inspect these canonical fields first during triage:

| OCSF Field Path | Description | Triage Verification Check |
| :--- | :--- | :--- |
| `metadata.uid` | Deterministic event UUID | Confirm uniqueness and correlation across related alerts |
| `metadata.tenant_id` | Server-bound tenant identifier | Must match active operator tenant scope |
| `class_uid` / `category_uid` | Event class (e.g., `1007` Process Activity, `4001` Network Activity) | Verify expected telemetry source |
| `device.hostname` / `device.ip` | Reporting host identity | Cross-check against Asset Registry (`/api/v1/devices`) |
| `actor.process.cmd_line` | Command line executed (sanitized for display) | Treat as **untrusted input**; never copy-paste blindly into shells |
| `attacks[].technique.uid` | MITRE ATT&CK technique ID (e.g., `T1059.001`) | Validate against Sigma rule hit metadata |
| `observables[]` | Extracted IPs, SHA-256 hashes, domains | Pivot to STIX 2.1 IOC & Threat Intel panels |

---

## 4. Standard Operating Procedures (SOPs)

### SOP-1: Triaging & Updating an Alert

1. Filter the Alert Queue by `severity=CRITICAL,HIGH` and `status=OPEN`.
2. Inspect the raw OCSF payload, host provenance, and matched Sigma rule version.
3. Verify whether the indicator matches active STIX 2.1 feeds or recent BGD CIRT advisories.
4. Transition the alert state via the UI or authenticated REST API:

```bash
curl -sS -X PATCH "https://soc.agency.gov.bd/api/v1/alerts/${ALERT_ID}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "INVESTIGATING",
    "assignee": "analyst.rahim@agency.gov.bd",
    "note": "Verified suspicious child shell spawned by web service; correlating parent PID and network egress."
  }'
```

### SOP-2: Promoting an Alert to an Incident Case

When an alert is confirmed as a probable or verified security incident:

1. Create an Incident Case linked to the source `alertId`, MITRE ATT&CK tactics, and affected asset IDs.
2. Assign a Lead Investigator (`SOC_ANALYST` L2/L3 or `SOC_MANAGER`).
3. Preserve volatile artifacts immediately by opening a forensic collection task in **AI Forensic Studio** (`/console/forensics`).

```bash
curl -sS -X POST "https://soc.agency.gov.bd/api/v1/cases" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Suspected Webshell Execution on Portal Host web-prod-04",
    "severity": "CRITICAL",
    "linkedAlertIds": ["alt_01J9X7K2"],
    "summary": "eBPF process sensor recorded nginx worker spawning /bin/sh with encoded payload."
  }'
```

### SOP-3: Four-Eyes SOAR Containment Proposal & Approval

Privileged response playbooks (host quarantine, IP blocklist update, session revocation) enforce strict **Separation of Duties (SoD)**:

- **Proposer (`SOC_ANALYST` / `SOC_MANAGER`):** Submits the playbook proposal with target scope, justification, and mandatory **Rollback Plan**.
- **Approver (Different UID, `SOC_MANAGER` / `ORG_ADMIN` / `PLATFORM_SUPER_ADMIN`):** Must hold fresh **MFA Step-Up** verification (`mfaVerified=true`). Self-approval is rejected server-side with `HTTP 403`.

```bash
# Step 1: Analyst proposes containment plan
curl -sS -X POST "https://soc.agency.gov.bd/api/v1/soar/proposals" \
  -H "Authorization: Bearer ${PROPOSER_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "playbookId": "pb-revoke-compromised-sessions",
    "targetAsset": "web-prod-04",
    "caseId": "case_01J9X9M1",
    "justification": "Confirmed credential replay from unauthorized ASN",
    "rollbackPlan": "Re-enable service account after password and mTLS cert rotation"
  }'

# Step 2: Independent approver with MFA step-up approves
curl -sS -X POST "https://soc.agency.gov.bd/api/v1/soar/proposals/${PROPOSAL_ID}/approve" \
  -H "Authorization: Bearer ${APPROVER_MFA_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "decision": "APPROVE",
    "rationale": "Confirmed telemetry correlation and verified rollback readiness."
  }'
```

### SOP-4: Using Threat Intelligence, ASM & Web Integrity (FIM)

1. **STIX 2.1 IOCs & CVE/EPSS:** Prioritize vulnerabilities with both high CVSS and elevated EPSS exploitation probability on internet-exposed assets.
2. **HIBP k-Anonymity Check:** Verify whether exposed credential hashes appear in known breach corpora without ever transmitting plaintext passwords or full SHA-1 hashes (only the 5-character hash prefix is queried when connected profile permits).
3. **External Attack Surface (ASM) & Web FIM:** Inspect TLS certificate expiry, SPF/DMARC/DNSSEC hygiene, BGP/ASN route anomalies, and HTTP SHA-256 baseline diffs for government web portals.
4. **CycloneDX / SPDX SBOM & OSV Scanning:** Upload software bills of materials to identify vulnerable open-source dependencies across agency applications.

---

## 5. Escalation & Emergency Handover Checklist

Before ending a SOC shift or escalating a P1 incident to the National Command Portal (`/command`):

- [ ] Every open `CRITICAL` and `HIGH` alert has an assigned owner and timestamped triage note.
- [ ] All active Incident Cases reference their SHA-256 forensic artifact IDs.
- [ ] Pending Four-Eyes SOAR proposals have been briefed verbally or via secure Team Bulletins (`/api/v1/bulletins`).
- [ ] If suspected AI prompt injection or model anomaly occurs, notify `SOC_MANAGER` immediately to engage the **5-Level AI Kill Switch** (see `docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md`).
- [ ] Verify WORM audit chain integrity has zero broken hashes before shift sign-off.
