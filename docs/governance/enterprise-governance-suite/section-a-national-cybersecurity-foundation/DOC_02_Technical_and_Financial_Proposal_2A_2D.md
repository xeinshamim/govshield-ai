# Document 2 — National Cybersecurity Platform: Technical & Financial Proposal
## Sub-Deliverables 2A (Technical Proposal), 2B (Financial Proposal Framework), 2C (Pilot Plan), 2D (Assumptions Register)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-02` (Sub-docs: `2A`, `2B`, `2C`, `2D`) |
| **Specification Reference** | `Stranex Core.pdf` pp. 60–91 |
| **Status** | `PROPOSED` (Financial amounts, hardware quotes & commercial pricing marked `TBC` pending formal BoQ/PPR tender) |
| **Cross-References** | `GOVSHIELD-GOV-00`, `GOVSHIELD-GOV-01`, `DOC_03`, `DOC_07`, `DOC_11`, `DOC_33` |

---

## Executive Summary
GovShield AI is designed as a sovereign, multi-tenant national cybersecurity platform supporting Bangladesh Government ministries, divisions, statutory bodies, financial regulators, and Critical Information Infrastructure (CII) operators. **Only implemented repository capabilities are claimed as `VERIFIED`**; hardware procurement costs, cloud/DC hosting bills, staffing salaries, and 5-year TCO values are presented as **structured BoM/TCO frameworks with `TBC` unit rates** rather than invented numbers.

---

## Deliverable 2A — Technical Proposal

### 2A.1 Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Five Secure Portals (Z2–Z4)** | `VERIFIED` | `src/shared/portalAccess.ts`, `apps/console/`, `src/components/CommandPortal.tsx` | Full live sovereign Keycloak federation (`TBC-08`) |
| **Public Zone Z1 Web & Docs** | `VERIFIED` | `apps/corporate-web/`, `src/site/`, `src/server/docsService.ts` | Air-gapped/DMZ edge WAF deployment |
| **Track A Sovereign Backend API** | `VERIFIED` | `services/api/app/` (**60 routes / 53 unique paths**), `packages/contracts/schemas/govshield-api-routes.contract.json` | Live cluster load soak & external VAPT |
| **Telemetry Ingest Pipeline** | `VERIFIED` (code) | `services/ingest/` (Go mTLS/NATS JetStream + dedup + fuzz tests) | Live 5k–10k EPS production soak benchmark |
| **Linux & Windows Endpoint Agents** | `VERIFIED` (code) | `agents/linux-endpoint/` (eBPF C+Go), `agents/windows-endpoint/` (Go+Sysmon+WiX MSI) | EV code-signing & OS certification matrix (`UNVERIFIED`) |
| **Detection Rule Engine & Transpilation** | `VERIFIED` | `services/pysigma_worker/`, `services/api/app/detection/`, `database/migrations/008`, `021` | Live customer SIEM connector bindings |
| **Multi-Tenant PostgreSQL + RLS** | `VERIFIED` (SQL) | `database/migrations/001`–`024` (**85 tables**, `FORCE RLS`, WORM triggers) | Live `NOBYPASSRLS` negative drill in staging |
| **41-Role Governance & ABAC** | `VERIFIED` (code) | `services/api/app/core/governance_rbac.py`, `oidc.py`, `security.py`, `govshield-realm.json` | Live Keycloak realm import & MFA hardware tokens |
| **Warrant Cross-Agency Reads & Legal Holds** | `VERIFIED` (SQL + API) | `023_cross_agency_grants.sql`, `024_forensic_legal_holds.sql`, `handlers/governance_workflows.py` | Judicial workflow SOP ratification (`TBC-03`, `TBC-05`) |
| **National SEV-1 vs. Agency SEV-2–4** | `VERIFIED` (API) | `services/api/app/handlers/incidents.py` | Formal NCA statutory activation directive (`TBC-02`) |
| **Sovereign Local-First AI Gateway** | `VERIFIED` (code) | `services/api/app/ai/`, `src/server/sovereignAiGateway.ts`, `aiKillSwitchService.ts` | Live on-premises GPU/vLLM cluster (`TBC-19`) |
| **Government ITSM / CAB Webhook** | `VERIFIED` (core) | `services/api/app/core/itsm.py` (HTTPS, SSRF-blocked, HMAC-SHA256) | Live Government ITSM sandbox binding (`TBC-10`) |

### 2A.2 Deployment Models Evaluated

| Model | Hosting Boundary | Key Advantages | Key Trade-Offs | Repo Manifest Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Model 1 — National Data Centre (Primary)** | Bangladesh National Data Centre (Tier-III/IV Sovereign Enclave) | Maximum sovereignty, direct Gov backbone proximity | Requires dedicated HW/GPU CapEx & DC lead time | `values-production.yaml`, `values-multidc.yaml` |
| **Model 2 — Government Private Cloud (Air-Gapped)** | Isolated Ministry/Agency sovereign cloud | Zero external internet dependency | Full offline image/model mirroring effort | `values-airgapped.yaml`, `infrastructure/airgap/` |
| **Model 3 — Hybrid Sovereign Model** | Core control/WORM in NDC + lightweight edge collectors in Agency DCs | Lower agency CapEx, phased onboarding | Requires encrypted WAN/VPN mesh & latency SLA | `values-pilot.yaml`, `values-south-asia.yaml` |

