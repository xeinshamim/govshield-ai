# GOVSHIELD AI ECOSYSTEM
# DOCUMENT 1 — NATIONAL OPERATING MODEL & GOVERNANCE CHARTER

---

## DOCUMENT CONTROL & CLASSIFICATION

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-GOV-01` |
| **Document Title** | National Operating Model & Governance Charter — Bangladesh Sovereign Government Edition |
| **Classification** | Confidential – Draft for Government Review |
| **Version** | `1.0` |
| **Status** | **PROPOSED** – Subject to Government, Legal, Security, and Procurement Approval (Not Legally Binding Until Formally Executed) |
| **Document Owner** | Government Platform Owner (`TBC` — Designated Ministry/Agency) |
| **Technical Baseline** | GovShield AI Repository Read-Only Audit Baseline (v2.0.0; Migrations `001`–`022`; ADR-001 through ADR-023) |
| **Companion Documents** | `00_PHASE0_READONLY_AUDIT_AND_QA_REPORT.md`, `01A_GovShield_Detailed_RACI_Matrix.md`, `01B_GovShield_Role_Permission_Matrix.md`, `01C_GovShield_Government_Vendor_Responsibility_Schedule.md` |
| **Delivery Format Note** | Editable Markdown with Mermaid architecture diagrams. Binary `.docx`/`.pdf` conversion tools (`python-docx`, `pandoc`, `libreoffice`, `weasyprint`) are not installed in the read-only source environment; this file is structured for direct sovereign conversion without altering content. |

### Revision History

| Version | Date | Author / Team | Summary of Changes | Approval Status |
| :--- | :--- | :--- | :--- | :--- |
| `1.0` | 2027-01-01 | Multidisciplinary National Cybersecurity Governance & Enterprise Architecture Team | Initial evidence-backed draft derived from Phase 0 read-only audit of GovShield AI repository | Proposed — Pending Government Sign-Off |

### Evidence Status Legend (Applied Across All Four Documents)

- **`VERIFIED`**: Directly confirmed in existing repository source code, SQL migrations, Helm/Keycloak configs, or automated test suites.
- **`PARTIALLY VERIFIED`**: Core implementation exists in the repository, but live cluster execution, external identity provider binding, or full institutional integration remains unverified.
- **`PROPOSED`**: Governance structure, role, policy, or future architectural control recommended for Government adoption; **not** currently implemented in code.
- **`UNVERIFIED`**: Claim or operational assumption lacking live production runtime or institutional evidence.
- **`NOT IMPLEMENTED`**: Confirmed absent from the current codebase.
- **`TBC`**: Requires explicit Bangladesh Government, institutional, legal, or commercial procurement decision.

---

## TABLE OF CONTENTS

1. [Chapter 1 — Executive Purpose](#chapter-1--executive-purpose)
2. [Chapter 2 — Scope and Applicability](#chapter-2--scope-and-applicability)
3. [Chapter 3 — National Operating Model](#chapter-3--national-operating-model)
4. [Chapter 4 — Governance Structure](#chapter-4--governance-structure)
5. [Chapter 5 — Authority and Decision Rights](#chapter-5--authority-and-decision-rights)
6. [Chapter 6 — National and Agency Incident Command](#chapter-6--national-and-agency-incident-command)
7. [Chapter 7 — National SOC Operating Model](#chapter-7--national-soc-operating-model)
8. [Chapter 8 — Data Ownership and Sovereignty](#chapter-8--data-ownership-and-sovereignty)
9. [Chapter 9 — AI Governance](#chapter-9--ai-governance)
10. [Chapter 10 — Identity and Privileged Access Governance](#chapter-10--identity-and-privileged-access-governance)
11. [Chapter 11 — Shared Responsibility and Operational Boundaries](#chapter-11--shared-responsibility-and-operational-boundaries)
12. [Chapter 12 — Service Management](#chapter-12--service-management)
13. [Chapter 13 — Audit and Assurance](#chapter-13--audit-and-assurance)
14. [Chapter 14 — Agency Lifecycle](#chapter-14--agency-lifecycle)
15. [Chapter 15 — Governance Reporting](#chapter-15--governance-reporting)
16. [Chapter 16 — Dispute Resolution and Escalation](#chapter-16--dispute-resolution-and-escalation)
17. [Chapter 17 — Intellectual Property and Government Rights](#chapter-17--intellectual-property-and-government-rights)
18. [Chapter 18 — Governance Registers](#chapter-18--governance-registers)
19. [Chapter 19 — Approval and Sign-Off](#chapter-19--approval-and-sign-off)
20. [Appendix A — Actor Catalogue & Organizational Mandates](#appendix-a--actor-catalogue--organizational-mandates)
21. [Appendix B — Architecture Diagrams (Diagrams 1–10)](#appendix-b--architecture-diagrams-diagrams-110)
22. [Appendix C — Bangladesh Government Governance & Legal Review Context](#appendix-c--bangladesh-government-governance--legal-review-context)
23. [Appendix D — Glossary, Assumptions & Open Issues Register](#appendix-d--glossary-assumptions--open-issues-register)

---

# Chapter 1 — Executive Purpose

## 1.1 Strategic Rationale
The GovShield AI Ecosystem is engineered as a unified, multi-tenant sovereign cybersecurity platform supporting national Security Operations Center (SOC) visibility, agency-level SIEM/SOAR operations, immutable WORM digital forensics, detection engineering, Critical Information Infrastructure (CII) passive defense, and executive compliance oversight (`VERIFIED`: `src/shared/portalAccess.ts`, `services/api/app/main.py`, `database/migrations/001`–`022`).

Software engineering controls alone cannot deliver national cyber resilience. Deploying a shared national cybersecurity platform across ministries, divisions, statutory bodies, financial regulators, and CII operators requires an unambiguous **National Operating Model & Governance Charter** that:

1. Preserves **sovereign Government decision-making authority** over national cyber policy, incident command, agency onboarding, data classification, and risk acceptance.
2. Enforces a strict legal, operational, and technical **separation between Government command authority and GovShield Vendor technical service delivery**.
3. Protects **agency data sovereignty** through database-level Row-Level Security (`FORCE ROW LEVEL SECURITY`, `VERIFIED` across `database/migrations/002`, `013`, `014`, `015`, `016`, `022`) and policy-governed information sharing.
4. Establishes **human-accountable AI governance** ensuring AI remains a bounded decision-support capability subject to a 5-level emergency kill switch (`VERIFIED`: `src/server/aiKillSwitchService.ts`, `services/api/app/handlers/ai_governance.py`) and never exercises autonomous command or destructive execution.
5. Aligns governance authority (Document 1), operational lifecycle execution (Document 1A RACI), technical authorization enforcement (Document 1B Role-Permission Matrix), and contractual service accountability (Document 1C Government–Vendor Responsibility Schedule).

## 1.2 Document Authority & Status
This Charter is a **PROPOSED** governance baseline prepared for review by designated Bangladesh Government authorities, legal counsel, public procurement officers, National SOC leadership, agency CISOs, and independent security assessors. **Nothing in this Charter confers statutory authority, creates legally binding obligations, or asserts completed ISO/IEC 27001, SOC 2, or independent VAPT certification** (`PROPOSED` / `TBC`).

---

# Chapter 2 — Scope and Applicability

## 2.1 Deployment Editions & Strict Isolation Boundary
GovShield AI must maintain hard architectural, operational, cryptographic, and contractual separation between editions:

| Edition / Scope | Deployment Posture | Data Plane & Control Plane | Governance Applicability | Baseline Status |
| :--- | :--- | :--- | :--- | :--- |
| **Bangladesh Sovereign Government Edition** | Sovereign Government Data Centre (`values-production.yaml`, `values-airgapped.yaml`, `values-south-asia.yaml`, `values-multidc.yaml`) | Dedicated Government PostgreSQL 16 + TimescaleDB, NATS JetStream, MinIO WORM, Redis, Keycloak OIDC, Vault Transit/HSM, local vLLM/Ollama | **Fully governed by Documents 1, 1A, 1B, 1C** | `VERIFIED` (Helm/Terraform/SQL manifests); `UNVERIFIED` (live Government DC apply) |
| **Commercial Enterprise Edition** | Separate commercial tenant clusters (`services/api/app/commercial/license_manager.py`) | Strictly separated control plane, database, identity realm, keys, and legal boundary — **zero shared state with Government Edition** | Out of scope for statutory Government command; governed by commercial agreements | `VERIFIED` (license verification code); separation is `PROPOSED` contractual mandate |
| **Track A (Canonical Sovereign Production Stack)** | `services/api/` (Python FastAPI), `services/ingest/` (Go), `services/pysigma_worker/`, `agents/` (Linux eBPF / Windows Sysmon), `apps/console/` (Next.js BFF), `apps/corporate-web/` (Next.js), `database/`, `infrastructure/` | Canonical production runtime (`ADR-008`, `ADR-014`, `ADR-018`) | Primary target of Government procurement & national deployment | `VERIFIED` in repo; live cluster validation `PENDING` |
| **Track B (Integrated Preview & Operational Workbench)** | Root `server.ts` (Express), `src/` (React/Vite), `firestore.rules` | Preview/workbench runtime explicitly excluded from sovereign Track A exports via `infrastructure/scripts/export-track-a-release.sh` | Governed as non-production / engineering reference track unless explicitly scoped (`TBC`) | `VERIFIED` in repo |

## 2.2 Platform Applications & Portal Scope (Authoritative Baseline)
Consistent with `src/shared/portalAccess.ts` and `services/api/app/core/security.py` (`VERIFIED`), the GovShield AI Ecosystem consists of:

### Public Applications (Trust Zone Z1 — Unauthenticated Public Boundary)
1. **Corporate Website** (`apps/corporate-web/` — Track A; `src/site/` — Track B): Public informational portal, product overview, security/responsible-disclosure notices, demo/contact intake. Strictly isolated from operational SOC/Command data planes (`VERIFIED`).
2. **Documentation Portal** (`apps/corporate-web/src/app/[locale]/docs/` — Zone Z1 allowlisted public docs; `src/components/docs/` — Help Center & Master Docs Reader): Public documentation strictly filtered to allowlisted non-restricted files; restricted governance/operational runbooks return HTTP 404/401/403 (`VERIFIED`: `src/server/docsService.ts`).

### Five Secure Operational Portals (Trust Zones Z2–Z4 — Default-Deny Authenticated)
1. **Portal 1 — Command Portal (`command`)**: National cybersecurity command, 10 command domains (`national_cyber_command`, `agency_coordination`, `national_incident_command`, `cii_oversight`, `national_threat_intel`, `national_ops_coordination`, `strategic_governance`, `platform_ops_sre`, `privileged_approvals`, `national_reporting`), national posture, cross-agency coordination, SRE/DR visibility, and privileged approvals (`VERIFIED`).
2. **Portal 2 — SOC Analyst Console (`soc`)**: Real-time OCSF SIEM monitoring, alert triage, incident coordination, STIX 2.1 threat intelligence, BGD CIRT feed, SOAR playbooks & 4-eyes queue, National Asset Registry, ASM/FIM probes, BGP/DNS, passive OT/SCADA defense, PQC inventory, SBOM/OSV, and deepfake triage (`VERIFIED`).
3. **Portal 3 — AI Forensic Studio (`forensics`)**: Case management, immutable WORM evidence acquisition, SHA-256 chain of custody, timeline reconstruction, human-reviewed AI synthesis, court-ready sealed dossiers, and WORM cryptographic audit ledger (`VERIFIED`).
4. **Portal 4 — AI Rule Builder (`rules`)**: Sigma/eBPF detection engineering, positive/negative test fixtures, MITRE ATT&CK mapping, governed AI rule drafting, multi-SIEM transpilation (`pySigma`), four-eyes approval, release signing, and rollback (`VERIFIED`).
5. **Portal 5 — Executive CISO & Governance (`executive`)**: Executive CISO posture hub, ISO 27001 / SOC 2 / VAPT Assurance Evidence Vault, Agency Self-Service Workspace, Tenant/RBAC Directory, Platform Admin & 5-level AI Kill Switch, Verified Sessions/IAM, Pilot Gate G6, Cyber Range, and Governed Sovereign CLI (`VERIFIED`).

## 2.3 Shared Platform Services Inventory (Verified vs. Proposed)

| Shared Service | Repository Implementation Evidence | Baseline Status |
| :--- | :--- | :--- |
| **Identity & Access Management (IAM)** | Track A: Keycloak OIDC PKCE + `services/api/app/core/oidc.py`, `security.py`, `apps/console/src/lib/oidcSession.ts`; Track B: Firebase Auth + `src/server/authMiddleware.ts`, `identityGovernanceService.ts` | `VERIFIED` (code); `PARTIALLY VERIFIED` (live Keycloak drill pending) |
| **Agency Registry & Tenant Management** | `database/migrations/001`, `003`, `006`, `src/server/registryService.ts`, `src/server/routers/assetRegistryRoutes.ts` | `VERIFIED` |
| **Audit Service (WORM Hash Chain & Merkle)** | `database/migrations/001`, `004`, `014`, `services/api/app/core/merkle.py`, `services/api/app/handlers/audit_and_merkle.py`, `src/server/routers/auditWormChainRoutes.ts` | `VERIFIED` (code); `PARTIALLY VERIFIED` (live MinIO Object Lock pending) |
| **AI Governance Service (Kill Switch & Model Cards)** | `database/migrations/015`, `017`, `src/server/aiKillSwitchService.ts`, `src/server/sovereignAiGateway.ts`, `services/api/app/handlers/ai_governance.py` | `VERIFIED` (code); `PARTIALLY VERIFIED` (live on-prem vLLM/Ollama pending) |
| **Evidence Management (WORM Vault & Assurance)** | `database/migrations/009`, `019`, `src/server/storage/wormObjectStore.ts`, `src/server/forensicStoreService.ts`, `src/server/assuranceService.ts` | `VERIFIED` |
| **Policy Enforcement & Dual-Control Approvals** | `src/server/criticalActionAuthService.ts`, `src/server/portalAuthorizationService.ts`, `services/api/app/approvals/`, `database/migrations/002`, `015`, `018` | `VERIFIED` |
| **Security Monitoring & Ingestion Pipeline** | `services/ingest/` (Go mTLS/JetStream), `agents/linux-endpoint/`, `agents/windows-endpoint/`, `src/server/siemService.ts`, `src/server/socStoreService.ts` | `VERIFIED` (code); `PARTIALLY VERIFIED` (live Go/eBPF/Windows CI & soak pending) |
| **Platform Observability** | `src/server/metricsService.ts`, `services/api/app/handlers/health_and_metrics.py`, `infrastructure/monitoring/` (`servicemonitor-and-alerts.yaml`, `slo-alert-rules.yaml`) | `VERIFIED` |
| **Data Governance & Federated Benchmarking** | `database/migrations/015`, `020`, `src/server/governancePolicyService.ts`, `src/server/federatedBenchmarkService.ts` | `VERIFIED` |
| **Secrets & Key Management** | `infrastructure/secrets/`, `infrastructure/helm/govshield-platform/templates/external-secrets.yaml`, Vault Transit / HSM PKCS#11 (`ADR-018`) | `VERIFIED` (manifests); `UNVERIFIED` (live Vault/HSM binding pending) |
| **Backup & Recovery** | `infrastructure/dr/` (`backup-sovereign-state.sh`, `restore-sovereign-state.sh`), `src/server/operationsService.ts`, `src/server/routers/operationsVaultRoutes.ts` | `VERIFIED` (scripts/API); `UNVERIFIED` (live timed DR drill pending) |
| **Notification Service** | `database/migrations/003` (`notification_records`), `src/server/aiKillSwitchService.ts` (security alerts), `src/server/operationsService.ts` (bulletins) | `PARTIALLY VERIFIED` (SMTP/SMS/PagerDuty sovereign gateway binding `PROPOSED`) |
| **API Gateway (Dedicated Edge Ingress)** | `infrastructure/helm/govshield-platform/templates/ingress.yaml`, `networkpolicies.yaml`, `src/server/rateLimiter.ts`, `services/api/app/core/rate_limit.py` | `PARTIALLY VERIFIED` (Helm ingress + app rate limiting exist; dedicated national WAF/API gateway appliance is `PROPOSED` / `TBC`) |
| **Integration Service (External SIEM/SOAR Bus)** | `src/server/transpilationService.ts` (Splunk/QRadar/Sentinel/Elastic/Wazuh transpiler), `database/migrations/003` (`integrations`) | `PARTIALLY VERIFIED` (transpilation verified; live bi-directional third-party SOAR connectors are `PROPOSED`) |
| **Configuration Management (CMDB / GitOps)** | `infrastructure/helm/`, `infrastructure/terraform/`, `.sops.yaml` | `PARTIALLY VERIFIED` (IaC/Helm verified; enterprise GitOps controller ArgoCD/Flux deployment is `PROPOSED`) |
| **IT Service Management (ITSM / Ticketing)** | Ticket reference fields (`incidentTicketRef`) in break-glass & emergency portal assignments (`VERIFIED`) | `NOT IMPLEMENTED` (external Government ITSM platform integration is `PROPOSED` / `TBC`) |

## 2.4 Authoritative System-of-Record Boundary
GovShield AI operates as a **unified platform with purpose-built portals**, not disconnected dashboards. Enterprise productivity tools, external collaboration tools, and AI assistants **must never** become the authoritative system of record for:
- Security alerts, incidents, or cases (`security_alerts`, `soc_security_incidents`, `security_investigation_cases`).
- Detection rules and release signatures (`detection_rules_registry`, `sigma_transpiled_artifacts`).
- Forensic evidence and chain-of-custody logs (`evidence_vault_records`, `forensic_case_timelines`, `forensic_export_dossiers`).
- Identity bindings, portal assignments, and approvals (`soc.portal_assignments`, `human_approvals`, `soc.critical_action_proposals`).
- Immutable WORM audit trails (`audit_logs`, `ai_inference_audit_events`).
- Government risk acceptance and compliance attestations (`soc.governance_risk_register`, `soc.assurance_*`).

---

# Chapter 3 — National Operating Model

## 3.1 Federated Sovereign Operating Architecture
The GovShield AI National Operating Model combines **centralized sovereign governance** with **federated agency operational autonomy**:

1. **Central National Governance Layer**: Sets national cybersecurity policy, security classification rules, onboarding eligibility, cross-agency information-sharing standards, AI safety guardrails, and risk acceptance thresholds (`PROPOSED`).
2. **National Command & National SOC Coordination Layer**: Maintains cross-agency situational awareness via authorized normalized telemetry and federated risk indicators, coordinates multi-agency national incidents, publishes BGD CIRT advisories, and approves national detection rules (`PROPOSED` institutional governance backed by `VERIFIED` `command` portal and `federatedBenchmarkService.ts`).
3. **Federated Agency Operations Layer**: Each onboarded ministry, directorate, bank, or CII entity operates within a cryptographically and logically isolated PostgreSQL tenant (`tenant_id` + `FORCE ROW LEVEL SECURITY`, `VERIFIED`). Raw agency telemetry and forensic evidence remain under agency custody by default.
4. **Sovereign Government Hosting & Infrastructure Layer**: Owned or contractually controlled by the designated Government Infrastructure and Data Centre Authority (`TBC`), enforcing domestic data residency, physical security, and air-gap/sovereign network segmentation.
5. **GovShield Vendor Technical Delivery Layer**: Provides software engineering, security patching, release packages, L3/L4 technical support, and contracted technical operations **strictly under Government change control, time-bound JIT access, and zero sovereign command authority**.
6. **Independent Assurance Layer**: Accredited VAPT providers, external security auditors, compliance assessors, and DR witnesses operate independently with read-only time-bound grants (`VERIFIED`: `soc.assurance_assessor_grants`).

*(See **Appendix B — Diagram 1 & Diagram 2** for the authoritative National Governance Structure and Operating Model diagrams.)*

---

# Chapter 4 — Governance Structure

| Governance Body / Tier | Mandate (`PROPOSED`) | Formal Authority | Core Responsibilities | Reporting Obligations | Escalation Rights |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **National Cybersecurity Governance Board (NCGB)** *(Proposed Body — `TBC`)* | Apex inter-ministerial strategic oversight body for GovShield AI national deployment | Approves national cybersecurity charter, national risk acceptance, budget priorities, cross-agency data sharing policy, and AI egress policy | Quarterly posture reviews, strategic roadmap approval, dispute resolution above Platform Owner, sanctioning national policies | Reports to Cabinet / designated apex Government authority (`TBC`) | Ultimate administrative escalation point |
| **National Command Authority (NCA)** *(Proposed Role — `TBC`)* | Statutory or Government-designated executive command authority for national cyber crises | Declares/closes National SEV-1 incidents, authorizes cross-agency emergency telemetry inspection, approves emergency containment mandates, authorizes platform/AI global shutdown | Strategic crisis command, inter-agency mobilization, official national incident communications | Reports to NCGB and apex Government leadership (`TBC`) | Direct escalation to NCGB; overrides operational holds during declared national emergencies |
| **Government Platform Owner (GPO)** *(Proposed Role — `TBC`)* | Designated Government institution accountable for GovShield AI lifecycle, contracts, and service delivery | Approves agency onboarding/offboarding, production releases, vendor contract milestones, SLA acceptance, and DR activation | Oversees GovShield Vendor SLA, coordinates Government System Owner & GISO, manages budget & service acceptance | Monthly & quarterly reports to NCGB; operational updates to NCA | Escalates vendor breaches to Procurement/Legal and unresolved risk disputes to NCGB |
| **National SOC (NSOC)** *(Proposed Operational Unit — `TBC`)* | 24×7 national cyber defense coordination, threat hunting, detection engineering, and multi-agency incident coordination | Triages cross-agency alerts, recommends SEV-1/SEV-2 declarations, coordinates national threat intel & detection rule engineering | L1/L2/L3 national monitoring, BGD CIRT advisory correlation, detection rule validation, agency SOC escalation support | Daily SOC briefs, weekly operational reports, immediate SEV-1/SEV-2 alerts to NCA & GPO | Escalates suspected national crises immediately to NCA |
| **Agency Governance (Agency Head / CISO / SOC)** | Agency-level security ownership, data ownership, and tenant operations | Owns agency data, approves agency user access, declares agency-local SEV-3/SEV-4 incidents, approves agency forensic evidence export & agency-level AI kill switch | Operates agency SOC workflows, asset registry, vulnerability remediation, local evidence custody, and quarterly access recertification | Reports agency incidents per threshold policy to NSOC; compliance attestations to GPO/Audit | Escalates multi-agency or SEV-1/SEV-2 threats to NSOC and GPO |
| **GovShield Vendor Service Management** | Contracted software engineering, maintenance, release delivery, and technical support | Technical architecture delivery within approved RFCs/ADRs; zero statutory or sovereign approval authority | Application engineering, CVE remediation, signed release artifacts/SBOM, L3/L4 technical support, contracted infrastructure/DB engineering where scoped | Monthly SLA/KPI packs, vulnerability disclosures, post-mortem RCAs to GPO | Escalates Government infrastructure blockers or scope disputes to GPO & Procurement |
| **Independent Audit & Assurance** | Objective third-party verification of security, compliance, VAPT, and DR | Independent assessment, audit finding issuance, retest verification; zero production write or self-remediation rights | Annual/periodic VAPT, ISO 27001 / SOC 2 readiness audits, RLS/WORM verification, DR restore witnessing | Direct independent reporting to Government Audit Authority & NCGB | Direct unfiltered escalation of critical audit findings to NCGB & GISO |

---

# Chapter 5 — Authority and Decision Rights

The following **Authority & Decision Rights Matrix** establishes unambiguous separation between sovereign Government authority, Agency autonomy, National SOC operations, and Vendor technical execution. Every Accountable assignment below maps 1-to-1 to **Document 1A (RACI)**.

| Decision ID | Governance / Operational Decision | Initiator / Proposer | Accountable Approver (Final Authority) | Mandatory Consulted / Co-Approver | Enforcement Mechanism & Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `AUTH-01` | National Cybersecurity Governance Policy Approval | Government Platform Owner / GISO | **National Cybersecurity Governance Board (NCGB)** | Legal Advisor, National Command Authority, Gov Data Governance Authority | Formal Charter sign-off + `POST /api/v1/governance/policies` (`VERIFIED` in Track B; `PROPOSED` in Track A) |
| `AUTH-02` | Agency Onboarding & Participation Approval | Agency Head / Authorized Representative | **Government Platform Owner (GPO)** | GISO, Government Data Governance Authority, Legal/Procurement | Security readiness check + Tenant record creation (`PARTIALLY VERIFIED`) |
| `AUTH-03` | Tenant Activation in Production | GovShield Vendor / Gov Infra Ops | **Government System Owner** | GPO, Agency Administrator, GISO | Tenant provisioning + RLS verification (`VERIFIED` SQL migrations `001`, `018`, `022`) |
| `AUTH-04` | National Identity & Privileged Role Administration | Government System Owner / Agency Admin | **Government Information Security Officer (GISO)** *(National)* / **Agency CISO** *(Agency)* | Dual-control peer reviewer (`requesterUid !== approverUid`) | `POST /api/v1/admin/roles/grant`, `POST /api/v1/admin/portal-assignments` (`VERIFIED`) |
| `AUTH-05` | Cross-Agency Telemetry / Data Access | National SOC Director / Investigator | **National Command Authority (NCA)** *(Crisis)* or **Gov Data Governance Authority + Agency Data Owner** *(Standing)* | GISO, Legal Advisor | Explicit cross-tenant grant + `GLOBAL_CROSS_TENANT_FANOUT` audit (`PARTIALLY VERIFIED` — policy enforcement workflow `PROPOSED`) |
| `AUTH-06` | National Incident Declaration (SEV-1 / Multi-Agency) | National SOC Director / National Incident Commander | **National Command Authority (NCA)** *(Subject to statutory confirmation — `TBC`)* | National SOC Director, Affected Agency Head(s), GISO | Incident register + official declaration log (`PROPOSED` formal declaration workflow) |
| `AUTH-07` | Agency Incident Declaration (SEV-2 to SEV-4 Local) | Agency SOC Manager / L2 Analyst | **Agency Incident Commander / Agency CISO** | National SOC Manager (for SEV-2 escalation) | `POST /api/v1/siem/incidents` (`VERIFIED` Track B; `PROPOSED` dedicated incident endpoint in Track A) |
| `AUTH-08` | Incident Severity Classification & Re-Classification | SOC Analyst / Incident Commander | **National Incident Commander** *(SEV-1/Multi-Agency)* / **Agency Incident Commander** *(Local)* | National SOC Manager | Alert/incident severity state machine (`VERIFIED`) |
| `AUTH-09` | Forensic Evidence Access (Agency Vault) | Forensic Investigator | **Agency Evidence Custodian & Agency CISO** *(or NCA warrant/mandate in national cases — `TBC`)* | Legal Advisor (for judicial holds) | Tenant RLS + `forensics` portal assignment (`VERIFIED`) |
| `AUTH-10` | Forensic Evidence Export (External / Judicial) | Forensic Investigator | **Agency Head / Legal Authority + Agency Evidence Custodian** *(Four-Eyes)* | GISO, Agency CISO | `POST /api/v1/forensics/cases/:caseId/seal-export` + watermark (`VERIFIED`) |
| `AUTH-11` | Production Detection Rule Approval | Detection Engineering Lead | **Rule Approver (National SOC Manager / GISO Delegate)** *(Independent of Author)* | Detection Engineer (positive/negative fixture evidence) | Four-eyes `DETECTION_RULE_PUBLISH` + `POST /api/v1/detections/rules/:ruleId/approve` (`VERIFIED`) |
| `AUTH-12` | Production Detection Rule Publishing | Detection Engineer / Rule Publisher | **National SOC Manager (National Rules)** / **Agency SOC Manager (Agency Rules)** | Change Management / Rule Approver | Signed release + rollback version (`VERIFIED`) |
| `AUTH-13` | Production Platform Release / Deployment | Vendor Release Manager | **Government System Owner (CAB Chair)** | GISO, Gov Infra Ops, Independent QA/Security | CI/CD gate + Cosign digest verification + CAB approval (`PARTIALLY VERIFIED`) |
| `AUTH-14` | AI Model Onboarding & Production Approval | Vendor AI Engineer / AI Model Admin | **AI Governance Officer & GISO (under GPO)** | National SOC Director, Gov Data Governance Authority | Model card + golden eval dataset (`>=20` adversarial tests) + rollout promote (`VERIFIED`: `POST /api/v1/ai/rollouts/promote`) |
| `AUTH-15` | External AI Egress Enablement / Override | Agency CISO / GPO | **NCGB & Government Data Governance Authority** *(Default-OFF sovereign policy)* | GISO, Legal Advisor | Dual-control `EXTERNAL_AI_EGRESS_SHUTDOWN` / local-first default (`VERIFIED`: `sovereignAiGateway.ts`) |
| `AUTH-16` | Just-in-Time (JIT) Privileged / Vendor Access | Vendor Engineer / Platform Operator | **Government System Owner + GISO** *(Time-bound, ticket-linked)* | Agency Admin (if agency tenant touched) | `TEMPORARY`/`EMERGENCY` portal assignment with TTL + MFA (`VERIFIED`: `018_portal_module_assignments.sql`) |
| `AUTH-17` | Emergency Technical Containment (Host/Network Isolation) | SOC L2/L3 / Incident Commander | **Agency Incident Commander** *(Agency IT)* / **NCA** *(National)*; **OT/SCADA requires physical safety officer dual-approval** | National SOC Manager, Plant/OT Safety Officer | Four-eyes `POST /api/v1/approvals/requests` + hard `403` OT passive interlock (`VERIFIED`) |
| `AUTH-18` | Data Retention & Audit Retention Policy Changes | Gov Data Governance Authority / Agency Data Owner | **Government Data Governance Authority & Legal Advisor** *(Cannot shorten WORM legal-hold windows)* | GISO, Government Audit Authority | Governance policy update + PostgreSQL retention policy (`PARTIALLY VERIFIED`) |
| `AUTH-19` | Disaster Recovery (DR) Activation & Failover | Gov Infra Ops / National SOC Director | **Government Business Continuity & DR Authority + GPO** | NCA, GISO, GovShield Vendor | Formal DR declaration + `restore-sovereign-state.sh` (`VERIFIED` scripts; governance trigger `PROPOSED`) |
| `AUTH-20` | Emergency Platform Shutdown / Global AI Kill Switch | GISO / National SOC Director / Platform Super Admin | **NCA / GPO** *(Standard Dual-Control)*; **Emergency Break-Glass** allowed for immediate global AI shutdown with mandatory independent retrospective review | Independent Security Reviewer (retrospective audit) | `GLOBAL_AI_SHUTDOWN` / `POST /api/v1/ai/kill-switch/global` (`VERIFIED`) |
| `AUTH-21` | Residual Security Risk Acceptance | Risk Manager / GISO / Agency CISO | **NCGB** *(Critical/High National)* / **Agency Head** *(Medium/Low Agency)* | GISO, Government Audit Authority | `POST /api/v1/governance/risks/:riskId/accept` (`VERIFIED` Track B; `PROPOSED` Track A) |

---

# Chapter 6 — National and Agency Incident Command

## 6.1 Standardized Severity Classification (SEV-1 through SEV-4)

| Severity | Classification | Operational Trigger Examples | Declaration Authority (`PROPOSED` — Subject to Statutory Confirmation `TBC`) | Incident Commander | Initial Notification SLA *(Proposed Target)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEV-1** | **National Critical / Systemic Crisis** | Multi-agency intrusion, CII/power/banking/telecom disruption, compromise of GovShield control plane or national IAM, mass sovereign data exfiltration | **National Command Authority (NCA)** | National Incident Commander (Government-designated) | Immediate (`<= 15 min` to NCA, GPO, GISO, affected Agency Heads) |
| **SEV-2** | **High / Major Agency Incident** | Confirmed active adversary in a single ministry/CII network, ransomware containment, privileged credential compromise, potential lateral spillover | **Agency Incident Commander / Agency CISO** *(escalates to National SOC for coordination; NCA may elevate to SEV-1)* | Agency Incident Commander (supported by National Incident Coordinator) | `<= 30 min` to National SOC & Agency Head |
| **SEV-3** | **Medium / Contained Operational Incident** | Isolated workstation malware, unauthorized scanning/policy violation, single-host suspicious behavior with no confirmed spread | **Agency SOC Manager** | Agency SOC Manager / L2 Lead | `<= 4 hours` (logged in daily SOC digest) |
| **SEV-4** | **Low / Informational Event** | False-positive investigation, benign policy alert, minor misconfiguration without active exploitation | **Agency SOC L1/L2 Analyst** | Agency SOC L1/L2 Analyst | Routine daily operational report |

## 6.2 Incident Lifecycle & Command Separation
1. **Detection & Validation**: Automated OCSF SIEM correlation (`siemService.ts`, `correlator`) + L1/L2 analyst validation. AI triage provides bounded hypotheses only (`VERIFIED`).
2. **Severity Classification & Formal Declaration**: Strictly a **Government / Agency human command decision** — never performed autonomously by AI or GovShield Vendor.
3. **Command vs. Technical Lead Separation**:
   - **Incident Commander (Government/Agency)**: Holds operational command, approves containment scope, manages inter-agency coordination and official communications.
   - **Technical Response Lead (National/Agency SOC L3 + Vendor IR Engineer if contracted)**: Executes approved technical investigation, detection updates, and bounded remediation under documented tickets.
4. **Containment Approval & OT/SCADA Interlock**: High-impact IT containment requires dual-control human approval (`POST /api/v1/approvals/requests` → `/decide` → `/execute`, `VERIFIED`). Active OT/ICS/SCADA write commands remain **hard-blocked (`HTTP 403`)** by default (`VERIFIED`: `sectorService.ts`); any industrial action requires out-of-band physical plant/grid safety authorization (`PROPOSED`).
5. **Evidence Preservation**: Forensic acquisition occurs before destructive eradication, writing SHA-256 hashes and chain-of-custody entries to WORM storage (`VERIFIED`).
6. **Closure & Post-Incident Review (PIR)**: Formal closure requires Incident Commander + GISO/Agency CISO verification; SEV-1/SEV-2 incidents require a blameless PIR within 5–10 business days (`PROPOSED`).

*(See **Appendix B — Diagram 4** for the Incident Command & Escalation Flowchart.)*

---

# Chapter 7 — National SOC Operating Model

## 7.1 Tiered Operations (National SOC vs. Agency SOC)

| Operational Tier / Function | National SOC Responsibilities (`PROPOSED`) | Agency SOC Responsibilities (`PROPOSED`) | Vendor Technical Support Boundary |
| :--- | :--- | :--- | :--- |
| **L1 Monitoring & Triage** | 24×7 monitoring of cross-agency normalized alerts, national threat radar, BGD CIRT feeds, and agencies lacking 24×7 local SOCs (under signed SLA) | Monitors agency-scoped SIEM alerts (`soc` portal), validates local asset context, handles SEV-4 and initial SEV-3 triage | Never acts as primary sovereign command; optional L1/L2 surge staffing only under explicit Government contract schedule (`Document 1C §7`) |
| **L2 Deep Investigation** | Cross-agency correlation, multi-tenant campaign tracking, escalation validation for SEV-2/SEV-1 | Deep-dive log analysis, endpoint context verification, local containment proposal creation | Technical troubleshooting of parser/agent telemetry anomalies only |
| **L3 Threat Hunting & Forensics** | Proactive national threat hunting, nation-state TTP tracking, complex malware/forensic support across agencies | Agency forensic investigation, evidence intake, timeline reconstruction (`forensics` portal) | Provides specialized platform/eBPF/pySigma engineering escalation under JIT ticket |
| **Threat Intelligence** | STIX 2.1 curation, TLP classification enforcement, BGD CIRT advisory broadcasting | Consumes national indicators, correlates local IOC hits | Maintains feed ingestion engine stability; no unauthorized external intel egress |
| **Detection Engineering** | Authors, tests (positive/negative fixtures), and submits national Sigma/eBPF rules (`rules` portal) | Authors agency-specific Sigma rules within tenant boundary | Maintains `pysigma_worker` and transpiler targets; never self-approves production rules |
| **Shift Management & Handover** | Structured 8-hour/12-hour shift handover register, open SEV-1/SEV-2 tracker, SLA queue audit (`PROPOSED`) | Agency shift handover log synced with National SOC escalation desk | 24×7 on-call L3/L4 platform engineering escalation for platform outages |

## 7.2 Separation of Government Command Personnel from Vendor Personnel
Even when GovShield Vendor supplies contracted technical SOC support personnel under a transitional co-managed model (`Document 1C §7`), **all statutory command, incident declaration, agency cross-tenant access approval, rule production approval, and forensic custody sign-off must remain with Government-designated personnel**. Contracted vendor SOC personnel must carry distinct IAM attributes (`org_type=vendor`, time-bound assignments, mandatory session logging).

*(See **Appendix B — Diagram 3** for the National and Agency SOC Operating Model diagram.)*

---

# Chapter 8 — Data Ownership and Sovereignty

## 8.1 Legal Ownership & Sovereign Residency
1. **Government & Agency Data Ownership**: All government telemetry, logs, asset inventories, alerts, incidents, forensic artifacts, audit chains, and compliance records generated by or ingested from Bangladesh Government agencies remain the **exclusive property of the Government of Bangladesh and the originating Agency** (`PROPOSED` contractual & charter mandate). GovShield Vendor acquires **zero ownership, commercial reuse rights, or AI model-training rights** over Government or Agency data.
2. **Data Controller vs. Data Processor Roles (`PROPOSED` — Subject to Bangladesh Legal Review)**:
   - **Originating Agency**: Data Owner & primary Data Controller for agency-resident telemetry, assets, cases, and evidence.
   - **Government Data Governance Authority / GPO**: Sovereign Policy Controller for national cross-agency metadata and platform governance records.
   - **Government Infrastructure & Data Centre Authority**: Physical & Infrastructure Data Custodian.
   - **GovShield Vendor**: Strictly a **Data Processor** (only when performing authorized maintenance/support under written instruction and Data Processing Agreement — `TBC`).
3. **Domestic Data Residency**: All primary databases, WORM forensic buckets, Redis revocation stores, encrypted backups, DR replicas, and local AI inference nodes must reside strictly within sovereign Bangladesh Government-approved data centres (`VERIFIED` in `values-airgapped.yaml`, `values-south-asia.yaml`, `values-multidc.yaml`; live DC residency is `TBC`).

## 8.2 Data Classification Tiers (Proposed Sovereign Baseline)
*(Consistent with `src/server/governancePolicyService.ts` and `database/migrations/015`; official Bangladesh Government classification labels remain `TBC` pending Cabinet/Security clearance alignment.)*

| Tier | Proposed Classification | Examples | Storage & Encryption | Cross-Agency Sharing | External AI Egress |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **C1** | **Public (Zone Z1)** | Corporate website, allowlisted public docs, public BGD CIRT advisories | Standard TLS 1.3 + integrity hashing | Open | N/A |
| **C2** | **Internal Government** | Non-sensitive agency metadata, anonymized federated benchmark cohorts (`soc.federated_published_cohorts`, DP-protected) | AES-256 at rest, TLS 1.3 in transit | Policy-governed across authorized agencies | Prohibited by default |
| **C3** | **Confidential / Agency Restricted** | Raw agency SIEM logs, endpoint telemetry, vulnerability findings, asset inventories, incident tickets | Tenant-isolated PostgreSQL RLS + AES-256 + mTLS | **Agency-resident by default**; National SOC sees normalized metadata only under approved Information Sharing Policy | **Strictly Prohibited** |
| **C4** | **Strictly Confidential / Evidentiary & Sovereign Secret** | Forensic WORM evidence, chain-of-custody dossiers, cryptographic signing keys, national SEV-1 crisis intelligence, PII/NID records | WORM Object Lock + Vault Transit/HSM signing + dual-control access | Explicit NCA / Legal / Agency Data Owner warrant or four-eyes approval | **Absolute Prohibition** |

## 8.3 Retention, Legal Hold, Export, Portability & Disposal
- **Retention**: Defined per data class by Government Data Governance Authority & Legal Advisor (`TBC`; TimescaleDB retention policies scaffolded in `database/migrations/012`).
- **Legal Hold**: Any forensic case or audit record placed under legal hold suspends automated retention purging until formally lifted by Agency Legal + Agency Evidence Custodian (`PROPOSED` automated hold lock; manual WORM immutability `VERIFIED`).
- **Export & Watermarking**: Every authorized export generates a SHA-256 manifest, cryptographic operator watermark (`POST /api/v1/exports/watermark`, `VERIFIED`), and WORM audit entry.
- **Data Portability & Secure Deletion**: Upon agency offboarding or contract exit, full data export occurs in open standard formats (JSON/OCSF/STIX/CSV/SHA-256 manifests), followed by cryptographic erasure (key destruction + verified sanitization certificate) once legal retention expires (`PROPOSED`).

*(See **Appendix B — Diagram 7** for the Agency Data Sovereignty and Information Sharing Architecture diagram.)*

---

# Chapter 9 — AI Governance

## 9.1 Sovereign AI Principles & Hard Boundaries
GovShield AI treats Artificial Intelligence strictly as a **human-supervised decision-support engine**. Based on verified source architecture (`src/server/sovereignAiGateway.ts`, `src/server/aiKillSwitchService.ts`, `services/api/app/handlers/ai_governance.py`, `database/migrations/015`, `017`):

### Absolute Prohibitions on Autonomous AI Action
AI components **MUST NEVER** independently:
1. Declare, escalate, or close a National or Agency security incident.
2. Override Government, Agency, or Incident Commander authority.
3. Grant, escalate, or approve privileged IAM roles or portal assignments.
4. Publish or activate production Sigma/eBPF detection rules (`DETECTION_RULE_PUBLISH` requires four-eyes human approval, `VERIFIED`).
5. Delete, alter, or unseal forensic evidence or chain-of-custody records (WORM-blocked, `VERIFIED`).
6. Execute destructive SOAR containment, host isolation, or OT/SCADA actions without authorized human dual-control approval (`VERIFIED`).
7. Issue binding legal or forensic conclusions (all AI outputs must separate **Verified Facts**, **Evidence-Supported Conclusions**, **Model Hypotheses**, **Recommendations**, and **Uncertainty**).
8. Export restricted agency data to external or non-sovereign AI providers (`EXTERNAL_AI_EGRESS` defaults to **OFF**; on-premises `ollama`/`vllm` is default, `VERIFIED`).

## 9.2 AI Lifecycle, Model Cards, Redaction & 5-Level Kill Switch

| Governance Control | Implemented Baseline (`VERIFIED` / `PROPOSED`) | Accountable Owner |
| :--- | :--- | :--- |
| **Model Inventory & Model Cards** | `model_cards` table (`migration 017`), `GET /api/v1/ai/model-cards` (`VERIFIED`) | AI Governance Officer |
| **Pre-Deployment Evaluation** | Adversarial golden dataset (`services/api/eval/golden_dataset_v1.json`, 20 cases incl. SSRF, PII, Bengali & NFKC prompt injection — `VERIFIED`); live vLLM/Ollama benchmark `PENDING` | AI Governance Officer & GISO |
| **Controlled Rollout & Rollback** | `model_rollouts` (`migration 017`), `POST /api/v1/ai/rollouts/promote` & `/rollback` (`VERIFIED`) | GPO & AI Governance Officer |
| **PII & Secret Redaction** | Pre-inference Bangladesh NID/phone/credential/secret redaction + NFKC/Base64/Bengali prompt-injection guard (`VERIFIED`: `sovereignAiGateway.ts`) | Vendor Security Eng (builds) / GISO (verifies) |
| **5-Level AI Emergency Kill Switch** | `GLOBAL`, `EXTERNAL_EGRESS`, `MODEL`, `FEATURE`, `AGENCY` scopes with Redis multi-replica sync, in-flight job abort, deterministic Sigma fallback, and dual-control global reactivation (`VERIFIED`: `aiKillSwitchService.ts`, `migration 015`) | NCA/GPO (`GLOBAL`, `EXTERNAL_EGRESS`), AI Governance Officer (`MODEL`/`FEATURE`), Agency CISO (`AGENCY`) |
| **Tamper-Evident AI Audit Trail** | `ai_inference_audit_events` (`migration 017`), `soc.ai_kill_switch_audit` (`migration 015`), `GET /api/v1/ai/audit/chain` (`VERIFIED`) | Government Audit Authority (reviews) |
| **AI Incident Response** | Hallucination, prompt-injection bypass, or unintended egress triggers immediate Level 1–5 Kill Switch activation + SEV-2/SEV-1 incident protocol (`PROPOSED` SOP backed by `docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md`) | GISO & National SOC Director |

---

# Chapter 10 — Identity and Privileged Access Governance

## 10.1 Sovereign Identity & Authentication Posture
- **Track A Production IAM (`VERIFIED` code, live Keycloak PKCE smoke `PENDING`)**: Sovereign Keycloak OIDC (`infrastructure/keycloak/govshield-realm.json`, realm `govshield`), Authorization Code + PKCE S256, confidential BFF client (`govshield-console`), refresh token rotation (`revokeRefreshToken=true`, `refreshTokenMaxReuse=0`), `verifyEmail=true`, `implicitFlowEnabled=false`, OIDC Back-Channel Logout (`POST /api/v1/auth/backchannel-logout`), and distributed Redis token revocation (`GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION`).
- **Track B Preview IAM (`VERIFIED`)**: Firebase Auth ID token verification (`authMiddleware.ts`) with strict issuer/audience/clock-skew checks, anonymous session denial, and Redis-backed distributed revocation.
- **MFA & Step-Up Authentication**: Mandatory MFA for all privileged roles (`platform_superadmin`, `tenant_admin`, `soc_lead`, `auditor_readonly` in Track A; admin/security operations in Track B via `POST /api/v1/auth/step-up/verify`, `VERIFIED`).
- **Service Accounts & Workload Identity**: Endpoint agents authenticate via X.509 mTLS certificates (`agent_ingestor` role, `VERIFIED`); Kubernetes workloads run with dedicated non-root ServiceAccounts, dropped Linux capabilities, and read-only root filesystems (`VERIFIED`: Helm templates).

## 10.2 Privileged Access, Vendor JIT & Break-Glass Controls
1. **Default-Deny Portal Assignment**: Unassigned or newly authenticated accounts receive **zero portal access** (`assignmentSource: 'NONE'`) until explicitly assigned by an authorized administrator (`VERIFIED`: `portalAccess.ts`, `migration 018`).
2. **Just-in-Time (JIT) Time-Bound Access**: `TEMPORARY` and `EMERGENCY` assignments enforce strict TTL bounds (`15` to `43,200` minutes in code; Government policy recommends `<= 240` minutes for emergency access) with automatic expiration and audit events (`VERIFIED`).
3. **Time-Limited Vendor Access**: GovShield Vendor engineers receive **zero standing privileged access** in Government production environments. All vendor production access requires an approved Government Change/Incident Ticket, GISO/System Owner approval, MFA step-up, bastion/session recording (`PROPOSED` bastion deployment), and automatic expiration upon ticket closure.
4. **Break-Glass Emergency Access**: Allowed strictly for catastrophic availability or immediate `GLOBAL_AI_SHUTDOWN` containment. Enforces mandatory `incidentTicketRef`, non-self-assignment separation of duties (`clean_sub != granted_by_sub`), immediate security alerting, and **mandatory independent retrospective review within 24 hours** (`VERIFIED`: `identityGovernanceService.ts`, `criticalActionAuthService.ts`).
5. **Periodic Access Recertification**: Quarterly recertification for privileged/national/vendor roles; semi-annual recertification for standard agency analysts (`PROPOSED` governance cadence; automated workflow `PROPOSED`).

*(See **Appendix B — Diagram 5 & Diagram 6** for Identity, Authorization, and RBAC+ABAC Enforcement diagrams.)*

---

# Chapter 11 — Shared Responsibility and Operational Boundaries

Operational boundaries across the six stakeholder classes are summarized below and detailed contractually in **Document 1C**:

| Control Plane / Domain | Government (GPO/GISO/NCA) | Onboarded Agency | National SOC | GovShield Vendor | Hosting Provider / Gov DC | Independent Assessor |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **National Policy & Statutory Command** | **Owns & Approves** | Consulted / Complies | Executes coordination | Not responsible | Not responsible | Verifies compliance |
| **Physical DC, Power, Cooling, Core Network** | Approves & Funds | Not responsible | Informed | Not responsible | **Owns & Operates** | Audits physical controls |
| **Kubernetes, DB Infrastructure & Backups** | Approves & Monitors | Not responsible | Informed | Supports / Operates *(if contracted — `TBC`)* | **Operates** *(or shared split in `Doc 1C`)* | Witnesses DR drills |
| **GovShield Software, Patches, SBOM & Signing** | Approves CAB release | Informed | Consulted | **Owns IP & Performs** | Hosts runtime | Audits code & VAPT |
| **Tenant / Agency Data & Forensic Custody** | Sets national policy | **Owns & Controls** | Authorized normalized view only | Data Processor only (JIT) | Physical custodian | Read-only time-bound review |
| **SOC Triage, Hunting & Incident Response** | Commands SEV-1 (NCA) | Operates Agency SOC | **Operates National SOC** | L3/L4 platform support (or contracted surge) | Infra network containment support | Reviews incident records |
| **VAPT, ISO/SOC 2 Audit & Assurance** | Commissions & Accepts Risk | Remediates agency gaps | Remediates SOC gaps | Remediates software CVEs | Remediates infra CVEs | **Performs Independent Assessment** |

*(See **Appendix B — Diagram 8** for the Government–Vendor Shared Responsibility boundary diagram.)*

---

# Chapter 12 — Service Management

GovShield AI adopts ITIL v4-aligned sovereign service management (`PROPOSED` institutional process; partial technical hooks `VERIFIED`):

1. **Service Ownership**: Government Platform Owner is accountable for end-to-end national service delivery; Vendor Service Delivery Manager is responsible for contracted vendor deliverables.
2. **Change Management**:
   - *Standard Changes*: Pre-approved low-risk operational tasks (e.g., feed syncs) logged automatically.
   - *Normal Changes*: Require RFC/ADR, full CI/CD pass (`npm run verify:all`, migration SHA-256 check, Cosign digest verification), and Government Change Advisory Board (CAB) approval.
   - *Emergency Changes*: Authorized by GPO/GISO/NCA during SEV-1/SEV-2 with mandatory 48-hour post-implementation CAB review.
3. **Incident & Problem Management**: Platform availability/software incidents are tracked separately from cybersecurity incidents, with formal Root Cause Analysis (RCA) required within 5 business days for P1/P2 platform outages (`PROPOSED`).
4. **Release & Configuration Management**: Strict Track A export isolation (`export-track-a-release.sh`, `VERIFIED`), immutable container SHA-256 digests (`verify-production-release.sh`, `VERIFIED`), SBOM (`Syft`) + Trivy vulnerability gates + Cosign signatures (`harbor-build-sign-push.sh`, `VERIFIED`).
5. **Vulnerability, Capacity & Availability Management**: Continuous CVE scanning across OS, containers, Go, Python, and Node dependencies; capacity thresholds monitored via Prometheus/ServiceMonitor (`infrastructure/monitoring/`, `VERIFIED`) against Government-approved k6 soak baselines (`infrastructure/benchmarks/k6-sovereign-slo.js`).

---

# Chapter 13 — Audit and Assurance

1. **Independence Rule**: Independent VAPT Providers, Security Auditors, and Compliance Assessors **must be organizationally and contractually independent** of both GovShield Vendor engineering and Government operations teams. Assessors **never** remediate findings they audit.
2. **Honesty & Non-Fabrication Principle**: Documentation, readiness checklists, and internal test runs **do not constitute ISO/IEC 27001, SOC 2 Type II, or independent VAPT certification**. Formal compliance claims require signed certificates or attestation reports from accredited third-party assessors archived in the Assurance Evidence Vault (`database/migrations/019`, `src/server/assuranceService.ts`, `VERIFIED`).
3. **Assurance Evidence Vault Controls (`VERIFIED`)**:
   - Observation windows (`soc.assurance_observation_windows`), controls (`soc.assurance_controls`), peer-reviewed evidence (`soc.assurance_evidence_items`), VAPT finding lifecycle (`soc.assurance_vapt_findings`, requiring linked approved evidence before `VERIFIED_CLOSED`), and time-bound read-only external assessor grants (`soc.assurance_assessor_grants`).
4. **Finding Closure & Risk Acceptance**: Every Critical/High VAPT or audit finding requires verified remediation + independent retest before closure. Any temporary exception requires formal time-bound risk acceptance signed by NCGB (National) or Agency Head (Agency) with compensating controls.

---

# Chapter 14 — Agency Lifecycle

1. **Onboarding Request & Verification**: Agency Head submits formal participation request; GPO verifies institutional eligibility and designated Agency CISO/Data Owner.
2. **Pre-Onboarding Security Assessment**: GISO reviews agency network boundary, endpoint readiness, logging schema compliance, and data-sharing tier.
3. **Tenant Provisioning & IAM Integration**: Government System Owner approves tenant creation; isolated PostgreSQL tenant UUID + RLS policy + Keycloak tenant claim + initial Agency Admin MFA onboarding are provisioned.
4. **Connector Integration & Validation**: Passive endpoint/SIEM collectors enroll via mTLS (`agent_ingestor`); negative cross-tenant isolation test verified prior to go-live.
5. **Operator Training & Operational Acceptance**: Agency SOC/Forensic/CISO staff complete role training; Agency Head + GPO sign Operational Acceptance Certificate.
6. **Periodic Review**: Semi-annual compliance & access posture review; annual agency data-sharing review.
7. **Suspension**: GPO or NCA may suspend a compromised or non-compliant agency tenant immediately (revoking active tokens via Redis revocation + suspending ingestion) while preserving WORM audit/forensic records.
8. **Offboarding, Export & Secure Decommissioning**: Approved offboarding triggers full verified data export (SHA-256 manifest + watermark), credential/mTLS certificate revocation, legal-hold retention archive, tenant deactivation, cryptographic erasure post-retention, and final Audit Closure Certificate.

*(See **Appendix B — Diagram 10** for the Agency Onboarding and Offboarding Lifecycle diagram.)*

---

# Chapter 15 — Governance Reporting

| Report Type | Cadence | Producer (Responsible) | Primary Audience | Authoritative Data Source |
| :--- | :--- | :--- | :--- | :--- |
| **Daily National SOC Situational Brief** | Daily (08:00 BST) | National SOC Manager | NCA, GPO, National SOC Director | SIEM alerts, active incidents, BGD CIRT advisories |
| **Weekly Operational & Threat Digest** | Weekly | National SOC & Vendor SDM | GPO, GISO, Agency CISOs | Alert triage KPIs, rule promotions, platform availability |
| **Monthly Service, SLA & FinOps Report** | Monthly | Vendor SDM & Gov System Owner | GPO, Procurement, NCGB Secretariat | Prometheus SLOs, ticket SLAs, `GET /api/v1/ai/finops/summary` |
| **Quarterly National Governance & Risk Review** | Quarterly | GPO, GISO, Risk Manager | NCGB, NCA, Agency Heads | `soc.governance_risk_register`, Assurance Vault, access reviews |
| **Annual Independent Security & VAPT Report** | Annually (or major release) | Independent VAPT / Auditor | NCGB, Government Audit Authority, GISO | External VAPT findings (`soc.assurance_vapt_findings`), ISO readiness |
| **Major Incident & PIR Reports (SEV-1/SEV-2)** | Within 24h (interim) / 10d (final) | Incident Commander | NCA, GPO, Affected Agency Head, Audit | Incident timelines, forensic dossiers, WORM audit chain |
| **DR Exercise & Backup Restoration Report** | Semi-annual (DR) / Monthly (restore) | Gov BC/DR Authority & Witness | NCGB, GPO, Government Audit Authority | `verify_audit_worm_chain()`, timed RPO/RTO logs |

---

# Chapter 16 — Dispute Resolution and Escalation

| Dispute Category | Level 1 (Operational — 5 Business Days) | Level 2 (Executive — 10 Business Days) | Level 3 (Governance / Contractual — 20 Business Days) | Interim Sovereign Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Operational / Technical Scope** | Gov System Owner & Vendor SDM | GPO & Vendor Executive Sponsor | NCGB / Contract Steering Committee | Platform stability & security controls remain active; no unilateral service suspension |
| **Security & Authorization Boundary** | GISO & Vendor Security Engineer | GPO, GISO & Vendor CISO/Architect | NCA / NCGB (binding sovereign decision) | **Fail-closed default prevails** during dispute |
| **Data Ownership / Cross-Agency Access** | Agency Data Owner & Gov Data Gov Authority | Agency Head & GPO | NCGB + Government Legal Counsel | Raw agency data remains isolated until resolved |
| **SLA / Service Credit / Commercial** | GPO & Vendor SDM | Government Procurement & Vendor Executive | Formal contractual arbitration under Bangladesh law (`TBC`) | Evidence drawn strictly from immutable monitoring & audit logs |
| **Incident Command Responsibility** | National SOC Director & Agency CISO | National Incident Commander & Agency Head | **National Command Authority (NCA)** | NCA decision is immediately binding during active SEV-1 crisis |

---

# Chapter 17 — Intellectual Property and Government Rights

*(Proposed principles subject to Bangladesh Government legal counsel and Public Procurement Rules review — `TBC`.)*

1. **GovShield Vendor Background IP**: Pre-existing GovShield AI core platform source code, proprietary algorithms, and commercial tooling remain the intellectual property of GovShield Vendor, licensed to the Government under agreed sovereign deployment terms (`TBC`: perpetual / enterprise / national license scope).
2. **Government & Agency Data**: **100% owned exclusively by the Government of Bangladesh and originating Agencies**, including all telemetry, alerts, incidents, forensic evidence, custom agency Sigma rules, risk registers, and audit chains.
3. **Government-Funded Custom Developments & Integrations**: Ownership or irrevocable sovereign license for Government-funded modules, localized workflows, and national connectors must be explicitly specified in the procurement contract (`TBC`).
4. **Configuration, IaC & Deployment Artifacts**: Government retains unrestricted right to possess, inspect, audit, and maintain all Helm values, Terraform configurations, Keycloak realm configs, operational runbooks, and agency detection rules.
5. **Source-Code Inspection & Escrow**: Given national cybersecurity sovereignty requirements, the contract should provide for Government security source-code review rights and a **tri-party Sovereign Source-Code Escrow Agreement** triggered by vendor insolvency, abandonment, or material breach (`PROPOSED` / `TBC`).
6. **Data Portability & Exit Transition**: Mandatory 90-to-180-day transition assistance period (`TBC`) with complete non-proprietary export of all Government data, schemas, and audit logs.

---

# Chapter 18 — Governance Registers

The following 16 authoritative registers must be maintained continuously:

| # | Register Name | Primary Owner | Platform Backing Status | Review Cadence |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Role Register** | GISO | `VERIFIED` (`roles` table, `rbacTaxonomyAdapter.ts`, `Document 1B`) | Quarterly |
| 2 | **Agency Register** | Government Platform Owner | `VERIFIED` (`tenants`, `organizations`, `asset_registry_organizations`) | Monthly |
| 3 | **Asset Register** | Agency Administrator / CISO | `VERIFIED` (`assets`, `asset_registry_domains`, `asset_registry_sources`) | Continuous / Monthly |
| 4 | **System Register** | Government System Owner | `PARTIALLY VERIFIED` (Helm/service inventory; national CMDB `PROPOSED`) | Quarterly |
| 5 | **Data Register** | Gov Data Governance Authority | `PARTIALLY VERIFIED` (`governancePolicyService.ts` classification; full data catalog `PROPOSED`) | Semi-annual |
| 6 | **Permission Register** | GISO | `VERIFIED` (`permissions`, `role_permissions`, `Document 1B`) | Quarterly |
| 7 | **Privileged Access Register** | GISO & Gov System Owner | `VERIFIED` (`soc.portal_assignments`, `BreakGlassGrantRecord`) | Monthly / Quarterly |
| 8 | **Incident Register** | National SOC / Agency SOC | `VERIFIED` (`incidents`, `soc_security_incidents`, `security_investigation_cases`) | Continuous |
| 9 | **Risk Register** | Risk Manager / GISO | `VERIFIED` (`soc.governance_risk_register`) | Quarterly |
| 10 | **Change Register** | Government System Owner (CAB) | `PARTIALLY VERIFIED` (CI/CD & approval logs; ITSM CAB ledger `PROPOSED`) | Weekly / Monthly |
| 11 | **AI Model Register** | AI Governance Officer | `VERIFIED` (`model_registry`, `model_cards`, `model_rollouts`) | Per release / Quarterly |
| 12 | **Vendor Access Register** | Government System Owner & GISO | `PARTIALLY VERIFIED` (supported via `TEMPORARY` portal assignments; vendor tag filter `PROPOSED`) | Monthly |
| 13 | **Evidence Register** | Agency Evidence Custodian | `VERIFIED` (`evidence_vault_records`, `soc.assurance_evidence_items`) | Continuous |
| 14 | **SLA Register** | GPO & Vendor SDM | `PROPOSED` (metrics in Prometheus; formal contractual SLA ledger `TBC`) | Monthly |
| 15 | **DR Test Register** | Gov BC/DR Authority | `PARTIALLY VERIFIED` (`operationsVaultRoutes.ts` drill logs; enterprise DR witness ledger `PROPOSED`) | Semi-annual |
| 16 | **Audit Finding Register** | Government Audit Authority | `VERIFIED` (`soc.assurance_vapt_findings`, `soc.assurance_controls`) | Monthly / Quarterly |

---

# Chapter 19 — Approval and Sign-Off

> **LEGAL NOTICE:** This draft Governance Charter (`GOVSHIELD-GOV-01`, Version `1.0`) is **PROPOSED** for institutional, legal, security, and procurement review. It is **not legally binding** and conveys no statutory authority or contractual obligation until formally approved by authorized representatives of the Government of Bangladesh and incorporated into executed procurement/service agreements.

| Signatory Role | Institutional Designation (`TBC`) | Full Name | Signature | Date | Decision (`Approved` / `Approved with Conditions` / `Rejected`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Government Authority (NCGB Chair)** | `TBC` | ________________________ | _______________ | ____-__-__ | [ ] |
| **Government Platform Owner** | `TBC` | ________________________ | _______________ | ____-__-__ | [ ] |
| **National Command Authority Representative** | `TBC` | ________________________ | _______________ | ____-__-__ | [ ] |
| **National SOC Representative** | `TBC` | ________________________ | _______________ | ____-__-__ | [ ] |
| **Agency Representative (Lead Pilot Agency)** | `TBC` | ________________________ | _______________ | ____-__-__ | [ ] |
| **GovShield Vendor Representative** | Executive Sponsor | ________________________ | _______________ | ____-__-__ | [ ] |
| **Independent Security Reviewer** | Accredited Assessor (`TBC`) | ________________________ | _______________ | ____-__-__ | [ ] |
| **Legal & Procurement Reviewer** | Gov Legal / Procurement (`TBC`) | ________________________ | _______________ | ____-__-__ | [ ] |

---

# Appendix A — Actor Catalogue & Organizational Mandates

All 50 institutional/operational actors across 5 stakeholder tiers (10 Government, 12 Agency, 10 National SOC, 13 Vendor, 5 Independent) are standardized identically across Documents 1, 1A, 1B, and 1C. All Government institutional titles are marked **`PROPOSED` / `TBC`** pending official Bangladesh Government designation.

## A.1 Government Actors (10 Actors — `PROPOSED` / `TBC`)

| # | Actor Name | Purpose & Mandate | Organizational & Approval Authority | Technical Responsibilities & Data Access | Prohibited Activities | Reporting Line & Escalation | Qualifications & SoD |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| G-01 | **National Cybersecurity Governance Board (NCGB)** | Strategic oversight & national cyber policy | Approves Charter, national policies, AI egress policy, Critical/High national risk acceptance | Aggregated executive KPIs, risk & audit reports only (no raw agency telemetry) | Direct operational SIEM/DB/evidence manipulation | Reports to Apex Govt Authority (`TBC`) | Senior inter-ministerial leaders; separated from day-to-day SOC ops |
| G-02 | **National Command Authority (NCA)** | Sovereign national cyber crisis command | Declares/closes SEV-1, authorizes emergency cross-agency access & containment mandates | Command Portal (`command`), normalized national threat posture, SEV-1 crisis dossiers | Unaudited evidence deletion; unilateral commercial contract changes | Reports to NCGB / Apex Govt | Senior designated Government cyber commander; separated from Vendor ops |
| G-03 | **Government Platform Owner (GPO)** | Accountable owner for GovShield platform & vendor delivery | Approves agency onboarding/offboarding, SLA acceptance, vendor deliverables, DR activation | Executive & Command governance dashboards, SLA/FinOps summaries | Accessing agency raw forensic payloads without warrant/consent | Reports to NCGB; escalates disputes to Procurement/NCGB | Senior Govt IT/Program Executive; separated from Vendor financial interest |
| G-04 | **Government System Owner (GSO)** | Operational custodian of platform configuration & releases | Chairs CAB, approves production releases, tenant activation, JIT vendor access | Platform SRE/configuration metadata, release manifests, change logs | Self-approving own emergency changes; altering WORM audit logs | Reports to GPO; escalates security conflicts to GISO | Enterprise Systems Architect; separated from GISO security sign-off |
| G-05 | **Government Information Security Officer (GISO)** | Sovereign security assurance, IAM & AI safety oversight | Co-approves privileged roles, AI model onboarding, JIT access, security exceptions | Security posture, audit chains, VAPT findings, IAM governance logs | Self-granting superadmin roles; suppressing audit findings | Reports to GPO & dotted-line to NCGB | Senior CISO/CISSP/ISO 27001 Lead; independent of system ops |
| G-06 | **Government Data Governance Authority** | National data sovereignty, classification & retention authority | Approves data classification, retention schedules, cross-agency sharing rules, AI egress | Data classification schemas, federated DP budgets, consent ledgers | Viewing raw agency case files outside statutory mandate | Reports to NCGB | Data Protection/Governance Specialist; independent of Vendor |
| G-07 | **Government Procurement & Contract Management** | Public procurement, vendor contract & SLA enforcement | Approves contract awards, amendments, invoice sign-off, service credits, exit enforcement | Commercial contracts, SLA reports, license records, deliverables | Operational platform access or tenant data access | Reports to GPO / Finance Ministry (`TBC`) | Certified Public Procurement Officer; strict conflict-of-interest barrier |
| G-08 | **Government Infrastructure & Data Centre Operations** | Sovereign hosting, physical security, compute/network/storage | Operates DC facilities, bare-metal/VMs, firewalls, sovereign network, DR site readiness | Infrastructure telemetry, cluster health, encrypted backup volumes (no plaintext keys without dual control) | Decrypting tenant payloads; modifying application RBAC | Reports to GPO / DC Authority (`TBC`) | Tier-III/IV DC & K8s Infrastructure Engineers; separated from app admins |
| G-09 | **Government Audit & Compliance Authority** | Independent internal/state audit oversight | Issues formal audit findings, verifies compliance attestations & WORM chain integrity | Read-only access to WORM audit logs, Assurance Vault, compliance reports | Any write/delete/remediation operations in production | Reports directly to NCGB / Statutory Audit (`TBC`) | Accredited Government Auditors; strict operational independence |
| G-10 | **Government Business Continuity & DR Authority** | Sovereign continuity planning & DR activation | Co-approves DR activation/failback, schedules & verifies semi-annual DR drills | DR runbooks, backup integrity reports, RPO/RTO measurements | Unapproved production failovers outside emergency protocol | Reports to GPO & NCGB | BCM/ISO 22301 Specialist; independent witness coordination |

## A.2 Agency Actors (12 Actors — `PROPOSED` institutional mapping; core roles `VERIFIED`)

| # | Actor Name | Purpose & Authority | Technical Responsibilities & Data Access | Prohibited Activities | Reporting & SoD |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A-01 | **Agency Head / Authorized Representative** | Sovereign authority within agency; approves onboarding, agency risk acceptance, external evidence export | Executive summary reports for own agency only | Cross-agency access; direct technical DB/SOC manipulation | Reports to Ministry/Board; separated from technical admin |
| A-02 | **Agency Security Officer** | Agency security policy enforcement & compliance liaison | Agency compliance controls, asset classification, security assessments | Self-approving privileged IAM grants | Reports to Agency Head / CISO |
| A-03 | **Agency CISO (or Equivalent)** | Accountable agency security leader; approves agency AI kill switch, SEV-2 escalation, user roles | Executive CISO portal (`executive`), agency risk & compliance posture | Cross-tenant access; altering WORM audit logs | Reports to Agency Head; coordinates with GISO & NSOC |
| A-04 | **Agency Administrator** | Manages agency tenant settings, user onboarding, asset registry | Agency workspace, asset registry, non-superadmin tenant bindings | Accessing other agencies; granting `platform_superadmin` | Reports to Agency CISO; cannot approve own role elevation |
| A-05 | **Agency SOC Manager** | Leads agency SOC operations; approves agency detection rules & SEV-3/SEV-4 closures | Agency `soc`, `rules`, `forensics` operational oversight | Approving own authored rules or SOAR playbooks | Reports to Agency CISO; escalates SEV-2 to NSOC |
| A-06 | **Agency SOC Analyst L1** | First-line alert monitoring & initial triage for agency | Read agency alerts/events, update triage status (`soc` portal) | Deleting logs, executing SOAR containment, exporting forensic vaults | Reports to Agency SOC Manager |
| A-07 | **Agency SOC Analyst L2** | Deep alert investigation, incident correlation, containment proposal drafting | Agency SIEM, threat intel, case drafting, SOAR dry-run | Self-approving 4-eyes SOAR execution or rule publish | Reports to Agency SOC Manager |
| A-08 | **Agency Incident Commander** | Commands local SEV-2/SEV-3 agency incidents; approves local IT containment | Agency incident command & response approval workflows | Unilateral national SEV-1 declaration; active OT write without safety sign-off | Reports to Agency Head & coordinates with NCA/NSOC |
| A-09 | **Agency Forensic Investigator** | Acquires & analyzes agency forensic evidence, builds timelines & AI-assisted drafts | Agency `forensics` portal, WORM intake, case timelines | Deleting/modifying WORM evidence; exporting without Custodian + Legal approval | Reports to Agency CISO; separated from Evidence Custodian sign-off |
| A-10 | **Agency Evidence Custodian** | Safeguards chain of custody, verifies SHA-256 hashes, co-approves evidence export & legal hold | Custody ledger, hash verification, export sealing | Conducting primary investigation on own custody-approved exports (SoD) | Reports to Agency Legal / CISO |
| A-11 | **Agency Auditor** | Read-only compliance & audit verification for own agency | Read-only agency WORM audit logs, compliance reports | Any write, triage, or configuration action | Reports to Agency Head / Internal Audit |
| A-12 | **Agency Data Owner** | Business owner of agency datasets; sets agency classification & sharing consent | Data classification metadata, federated benchmark consent (`migration 020`) | Direct infrastructure/admin access | Reports to Agency Head |

## A.3 National SOC Actors (10 Actors — `PROPOSED`)

| # | Actor Name | Purpose & Mandate | Technical Scope & Authority | Prohibited Activities | Reporting & SoD |
| :--- | :--- | :--- | :--- | :--- | :--- |
| N-01 | **National SOC Director** | Leads National SOC operations; recommends SEV-1 declarations & national AI/SOC posture | National SOC oversight, `command` (operational view), cross-agency coordination | Unilateral statutory crisis declaration without NCA; modifying WORM logs | Reports to NCA & GPO |
| N-02 | **National SOC Manager** | Manages 24×7 shifts, escalations, rule approval queue & SLA quality | Manages NSOC shifts, co-approves national detection rules & SOAR escalations | Self-approving own rules/playbooks | Reports to National SOC Director |
| N-03 | **National SOC L1 Analyst** | 24×7 national alert monitoring & initial cross-agency triage | Authorized normalized national alert queue (`soc` portal) | Accessing unauthorized raw agency evidence; executing containment | Reports to National SOC Manager |
| N-04 | **National SOC L2 Analyst** | Multi-agency threat investigation & agency escalation support | Normalized cross-agency events, threat intel correlation, escalation drafting | Unapproved cross-agency raw data export | Reports to National SOC Manager |
| N-05 | **National SOC L3 Analyst** | Advanced threat hunting, malware/eBPF triage, complex incident investigation | Deep hunting, forensic consultation (under agency/NCA authorization) | Unauthorized production infra modifications | Reports to National SOC Director |
| N-06 | **National Threat Intelligence Analyst** | Curates STIX 2.1 feeds, TLP sharing, BGD CIRT advisories | Threat Intel hub, IOC watchlists, national advisory drafting | Publishing unverified classified intelligence externally | Reports to National SOC Manager |
| N-07 | **National Incident Coordinator** | Coordinates multi-agency response communications & action tracking | Incident coordination boards, agency bulletins (`operations/bulletins`) | Executing technical containment unilaterally | Reports to National Incident Commander |
| N-08 | **National Incident Commander** | Leads operational execution of declared SEV-1 / multi-agency incidents | Directs multi-agency technical response under NCA mandate | Commercial decisions; bypassing forensic preservation | Reports directly to NCA |
| N-09 | **Detection Engineering Lead** | Leads national Sigma/eBPF/multi-SIEM rule engineering & testing lab | `rules` portal, test fixtures, transpilation drafting | Self-approving own rules into production (4-eyes SoD) | Reports to National SOC Director |
| N-10 | **National SOC Platform Operator** | Operates SOC connectors, dashboards, pipeline health & feed syncs | Connector health, pipeline monitoring (non-security-admin) | Modifying IAM policies, approving releases, accessing raw evidence | Reports to National SOC Manager |

## A.4 GovShield Vendor Actors (13 Actors — `PROPOSED` Contractual Roles)

| # | Actor Name | Contracted Technical Role | Authorized Access Boundary | Prohibited Activities | Reporting & Escalation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| V-01 | **Vendor Executive Sponsor** | Accountable vendor executive for contract & strategic escalation | Executive SLA/governance summaries only (zero production access) | Any Government data or operational access | Escalation partner to GPO & Procurement |
| V-02 | **Vendor Service Delivery Manager (SDM)** | Day-to-day SLA, reporting, change coordination & service desk oversight | Non-sensitive SLA/ticketing metrics (zero tenant payload access) | Sovereign approvals or production admin access | Reports to Vendor Exec; counterparts GPO |
| V-03 | **Vendor Technical Account Manager (TAM)** | Technical onboarding liaison, architecture guidance & agency enablement | Non-production/staging & approved architecture docs | Production data access without JIT | Reports to Vendor SDM |
| V-04 | **Vendor Platform Architect** | Maintains platform architecture, ADRs, API contracts & upgrade compatibility | Design repositories, staging environments | Unapproved production architectural changes | Reports to Vendor CTO/SDM; consults GSO |
| V-05 | **Vendor DevSecOps Engineer** | Builds signed container images, Helm charts, CI/CD security gates & SBOMs | Build pipelines, staging; production deploy ONLY via approved CAB/JIT | Unapproved prod push; holding standalone prod root keys | Reports to Vendor Release Mgr; audited by GISO |
| V-06 | **Vendor Application Engineer** | Develops bug fixes, feature releases, and security patches (Python/Go/TS) | Source code repo & dev/test environments only (zero prod access) | Direct production access or raw Govt log access | Reports to Vendor Eng Lead |
| V-07 | **Vendor Infrastructure Engineer** | Supports K8s/Helm/NATS/MinIO engineering & DR scripts (when contracted) | JIT time-bound maintenance access under Government ticket only | Standing prod access; exporting tenant data | Reports to Vendor SDM; overseen by Gov Infra Ops |
| V-08 | **Vendor Database Engineer** | Develops additive SQL migrations, TimescaleDB tuning & RLS maintenance | Dev/staging; prod schema migration ONLY via approved CAB + DBA witness | Modifying historical migrations `001`–`022`; bypassing `NOBYPASSRLS` | Reports to Vendor Eng Lead; overseen by GSO |
| V-09 | **Vendor Security Engineer** | Vulnerability triage, threat modeling, AI safety evaluation & patch validation | Security scan outputs, staging, CVE advisories | Auditing/signing off own fixes as "independent" | Reports to Vendor CISO; liaises with GISO |
| V-10 | **Vendor SOC Support Engineer** | Optional contracted L2/L3 technical SOC support or agent troubleshooting | Scoped JIT or explicitly contracted SOC role (`org_type=vendor`) | Declaring incidents, approving rules, or accessing unauthorized agencies | Reports to Vendor SDM; operationally directed by NSOC Mgr |
| V-11 | **Vendor Incident Response Engineer** | Emergency L3/L4 platform/agent surge support during SEV-1/SEV-2 | Emergency JIT ticket-linked access approved by GSO + GISO | Acting without Incident Commander authorization | Directed by National Incident Commander during SEV-1 |
| V-12 | **Vendor Support Desk** | L1/L2 software ticket intake, triage & SLA routing | Support ticketing portal only (zero prod tenant data) | Accessing production systems or credentials | Reports to Vendor SDM |
| V-13 | **Vendor Release Manager** | Packages Track A releases, SHA-256 manifests, SBOMs & rollback bundles | Release pipelines & CAB submission packages | Self-approving production deployment (Government CAB approves) | Reports to Vendor SDM; submits to GSO |

## A.5 Independent Actors (5 Actors — `PROPOSED` Independent Assurance Roles)

| # | Actor Name | Independent Mandate | Access & Scope | Prohibited Activities | Reporting Line |
| :--- | :--- | :--- | :--- | :--- | :--- |
| I-01 | **Independent VAPT Provider** | Accredited third-party vulnerability assessment & penetration testing | Scoped test environment / authorized prod window + time-bound read-only Assurance grant | Undisclosed testing; remediating own findings | Reports directly to GISO & Government Audit Authority |
| I-02 | **Independent Security Auditor** | Accredited security controls & ISO/IEC 27001 / SOC 2 Type II audit | Time-bound read-only Assurance Vault & WORM chain verification (`soc.assurance_assessor_grants`) | Any write/modify/admin privileges | Reports directly to NCGB & Government Audit Authority |
| I-03 | **Independent Compliance Assessor** | Evaluates alignment with national cybersecurity policies & sector rules | Read-only compliance attestations & control evidence | Operational system changes | Reports to GPO & Government Audit Authority |
| I-04 | **Independent DR Test Witness** | Observes and independently certifies timed backup restore & DR failover drills | Read-only observation of DR execution, RPO/RTO timestamps & `verify_audit_worm_chain()` | Executing DR scripts or altering logs | Reports directly to Gov BC/DR Authority & NCGB |
| I-05 | **Legal & Regulatory Advisor** | Advises on statutory authority, data protection, judicial forensics & procurement law | Policy drafts, contracts, judicial hold & evidence custody procedures | Technical production system access | Reports to NCGB, GPO & Agency Heads |

---

# Appendix B — Architecture Diagrams (Diagrams 1–10)

All 10 required governance, operational, security, and lifecycle diagrams are aligned verbatim with Documents 1, 1A, 1B, and 1C.

## Diagram 1 — National Governance Structure

```mermaid
flowchart TB
    APEX["Apex Government Authority (TBC)"]
    NCGB["National Cybersecurity Governance Board (NCGB) - Proposed"]
    LEGAL["Legal & Regulatory Advisor (Independent)"]
    AUDIT["Government Audit & Compliance Authority"]
    IND["Independent VAPT / Security / Compliance Assessors"]

    NCA["National Command Authority (NCA) - Crisis Command"]
    GPO["Government Platform Owner (GPO) - Service & Contract Owner"]
    GDGA["Gov Data Governance Authority"]
    PROC["Gov Procurement & Contract Management"]

    GSO["Government System Owner (CAB Chair)"]
    GISO["Government Information Security Officer (GISO)"]
    GDC["Gov Infrastructure & Data Centre Ops"]
    GBCDR["Gov Business Continuity & DR Authority"]

    NSOC["National SOC (Director / L1-L3 / Intel / Detection Eng)"]
    AGENCIES["Onboarded Government Agencies & CII Operators (Isolated Tenants)"]
    VENDOR["GovShield Vendor (Contracted Software, Patching & L3/L4 Support - Zero Command Authority)"]

    APEX --> NCGB
    NCGB --> NCA
    NCGB --> GPO
    NCGB --> GDGA
    AUDIT -. "Independent Audit" .-> NCGB
    IND -. "Independent VAPT / ISO Assurance" .-> AUDIT
    LEGAL -. "Statutory & Contract Review" .-> NCGB

    GPO --> GSO
    GPO --> GISO
    GPO --> GDC
    GPO --> GBCDR
    GPO <--> PROC

    NCA --> NSOC
    NSOC <-->|"Governed Info Sharing & Escalation"| AGENCIES
    GPO -->|"Contract / SLA / CAB Control"| VENDOR
    GISO -. "Security, IAM & AI Kill-Switch Oversight" .-> NSOC
    GISO -. "JIT Vendor Access & Release Security Gate" .-> VENDOR
