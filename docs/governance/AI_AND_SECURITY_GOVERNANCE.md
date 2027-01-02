# GovShield AI — AI & National Security Governance Framework

> **Governance Charter:** `GS-GOV-01`  
> **Scope:** Institutional oversight of AI models, human-in-the-loop operational safety, data classification, multi-tenant sovereignty, and compliance accountability.

---

## 1. Foundational Governance Principles

GovShield AI is engineered for national ministries, financial clearing institutions, and critical infrastructure operators. Every technical capability is subordinated to five binding governance principles:

1. **Human Accountability Is Non-Delegable:** AI assists cybersecurity analysts with summarization, correlation, and Sigma draft authoring; AI **never** independently executes containment actions, blocks production networks, revokes agency identities, or issues industrial control commands.
2. **Sovereign Data Residency by Default:** Local on-premises inference (vLLM / Ollama) is the default architecture. Sensitive agency telemetry, forensic artifacts, or citizen PII must never transit external third-party AI APIs without explicit institutional data-governance approval and automated PII redaction.
3. **Separation of Duties (Four-Eyes Control):** High-impact mutations — SOAR containment playbooks, production Sigma rule publication, forensic dossier sealing, break-glass elevation, and AI kill-switch overrides — require two distinct authenticated operators plus fresh MFA step-up.
4. **Passive-Only Critical Infrastructure Default:** Industrial control (OT/SCADA) monitoring operates exclusively over passive SPAN/data-diode feeds with server-enforced `HTTP 403` interlocks against active write commands.
5. **Radical Evidence Honesty:** Documentation, dashboards, and executive briefings explicitly distinguish verified engineering controls from staging targets and planned external audits. Unverified certifications are prohibited.

---

## 2. Data Classification & Handling Matrix

| Classification Tier | Examples in GovShield AI | Storage & Encryption | External AI Egress Permitted? | Retention & Disposal |
| :--- | :--- | :--- | :---: | :--- |
| **PUBLIC** | Corporate site copy, public docs, RFC 9116 `security.txt`, open ADRs | Static / standard TLS | N/A | Version-controlled Git |
| **INTERNAL** | Aggregated k-anonymous (`k >= 5`) benchmarks, anonymized metrics | PostgreSQL TLS + AES-256 | No (local processing) | 1 year rolling |
| **CONFIDENTIAL** | Agency OCSF telemetry, alerts, incident cases, vulnerability scans, SBOMs | PostgreSQL RLS + TimescaleDB encrypted at rest | **PROHIBITED** (local vLLM/Ollama only) | Per agency policy (1–3 years) |
| **RESTRICTED / FORENSIC** | Disk/memory images, PCAPs, sealed dossiers, WORM audit logs, break-glass records | MinIO S3 Object Lock (`COMPLIANCE` WORM) + SHA-256 chain | **STRICTLY PROHIBITED** | Legal hold (2–7 years immutable) |

---

## 3. Role-Based Governance Accountability (RACI)

| Governance Activity | `PLATFORM_SUPER_ADMIN` | `ORG_ADMIN` | `SOC_MANAGER` | `SOC_ANALYST` | `AUDITOR` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Portal Assignment Grant / Revoke** | Accountable / Responsible | Responsible (Tenant) | Consulted | Informed | Read-Only Audit |
| **5-Level AI Kill Switch Activation** | Accountable / Responsible | Responsible (Agency) | Responsible (Feature/Model) | Escalates | Read-Only Audit |
| **SOAR Containment Approval (4-Eyes)** | Approver | Approver | Approver | Proposer | Read-Only Audit |
| **Sigma Rule Production Publish** | Approver | Approver | Peer Reviewer | Author / Peer Reviewer | Read-Only Audit |
| **Forensic Dossier Sealing** | Approver | Approver | Sealing Reviewer | Investigator | Read-Only Audit |
| **Assurance Evidence & External VAPT** | Accountable | Responsible | Contributor | Informed | External Read Grant |

---

## 4. Break-Glass Emergency Elevation Protocol

When an active P1 national incident requires temporary emergency authority:

1. Operator requests a time-bounded break-glass elevation (`15–240 minutes` hard cap) via `POST /api/v1/admin/break-glass` with mandatory incident ticket ID and justification.
2. Fresh MFA step-up verification is enforced server-side.
3. Every API action executed during the elevation window is tagged `breakGlassSessionId` in the SHA-256 WORM audit ledger.
4. Upon expiration (automatic server-side revocation), a **mandatory Separation-of-Duties post-action review** must be signed off by an independent administrator or `AUDITOR` within 24 hours.
