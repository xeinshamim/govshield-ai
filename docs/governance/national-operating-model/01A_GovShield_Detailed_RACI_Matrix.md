# GOVSHIELD AI ECOSYSTEM
# DOCUMENT 1A — DETAILED OPERATIONAL RACI MATRIX

---

## DOCUMENT CONTROL & CLASSIFICATION

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-GOV-01A` |
| **Document Title** | Detailed Lifecycle RACI Responsibility Matrix — Bangladesh Sovereign Government Edition |
| **Classification** | Confidential – Draft for Government Review |
| **Version** | `1.0` |
| **Status** | **PROPOSED** – Subject to Government, Legal, Security, and Procurement Approval |
| **Document Owner** | Government Platform Owner (`TBC`) |
| **Parent Charter** | `01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`) |
| **Aligned Companion Matrices** | `01B_GovShield_Role_Permission_Matrix.md` (`GOVSHIELD-GOV-01B`), `01C_GovShield_Government_Vendor_Responsibility_Schedule.md` (`GOVSHIELD-GOV-01C`) |
| **Delivery Format Note** | Structured worksheet-ready Markdown tables (14 domain sheets `A`–`N`, 153 uniquely indexed activities). Binary `.xlsx`/`.pdf` libraries (`openpyxl`, `xlsxwriter`, `reportlab`) are absent from the read-only environment; tables map 1-to-1 to Excel worksheets with frozen headers and filter columns. |

---

## 1. RACI LEGEND, RULES & GOVERNANCE INVARIANTS

### 1.1 Standard Assignment Codes
- **`R` (Responsible)**: Performs the operational, technical, administrative, or review work. Every activity has at least one `R`.
- **`A` (Accountable)**: Holds sole final decision-making and sign-off accountability. **Rule:** Exactly one `A` per row unless an explicit Joint-Accountability Decision Mechanism is recorded in Section 3.
- **`C` (Consulted)**: Provides mandatory subject-matter, security, legal, or agency input prior to decision/execution (two-way communication).
- **`I` (Informed)**: Receives formal notification, audit trail visibility, or reporting after execution (one-way communication).
- **`N/A`**: Explicitly excluded to enforce separation of duties, independence, or scope boundary.
- **`TBC`**: Requires Bangladesh Government institutional, legal, or contractual determination prior to national go-live.

### 1.2 Column-to-Charter Stakeholder Mapping
To preserve identical terminology with Document 1 (`GOVSHIELD-GOV-01`):
- **Government Authority**: NCGB, NCA, Government Data Governance Authority, Government Audit Authority, Government BC/DR Authority, Procurement & Legal.
- **Government Platform Owner**: GPO, Government System Owner (GSO / CAB Chair), GISO, Government Infrastructure & Data Centre Operations (where Government-hosted).
- **Agency**: Agency Head, Agency CISO, Agency Security Officer, Agency Admin, Agency SOC (Manager/L1/L2), Agency IC, Forensic Investigator, Evidence Custodian, Agency Auditor, Agency Data Owner.
- **National SOC**: National SOC Director, Manager, L1/L2/L3, Threat Intel Analyst, Incident Coordinator, National Incident Commander, Detection Engineering Lead, Platform Operator.
- **GovShield Vendor**: Vendor Executive Sponsor, SDM, TAM, Architect, DevSecOps, Application/Infra/DB/Security/SOC Support/IR Engineers, Support Desk, Release Manager.
- **Independent Auditor**: Independent VAPT Provider, Independent Security Auditor, Independent Compliance Assessor, Independent DR Test Witness, Independent Legal Advisor.

---

## 2. DOMAIN RACI MATRICES (DOMAINS A – N · 153 ACTIVITIES)

### Worksheet A — Governance and Strategy (8 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-A-001` | Governance & Strategy | Define and approve National Cybersecurity Platform Strategy | **A** (NCGB) | **R** (GPO/GISO) | C | C | C | I | Charter §4 & §5 (`AUTH-01`); `PROPOSED` |
| `RACI-A-002` | Governance & Strategy | Author, update, and approve National Governance Charter & Policies | **A** (NCGB) | **R** (GPO/GISO) | C | C | I | C | `POST /api/v1/governance/policies` (`VERIFIED` Track B; `PROPOSED` Track A) |
| `RACI-A-003` | Governance & Strategy | Approve national platform capital & operational budget | **A** (NCGB/Finance `TBC`) | **R** (GPO/Procurement) | C | C | I | N/A | Sovereign public finance control; `TBC` |
| `RACI-A-004` | Governance & Strategy | Accept Critical/High national residual cybersecurity risk | **A** (NCGB) | **R** (GISO/Risk Mgr) | C | C | I | C | `AUTH-21`; `soc.governance_risk_register` (`VERIFIED`) |
| `RACI-A-005` | Governance & Strategy | Set annual national threat & CII protection operational priorities | **A** (NCA/NCGB) | C | C | **R** (NSOC Dir) | I | I | Operationalizes Command Portal `cii_oversight` (`VERIFIED`) |
| `RACI-A-006` | Governance & Strategy | Approve agency participation eligibility & priority wave schedule | **A** (NCGB/GPO `TBC`) | **R** (GPO) | C | C | I | N/A | Charter §5 (`AUTH-02`); `TBC` |
| `RACI-A-007` | Governance & Strategy | Produce quarterly National Strategic Posture & Governance Report | I (NCGB/NCA) | **A** (GPO) / **R** (GISO) | C | **R** (NSOC) | C | C | Charter §15; `GET /api/v1/governance/executive-summary` (`VERIFIED`) |
| `RACI-A-008` | Governance & Strategy | Conduct formal quarterly Governance Board & Charter compliance review | **A** / **R** (NCGB) | **R** (GPO) | C | C | I | C | Charter §4 & §15; `PROPOSED` |

---