```

## Diagram 2 — Government–Agency–National SOC–Vendor Operating Model

```mermaid
flowchart LR
    subgraph GOV["Sovereign Government Authority Layer"]
        NCGB["NCGB & NCA\nPolicy + SEV-1 Command"]
        GPO["GPO + GSO + GISO\nOnboarding + CAB + IAM"]
    end

    subgraph NSOC_LAYER["National SOC Coordination Layer"]
        CMD["Portal 1: Command Portal\n10 National Domains"]
        NSOC["National SOC\nL1/L2/L3 + Intel + Rules"]
    end

    subgraph AGENCY_LAYER["Federated Agency Layer (RLS-Isolated Tenants)"]
        AG1["Ministry / Agency A\nSOC + Forensics + CISO"]
        AG2["CII / Banking Entity B\nPassive OT + SOC + CISO"]
    end

    subgraph SOV_INFRA["Sovereign Government Data Centre"]
        K8S["Track A Production Stack\nFastAPI + Go Ingest + Next.js BFF\nPG16/TimescaleDB RLS + MinIO WORM\nKeycloak OIDC + Vault/HSM + Local vLLM"]
    end

    subgraph VENDOR_LAYER["GovShield Vendor Boundary (No Standing Prod Access)"]
        VENG["Software Eng, Signed Releases, SBOM,\nCVE Patches & Ticketed JIT Support"]
    end

    subgraph ASSURANCE["Independent Assurance"]
        VAPT["VAPT / External Auditors\nTime-Bound Read-Only Grants"]
    end

    GOV --> NSOC_LAYER
    GOV -->|"CAB + JIT Approval"| VENDOR_LAYER
    NSOC_LAYER <-->|"Normalized Telemetry & Advisories"| AGENCY_LAYER
    NSOC_LAYER --> SOV_INFRA
    AGENCY_LAYER -->|"Tenant-Isolated TLS/mTLS"| SOV_INFRA
    VENDOR_LAYER -. "Signed Artifacts & Ticketed JIT Only" .-> SOV_INFRA
    ASSURANCE -. "Read-Only Evidence Vault" .-> SOV_INFRA