### 2A.3 High-Level Target Architecture Diagram

```mermaid
flowchart LR
    subgraph Z1["Zone Z1 — Public / DMZ"]
      CW["Corporate Web (apps/corporate-web)"]
      DP["Public Docs Portal (Allowlisted Only)"]
    end
    subgraph AG["Agency Endpoints & Passive OT"]
      LX["Linux eBPF Agent"]
      WN["Windows Sysmon Agent"]
      OT["OT/SCADA Passive TAP (Read-Only)"]
    end
    subgraph Z2["Zone Z2 — Sovereign Platform Cluster"]
      CON["Console BFF (apps/console)"]
      API["FastAPI Control Plane (60 Routes)"]
      ING["Go mTLS Ingest"]
      NATS["NATS JetStream"]
      PY["PySigma Worker"]
    end
    subgraph Z3["Zone Z3 — Sovereign Data & AI Plane"]
      PG["PostgreSQL 16 + TimescaleDB (FORCE RLS, 001-024)"]
      MO["MinIO S3 Object Lock (WORM Evidence)"]
      RD["Redis (Distributed Revocation & Rate Limit)"]
      KC["Keycloak OIDC + MFA (41 Roles)"]
      VT["Vault Transit / HSM PKCS#11"]
      AI["Local vLLM / Ollama GPU (Egress OFF)"]
    end
    LX & WN & OT -->|mTLS| ING --> NATS --> API
    CON --> API
    API --> PG & MO & RD & KC & VT & AI
    API --> PY
```

### 2A.4 Scalability & Capacity Framework
- Target national scaling parameters (endpoint count, daily GB/TB ingestion, EPS peak, concurrent analysts, GPU throughput, ClickHouse/TimescaleDB tiering) are defined in **`DOC_37`** and validated via **`infrastructure/benchmarks/`** (`UNVERIFIED` in live cluster until Phase 5 soak execution).

---

## Deliverable 2B — Financial Proposal Framework (BoM, Budget, 5-Year TCO & Pricing)

> **Integrity Notice:** No fabricated BDT or USD contract prices are stated below. Unit rates, taxes, duties, and vendor commercial margins are strictly **`TBC`** pending formal Government RFP/BoQ issuance under Bangladesh Public Procurement Rules (PPR).

### 2B.1 Hardware & Software Bill of Materials (BoM) Template