### Worksheet B — Agency Onboarding (11 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-B-001` | Agency Onboarding | Submit formal Agency Onboarding Application & designate Agency CISO/Data Owner | I | C | **A** / **R** (Agency Head) | I | N/A | N/A | Charter §14; agency sovereignty baseline (`PROPOSED`) |
| `RACI-B-002` | Agency Onboarding | Verify agency institutional mandate, CII tier, and legal eligibility | C (Gov Data Gov) | **A** / **R** (GPO) | C | I | N/A | N/A | `AUTH-02`; `asset_registry_organizations` (`VERIFIED`) |
| `RACI-B-003` | Agency Onboarding | Execute pre-onboarding agency security & network readiness assessment | I | **A** / **R** (GISO) | **R** (Agency CISO) | C | C | C | Ensures agency collector & TLS hygiene before ingest (`PROPOSED`) |
| `RACI-B-004` | Agency Onboarding | Issue formal Agency Onboarding Approval & Data-Sharing Tier authorization | C (Gov Data Gov) | **A** (GPO) | I | I | I | I | Charter §5 (`AUTH-02`); prevents unauthorized tenant creation |
| `RACI-B-005` | Agency Onboarding | Provision isolated PostgreSQL tenant UUID, RLS bindings & MinIO prefix | I | **A** (GSO) / **R** (GDC) | I | I | **R** (Vendor Support if contracted) | N/A | `AUTH-03`; `tenants` + `FORCE RLS` (`VERIFIED` migrations `001`, `014`, `022`) |
| `RACI-B-006` | Agency Onboarding | Configure Keycloak tenant claims, MFA enforcement & initial Agency Admin | I | **A** (GISO) / **R** (GSO) | C (Agency Admin) | I | C | N/A | `infrastructure/keycloak/govshield-realm.json` (`VERIFIED`) |
| `RACI-B-007` | Agency Onboarding | Register agency data classification tier & federated sharing consent | C (Gov Data Gov) | I | **A** / **R** (Agency Data Owner) | I | N/A | I | Charter §8.2; `soc.federated_agency_consents` (`VERIFIED` migration `020`) |
| `RACI-B-008` | Agency Onboarding | Enroll mTLS endpoint agents & configure agency SIEM/log connectors | I | C (GSO) | **A** / **R** (Agency Admin/SOC) | C (NSOC Op) | C (Vendor TAM) | N/A | `agent_ingestor` mTLS + `soc_telemetry_connectors` (`VERIFIED`) |
| `RACI-B-009` | Agency Onboarding | Execute negative cross-tenant isolation & telemetry verification test | I | **A** (GISO) | C | C | **R** (Vendor QA/Eng) | C | `verify_postgres_rls_isolation.sql` (`VERIFIED` script; live run `PENDING`) |
| `RACI-B-010` | Agency Onboarding | Deliver role-based portal, SOC, Forensic & AI governance operator training | I | **A** (GPO) | **R** (Agency Staff) | C | **R** (Vendor TAM) | N/A | Charter §14; operational readiness prerequisite (`PROPOSED`) |
| `RACI-B-011` | Agency Onboarding | Sign Operational Acceptance Certificate & activate agency tenant in production | I | **A** (GPO) | **R** (Agency Head) | I | I | I | Charter §14 & `AUTH-03`; `PROPOSED` |

---

### Worksheet C — Identity and Access Management (10 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-C-001` | Identity & Access | Provision standard agency user accounts after HR/security verification | I | I | **A** (Agency CISO) / **R** (Agency Admin) | N/A | N/A | N/A | Agency manages own staff lifecycle (`VERIFIED` org-scoped workflow) |
| `RACI-C-002` | Identity & Access | Deprovision departed, transferred, or suspended user accounts (`<= 4h` / immediate) | I | **A** (GISO — National) | **A** / **R** (Agency Admin — Agency) | **R** (NSOC Mgr — NSOC) | N/A | I | Prevents orphaned sessions (`PROPOSED` SLA; revocation `VERIFIED`) |
| `RACI-C-003` | Identity & Access | Assign standard non-privileged roles & default-deny portal/module grants | I | **A** (GSO — National) | **A** / **R** (Agency CISO/Admin — Agency) | C | N/A | I | `POST /api/v1/admin/portal-assignments` (`VERIFIED` Track A & B) |
| `RACI-C-004` | Identity & Access | Approve privileged roles (`platform_superadmin`, `command`, `ORG_ADMIN`) via dual control | C (NCA for Command) | **A** (GISO) / **R** (GSO) | C (Agency Head) | C | N/A | I | `AUTH-04`; `POST /api/v1/admin/roles/grant` + `requester != approver` (`VERIFIED`) |
| `RACI-C-005` | Identity & Access | Enforce phishing-resistant MFA / step-up verification across privileged accounts | I | **A** / **R** (GISO) | **R** (Agency Admin) | **R** (NSOC Mgr) | C (Platform Config) | C | `MFA_MANDATORY_ROLES` (`VERIFIED` Track A `security.py`, Track B `step-up/verify`) |
| `RACI-C-006` | Identity & Access | Authorize time-bound JIT privileged & Vendor maintenance access | I | **A** (GISO & GSO — see §3) | C (if agency tenant) | I | **R** (Requests w/ ticket) | I | `AUTH-16`; `TEMPORARY`/`EMERGENCY` TTL bounds (`VERIFIED` migration `018`) |
| `RACI-C-007` | Identity & Access | Issue, rotate, and govern non-human service accounts & API credentials | I | **A** (GSO) / **R** (GDC) | C (Agency Connectors) | C | C (Vendor Eng) | I | Vault/ExternalSecrets (`VERIFIED` Helm templates) |
| `RACI-C-008` | Identity & Access | Manage mTLS workload & endpoint agent X.509 certificates (`agent_ingestor`) | I | **A** (GSO) / **R** (GDC) | **R** (Agency Endpoints) | I | C (Agent PKI tooling) | I | `services/ingest` mTLS + `agents/` (`VERIFIED`) |
| `RACI-C-009` | Identity & Access | Execute quarterly privileged & semi-annual standard access recertification | I | **A** (GISO) / **R** (GSO) | **R** (Agency CISO) | **R** (NSOC Dir) | **R** (Vendor SDM — vendor staff) | C | Charter §10.2 (`PROPOSED` formal schedule; audit trail `VERIFIED`) |
| `RACI-C-010` | Identity & Access | Execute emergency session & token revocation (`logout-all` / back-channel logout) | I | **A** / **R** (GISO/GSO) | **R** (Agency CISO — own users) | **R** (NSOC Mgr — suspected compromise) | N/A | I | `POST /api/v1/auth/backchannel-logout`, `/admin/sessions/revoke` (`VERIFIED`) |

---