```

## Diagram 3 — National and Agency SOC Operating Model

```mermaid
flowchart TB
    SENSORS["Endpoint Agents (Linux eBPF / Windows Sysmon) & Agency SIEM Connectors (mTLS)"]
    INGEST["Go Ingest Gateway -> NATS JetStream -> OCSF Normalizer & Correlator"]

    subgraph AG_SOC["Agency SOC (Tenant-Scoped)"]
        AL1["Agency L1 Analyst\nInitial Triage (SEV-4/3)"]
        AL2["Agency L2 Analyst\nInvestigation & SOAR Dry-Run"]
        AMGR["Agency SOC Manager\nLocal Escalation & Rule Review"]
        AFOR["Agency Forensic Investigator &\nEvidence Custodian (WORM)"]
    end

    subgraph NAT_SOC["National SOC (Cross-Agency Authorized View)"]
        NL1["National L1\n24x7 National Queue"]
        NL2["National L2\nCross-Agency Correlation"]
        NL3["National L3 & Threat Intel\nHunting & BGD CIRT"]
        DET["Detection Engineering Lead\nSigma/eBPF Lab & 4-Eyes Publish"]
        NMGR["National SOC Manager & Director"]
    end

    AI["Sovereign Local AI Assist (vLLM/Ollama)\nBounded Hypotheses Only - 5-Level Kill Switch"]
    CMD["National Command Authority (SEV-1 Declaration)"]

    SENSORS --> INGEST
    INGEST -->|"Raw Agency Tenant RLS"| AL1
    INGEST -->|"Policy-Filtered Normalized Metadata"| NL1
    AL1 --> AL2 --> AMGR
    AL2 --> AFOR
    AMGR -->|"SEV-2 Escalation"| NL2
    NL1 --> NL2 --> NL3 --> NMGR
    DET -->|"4-Eyes Approved Rules"| INGEST
    AI -. "Human-Reviewed Drafts Only" .-> AL2
    AI -. "Human-Reviewed Drafts Only" .-> NL2
    AI -. "Human-Reviewed Drafts Only" .-> DET
    NMGR -->|"Recommends SEV-1"| CMD
