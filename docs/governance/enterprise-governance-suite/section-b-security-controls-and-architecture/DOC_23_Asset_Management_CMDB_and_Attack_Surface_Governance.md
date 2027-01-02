# Document 23 — National Cybersecurity Asset Management, CMDB & Attack Surface Governance

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-23` |
| **Specification Reference** | `Stranex Core.pdf` pp. 590–614 |
| **Status** | `PARTIALLY VERIFIED` (`006_national_asset_registry.sql`, `011_security_cases_and_asm.sql` verified; live DC CMDB population `UNVERIFIED`) |

## 1. Authoritative Asset Inventory Domains
- **Endpoints & Servers:** Linux eBPF & Windows Sysmon enrolled hosts (`006_national_asset_registry.sql`, `015` device registry).
- **Software & Container Artifacts:** CycloneDX SBOMs, pinned `@sha256:` images, Python/Node/Go lockfiles (`DOC_28`).
- **Applications & APIs:** Track A `60` FastAPI routes, Console BFF `25` routes, Public Zone Z1 routes (`govshield-api-routes.contract.json`).
- **Cloud / K8s / Network Assets:** Terraform state, Helm release configs, ingress endpoints, firewalls, VPN peers, PKI certs.
- **OT / SCADA Assets:** Passive discovery catalog only (zero active scanning/probing on industrial segments, `DOC_16`).

## 2. Attack Surface Management (ASM) & Shadow IT Controls
- **Authorized ASM (`011`):** Continuous external inventory of approved public domains (`Zone Z1`), TLS expiry, exposed ports, DNS/BGP anomalies.
- **Asset Criticality Tiers:** `Tier-0` (National CII/Identity/WORM), `Tier-1` (Core Ministry/Financial), `Tier-2` (Internal Agency), `Tier-3` (Dev/Non-Prod).
- **Configuration Baseline & Drift:** Automated checksum/Helm template validation (`verify-production-release.sh`) & periodic CMDB reconciliation.

---

<!-- SOURCE-ADDENDUM-START: DOC_23 -->
## Source Specification Reconciliation Addendum — Document 23 (`DOC-23`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT TWENTY-FIVE` (lines `17,180`–`17,883`, `704` source lines). Internal specification title: *DOCUMENT 23 — NATIONAL CYBERSECURITY ASSET MANAGEMENT, CONFIGURATION MANAGEMENT, CMDB & ATTACK SURFACE GOVERNANCE FRAMEWORK*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D23-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `23A` | National Asset Governance Charter | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-23` baseline |
| `23B` | Enterprise Asset Classification and Inventory Standard | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-23` baseline |
| `23C` | National CMDB Architecture and Data Model | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-23` baseline |
| `23D` | Asset Discovery and Reconciliation Architecture | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-23` baseline |
| `23E` | Configuration Management and Drift Detection Standard | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-23` baseline |
| `23F` | National Attack Surface Management Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-23` baseline |
| `23G` | Asset Risk and Vulnerability Correlation Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-23` baseline |
| `23H` | Software Asset and Supply Chain Inventory Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-23` baseline |
| `23I` | Asset Monitoring, Reporting and KPI/KRI Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-23` baseline |
| `23J` | Implementation Roadmap and Government Acceptance Pack | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-23` baseline |

### D23-ADD.2 Mandatory Governance Registers, Inventories & Matrices (2 Captured)

- Enterprise Asset Classification and Inventory
- Software Asset and Supply Chain Inventory

### D23-ADD.3 SOP, Playbook & Procedure Coverage Checklist (7 Captured)

- [ ] Phase 6 — Validation and acceptance
- [ ] Validate inventory completeness.
- [ ] Test authorization.
- [ ] Validate agency isolation.
- [ ] Verify discovery.
- [ ] Verify configuration controls.
- [ ] Conduct independent assessment.

### D23-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- Existing dashboard and reporting modules.
- Authorized technology vendor.
- 9. Who can access asset information.
- DNS records.
- Certificates.
- 5.5 Data and Information Assets
- Security logs.
- Discovery Source Source of record
- DNS and certificate inventories.

> **Non-Claim Safeguard (`DOC-23`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_23 -->