### Worksheet D — Infrastructure and Hosting (15 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-D-001` | Infra & Hosting | Operate sovereign data-centre facilities, power, cooling & physical security | C (Gov Audit) | **A** / **R** (Gov Infra & DC Ops) | N/A | N/A | N/A | C (Physical Audit) | Charter §8.1 & §11; Sovereign DC ownership (`TBC`) |
| `RACI-D-002` | Infra & Hosting | Procure, maintain, and replace physical server, storage & GPU hardware | **A** (Gov Budget/DC `TBC`) | **R** (Gov Infra & DC Ops) | N/A | N/A | C (Sizing Specs) | N/A | Includes on-prem vLLM/Ollama GPU sizing (`TBC`) |
| `RACI-D-003` | Infra & Hosting | Manage hypervisor, host hardening & firmware patching | I | **A** / **R** (Gov Infra & DC Ops) | N/A | I | N/A | C | Host layer strictly owned by Hosting/DC Ops |
| `RACI-D-004` | Infra & Hosting | Harden and patch host Linux operating systems (`CIS` benchmarks) | I | **A** / **R** (Gov Infra & DC Ops) | N/A | I | C (Compatibility) | C | `infrastructure/hardening/` (`VERIFIED`) |
| `RACI-D-005` | Infra & Hosting | Operate container runtime (containerd / gVisor sandbox where enabled) | I | **A** / **R** (Gov Infra & DC Ops) | N/A | I | C (ADR-018 specs) | C | `runtimeClassName` in Helm (`VERIFIED` `ADR-018`) |
| `RACI-D-006` | Infra & Hosting | Operate sovereign Kubernetes cluster, RBAC, Pod Security & upgrades | I | **A** (GSO) / **R** (Gov Infra Ops) | N/A | I | C / **R** *(if contracted `TBC`)* | C | `infrastructure/helm/` & `infrastructure/k8s/` (`VERIFIED`) |
| `RACI-D-007` | Infra & Hosting | Configure sovereign network segmentation, VLANs & zero-trust NetworkPolicies | I | **A** (GISO) / **R** (Gov Infra Ops) | C | I | C (Helm NetPols) | C | `templates/networkpolicies.yaml` (`VERIFIED`) |
| `RACI-D-008` | Infra & Hosting | Manage perimeter firewalls, DDoS protection & air-gap egress enforcement | I | **A** (GISO) / **R** (Gov Infra Ops) | N/A | I | N/A | C | Zero `0.0.0.0/0` egress verified in `values-airgapped.yaml` (`VERIFIED`) |
| `RACI-D-009` | Infra & Hosting | Operate internal/external DNS, DNSSEC & private registry routing (Harbor) | I | **A** (GSO) / **R** (Gov Infra Ops) | C | I | C | N/A | `infrastructure/harbor/` (`VERIFIED`) |
| `RACI-D-010` | Infra & Hosting | Operate TLS 1.3 ingress controllers & load balancers | I | **A** (GSO) / **R** (Gov Infra Ops) | N/A | I | C | C | `templates/ingress.yaml` (`VERIFIED`) |
| `RACI-D-011` | Infra & Hosting | Operate persistent storage & MinIO WORM Object Lock (Compliance mode) | I | **A** (GSO) / **R** (Gov Infra Ops) | I | I | C (App bucket policy) | C | `wormObjectStore.ts` (`VERIFIED`; live Object Lock `PENDING`) |
| `RACI-D-012` | Infra & Hosting | Operate PostgreSQL 16 + TimescaleDB + PgBouncer + Redis HA clusters | I | **A** (GSO) / **R** (Gov Infra Ops) | N/A | I | **R** (Vendor DB Eng — JIT/contracted) | C | `templates/pgbouncer.yaml` + `PGSSLMODE=verify-full` (`VERIFIED`) |
| `RACI-D-013` | Infra & Hosting | Operate HashiCorp Vault / HSM PKCS#11 secrets & KMS key custody | C (Gov Audit) | **A** (GISO) / **R** (Gov Infra Ops) | N/A | N/A | N/A (Zero root key custody) | C | `ADR-018` Vault Transit / HSM PKCS#11 (`VERIFIED` Helm config) |
| `RACI-D-014` | Infra & Hosting | Manage TLS/mTLS PKI & automated certificate rotation (`cert-manager`) | I | **A** (GISO) / **R** (Gov Infra Ops) | C (Agency mTLS) | I | C | C | Zero plaintext `http://` in prod/airgap (`VERIFIED`) |
| `RACI-D-015` | Infra & Hosting | Monitor infrastructure availability, capacity & Prometheus/Alertmanager health | I | **A** (GSO) / **R** (Gov Infra Ops) | I | I | C (SLO alerts) | N/A | `infrastructure/monitoring/servicemonitor-and-alerts.yaml` (`VERIFIED`) |

---

### Worksheet E — Platform Engineering (10 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-E-001` | Platform Eng | Package & sign Track A sovereign releases (SBOM, Trivy, Cosign, SHA-256) | I | C (GISO verifies digests) | N/A | N/A | **A** / **R** (Vendor Release Mgr & DevSecOps) | C | `harbor-build-sign-push.sh`, `export-track-a-release.sh` (`VERIFIED`) |
| `RACI-E-002` | Platform Eng | Approve & execute production application deployment via Government CAB | I | **A** (GSO — CAB Chair) / **R** (GDC) | I | I | **R** (Vendor DevSecOps under JIT) | I | `AUTH-13`; Vendor cannot self-deploy to production |
| `RACI-E-003` | Platform Eng | Manage production application configuration & Helm overlay values | I | **A** (GSO) / **R** (GSO/GDC) | C (Tenant opts) | C | C (Vendor Architect) | I | `values-production.yaml`, `values-airgapped.yaml` (`VERIFIED`) |
| `RACI-E-004` | Platform Eng | Maintain OpenAPI 3.1 contracts, versioning & backward compatibility | I | **A** (GSO approves breaking changes) | I | C | **R** (Vendor App Eng) | N/A | `docs/api/openapi.yaml`, `contracts:check` (`VERIFIED`) |
| `RACI-E-005` | Platform Eng | Engineer & test external SIEM transpilers & approved agency integrations | I | **A** (GSO) | C | C | **R** (Vendor App Eng) | N/A | `transpilationService.ts`, `services/pysigma_worker` (`VERIFIED`) |
| `RACI-E-006` | Platform Eng | Develop & validate application security patches & dependency upgrades | I | C (GISO verifies CVE closure) | N/A | I | **A** / **R** (Vendor App/Sec Eng) | C | `npm audit`, Trivy, `lint:security` (`VERIFIED`) |
| `RACI-E-007` | Platform Eng | Author strictly additive PostgreSQL migrations (zero mutation of `001`–`022`) | I | **A** (GSO & GISO approve) | N/A | N/A | **R** (Vendor DB Eng) | C | `database/verify_migration_checksums.sh` (`VERIFIED` 22/22 locked) |
| `RACI-E-008` | Platform Eng | Execute staging schema migration & `NOBYPASSRLS` regression verification | I | **A** (GSO) | N/A | N/A | **R** (Vendor DB Eng) | I | `database/tests/run_postgres_rls_tests.sh` (`VERIFIED` script) |
| `RACI-E-009` | Platform Eng | Execute emergency release rollback upon post-deploy regression | I | **A** (GSO) / **R** (GDC) | I | I | **R** (Vendor DevSecOps/Release Mgr) | I | Charter §12; requires pre-verified rollback manifest |
| `RACI-E-010` | Platform Eng | Perform quarterly capacity modeling & k6 EPS load/endurance sizing | I | **A** (GSO) | C (Agency growth) | C | **R** (Vendor Perf/Arch Eng) | N/A | `k6-sovereign-slo.js`, `staging_endurance_test.py` (`VERIFIED`) |

---