```

## Diagram 4 — Incident Command and Escalation

```mermaid
flowchart TD
    DET["Alert / Threat Detected (SIEM / Agent / CIRT)"] --> VAL{"L1/L2 Human\nValidation?"}
    VAL -->|False Positive| CLOSE4["Close as SEV-4\nAudit Logged"]
    VAL -->|Confirmed Threat| SEV{"Severity\nClassification"}

    SEV -->|SEV-3 / SEV-4 Local| AG_IC["Agency SOC Manager /\nAgency Incident Commander"]
    SEV -->|SEV-2 Major Agency| AG_CISO["Agency Incident Commander +\nNotify National SOC <= 30m"]
    SEV -->|SEV-1 Multi-Agency / CII / Control Plane| NCA_DEC["National Command Authority\nFormal SEV-1 Declaration <= 15m"]

    AG_CISO -->|"Spillover / National Impact"| NCA_DEC
    NCA_DEC --> NIC["National Incident Commander\n(Government-Designated)"]

    AG_IC --> PRES["Forensic Evidence Preservation\n(WORM SHA-256 Intake)"]
    NIC --> PRES

    PRES --> CONT{"Containment\nAction Type?"}
    CONT -->|Standard IT| FOUR["Four-Eyes Approval\n(/api/v1/approvals/requests)"]
    CONT -->|OT / SCADA / ICS| OTBLOCK["HARD 403 INTERLOCK\nPhysical Plant Safety Sign-Off Required"]

    FOUR --> EXEC["Technical Response Lead Executes\n(SOC L3 / Ticketed Vendor IR)"]
    OTBLOCK -->|"Out-of-Band Safety Auth"| EXEC
    EXEC --> REC["Eradication, Recovery &\nIntegrity Verification"]
    REC --> PIR["Formal Closure & Post-Incident Review\n(5-10 Business Days)"]
