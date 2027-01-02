# Document 18 — National Security Operations Technology Stack, SIEM/SOAR, Detection Engineering & Security Automation
## Sub-Deliverables 18A through 18J

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-18` (Sub-docs: `18A`–`18J`) |
| **Specification Reference** | `Stranex Core.pdf` pp. 453–482 |
| **Status** | `PARTIALLY VERIFIED` (Core stack implemented in repo; full enterprise SIEM connector ecosystem & live EPS scaling `UNVERIFIED`) |

## Sub-Deliverable Register (`18A`–`18J`)

| Sub-Doc | Deliverable Title | Core Technical Content & Repo Evidence | Status |
| :--- | :--- | :--- | :--- |
| **`18A`** | **SIEM Architecture Blueprint** | OCSF normalized events, PostgreSQL 16 + TimescaleDB hypertables (`007`, `012`), optional ClickHouse scale DDL (`ADR-009`) | `PARTIALLY VERIFIED` |
| **`18B`** | **SOAR & Automation Architecture** | Approval-gated playbooks (`009`), 4-eyes critical action queue (`human_approvals`, `002`), hard `403` OT safety block | `PARTIALLY VERIFIED` |
| **`18C`** | **Telemetry Ingestion & Normalization** | Go mTLS ingest (`services/ingest/`), schema validator + fuzz tests, deduplication, NATS JetStream buffering | `VERIFIED` (code) |
| **`18D`** | **Detection-as-Code Framework** | Sigma YAML authoring, `services/pysigma_worker/`, positive/negative test fixtures, Git PR review, 4-eyes publish (`008`) | `VERIFIED` (code) |
| **`18E`** | **Detection Use-Case Catalogue** | Mapped to MITRE ATT&CK tactics across Identity, Endpoint (Linux eBPF/Windows Sysmon), Network, Cloud & OT passive anomalies | `PARTIALLY VERIFIED` |
| **`18F`** | **Multi-SIEM Transpilation Stack** | `database/migrations/021_multi_siem_transpilation.sql` (Splunk, QRadar, Sentinel, Elastic, Wazuh exports) | `VERIFIED` (code) |
| **`18G`** | **Case Management & Incident Workflow** | `011_security_cases_and_asm.sql`, `incidents.py` (`CCR-06` SEV-1 vs. SEV-2–4), forensic timeline studio | `VERIFIED` |
| **`18H`** | **SOC Dashboards & Operational KPIs** | `apps/console/`, Command 10-domain hub, Prometheus/Grafana monitoring (`infrastructure/monitoring/`) | `VERIFIED` |
| **`18I`** | **Technology Licensing Strategy** | Open-source core stack (PostgreSQL, NATS, Keycloak, PySigma, Grafana) + Ed25519 offline platform licensing (`ADR-018`) | `VERIFIED` |
| **`18J`** | **Stack Capacity & Evolution Roadmap** | Phased scaling from Pilot TimescaleDB to National ClickHouse + NATS Supercluster (`DOC_37`) | `PROPOSED` |

---

<!-- SOURCE-ADDENDUM-START: DOC_18 -->
## Source Specification Reconciliation Addendum — Document 18 (`DOC-18`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT TWENTY` (lines `13,166`–`14,016`, `851` source lines). Internal specification title: *GOVSHIELD AI — NATIONAL SECURITY OPERATIONS TECHNOLOGY STACK, SIEM/SOAR, DETECTION ENGINEERING & SECURITY AUTOMATION MASTER PROMPT*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D18-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `18A` | National SOC Technology Inventory & Existing Source-Code Audit | `G-02 / RL-N04 / V-03` | `PARTIALLY VERIFIED` | Mapped to `DOC-18` baseline |
| `18B` | National SIEM Reference Architecture & Capacity Planning | `G-02 / RL-N04 / V-03` | `PARTIALLY VERIFIED` | Mapped to `DOC-18` baseline |
| `18C` | Telemetry Ingestion, Event Normalization & Data Engineering Standard | `G-02 / RL-N04 / V-03` | `PARTIALLY VERIFIED` | Mapped to `DOC-18` baseline |
| `18D` | Detection Engineering Lifecycle & Detection-as-Code Framework | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-18` baseline |
| `18E` | National Detection Use-Case Catalogue & Threat Coverage Matrix | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-18` baseline |
| `18F` | SOAR Architecture, Security Automation Governance & Playbook Catalogue | `G-02 / RL-N04 / V-03` | `PARTIALLY VERIFIED` | Mapped to `DOC-18` baseline |
| `18G` | Security Case Management & Incident Workflow Standard | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-18` baseline |
| `18H` | CTI, Threat Intelligence, Vulnerability & Asset Integration Framework | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-18` baseline |
| `18I` | SOC Dashboards, Operational KPIs, Performance & Resilience Framework | `G-02 / RL-N04 / V-03` | `PROPOSED` | Mapped to `DOC-18` baseline |
| `18J` | Technology Roadmap, Licensing Strategy, Cost Model & Government Acceptance Plan | `G-02 / RL-N04 / V-03` | `TBC` | Mapped to `DOC-18` baseline |

### D18-ADD.2 Mandatory Governance Registers, Inventories & Matrices (7 Captured)

- Detection Use-Case Catalogue
- Defensive SOAR Playbook Catalogue
- RBAC/ABAC and the Document 1 Role-Permission Matrix
- National SOC Technology Inventory
- National Detection Use-Case Catalogue
- Security Automation Governance & Playbook Catalogue
- RACI and Role-Permission Matrix

### D18-ADD.3 SOP, Playbook & Procedure Coverage Checklist (16 Captured)

- [ ] Workflow orchestration.
- [ ] API integrations.
- [ ] Approval engine.
- [ ] Action catalogue.
- [ ] Execution logs.
- [ ] Evidence collection.
- [ ] Audit trail.
- [ ] Failure handling.
- [ ] Rollback.
- [ ] Monitoring.
- [ ] 1. Recommendation only.
- [ ] 2. Human-approved automation.
- [ ] 3. Dual-control automation.
- [ ] 4. Restricted low-risk automation.
- [ ] 17. Automation Governance
- [ ] Defined purpose.

### D18-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- Executive reporting.
- 8. SIEM Interoperability Assessment
- 13. Tune detection logic.
- Create a formal Detection Engineering Standard.
- Audit logging.
- 14. Detection Use-Case Catalogue
- Detection logic description.
- Retry logic.
- Operational reporting.

### D18-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (16 Captured)

- [ ] Ingestion completeness.
- [ ] Event processing latency.
- [ ] Connector health.
- [ ] Detection validation.
- [ ] Alert accuracy.
- [ ] Case management.
- [ ] SOAR approval enforcement.
- [ ] Tenant isolation.
- [ ] Evidence integrity.
- [ ] Availability.
- [ ] Disaster recovery.
- [ ] Auditability.
- [ ] Analyst usability.
- [ ] Security compliance.
- [ ] Measurement method.
- [ ] Test environment.

> **Non-Claim Safeguard (`DOC-18`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_18 -->