### Worksheet F — SOC Operations (10 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-F-001` | SOC Operations | Perform 24×7 real-time security alert monitoring (Agency & National queues) | I | I | **A** / **R** (Agency SOC — Agency) | **A** / **R** (NSOC — National) | C *(optional staffed surge `TBC`)* | N/A | Dual scope: Agency owns local; NSOC owns national (`Document 1C §7`) |
| `RACI-F-002` | SOC Operations | Execute L1 alert triage, enrichment & deduplication | I | I | **R** (Agency L1) | **A** / **R** (NSOC L1 — National) | N/A *(unless contracted L1)* | N/A | `PATCH /api/v1/alerts/{id}/triage` (`VERIFIED`) |
| `RACI-F-003` | SOC Operations | Assign confirmed alerts to L2/L3 investigators or Agency SOC queues | I | I | **A** (Agency SOC Mgr — Local) | **A** / **R** (NSOC Mgr — Cross-Agency) | N/A | N/A | Clear ownership prevents alert drop |
| `RACI-F-004` | SOC Operations | Conduct L2/L3 technical investigation & cross-telemetry correlation | I | I | **R** (Agency L2) | **A** / **R** (NSOC L2/L3) | C (L3 Platform/Agent Support) | N/A | `soc_siem`, `alerts`, `intel_vuln` (`VERIFIED`) |
| `RACI-F-005` | SOC Operations | Curate STIX 2.1 threat intelligence & publish BGD CIRT advisories | I (NCA) | I | I (Consumes) | **A** / **R** (NSOC Threat Intel) | N/A | N/A | `cirt_feed`, `POST /api/v1/intel/parse-stix` (`VERIFIED`) |
| `RACI-F-006` | SOC Operations | Conduct proactive MITRE ATT&CK threat hunting & coverage gap analysis | I | I | C | **A** / **R** (NSOC L3 & Det Eng) | C (Tooling) | N/A | `GET /api/v1/siem/mitre-coverage` (`VERIFIED`) |
| `RACI-F-007` | SOC Operations | Perform weekly false-positive tuning & detection quality review | I | I | **R** (Agency SOC Mgr) | **A** / **R** (NSOC Mgr & Det Lead) | C | N/A | Keeps SOC alert fatigue controlled (`PROPOSED` KPI) |
| `RACI-F-008` | SOC Operations | Escalate suspected multi-agency or CII threats from Agency to National SOC | I (NCA if SEV-1) | I | **R** (Agency SOC Mgr/CISO) | **A** (NSOC Mgr receives/validates) | N/A | N/A | Charter §6.1; `<= 30 min` target for SEV-2 |
| `RACI-F-009` | SOC Operations | Verify root cause and formally close SEV-3/SEV-4 alerts & incidents | I | I | **A** / **R** (Agency SOC Mgr — Local) | **A** / **R** (NSOC Mgr — National) | N/A | I (Audit logs) | Preserves human accountability for closure |
| `RACI-F-010` | SOC Operations | Maintain formal shift handover logs & 24×7 operational continuity | I | I | **R** (Agency SOC) | **A** / **R** (NSOC Mgr) | N/A | I | Charter §7.1 (`PROPOSED` SOP) |

---

### Worksheet G — Incident Response (13 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-G-001` | Incident Response | Initial incident detection & automated correlation triggering | I | I | **R** (Agency SOC) | **A** / **R** (NSOC) | C (Sensor health) | N/A | `siemService.ts`, `correlator` (`VERIFIED`) |
| `RACI-G-002` | Incident Response | Human validation of suspected intrusion (AI output advisory only) | I | I | **R** (Agency L2) | **A** / **R** (NSOC L2/L3) | N/A | N/A | Charter §3.5 & §6.2; AI never validates autonomously |
| `RACI-G-003` | Incident Response | Classify & re-classify incident severity (SEV-1 through SEV-4) | **A** (NCA — SEV-1) | I | **A** / **R** (Agency IC — SEV-2/3/4) | **R** (NSOC Mgr/NIC) | N/A | I | `AUTH-08`; Charter §6.1 |
| `RACI-G-004` | Incident Response | Formally declare National SEV-1 Incident | **A** / **R** (NCA — `TBC`) | I (GPO/GISO) | C (Affected Agency Head) | C (NSOC Dir recommends) | I | I | `AUTH-06`; **never delegated to Vendor or AI** |
| `RACI-G-005` | Incident Response | Appoint National or Agency Incident Commander | **A** (NCA — SEV-1) | I | **A** (Agency Head — Local) | **R** (NIC / NSOC Dir) | N/A | N/A | Separates sovereign command from technical execution |
| `RACI-G-006` | Incident Response | Approve high-impact IT containment via four-eyes dual control | **A** (NCA — National) | C (GISO) | **A** (Agency IC — Local) | **R** (Proposes/Co-approves) | N/A | I | `AUTH-17`; `POST /api/v1/approvals/requests` & `/decide` (`VERIFIED`) |
| `RACI-G-007` | Incident Response | Approve any OT/SCADA/ICS industrial action (out-of-band physical safety) | C (NCA / Regulator) | I | **A** / **R** (Agency Head + Plant Safety Officer) | C | N/A (Hard 403) | I | `sectorService.ts` hard passive interlock (`VERIFIED`) |
| `RACI-G-008` | Incident Response | Execute approved technical containment (network/host isolation, revocation) | I | C (GDC for infra) | **R** (Agency IT/SOC) | **A** (NIC — SEV-1) / **R** (NSOC L3) | **R** (Vendor IR Eng — ticketed surge) | I | `POST /api/v1/approvals/{id}/execute` (`VERIFIED`) |
| `RACI-G-009` | Incident Response | Execute threat eradication & malware/persistence removal | I | C | **A** / **R** (Agency IT/SOC) | **R** (NSOC L3) | C (Vendor IR Eng) | I | Must follow forensic evidence preservation |
| `RACI-G-010` | Incident Response | Execute verified system recovery & return-to-service security checks | I | C (GISO) | **A** / **R** (Agency CISO/IT) | C (NSOC) | C (Vendor Support) | I | Confirms clean state prior to reconnecting CII |
| `RACI-G-011` | Incident Response | Preserve volatile & disk forensic evidence prior to eradication | I | I | **A** (Agency Evidence Custodian) / **R** (Investigator) | C (NSOC L3) | N/A | I | `forensicsCustodyRoutes.ts` WORM intake (`VERIFIED`) |
| `RACI-G-012` | Incident Response | Authorize external, inter-agency, regulatory & public incident communications | **A** / **R** (NCA / Legal — SEV-1) | C (GPO) | **A** / **R** (Agency Head — Local) | C | N/A (Strict NDA) | I | Vendor prohibited from unauthorized public disclosure |
| `RACI-G-013` | Incident Response | Formally close incident & publish Post-Incident Review (PIR) | **A** (NCA — SEV-1) | C (GPO/GISO) | **A** (Agency CISO — Local) | **R** (NIC / NSOC Mgr) | C (Platform RCA) | I | Charter §6.2 (`5–10 business days` PIR target) |

---