```

## Diagram 5 — Identity and Authorization Architecture

```mermaid
flowchart LR
    USER["Government / Agency / Vendor / Auditor User"]
    BFF["Track A Console BFF (Next.js)\nConfidential Client + PKCE S256 + HttpOnly Session"]
    KC["Sovereign Keycloak OIDC (Realm: govshield)\nMFA / WebAuthn / TOTP + Refresh Rotation"]
    REDIS["Redis Distributed Revocation &\nSession State (Fail-Closed)"]
    API["Track A FastAPI Control Plane\nJWT JWKS Verify + RBAC/ABAC + Portal Registry"]
    PG["PostgreSQL 16 + TimescaleDB\nFORCE RLS (app.current_tenant_id, NOBYPASSRLS)"]
    WORM["MinIO WORM Object Lock &\nSHA-256 Hash-Chained Audit Ledger"]

    USER -->|"HTTPS TLS 1.3"| BFF
    BFF <-->|"OIDC Auth Code + PKCE + Backchannel Logout"| KC
    BFF -->|"Bearer JWT + CSRF Verified"| API
    API <-->|"Revocation & Idempotency Check"| REDIS
    API -->|"SET LOCAL app.current_tenant_id"| PG
    API -->|"Immutable Audit Event"| WORM
```

## Diagram 6 — RBAC + ABAC Permission Enforcement Pipeline

```mermaid
flowchart TD
    REQ["Incoming API Request"] --> L1["1. Edge TLS / Rate Limit / CSRF Origin Check"]
    L1 --> L2["2. Cryptographic JWT/OIDC Signature, Iss, Aud, Exp Verification"]
    L2 --> L3["3. Distributed Redis Session/Token Revocation Check (Fail-Closed)"]
    L3 --> L4["4. MFA & Step-Up Assurance Verification (Privileged / Critical Actions)"]
    L4 --> L5["5. RBAC Role Capability Check (ROLE_PERMISSIONS / Taxonomy Adapter)"]
    L5 --> L6["6. Default-Deny Portal & Module Assignment Check (ACTIVE & Unexpired TTL)"]
    L6 --> L7["7. ABAC Context Check (Tenant Match, Agency Scope, Classification, OT Passive Lock)"]
    L7 --> L8{"8. Dual-Control / 4-Eyes\nRequired?"}
    L8 -->|Yes| DUAL["Verify Independent Approver (requester != approver),\nPayload SHA-256 Binding & Anti-Replay Token"]
    L8 -->|No| L9
    DUAL --> L9["9. PostgreSQL FORCE RLS + WITH CHECK (NOBYPASSRLS Runtime Role)"]
    L9 --> L10["10. Append-Only WORM Audit Entry (SHA-256 Hash Chain)"]
    L10 --> ALLOW["HTTP 200/201 Authorized Response"]

    L1 & L2 & L3 & L4 & L5 & L6 & L7 & DUAL -->|Any Failure| DENY["HTTP 401/403/503 Fail-Closed RFC 9457\n+ PORTAL_ACCESS_DENIED Audit Event"]