| BoM Category | Line Item | Sizing Basis | Procurement Owner | Unit Cost (BDT/USD) | Total (Year 1) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Compute (Control & SOC)** | Kubernetes Control + Worker Nodes (HA 3-zone) | `DOC_37` sizing | `G-08` / `G-03` | `TBC` | `TBC` |
| **Ingestion & Messaging** | Go Ingest + NATS JetStream HA Nodes | Target EPS | `G-08` / `G-03` | `TBC` | `TBC` |
| **Databases & WORM Storage** | PostgreSQL 16 + TimescaleDB NVMe + MinIO WORM HDD/S3 | Retention Policy (`TBC-05`) | `G-08` / `G-06` | `TBC` | `TBC` |
| **Sovereign AI Compute** | On-Premises GPU Nodes (vLLM/Ollama local inference) | Concurrent AI triage (`TBC-19`) | `G-08` / `G-03` | `TBC` | `TBC` |
| **Security Hardware** | Sovereign HSM (FIPS 140-3 Level 3 / PKCS#11) + Hardware MFA Keys | Key ceremony quorum (`TBC-20`) | `G-05` / `G-07` | `TBC` | `TBC` |
| **Network & Edge** | WAF, DDoS Mitigation, Load Balancers, Agency VPN/MPLS | Peak bandwidth | `G-08` | `TBC` | `TBC` |
| **DR Site Replication** | Secondary Sovereign DR Cluster + Encrypted Offsite Backup | BIA RTO/RPO (`TBC-12`) | `G-10` / `G-08` | `TBC` | `TBC` |
| **Software & Licensing** | GovShield AI Platform License + Support + OSS Components | Tier/Agency/Endpoint metric | `G-07` / Vendor | `TBC` | `TBC` |
| **Independent Assurance** | Accredited VAPT (`I-01`), ISO/SOC2 Audit (`I-02`), DR Witness (`I-04`) | Annual + major releases | `G-09` / `G-07` | `TBC` | `TBC` |

### 2B.2 Five-Year TCO & Budget Envelope Structure

| Cost Line | Year 1 (Pilot + Build) | Year 2 (Wave 1) | Year 3 (National Scale) | Year 4 (Steady State) | Year 5 (Refresh/Exit Opt.) | 5-Year Total |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CapEx (HW, HSM, GPU, DR)** | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` |
| **Software Licensing / Subscription** | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` |
| **Managed Ops / Surge SOC Staffing** | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` |
| **Power, Cooling, Rack & Bandwidth** | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` |
| **Training, Cyber Range & Certs** | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` |
| **Independent VAPT & Audit** | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` |
| **Contingency Reserve (%)** | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` | `TBC` |

### 2B.3 Commercial Pricing & Cost Optimization Options
- **Option A — Perpetual Sovereign License + Annual Support & Maintenance (AMC)**
- **Option B — Tiered Annual Subscription (Per-Agency / Per-Endpoint Band)**
- **Option C — Phased Pilot-to-National Conversion Credit** (pilot fee credited against national contract upon passing Gate G6)
- **Optimization Levers:** Shared multi-tenant sovereign Kubernetes cluster with RLS isolation (avoids siloed stacks per agency), open-source core stack (PostgreSQL, NATS, Keycloak, PySigma, Grafana/Prometheus), tiered cold archival for WORM logs, and phased Government workforce localization (`DOC_10`).

---

## Deliverable 2C — Pilot Implementation Plan Summary
Full operational detail resides in **`DOC_03` (`3A–3G`)**. Summary scope:
- **Duration:** 6-month structured pilot (Months 1–2 Foundation & Hardening, Months 3–4 Agency Onboarding & Integration, Month 5 Independent VAPT & Load Soak, Month 6 Operational Handover & Government Acceptance Gate G6).
- **Mandatory Dual Pilot Tracks (`VERIFIED` in repo `services/api/app/pilots/`):** `government_reference_track` and `bank_revenue_track`.

---

## Deliverable 2D — Technical & Financial Assumptions Register

| ID | Assumption | Category | Risk if Invalidated | Validation Owner | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ASM-01` | Government supplies sovereign DC racks, power, cooling, and L3/WAN connectivity | Infrastructure | Pilot delay & cost overrun | `G-08` / `G-03` | `TBC` |
| `ASM-02` | External internet egress for AI inference remains OFF by default | Security / Legal | Sovereignty policy breach | `G-01` / `G-06` | `VERIFIED` (code) / `TBC` (policy) |
| `ASM-03` | Live hardware HSM & PKI root ceremony will be provisioned prior to prod cutover | Crypto | Unsigned artifacts / key exposure | `G-05` (`TBC-20`) | `UNVERIFIED` |
| `ASM-04` | Independent VAPT (`I-01`) and DR Witness (`I-04`) are procured separately from Vendor | Assurance | Conflict of interest | `G-07` / `G-09` | `PROPOSED` |
| `ASM-05` | Tax, VAT, import duty exemptions for Government cybersecurity HW confirmed by NBR/Ministry | Financial | 5-year TCO variance | `G-07` | `TBC` |
| `ASM-06` | OT/SCADA agency telemetry remains strictly passive (span/TAP) during Pilot | Safety | Industrial safety hazard | `G-02` / Sector CII | `VERIFIED` (code hard `403`) |

---

<!-- SOURCE-ADDENDUM-START: DOC_02 -->
## Source Specification Reconciliation Addendum — Document 2 (`DOC-02`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT TWO` (lines `1,714`–`2,648`, `935` source lines). Internal specification title: *NATIONAL CYBERSECURITY PLATFORM — TECHNICAL & FINANCIAL PROPOSAL*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D02-ADD.1 Complete Sub-Deliverable Register (4 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `2A` | Technical Proposal DOCX + PDF | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-02` baseline |
| `2B` | Financial Proposal XLSX + PDF | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-02` baseline |
| `2C` | Pilot Implementation Plan DOCX + PDF | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-02` baseline |
| `2D` | Assumptions Register XLSX + PDF | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-02` baseline |

### D02-ADD.2 Mandatory Governance Registers, Inventories & Matrices (1 Captured)

- Explain the risk-rating methodology.

### D02-ADD.4 Operational Templates, Forms & Checklists (11 Captured)

- Target: Government of Bangladesh, National Data Center, Relevant Ministries, Government Agencies and Critical Information Infrastructure Operators
- 5. What infrastructure, technology, integrations and human resources are required.
- 10. How technical, security and financial performance will be independently evaluated.
- The final proposal must be suitable for Government technical evaluation, budget planning, procurement discussions and pilot approval.
- Logical architecture diagram.
- Management plane architecture.
- Data plane architecture.
- Capacity planning.
- 37. DOCUMENT 2C — PILOT IMPLEMENTATION AND ACCEPTANCE PLAN
- Six-month implementation plan.
- Security assessment.

### D02-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (16 Captured)

- [ ] Endpoint onboarding.
- [ ] Telemetry coverage.
- [ ] Detection quality.
- [ ] False-positive handling.
- [ ] Alert processing.
- [ ] Incident escalation.
- [ ] Platform availability.
- [ ] Agency isolation.
- [ ] Role-based authorization.
- [ ] Audit completeness.
- [ ] Evidence integrity.
- [ ] Backup restoration.
- [ ] Disaster recovery.
- [ ] Training.
- [ ] Documentation.
- [ ] Operational handover.

> **Non-Claim Safeguard (`DOC-02`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_02 -->