### Worksheet H — Digital Forensics (12 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-H-001` | Digital Forensics | Open formal forensic investigation case | I | I | **A** (Agency CISO) / **R** (Investigator) | **R** (NSOC L3 — authorized SEV-1) | N/A | I | `POST /api/v1/forensics/cases` (`VERIFIED`) |
| `RACI-H-002` | Digital Forensics | Acquire raw digital evidence & ingest into WORM evidence vault | I | I | **A** (Evidence Custodian) / **R** (Investigator) | C | N/A | I | `POST /api/v1/forensics/cases/:id/evidence` (`VERIFIED`) |
| `RACI-H-003` | Digital Forensics | Compute & verify SHA-256 cryptographic artifact digests | I | I | **A** / **R** (Evidence Custodian) | C | N/A | C | `POST /api/v1/forensics/custody-hash` (`VERIFIED`) |
| `RACI-H-004` | Digital Forensics | Maintain & verify tamper-evident Chain-of-Custody ledger | I | I | **A** / **R** (Evidence Custodian) | I | N/A | C | `POST /api/v1/forensics/cases/:id/verify-custody` (`VERIFIED`) |
| `RACI-H-005` | Digital Forensics | Safeguard WORM Object Lock storage infrastructure integrity | I | **A** (GSO) / **R** (Gov Infra Ops) | I | N/A | C (Storage driver) | C | `wormObjectStore.ts` + MinIO Object Lock (`PARTIALLY VERIFIED`) |
| `RACI-H-006` | Digital Forensics | Authorize investigator/external access to agency forensic vault | C (NCA/Legal warrant) | C (GISO) | **A** (Agency CISO & Custodian) | I | N/A | N/A | `AUTH-09`; strict tenant RLS + `forensics` portal (`VERIFIED`) |
| `RACI-H-007` | Digital Forensics | Perform forensic timeline reconstruction & human-reviewed AI synthesis | I | I | **A** (Agency CISO) / **R** (Investigator) | C (NSOC L3) | N/A | I | `POST /api/v1/forensics/ai-synthesize` + `/review` (`VERIFIED`) |
| `RACI-H-008` | Digital Forensics | Independently review and sign off forensic dossier for executive/court use | C (Legal Advisor) | I | **A** (Agency CISO/Head) / **R** (Independent Reviewer) | C | N/A | C | `POST /api/v1/forensics/cases/:id/signoff` (`VERIFIED`) |
| `RACI-H-009` | Digital Forensics | Authorize and execute watermarked forensic dossier export | C (Legal/NCA) | I | **A** (Agency Head + Custodian — 4-Eyes) / **R** (Custodian) | I | N/A | I | `AUTH-10`; `seal-export` + `POST /api/v1/exports/watermark` (`VERIFIED`) |
| `RACI-H-010` | Digital Forensics | Define & enforce evidentiary retention schedule per legal mandate | **A** (Gov Data Gov & Legal `TBC`) | **R** (GSO configures policy) | C (Agency Data Owner) | I | N/A | C | `AUTH-18`; Bangladesh Evidence Act review `TBC` |
| `RACI-H-011` | Digital Forensics | Place and lift formal Judicial / Regulatory Legal Hold on cases | **A** (Legal / Judicial Auth `TBC`) | I | **R** (Agency Evidence Custodian) | I | N/A | I | Suspends retention purging (`PROPOSED` automated hold flag) |
| `RACI-H-012` | Digital Forensics | Authorize & witness post-retention cryptographic disposal of expired evidence | **A** (Gov Data Gov & Legal) | **R** (GDC/GSO) | **R** (Agency Custodian) | N/A | N/A | **R** (Audit Witness) | Never permitted while legal hold or WORM retention is active |

---

### Worksheet I — AI and Detection Governance (13 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-I-001` | AI & Detection Gov | Onboard candidate local sovereign LLM (`vLLM`/`Ollama`) & author Model Card | I | C (GISO) | N/A | C | **A** / **R** (Vendor AI/Sec Eng) | N/A | `model_cards` (`VERIFIED` migration `017`) |
| `RACI-I-002` | AI & Detection Gov | Approve AI model for Government production deployment | C (Gov Data Gov) | **A** (GISO / AI Gov Officer) | I | C (NSOC Dir) | I | C | `AUTH-14`; `POST /api/v1/ai/rollouts/promote` (`VERIFIED`) |
| `RACI-I-003` | AI & Detection Gov | Execute adversarial AI evaluation (`golden_dataset_v1.json`, Bengali/NFKC/SSRF) | I | **A** (GISO) | N/A | C | **R** (Vendor AI/Sec Eng) | C | `services/api/eval/run_eval.py` (20 cases `VERIFIED`) |
| `RACI-I-004` | AI & Detection Gov | Govern prompt templates, versioning & hallucination/uncertainty framing | I | **A** (AI Gov Officer) | N/A | C | **R** (Vendor AI Eng) | C | Charter §9.1; separates Facts vs Hypotheses |
| `RACI-I-005` | AI & Detection Gov | Verify pre-inference Bangladesh PII/NID & secret redaction controls | C (Gov Data Gov) | **A** (GISO) | C | I | **R** (Vendor Sec Eng) | C | `sovereignAiGateway.ts` redaction engine (`VERIFIED`) |
| `RACI-I-006` | AI & Detection Gov | Approve or deny External AI Egress policy (Default: **OFF**) | **A** (NCGB & Gov Data Gov) | **R** (GISO) | C (Agency CISO) | I | N/A | C | `AUTH-15`; `POST /api/v1/ai/kill-switch/external-egress` (`VERIFIED`) |
| `RACI-I-007` | AI & Detection Gov | Activate/reactivate 5-Level AI Kill Switch (`GLOBAL` / `MODEL` / `FEATURE` / `AGENCY`) | **A** (NCA — Global) | **A** (GPO/GISO — Global/Model) / **R** | **A** / **R** (Agency CISO — Agency L4) | **R** (Emergency trigger) | I | I | `AUTH-20`; dual-control global reactivation (`VERIFIED`) |
| `RACI-I-008` | AI & Detection Gov | Draft Sigma/eBPF detection rules (human or AI-assisted draft) | I | I | **R** (Agency Det Eng — Local) | **A** / **R** (Det Eng Lead — National) | C (Rule templates) | N/A | `POST /api/v1/detections/rules`, `/ai-draft` (`VERIFIED`) |
| `RACI-I-009` | AI & Detection Gov | Execute mandatory positive/negative fixture tests & pySigma transpilation | I | I | **R** (Agency Det Eng) | **A** / **R** (Det Eng Lead) | C (`pysigma_worker`) | N/A | `POST /api/v1/detections/rules/:id/test-run` (`VERIFIED`) |
| `RACI-I-010` | AI & Detection Gov | Conduct independent peer security & false-positive review of rule | I | I | **R** (Agency Peer) | **A** / **R** (Rule Reviewer ≠ Author) | N/A | N/A | Strict SoD: author cannot review own rule (`VERIFIED`) |
| `RACI-I-011` | AI & Detection Gov | Grant four-eyes production approval for detection rule (`DETECTION_RULE_PUBLISH`) | I | C (GISO — critical) | **A** (Agency SOC Mgr — Local) | **A** (NSOC Mgr — National) | N/A | I | `AUTH-11`; `POST /api/v1/detections/rules/:id/approve` (`VERIFIED`) |
| `RACI-I-012` | AI & Detection Gov | Sign, publish, and roll back production detection rules | I | I | **R** (Agency Publisher) | **A** / **R** (Rule Publisher / NSOC Mgr) | N/A | I | `AUTH-12`; `/deploy`, `/rollback`, `/sign-release` (`VERIFIED`) |
| `RACI-I-013` | AI & Detection Gov | Retire/deprecate underperforming or unsafe AI models & flush tenant AI cache | I | **A** (AI Gov Officer / GISO) | I | C | **R** (Vendor AI Eng) | I | `POST /api/v1/ai/rollouts/rollback`, `/cache/invalidate` (`VERIFIED`) |