```

## Diagram 7 — Agency Data Sovereignty and Information Sharing

```mermaid
flowchart TB
    subgraph AG_A["Agency A Tenant Boundary (UUID-A)"]
        RAW_A["C3/C4 Raw Telemetry, Assets,\nCases & WORM Forensic Evidence"]
        CONSENT_A["Agency Data Owner Consent &\nClassification Policy"]
    end

    subgraph AG_B["Agency B Tenant Boundary (UUID-B)"]
        RAW_B["C3/C4 Raw Telemetry, Assets,\nCases & WORM Forensic Evidence"]
    end

    subgraph RLS["PostgreSQL FORCE RLS + MinIO Prefix Isolation"]
        ISO["Zero Cross-Tenant Reads/Writes\n(Enforced by NOBYPASSRLS)"]
    end

    subgraph NAT_SHARE["Governed National Sharing Layer"]
        NORM["Policy-Filtered Normalized\nAlert & Incident Metadata"]
        FED["Federated Benchmark Cohorts\n(Differential Privacy Budget Ledger - Mig 020)"]
        WARRANT["Emergency NCA / Legal\nCross-Agency Access Grant (Time-Bound + Audited)"]
    end

    EXT["External / Commercial AI & Non-Sovereign Cloud"]

    RAW_A --> ISO
    RAW_B --> ISO
    CONSENT_A -->|"Approved Sharing Policy"| NORM
    CONSENT_A -->|"Explicit Opt-In"| FED
    RAW_A -. "Only via Formal NCA/Legal Warrant" .-> WARRANT
    RAW_A -.-x|"HARD BLOCKED (EXTERNAL_AI_EGRESS=OFF)"| EXT