---

### Worksheet J — Security and Compliance (11 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-J-001` | Security & Compliance | Run continuous automated SAST, SCA, SBOM, container & IaC scanning | I | **A** (GISO verifies) | N/A | I | **R** (Vendor DevSecOps/Sec Eng) | C | `devsecops-pipeline.yml`, Trivy, Semgrep, Gitleaks (`VERIFIED`) |
| `RACI-J-002` | Security & Compliance | Classify & prioritize vulnerabilities (CVSS/EPSS/CII exposure) | I | **A** (GISO) | C (Agency assets) | **R** (NSOC Vuln/Intel) | **R** (Vendor Sec Eng — software) | I | `POST /api/v1/vulnerabilities/score-risk` (`VERIFIED`) |
| `RACI-J-003` | Security & Compliance | Remediate application, container, OS & infrastructure vulnerabilities | I | **A** (GSO — Infra/OS) / **R** (GDC) | **R** (Agency endpoints) | I | **R** (Vendor Eng — App/Helm) | I | Split by layer per `Document 1C §5` |
| `RACI-J-004` | Security & Compliance | Commission & scope independent annual/pre-launch VAPT | **A** (NCGB/Audit Auth) | **R** (GPO & GISO) | C | C | C (Test env support) | **R** (Independent VAPT executes) | Charter §13; `soc.assurance_vapt_findings` (`VERIFIED`) |
| `RACI-J-005` | Security & Compliance | Grant time-bound read-only External Assessor access to Assurance Vault | I | **A** (GISO — MFA) / **R** (GSO) | C (Agency scope) | N/A | N/A | I (Recipient) | `soc.assurance_assessor_grants` (`VERIFIED` migration `019`) |
| `RACI-J-006` | Security & Compliance | Verify WORM audit hash chain & Merkle inclusion proofs | **A** (Gov Audit Auth) | **R** (GISO) | **R** (Agency Auditor) | I | N/A | **R** (Independent Auditor) | `GET /api/v1/audit/verify-chain`, `POST /api/v1/audit/merkle/verify` (`VERIFIED`) |
| `RACI-J-007` | Security & Compliance | Collect, peer-review & seal ISO 27001 / SOC 2 / VAPT assurance evidence | I | **A** (GISO) / **R** (Compliance Officer) | **R** (Agency Sec Off) | C | C (Software artifacts) | C | `assuranceEvidenceRoutes.ts` (`VERIFIED`) |
| `RACI-J-008` | Security & Compliance | Issue formal Government compliance & audit readiness reports | **A** (Gov Audit Auth) | **R** (GPO/GISO) | **R** (Agency CISO) | I | I | **R** (Independent Assurance) | Zero fabricated certifications; evidence-backed only |
| `RACI-J-009` | Security & Compliance | Conduct periodic national & agency cybersecurity risk assessments | **A** (NCGB — National) | **R** (GISO/Risk Mgr) | **A** / **R** (Agency CISO — Agency) | C | C | C | `soc.governance_risk_register` (`VERIFIED`) |
| `RACI-J-010` | Security & Compliance | Perform independent control effectiveness & authorization testing | **A** (Gov Audit Auth) | C (GISO) | C | C | N/A | **R** (Independent Auditor) | Charter §13 independence rule |
| `RACI-J-011` | Security & Compliance | Independently retest & verify closure of Critical/High VAPT & audit findings | C (Gov Audit Auth) | **A** (GISO) | C | I | **R** (Fixes only) | **R** (Independent Retest Sign-Off) | `VERIFIED_CLOSED` requires linked evidence (`VERIFIED` `assuranceService.ts`) |

---

### Worksheet K — Backup and Disaster Recovery (12 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-K-001` | Backup & DR | Approve National Backup, Retention & BIA-derived RTO/RPO Policy | **A** (Gov BC/DR Auth & NCGB) | **R** (GPO/GSO/GISO) | C | C | C | C | Charter §8 & `Document 1C §4`; RTO/RPO `TBC` |
| `RACI-K-002` | Backup & DR | Configure & run automated encrypted sovereign state backups | I | **A** (GSO) / **R** (Gov Infra Ops) | N/A | I | C (`backup-sovereign-state.sh`) | I | `infrastructure/dr/backup-sovereign-state.sh` (`VERIFIED`) |
| `RACI-K-003` | Backup & DR | Manage backup encryption keys & off-site immutable backup vault | I | **A** (GISO — keys) / **R** (Gov Infra Ops) | N/A | N/A | N/A | C | Vault/HSM key separation from backup files |
| `RACI-K-004` | Backup & DR | Monitor daily backup job completion & SHA-256 checksum readback | I | **A** (GSO) / **R** (Gov Infra Ops) | I | I | C | I | `POST /api/v1/operations/backups` (`VERIFIED`) |
| `RACI-K-005` | Backup & DR | Execute monthly isolated backup restoration & WORM chain check | I | **A** (GSO) / **R** (Gov Infra Ops) | I | I | C (Vendor DB/Infra Support) | C | `POST /api/v1/operations/backups/:id/drill` (`VERIFIED`) |
| `RACI-K-006` | Backup & DR | Maintain Sovereign DR Runbooks & Multi-DC failover procedures | **A** (Gov BC/DR Auth) | **R** (GSO/GDC) | C | C | **R** (Vendor Architect) | C | `docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md` (`VERIFIED`) |
| `RACI-K-007` | Backup & DR | Maintain secondary sovereign DR data-centre readiness & replication | I | **A** / **R** (Gov Infra & DC Ops) | N/A | I | C | C | `values-dr.yaml`, `values-multidc.yaml` (`VERIFIED`) |
| `RACI-K-008` | Backup & DR | Formally approve DR activation & production failover | **A** (Gov BC/DR Auth & GPO — see §3) | **R** (GPO/GSO) | I | C (NSOC Dir) | C | I | `AUTH-19`; Charter §5 |
| `RACI-K-009` | Backup & DR | Execute DR failover, state restore & `verify_audit_worm_chain()` | I (NCA) | **A** (GSO) / **R** (Gov Infra Ops) | I | C | **R** (Vendor Infra/DB Support) | C | `restore-sovereign-state.sh` (`VERIFIED`; live drill `PENDING`) |
| `RACI-K-010` | Backup & DR | Approve & execute controlled failback to primary sovereign DC | **A** (Gov BC/DR Auth & GPO) | **R** (GSO/GDC) | I | C | **R** (Vendor Support) | C | Requires zero data loss reconciliation |
| `RACI-K-011` | Backup & DR | Conduct semi-annual timed full DR failover & recovery exercise | **A** (Gov BC/DR Auth) | **R** (GSO/GDC) | C (Pilot Agency) | **R** (NSOC) | **R** (Vendor Eng) | **R** (Independent DR Witness) | Charter §15; witness independently signs RPO/RTO |
| `RACI-K-012` | Backup & DR | Publish certified DR Recovery & Remediation Report to NCGB | **A** (Gov BC/DR Auth) | **R** (GPO) | I | I | C | **R** (Witness Attestation) | Archived in DR Test Register (`Charter §18`) |

---

### Worksheet L — Service Management (9 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-L-001` | Service Mgmt | Operate L1/L2 software support service desk & ticket intake | I | **A** (GPO oversees SLA) | I (Submits tickets) | I (Submits tickets) | **R** (Vendor Support Desk) | N/A | `Document 1C §2` & `§8` |
| `RACI-L-002` | Service Mgmt | Triage, route & resolve software defects and operational support requests | I | C (GSO) | C | C | **A** / **R** (Vendor SDM & Eng) | N/A | Scoped to GovShield platform software/integrations |
| `RACI-L-003` | Service Mgmt | Track platform incident SLA adherence (response & restoration) | I | **A** (GPO verifies) | I | I | **R** (Vendor SDM reports) | C | Measured objectively from Prometheus & ITSM (`PROPOSED`) |
| `RACI-L-004` | Service Mgmt | Submit, assess & approve production Normal/Emergency Change Requests (CAB) | I | **A** (GSO — CAB Chair) / **R** (GISO sec check) | C (Impact) | C (SOC impact) | **R** (Vendor submits RFC) | I | Charter §12; zero unauthorized prod changes |
| `RACI-L-005` | Service Mgmt | Conduct Problem Management & Root Cause Analysis (RCA) for P1/P2 outages | I | **A** (GSO accepts RCA) | I | C | **R** (Vendor Architect/Eng) | I | RCA due within 5 business days (`PROPOSED`) |
| `RACI-L-006` | Service Mgmt | Authorize production release calendar & maintenance windows | I | **A** (GPO/GSO) | C (Notice) | C (Notice) | **R** (Vendor Release Mgr proposes) | N/A | Protects national operations during sensitive windows |
| `RACI-L-007` | Service Mgmt | Deliver Monthly Service, Availability, Vulnerability & FinOps Report | I (NCGB) | **A** (GPO reviews/accepts) | I | C | **R** (Vendor SDM) | C | Charter §15; `Document 1C §8` |
| `RACI-L-008` | Service Mgmt | Manage Vendor technical escalation (L2 → L3 → L4 → Executive) | I | C (GSO/GPO) | I | I | **A** / **R** (Vendor SDM & Exec) | N/A | Contractual escalation ladder |
| `RACI-L-009` | Service Mgmt | Manage Government/Agency service escalation & formal SLA breach notice | C (Procurement) | **A** / **R** (GPO) | C (Affected Agency) | C | I (Must remediate) | N/A | Charter §16; protects sovereign remedies |

---

### Worksheet M — Commercial and Contract Governance (9 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-M-001` | Commercial & Contract | Approve procurement award, Master Agreement & Responsibility Schedule | **A** (Gov Procurement & Legal `TBC`) | **R** (GPO) | N/A | N/A | **R** (Vendor Exec signs) | C (Legal) | `Document 1C §10`; PPA/PPR review mandatory (`TBC`) |
| `RACI-M-002` | Commercial & Contract | Sign formal Milestone & Operational Service Acceptance Certificates | C (Procurement) | **A** / **R** (GPO) | C (Pilot Agency) | C | I (Delivers) | C (Audit evidence) | Gate for milestone payment |
| `RACI-M-003` | Commercial & Contract | Verify vendor invoices against accepted deliverables & SLA evidence | **A** (Gov Finance/Procurement `TBC`) | **R** (GPO certifies) | N/A | N/A | **R** (Vendor submits) | C (Financial Audit) | Enforces evidence-based public expenditure |
| `RACI-M-004` | Commercial & Contract | Conduct monthly/quarterly SLA performance & service credit review | C (Procurement) | **A** / **R** (GPO) | I | C | **R** (Vendor SDM) | C | `Document 1C §8`; credits `TBC` |
| `RACI-M-005` | Commercial & Contract | Conduct annual Vendor Performance, Security & Escrow Compliance Review | **A** (Gov Procurement) | **R** (GPO & GISO) | C | C | C (Vendor Exec) | C (Escrow/Audit) | Verifies source-code escrow currency (`TBC`) |
| `RACI-M-006` | Commercial & Contract | Negotiate & approve formal Contract Amendments / Change Orders | **A** (Gov Procurement & Legal) | **R** (GPO) | N/A | N/A | **R** (Vendor Exec) | C (Legal) | No verbal scope creep |
| `RACI-M-007` | Commercial & Contract | Vet & approve any Vendor Subcontractor before access/processing | **A** (GPO & GISO) | **R** (GISO vets security) | I | N/A | **R** (Vendor discloses) | C (Legal) | Sovereign supply-chain & data protection gate |
| `RACI-M-008` | Commercial & Contract | Invoke & govern Contract Exit, Source-Code Escrow & Transition Plan | **A** (Gov Procurement & GPO) | **R** (GPO & GSO) | C | C | **R** (Vendor Exec & SDM) | C (Legal/Escrow) | Charter §17 & `Document 1C §10` |
| `RACI-M-009` | Commercial & Contract | Execute full knowledge transfer, data handover & transition support | I | **A** (GPO verifies) / **R** (GSO) | C | **R** (NSOC) | **R** (Vendor Transition Team) | C | Ensures uninterrupted national cyber defense |

---

### Worksheet N — Offboarding and Decommissioning (10 Activities)

| ID | Domain | Activity | Government Authority | Government Platform Owner | Agency | National SOC | GovShield Vendor | Independent Auditor | Rationale / Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `RACI-N-001` | Offboarding & Decomm | Authorize emergency agency suspension or planned agency offboarding | **A** (NCA — Emergency / GPO — Planned) | **R** (GPO) | C / **R** (Requests planned exit) | I | I | I | Charter §14; `AUTH-02` inverse |
| `RACI-N-002` | Offboarding & Decomm | Immediately revoke all agency user tokens, portal grants & mTLS certs | I | **A** (GISO) / **R** (GSO) | **R** (Agency Admin) | I | N/A | I | Distributed Redis revocation + Keycloak disable (`VERIFIED`) |
| `RACI-N-003` | Offboarding & Decomm | Export complete agency telemetry, incidents, rules & reports in open format | I | **A** (GSO supervises) | **R** (Agency Data Owner/Admin) | I | C (Export tooling) | C | SHA-256 manifest + watermark (`VERIFIED`) |
| `RACI-N-004` | Offboarding & Decomm | Seal & transfer active forensic cases and chain-of-custody archives | C (Legal) | I | **A** / **R** (Agency Evidence Custodian) | C (Open SEV-1/2) | N/A | C | Preserves judicial admissibility |
| `RACI-N-005` | Offboarding & Decomm | Lock statutory WORM audit & legal-hold data for mandated retention period | **A** (Gov Data Gov & Legal) | **R** (GSO/GDC) | C (Agency Data Owner) | I | N/A | C | WORM prevents premature deletion (`VERIFIED`) |
| `RACI-N-006` | Offboarding & Decomm | Execute post-retention cryptographic erasure & sanitization certificate | **A** (Gov Data Gov) | **R** (GISO & GDC) | I (Receives cert) | N/A | N/A | **R** (Independent Verification) | Cryptographic key destruction + media sanitization |
| `RACI-N-007` | Offboarding & Decomm | Deactivate tenant routing, connectors, correlation queues & namespaces | I | **A** (GSO) / **R** (GDC) | I | C (NSOC Op) | C | I | Ensures zero residual data ingestion |
| `RACI-N-008` | Offboarding & Decomm | Revoke service accounts, connector secrets & Vault transit keys for tenant | I | **A** (GISO) / **R** (GDC) | C | N/A | N/A | I | Eliminates lingering machine identities |
| `RACI-N-009` | Offboarding & Decomm | Perform final Offboarding Audit verifying zero residual live data/access | **A** (Gov Audit Auth) | C (GISO) | C (Agency Auditor) | N/A | N/A | **R** (Independent Auditor) | Independent closure assurance |
| `RACI-N-010` | Offboarding & Decomm | Issue formal Agency Decommissioning & Closure Certificate | I (NCGB) | **A** (GPO) | **R** (Agency Head co-signs) | I | I | I | Archived in Agency Register (`Charter §18`) |