```

## Diagram 8 — Government–Vendor Shared Responsibility

```mermaid
flowchart TB
    subgraph L1["Layer 1: Sovereign Governance & Crisis Command (100% Government)"]
        S1["National Policy · Statutory Command · Agency Onboarding · Risk Acceptance · Data Ownership"]
    end
    subgraph L2["Layer 2: Security Operations & Assurance (Government / Agency / Independent)"]
        S2["National & Agency SOC Command · Incident Declaration · Rule/SOAR Approval · Independent VAPT/Audit"]
    end
    subgraph L3["Layer 3: Platform Operations & Change Control (Shared — Gov Approves / Vendor Supports)"]
        S3["CAB Release Approval (Gov) · Signed Track A Builds & Patches (Vendor) · Ticketed JIT Maintenance (Vendor)"]
    end
    subgraph L4["Layer 4: Application Engineering & Supply Chain (Vendor Performs / Gov Verifies)"]
        S4["Core Code · CVE Patching · SBOM & Cosign Signing · Additive SQL Migrations · L3/L4 Bug Fixes"]
    end
    subgraph L5["Layer 5: Sovereign Hosting, DC & Physical Security (Gov DC / Hosting Provider)"]
        S5["Tier-III/IV DC · Physical Access · Hardware · Core Sovereign Network · Power/Cooling · Off-Site DR Vault"]
    end

    L1 --> L2 --> L3 --> L4 --> L5