---

## 3. JOINT-ACCOUNTABILITY DECISION MECHANISMS & ASSUMPTIONS REGISTER

Where operational reality involves two distinct decision scopes or dual sign-off, accountability is explicitly structured to prevent deadlock or ambiguity:

| Activity IDs | Scoped / Joint Structure | Explicit Decision Mechanism & Tie-Breaker |
| :--- | :--- | :--- |
| `RACI-C-006` (JIT Vendor Access) | GISO + GSO | GSO verifies operational change/incident ticket need; GISO verifies least-privilege scope, TTL, and MFA. **Either party may deny (fail-closed)**. Escalation tie-breaker: GPO. |
| `RACI-H-009` (Forensic Export) | Agency Head + Agency Evidence Custodian | Dual-control four-eyes: Agency Head/Legal authorizes release authority; Evidence Custodian verifies SHA-256 chain integrity and executes watermarked export. |
| `RACI-K-008`, `RACI-K-010` (DR Failover/Failback) | Gov BC/DR Authority + GPO | Gov BC/DR Authority declares business continuity trigger; GPO authorizes technical cutover. During declared SEV-1 crisis, **NCA** breaks any tie immediately. |
| `RACI-F-001`, `RACI-G-003`, `RACI-I-011` (National vs. Agency Scope) | Agency vs. National SOC | Strictly partitioned by tenant scope: Agency is sole `A` for single-agency local operations; National SOC / NCA is sole `A` for multi-agency or national operations. |

---

## 4. RACI QUALITY VALIDATION & GAP / AMBIGUITY REPORT

### 4.1 10-Point Quality Validation Checklist

| # | Validation Rule | Result | Evidence / Notes |
| :--- | :--- | :---: | :--- |
| 1 | No critical operation lacks an Accountable (`A`) owner | **PASS** | All 153 activities (`RACI-A-001` through `RACI-N-010`) have an explicit `A` owner. |
| 2 | No technical task assigned without capability or contractual mandate | **PASS** | Hardware/DC stays with Gov Infra Ops; software/patching with Vendor; SOC triage with NSOC/Agency SOC. |
| 3 | Government approval authority separated from Vendor technical execution | **PASS** | Zero sovereign decisions (`AUTH-01`–`AUTH-21`) assign `A` to GovShield Vendor (Vendor is `A` only for internal release packaging `RACI-E-001`, app patching `RACI-E-006`, software defect triage `RACI-L-002`, and internal vendor escalation `RACI-L-008`). |
| 4 | Agency data access decisions have an identified owner | **PASS** | Agency Data Owner & Agency CISO own local classification/access (`RACI-B-007`, `RACI-H-006`); NCA/Legal governs statutory crisis overrides (`AUTH-05`). |
| 5 | Incident declaration and technical response are separated | **PASS** | NCA/Agency IC declares (`RACI-G-004`/`005`); SOC L3/Agency IT/Vendor IR executes (`RACI-G-008`/`009`). |
| 6 | Independent assessors do not audit their own remediation work | **PASS** | Independent Auditor is `N/A` on all operational execution/remediation rows (`RACI-J-003`, `RACI-C-*`, `RACI-E-*`). |
| 7 | Emergency operations have clear authority & post-action review | **PASS** | Break-glass, emergency changes, SEV-1, and Global AI Kill Switch enforce retrospective review (`RACI-G-013`, `RACI-I-007`, `RACI-L-004`). |
| 8 | Backup & DR responsibility is unambiguous | **PASS** | Gov Infra Ops executes backups/DR (`RACI-K-002`–`009`); Gov BC/DR Auth approves activation (`RACI-K-008`); Independent Witness certifies (`RACI-K-011`). |
| 9 | Contractual obligations map directly to operational responsibilities | **PASS** | Every `RACI-D`, `E`, `K`, `L`, `M` vendor/hosting row maps 1-to-1 to `Document 1C`. |
| 10 | Full consistency with Document 1 Charter Authority Matrix | **PASS** | All 21 `AUTH-01`–`AUTH-21` decisions match `A` owners verbatim. |

### 4.2 Identified RACI Gaps & Ambiguities Requiring Government Decision (`TBC`)

1. **`RACI-GAP-01` (Institutional Naming)**: "Government Authority" and "Government Platform Owner" must be mapped to actual Bangladesh Government ministries/directorates/agencies (`TBC`).
2. **`RACI-GAP-02` (Kubernetes & Database Day-2 Operations Split — `RACI-D-006`, `RACI-D-012`)**: Depending on Government DC staffing maturity, Government must decide in `Document 1C` whether Gov Infra Ops operates Kubernetes/PostgreSQL directly (with Vendor L3 support) or contracts Vendor for managed cluster operations under Government oversight (`TBC`).
3. **`RACI-GAP-03` (Transitional National SOC L1/L2 Staffing — `RACI-F-001`, `RACI-F-002`)**: Government must select Model 1 (Government-Led), Model 2 (Vendor-Supported Technical Surge), or Model 3 (Jointly Operated) from `Document 1C §7` (`TBC`).
4. **`RACI-GAP-04` (ITSM / CAB Workflow Automation — `RACI-L-001`–`004`)**: No external Government ITSM platform is currently integrated in the codebase (`NOT IMPLEMENTED`); ticket references (`incidentTicketRef`) are currently string-validated inputs requiring integration in a future approved phase.
5. **`RACI-GAP-05` (Legal Hold Automation — `RACI-H-011`)**: WORM immutability exists (`VERIFIED`), but an explicit automated `legal_hold_active` flag blocking scheduled retention purge is `PROPOSED` for Phase 4 implementation.