```

## Diagram 9 — Backup and Disaster Recovery Architecture

```mermaid
flowchart LR
    subgraph PRIMARY["Primary Sovereign Data Centre"]
        PG1["PostgreSQL 16 + TimescaleDB"]
        MIN1["MinIO WORM Evidence & Audit Buckets"]
        KC1["Keycloak Realm & Vault/HSM Keys"]
    end

    subgraph BACKUP["Encrypted Immutable Backup Pipeline"]
        BKP["backup-sovereign-state.sh\nAES-256 Encrypted + SHA-256 Manifest"]
        WORM_BKP["Off-Site Immutable Backup Vault\n(Air-Gapped / Object Lock)"]
    end

    subgraph DR_SITE["Secondary Sovereign DR Site"]
        DR_DEC["Formal DR Activation Approval\n(Gov BC/DR Authority + GPO)"]
        RESTORE["restore-sovereign-state.sh\nIsolated Restore + Schema Verify"]
        VERIFY["verify_audit_worm_chain()\n+ Witness Sign-Off (RPO/RTO Recorded)"]
    end

    PG1 & MIN1 & KC1 --> BKP --> WORM_BKP
    WORM_BKP --> DR_DEC --> RESTORE --> VERIFY
```

## Diagram 10 — Agency Onboarding and Offboarding Lifecycle

```mermaid
flowchart LR
    subgraph ONBOARD["Agency Onboarding"]
        O1["1. Application\n(Agency Head)"] --> O2["2. Security & Eligibility\nAssessment (GISO/GPO)"]
        O2 --> O3["3. GPO Approval &\nTenant Provisioning (GSO)"]
        O3 --> O4["4. IAM MFA + mTLS\nCollector Integration"]
        O4 --> O5["5. RLS Isolation Test &\nOperator Training"]
        O5 --> O6["6. Operational Acceptance\n& Production Activation"]
    end

    subgraph ACTIVE["Steady-State Operations"]
        ST["Continuous Monitoring · Quarterly Access Review · Annual Audit"]
    end

    subgraph OFFBOARD["Suspension & Offboarding"]
        F1["7. Formal Suspension /\nOffboarding Approval (GPO/NCA)"] --> F2["8. Token & mTLS\nCredential Revocation"]
        F2 --> F3["9. Verified Data Export\n(SHA-256 Manifest + Watermark)"]
        F3 --> F4["10. Legal-Hold Archive &\nWORM Retention Lock"]
        F4 --> F5["11. Post-Retention Cryptographic\nErasure & Audit Closure"]
    end

    O6 --> ST --> F1
```

---

# Appendix C — Bangladesh Government Governance & Legal Review Context

> **LEGAL DISCLAIMER:** This section identifies governance domains requiring formal review by Bangladesh Government legal counsel and procurement authorities. **No statutory text, section number, or legal obligation is fabricated or asserted as legal advice.** All legal mappings require verification against current gazetted Bangladesh statutes and official Government circulars before adoption (`TBC`).

| Governance Area | Institutional / Regulatory Consideration for Bangladesh Deployment | Applicability & Operational Implication | Required Legal / Policy Review (`TBC`) |
| :--- | :--- | :--- | :--- |
| **National Cybersecurity Coordination & CII Protection** | Alignment with Bangladesh's national cybersecurity statute(s) in force, Critical Information Infrastructure (CII) designation rules, and BGD e-GOV CIRT / National Cyber Security Agency mandates | Determines statutory authority for National Command Authority (NCA), mandatory SEV-1/SEV-2 incident reporting timelines, and CII passive-monitoring mandates | Verify current operative Cyber Security Act / Ordinance, CII Gazette notifications, and institutional charter (`TBC`) |
| **Government Data Residency & Data Protection** | Sovereign domestic hosting requirements, personal data protection rules (e.g., NID, citizen PII redaction in AI gateway), and official secrecy / classification policies | Enforces domestic Bangladesh Data Centre hosting (`values-south-asia.yaml` / `values-airgapped.yaml`), default-OFF external AI egress, and agency tenant RLS | Legal review against current Bangladesh Data Protection legislation/policy & Official Secrets framework (`TBC`) |
| **Digital Forensics & Judicial Admissibility** | Admissibility of electronic evidence in Bangladesh courts, chain-of-custody authentication, and authorized forensic examiner qualifications | Requires immutable WORM evidence storage, SHA-256 hash verification, dual-control dossier sealing, and named Government Evidence Custodians | Review against Bangladesh Evidence Act (as amended for digital/electronic evidence) (`TBC`) |
| **Public-Sector Technology Procurement & Hosting** | Public Procurement Act (PPA) / Public Procurement Rules (PPR), Government Data Centre hosting directives (e.g., National Data Centre / Tier-IV facilities), and source-code escrow | Governs Document 1C SLA remedies, liability caps, IP licensing, escrow triggers, subcontractor approval, and exit transition obligations | Mandatory review by Government Procurement & Ministry of Law / Legal Counsel (`TBC`) |
| **Sector-Specific Cybersecurity Directives** | Financial/banking ICT security guidelines (e.g., central bank ICT directives), telecom/energy/port sector security directives | Governs sector compliance profiles (`sectorService.ts`), passive-only OT/SCADA interlocks, and PQC readiness reporting | Sector regulator verification during each sector agency's onboarding (`TBC`) |
| **International Standards Alignment (Non-Certified Baseline)** | Technical controls align in design with ISO/IEC 27001:2022, NIST SP 800-53 / Zero Trust (SP 800-207), SOC 2 Type II, and WCAG 2.2 AA | Provides structured audit evidence framework via Assurance Vault (`migration 019`) — **zero certification claimed until accredited third-party audit passes** | Commission accredited ISO/IEC 27001 certification body & independent VAPT firm prior to national launch |

---

# Appendix D — Glossary, Assumptions & Open Issues Register

## D.1 Common Terminology Register (Shared Across Documents 1, 1A, 1B, 1C)
- **Track A**: Canonical Sovereign Production Stack (`services/api/`, `services/ingest/`, `services/pysigma_worker/`, `agents/`, `apps/console/`, `apps/corporate-web/`, `database/`, `infrastructure/`).
- **Track B**: Integrated Preview & Operational Workbench (`server.ts`, `src/`, `firestore.rules`).
- **Four-Eyes / Dual Control**: Security invariant requiring two distinct authenticated human actors (`requesterUid !== approverUid`) with step-up MFA and cryptographic payload binding before executing a high-impact operation.
- **WORM**: Write-Once-Read-Many immutable storage and SHA-256 hash-chained audit logging prohibiting updates or deletions even by `platform_superadmin`.
- **JIT Access**: Just-in-Time time-bound privileged access bound to an approved ticket with automatic TTL expiration.
- **RLS / `NOBYPASSRLS`**: PostgreSQL Row-Level Security enforced with `FORCE ROW LEVEL SECURITY` and non-superuser runtime roles so database queries fail closed across tenant boundaries.

## D.2 Key Assumptions Register
1. `ASM-01`: Government will designate a single institutional Government Platform Owner (GPO) and National Command Authority (NCA) prior to national rollout (`TBC`).
2. `ASM-02`: Track A (Keycloak + FastAPI + Go Ingest + Next.js BFF + PG 16/TimescaleDB + MinIO WORM) is the sole sovereign production runtime (`VERIFIED`: `ADR-008`, `ADR-018`).
3. `ASM-03`: Dedicated sovereign Bangladesh Data Centre primary and DR facilities will be provisioned by Government Infrastructure Operations (`TBC`).
4. `ASM-04`: External AI provider egress remains disabled by default; on-premises vLLM/Ollama GPU infrastructure will be sized and funded per BIA (`TBC`).

## D.3 Open Issues Register (Unresolved Government Decisions — `TBC`)
1. `OPEN-01`: Formal designation of Government institutional bodies for NCGB, NCA, GPO, GSO, GISO, and Data Governance Authority.
2. `OPEN-02`: Statutory legal confirmation of SEV-1 National Incident Declaration authority and cross-agency telemetry inspection mandate.
3. `OPEN-03`: Selection of National SOC staffing model (Government-Led vs. Transitional Vendor-Supported vs. Jointly Operated — see `Document 1C §7`).
4. `OPEN-04`: Approval of Business Impact Analysis (BIA) to finalize binding RTO, RPO, and uptime/patching SLA targets.
5. `OPEN-05`: Approval of Phase 4 controlled code changes required to bridge verified Track A 6-role RBAC to the expanded 41-role national governance catalogue (see `00_PHASE0_READONLY_AUDIT_AND_QA_REPORT.md`).
6. `OPEN-06`: Legal determination on Commercial Edition separation, IP licensing, source-code escrow agent, liability caps, and service credit schedules.
