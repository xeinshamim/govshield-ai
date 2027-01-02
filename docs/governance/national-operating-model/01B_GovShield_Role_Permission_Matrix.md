# GOVSHIELD AI ECOSYSTEM
# DOCUMENT 1B — TECHNICAL ROLE-PERMISSION & AUTHORIZATION MATRIX

---

## DOCUMENT CONTROL & CLASSIFICATION

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-GOV-01B` |
| **Document Title** | Technical Role-Permission Matrix (RBAC + ABAC + Resource-Level Authorization) — Bangladesh Sovereign Government Edition |
| **Classification** | Confidential – Draft for Government Review |
| **Version** | `1.0` |
| **Status** | **PROPOSED** – Grounded in Verified Phase 0 Codebase Baseline; Proposed Role Expansion Requires Explicit Phase 4 Change Approval |
| **Document Owner** | Government Information Security Officer (GISO) & Government Platform Owner (`TBC`) |
| **Parent Charter** | `01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`) |
| **Verified Baseline Sources** | `src/shared/portalAccess.ts`, `src/localization/platformCatalog.ts`, `services/api/app/core/security.py`, `security/RBAC_MATRIX.md`, `src/server/rbacTaxonomyAdapter.ts`, `src/server/authMiddleware.ts`, `src/server/criticalActionAuthService.ts`, `packages/contracts/schemas/govshield-api-routes.contract.json`, `database/migrations/001`–`022` |
| **Delivery Format Note** | Structured worksheet-ready Markdown tables. Binary `.xlsx`/`.pdf` libraries are unavailable in this read-only workspace; all matrices map directly to workbook sheets (`Roles`, `Portals`, `Modules`, `TrackA_APIs`, `TrackB_APIs`, `Resources`, `Privileged_Actions`, `ABAC_Deny`, `Tests_Traceability`). |

> **CRITICAL DISTINCTION:** Organizational accountability (`A` in Document 1A RACI) **never** automatically grants technical execution permissions in this matrix. For example, an Agency Head or NCGB Chair is Accountable for national/agency risk decisions without holding technical database write, SOAR execution, or superadmin privileges.

---

## 1. AUTHORIZATION ARCHITECTURE (RBAC + ABAC + RESOURCE-LEVEL)

GovShield AI enforces a multi-layered, fail-closed authorization pipeline (`VERIFIED` core architecture in `services/api/app/core/security.py`, `src/server/authMiddleware.ts`, `src/server/portalAuthorizationService.ts`, and PostgreSQL `FORCE ROW LEVEL SECURITY` in `database/migrations/002`, `013`, `014`, `015`, `016`, `018`, `022`):

| Authorization Concept | Formal Definition | Repository Implementation Status |
| :--- | :--- | :--- |
| **Subject** | Verified human operator (`sub`/`uid`), workload (`agent_ingestor` mTLS cert), or service account | `VERIFIED` (`ActorPrincipal` in `security.py`; `VerifiedServerIdentity` in `authMiddleware.ts`) |
| **Role (RBAC)** | Coarse-to-granular job-function identity mapped from Keycloak `realm_access.roles` or server governance store | `VERIFIED` (6 Track A roles + 11 Track B roles bridged by `rbacTaxonomyAdapter.ts`); 41-role national taxonomy is `PROPOSED` |
| **Permission** | Canonical `resource:action` capability (e.g., `alerts:triage`, `audit_logs:read`, `rules:manage`) | `VERIFIED` (10 Track A permissions in `security.py`: `tenants:manage`, `agents:enroll`, `events:ingest`, `events:read`, `alerts:read`, `alerts:triage`, `rules:manage`, `ai:analyze`, `audit_logs:read`, `licensing:verify`); granular resource-action expansion is `PROPOSED` |
| **Resource** | Governed data entity (Alert, Incident, Case, WORM Evidence, Sigma Rule, Tenant, AI Model, Audit Chain) | `VERIFIED` across 81 PostgreSQL tables (`migrations 001`–`022`) |
| **Action** | Operation verb: `Read`, `Create`, `Update`, `Delete` (WORM-denied on audit/evidence), `Approve`, `Publish`, `Export`, `Execute`, `Admin` | `VERIFIED` (core verbs + `WORM_PROHIBITED_PERMISSIONS`) |
| **Tenant / Agency Scope** | Cryptographic UUID boundary isolating each Ministry/Agency/CII entity (`tenant_id` / `org_id`) | `VERIFIED` (`authorize_action()` ABAC check + PostgreSQL `app.current_tenant_id` RLS) |
| **Environment** | Deployment trust tier (`dev`, `integration`, `sectest`, `staging`, `pilot`, `production`, `dr`, `airgapped`) | `VERIFIED` (11 Helm overlays); environment claim binding in JWT is `PROPOSED` |
| **Context (ABAC)** | MFA verified (`mfa_verified`), step-up freshness, assignment status/TTL (`ACTIVE` & unexpired), data classification, OT passive lock, break-glass ticket | `VERIFIED` (MFA, TTL, tenant match, OT 403); clearance & network-context claims `PROPOSED` |
| **Approval (Four-Eyes)** | Independent second-actor approval (`requesterUid !== approverUid`) + SHA-256 payload binding + single-use anti-replay | `VERIFIED` (`criticalActionAuthService.ts`, `services/api/app/approvals/`, `migrations 002`, `015`) |
| **Policy Enforcement Point (PEP)** | Console BFF CSRF/session guard + FastAPI/Express route middleware + PostgreSQL RLS + MinIO Object Lock | `VERIFIED` |
| **Policy Decision Point (PDP)** | `PortalAssignmentRegistry` + `authorize_action()` + `CriticalActionAuthService` + `IdentityGovernanceService` | `VERIFIED` (centralized external OPA/Cedar PDP optional `PROPOSED`) |

---

## 2. COMPLETE 41-ROLE GOVERNANCE CATALOGUE (MAPPED TO VERIFIED BASELINE)

**Honesty & Anti-Fabrication Rule:** Currently, Track A (`services/api/app/core/security.py` & `govshield-realm.json`) implements **6 canonical roles** (`platform_superadmin`, `tenant_admin`, `soc_lead`, `soc_analyst`, `auditor_readonly`, `agent_ingestor`), and Track B (`identityGovernanceService.ts` / `rbacTaxonomyAdapter.ts`) implements **11 roles** (`PLATFORM_SUPER_ADMIN`, `ORG_ADMIN`, `SOC_MANAGER`, `SOC_ANALYST`, `DETECTION_ENGINEER`, `FORENSIC_INVESTIGATOR`, `AUDITOR`, `SECURITY_AUDITOR`, `CISO_VIEWER`, `SOAR_OPERATOR`, `READ_ONLY`/`AUTHENTICATED_OPERATOR`/`SERVICE_INGESTOR`). The table below maps all **41 required National Governance roles** transparently to current verified implementation vs. proposed Phase 4 expansion.

| Role ID | Governance Role Name | Category | Deployment Mode | Current Verified Track A Mapping | Current Verified Track B Mapping | MFA Required | Implementation Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `RL-N01` | National Command Authority | National | Mandatory (Govt) | `platform_superadmin` *(scoped to `command` via assignment)* | `PLATFORM_SUPER_ADMIN` *(or explicit `command` grant)* | **Mandatory + Step-Up** | `PROPOSED` (dedicated role); `PARTIALLY VERIFIED` (via `command` portal assignment) |
| `RL-N02` | National Platform Administrator | National | Mandatory | `platform_superadmin` | `PLATFORM_SUPER_ADMIN` | **Mandatory + Step-Up** | `VERIFIED` |
| `RL-N03` | National Security Administrator (GISO) | National | Mandatory | `platform_superadmin` *(split from ops in Phase 4)* | `PLATFORM_SUPER_ADMIN` | **Mandatory + Step-Up** | `PROPOSED` (dedicated split from `RL-N02`) |
| `RL-N04` | National SOC Director | National | Mandatory (Govt) | `soc_lead` *(multi-tenant/command grant)* | `SOC_MANAGER` + `command` grant | **Mandatory** | `PARTIALLY VERIFIED` (cross-tenant NSOC role `PROPOSED`) |
| `RL-N05` | National SOC Manager | National | Mandatory | `soc_lead` | `SOC_MANAGER` | **Mandatory** | `VERIFIED` (single-tenant); cross-agency scope `PROPOSED` |
| `RL-N06` | National SOC L1 Analyst | National | Mandatory | `soc_analyst` | `SOC_ANALYST` | Recommended -> **Mandatory** | `VERIFIED` (single-tenant); national L1 queue `PROPOSED` |
| `RL-N07` | National SOC L2 Analyst | National | Mandatory | `soc_analyst` | `SOC_ANALYST` / `SOAR_OPERATOR` | **Mandatory** | `PARTIALLY VERIFIED` (L1/L2 separation `PROPOSED`) |
| `RL-N08` | National SOC L3 Analyst | National | Mandatory | `soc_lead` *(read/hunt subset)* | `SOC_MANAGER` / `FORENSIC_INVESTIGATOR` | **Mandatory** | `PROPOSED` |
| `RL-N09` | National Incident Commander | National | Mandatory (Govt) | `soc_lead` + `command` assignment | `SOC_MANAGER` + `command` assignment | **Mandatory + Step-Up** | `PROPOSED` |
| `RL-N10` | National Auditor | National | Mandatory | `auditor_readonly` *(national scope)* | `AUDITOR` / `SECURITY_AUDITOR` | **Mandatory** | `VERIFIED` (tenant-scoped); cross-agency national read `PROPOSED` |
| `RL-A01` | Agency Head | Agency | Mandatory | `auditor_readonly` *(exec view)* | `CISO_VIEWER` | **Mandatory** | `PROPOSED` (dedicated executive approval role) |
| `RL-A02` | Agency CISO | Agency | Mandatory | `tenant_admin` *(exec/governance subset)* | `CISO_VIEWER` / `ORG_ADMIN` | **Mandatory + Step-Up** | `VERIFIED` (Track B `CISO_VIEWER`); Track A dedicated `PROPOSED` |
| `RL-A03` | Agency Administrator | Agency | Mandatory | `tenant_admin` | `ORG_ADMIN` | **Mandatory** | `VERIFIED` |
| `RL-A04` | Agency SOC Manager | Agency | Mandatory | `soc_lead` | `SOC_MANAGER` | **Mandatory** | `VERIFIED` |
| `RL-A05` | Agency SOC L1 | Agency | Mandatory | `soc_analyst` | `SOC_ANALYST` | **Mandatory** *(proposed upgrade from recommended)* | `VERIFIED` |
| `RL-A06` | Agency SOC L2 | Agency | Optional (Large Agency) | `soc_analyst` | `SOC_ANALYST` / `SOAR_OPERATOR` | **Mandatory** | `PARTIALLY VERIFIED` |
| `RL-A07` | Agency Incident Commander | Agency | Mandatory | `soc_lead` | `SOC_MANAGER` | **Mandatory + Step-Up** | `PROPOSED` |
| `RL-A08` | Agency Forensic Investigator | Agency | Mandatory | `soc_analyst` + `forensics` assignment | `FORENSIC_INVESTIGATOR` | **Mandatory** | `VERIFIED` (Track B); dedicated Track A role `PROPOSED` |
| `RL-A09` | Agency Evidence Custodian | Agency | Mandatory (Forensics) | `soc_lead` *(custody subset)* | `FORENSIC_INVESTIGATOR` *(SoD split proposed)* | **Mandatory + Step-Up** | `PROPOSED` (SoD split from Investigator) |
| `RL-A10` | Agency Auditor | Agency | Mandatory | `auditor_readonly` | `AUDITOR` | **Mandatory** | `VERIFIED` |
| `RL-S01` | Detection Engineer | Specialist | Mandatory | `soc_lead` *(rules portal)* | `DETECTION_ENGINEER` | **Mandatory** | `VERIFIED` (Track B); Track A split `PROPOSED` |
| `RL-S02` | Rule Reviewer | Specialist | Mandatory (4-Eyes) | `soc_lead` *(non-author peer)* | `DETECTION_ENGINEER` / `SOC_MANAGER` (≠ author) | **Mandatory** | `PARTIALLY VERIFIED` (SoD enforced on approve) |
| `RL-S03` | Rule Approver | Specialist | Mandatory (4-Eyes) | `soc_lead` (≠ author) | `SOC_MANAGER` (≠ author) | **Mandatory + Step-Up** | `VERIFIED` (4-eyes check); dedicated role `PROPOSED` |
| `RL-S04` | Rule Publisher | Specialist | Optional / Deployment-Dependent | `soc_lead` | `DETECTION_ENGINEER` / `SOC_MANAGER` | **Mandatory + Step-Up** | `PROPOSED` |
| `RL-S05` | Forensic Investigator (National) | Specialist | Optional (NSOC) | `soc_analyst` + `forensics` assignment | `FORENSIC_INVESTIGATOR` | **Mandatory** | `PARTIALLY VERIFIED` |
| `RL-S06` | Evidence Custodian (National) | Specialist | Optional (NSOC) | None (distinct) | None (distinct) | **Mandatory + Step-Up** | `PROPOSED` |
| `RL-S07` | AI Governance Officer | Specialist | Mandatory (AI) | `platform_superadmin` *(AI gov subset)* | `PLATFORM_SUPER_ADMIN` *(AI gov subset)* | **Mandatory + Step-Up** | `PROPOSED` (dedicated role) |
| `RL-S08` | AI Model Administrator | Specialist | Mandatory (AI) | `platform_superadmin` *(model rollout subset)* | `PLATFORM_SUPER_ADMIN` | **Mandatory + Step-Up** | `PROPOSED` (dedicated role) |
| `RL-S09` | Compliance Officer | Specialist | Mandatory | `auditor_readonly` + assurance write | `AUDITOR` / `ORG_ADMIN` | **Mandatory** | `PROPOSED` |
| `RL-S10` | Risk Manager | Specialist | Optional | `auditor_readonly` + risk register | `CISO_VIEWER` / `ORG_ADMIN` | **Mandatory** | `PROPOSED` |
| `RL-V01` | Vendor Service Manager | Vendor | Contract-Dependent | None (No prod portal access) | None | **Mandatory** *(ticketing only)* | `PROPOSED` (zero prod access) |
| `RL-V02` | Vendor Platform Engineer | Vendor | Contract-Dependent (JIT) | `TEMPORARY` scoped grant only | `TEMPORARY` scoped grant only | **Mandatory + Step-Up** | `PARTIALLY VERIFIED` (via `TEMPORARY` assignment TTL) |
| `RL-V03` | Vendor DevSecOps Engineer | Vendor | Contract-Dependent (JIT) | `TEMPORARY` CAB-ticketed grant only | `TEMPORARY` CAB-ticketed grant only | **Mandatory + Step-Up** | `PARTIALLY VERIFIED` (via `TEMPORARY` assignment TTL) |
| `RL-V04` | Vendor Infrastructure Engineer | Vendor | Optional (Managed Infra) | `TEMPORARY` infra-only JIT | None | **Mandatory + Step-Up** | `PROPOSED` |
| `RL-V05` | Vendor Database Engineer | Vendor | Contract-Dependent (JIT) | `TEMPORARY` CAB-ticketed DBA JIT | None | **Mandatory + Step-Up** | `PROPOSED` |
| `RL-V06` | Vendor Security Engineer | Vendor | Contract-Dependent | Staging / read-only vuln scans | None | **Mandatory** | `PROPOSED` |
| `RL-V07` | Vendor Support Engineer | Vendor | Contract-Dependent (JIT) | `TEMPORARY` read-only diagnostic JIT | `TEMPORARY` diagnostic JIT | **Mandatory + Step-Up** | `PARTIALLY VERIFIED` |
| `RL-V08` | Vendor Incident Response Engineer | Vendor | Optional (SEV-1 Surge) | `EMERGENCY` ticket-linked JIT (≤240m) | `EMERGENCY` ticket-linked JIT (≤240m) | **Mandatory + Step-Up** | `VERIFIED` (EMERGENCY TTL mechanism); vendor tag `PROPOSED` |
| `RL-I01` | Independent VAPT Assessor | Independent | Periodic (Time-Bound) | External Assessor Grant (`READ_ONLY`) | `soc.assurance_assessor_grants` (`VAPT`) | **Mandatory** | `VERIFIED` (Track B `migration 019`); Track A parity `PROPOSED` |
| `RL-I02` | Independent Auditor | Independent | Periodic (Time-Bound) | `auditor_readonly` (TTL-bound) | `soc.assurance_assessor_grants` (`ISO27001_2022`) | **Mandatory** | `VERIFIED` (Track B); Track A TTL assessor grant `PROPOSED` |
| `RL-I03` | Independent Compliance Reviewer | Independent | Periodic (Time-Bound) | `auditor_readonly` (TTL-bound) | `soc.assurance_assessor_grants` (`SOC2_TYPE_II`) | **Mandatory** | `VERIFIED` (Track B); Track A TTL assessor grant `PROPOSED` |
| *(Sys)* | *Machine Identity: `agent_ingestor`* | Workload | Mandatory | `agent_ingestor` (mTLS X.509) | `SERVICE_INGESTOR` | **mTLS Cert** | `VERIFIED` (`events:ingest` ONLY) |

---

## 3. PORTAL-LEVEL PERMISSION MATRIX (5 SECURE PORTALS + 2 PUBLIC APPS)

**Zero-Exposure Rule (`VERIFIED`):** Users **only** see portals and modules explicitly returned by `GET /api/v1/navigation` (`PortalAssignmentRegistry.resolve_for_actor()`). Unassigned users see zero portals (`assignmentSource: 'NONE'`). No global "All Modules" directory is exposed by default. Frontend portal hiding is strictly UX; backend middleware (`authorize_portal_access` / `requirePortalAccess`) is authoritative.

**Legend:** `V` = Portal Visible · `R` = Read · `W` = Write/Mutate · `AP` = Approve (4-Eyes) · `AD` = Admin · `—` = **Explicit Deny** · `(JIT)` = Time-Bound Ticketed Access Only · `(RO)` = Time-Bound Read-Only Grant

| Role / Role Group | Public: Corporate Web & Public Docs (Zone Z1) | Portal 1: Command Portal (`command`) | Portal 2: SOC Analyst Console (`soc`) | Portal 3: AI Forensic Studio (`forensics`) | Portal 4: AI Rule Builder (`rules`) | Portal 5: Executive CISO & Governance (`executive`) | Default Scope |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Unauthenticated / Public** | V, R (Public Z1 only) | — | — | — | — | — | Public Zone Z1 |
| **Unassigned Authenticated (`READ_ONLY`/`AUTHENTICATED_OPERATOR`)** | V, R | — | — | — | — | — | **Default-Deny (`[]`)** |
| **National Command Authority (`RL-N01`)** | V, R | **V, R, W, AP** | V, R *(normalized)* | V, R *(dossiers)* | — | V, R, AP | National (Authorized) |
| **National Platform Admin (`RL-N02`)** | V, R | V, R, W, AD | V, R, AD *(ops)* | V, R *(audit only — no WORM delete)* | V, R | V, R, W, AD | Global Platform (MFA + Step-Up) |
| **National Security Admin / GISO (`RL-N03`)** | V, R | V, R, AP, AD | V, R | V, R *(audit)* | V, R, AP | V, R, W, AP, AD | Global Security Governance |
| **National SOC Director (`RL-N04`)** | V, R | V, R, W *(ops/intel)* | V, R, W, AP | V, R | V, R, AP | V, R | National SOC (Policy-Filtered) |
| **National SOC Manager (`RL-N05`)** | V, R | — *(unless granted)* | V, R, W, AP | V, R, W | V, R, AP | — | National SOC |
| **National SOC L1 (`RL-N06`)** | V, R | — | V, R, W *(triage only)* | — | — | — | National Normalized Queue |
| **National SOC L2 (`RL-N07`)** | V, R | — | V, R, W *(investigate/dry-run)* | V, R *(linked cases)* | V, R *(draft only)* | — | National Normalized Queue |
| **National SOC L3 (`RL-N08`)** | V, R | — | V, R, W *(hunt)* | V, R, W *(authorized)* | V, R, W *(draft)* | — | Authorized Multi-Agency |
| **National Incident Commander (`RL-N09`)** | V, R | V, R, W *(incident domain)* | V, R, W, AP *(SEV-1)* | V, R | — | — | Active SEV-1 Scope |
| **National Auditor (`RL-N10`)** | V, R | V, R *(audit/reporting)* | V, R *(read-only)* | V, R *(audit ledger)* | V, R *(read-only)* | V, R *(compliance)* | National Read-Only |
| **Agency Head (`RL-A01`)** | V, R | — | — | V, R, AP *(export sign-off)* | — | V, R, AP *(risk)* | Own Agency Tenant |
| **Agency CISO (`RL-A02`)** | V, R | — | V, R | V, R, AP | V, R | **V, R, W, AP** | Own Agency Tenant |
| **Agency Administrator (`RL-A03`)** | V, R | — | V, R *(asset registry)* | — | — | V, R, W, AD *(no `platform_admin`)* | Own Agency Tenant |
| **Agency SOC Manager (`RL-A04`)** | V, R | — | V, R, W, AP | V, R, W | V, R, AP | — | Own Agency Tenant |
| **Agency SOC L1 (`RL-A05`)** | V, R | — | V, R, W *(triage)* | — | — | — | Own Agency Tenant |
| **Agency SOC L2 (`RL-A06`)** | V, R | — | V, R, W *(investigate)* | — | — | — | Own Agency Tenant |
| **Agency Incident Commander (`RL-A07`)** | V, R | — | V, R, W, AP *(local containment)* | V, R | — | — | Own Agency Tenant |
| **Agency Forensic Investigator (`RL-A08`)** | V, R | — | V, R *(case context)* | **V, R, W** *(no delete/export)* | — | — | Own Agency Tenant |
| **Agency Evidence Custodian (`RL-A09`)** | V, R | — | — | **V, R, W, AP** *(custody/seal)* | — | — | Own Agency Tenant |
| **Agency Auditor (`RL-A10`)** | V, R | — | V, R *(read-only)* | V, R *(audit)* | — | V, R *(compliance)* | Own Agency Tenant |
| **Detection Engineer (`RL-S01`)** | V, R | — | V, R *(telemetry)* | — | **V, R, W** *(no self-approve)* | — | Assigned Scope |
| **Rule Reviewer / Approver / Publisher (`RL-S02`–`04`)** | V, R | — | — | — | **V, R, AP** *(Publisher: Publish)* | — | Assigned Scope (SoD ≠ Author) |
| **AI Governance Officer / Model Admin (`RL-S07`–`08`)** | V, R | V, R *(AI gov)* | — | — | V, R *(AI prompts)* | V, R, W, AP *(kill switch/models)* | Platform AI Governance |
| **Compliance Officer / Risk Manager (`RL-S09`–`10`)** | V, R | — | — | V, R *(audit)* | — | V, R, W *(assurance/risks)* | Assigned Scope |
| **Vendor Roles (`RL-V01`–`V08`)** | V, R | — | `(JIT)` *(L3/IR surge only)* | — *(Zero raw evidence)* | `(JIT)` *(pySigma bugfix)* | `(JIT)` *(diag/SRE only)* | **Zero Standing Access** |
| **Independent Assessors (`RL-I01`–`I03`)** | V, R | — | — | `(RO)` *(WORM verify)* | — | `(RO)` *(Assurance Vault)* | Time-Bound Read-Only Grant |
| **`agent_ingestor` (Machine mTLS)** | — | — | — *(API ingest only)* | — | — | — | Single Tenant Ingest Only |

---

## 4. COMPLETE MODULE-LEVEL PERMISSION MATRIX (ALL 36 CONSOLE MODULES + 10 COMMAND DOMAINS)

Every module below is **VERIFIED** directly from `src/shared/portalAccess.ts` and `src/localization/platformCatalog.ts`.

### 4.1 Portal 1 — Command Portal Modules (10 Domains + Legacy Domain Views — `VERIFIED`)

| Module ID | Portal | Module / Domain Name | Resource Type | Read | Create | Update | Delete | Approve | Publish | Export | Admin | Role Eligibility | Scope | Approval Required | Audit |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: | :---: |
| `cmd_national_overview` (`overview`) | `command` | National Cyber Command Center | National Posture | NCA, N-Admin, GISO, NSOC Dir, N-Aud | — | — | — | — | — | NCA, N-Aud | N-Admin | `RL-N01`–`04`, `N09`, `N10` | National (Aggregated) | No (Export: Yes) | Yes |
| `cmd_agency_coordination` (`comms`) | `command` | Agency Coordination Center | Bulletins / Comms | NCA, GPO, NSOC Dir, N-IC | NCA, NSOC Dir, N-Coord | Author | — | NCA *(national)* | NCA, NSOC Dir | Yes | N-Admin | `RL-N01`, `N04`, `N07` | Multi-Agency | For National Broadcast | Yes |
| `cmd_incident_command` | `command` | National Incident Command | SEV-1 Incidents | NCA, N-IC, NSOC Dir, GISO | N-IC, NSOC Dir | N-IC | **Deny** | **NCA** *(declare/close)* | NCA | NCA | N-Admin | `RL-N01`, `N04`, `N09` | Declared SEV-1 | **Mandatory** | Yes |
| `cmd_cii_oversight` | `command` | Critical Infrastructure Oversight | CII Sector Posture | NCA, NSOC Dir, GISO, N-Aud | — | GISO *(tiering)* | — | NCA | — | NCA | N-Admin | `RL-N01`, `N03`, `N04`, `N10` | National CII | Export: Yes | Yes |
| `cmd_threat_intel` (`risks`) | `command` | National Threat & Risk Intelligence | National Risk / Intel | NCA, NSOC Dir, GISO, Risk Mgr | NSOC Intel, Risk Mgr | Risk Mgr | — | **NCGB/NCA** *(risk accept)* | NSOC Dir | NCA | N-Admin | `RL-N01`, `N03`, `N04`, `S10` | National | Risk Accept: Mandatory | Yes |
| `cmd_ops_coordination` | `command` | National Operations & Response Coordination | Cross-Agency Tasks | NCA, NSOC Dir/Mgr, N-Coord | NSOC Mgr, N-Coord | Assigned | — | NCA / N-IC | — | Yes | N-Admin | `RL-N01`, `N04`, `N05`, `N07`, `N09` | Multi-Agency | Containment: 4-Eyes | Yes |
| `cmd_strategic_governance` (`roadmap`, `phases`, `gates`) | `command` | Strategic Governance & Policy | National Policies / Gates | NCA, GPO, GISO, N-Aud | GPO, GISO | GPO, GISO | **Deny** | **NCGB** | GPO | Yes | N-Admin | `RL-N01`–`03`, `N10`, `S09` | National | Policy Change: 4-Eyes | Yes |
| `cmd_platform_sre` (`backup`, `logs`) | `command` | Platform Operations & SRE Command | Backups / Health / Logs | GSO, N-Admin, GISO, N-Aud | GSO / GDC | GSO | **Deny (Logs)** | GSO *(drill)* / BC-DR *(failover)* | — | GSO | N-Admin | `RL-N02`, `N03`, `N10`, `V02`(JIT) | Platform Infra | DR Failover: Mandatory | Yes |
| `cmd_privileged_approvals` | `command` | Privileged Operations & Approval Center | Critical Action Queue | NCA, N-Admin, GISO, AI Gov | Privileged Initiator | — | **Deny** | **Independent 2nd Approver** | — | N-Aud | N-Admin | `RL-N01`–`03`, `S07` | Global / Tenant | **Mandatory 4-Eyes + MFA** | Yes |
| `cmd_national_reporting` (`finops`, `finance`) | `command` | National Reporting & Strategic Analytics | Reports / AI FinOps | NCA, GPO, GISO, N-Aud | GPO, AI Gov | — | — | GPO | GPO | Yes *(watermarked)* | N-Admin | `RL-N01`–`03`, `N10`, `S07` | National | Watermark Mandatory | Yes |

### 4.2 Portal 2 — SOC Analyst Console Modules (21 Modules — `VERIFIED`)

| Module ID | Portal | Module Name | Resource Type | Read | Create | Update | Delete | Approve | Publish | Export | Admin | Role Eligibility | Scope | Approval Required | Audit |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: | :---: |
| `soc_siem` | `soc` | SOC Core & OCSF SIEM | Events / Connectors / Incidents | SOC L1–L3, Mgr, Aud | L2+, Mgr *(incidents/connectors)* | L1+ *(triage)* | **Deny (Events)** | SOC Mgr *(close SEV-2/3)* | — | Mgr / CISO | N-Admin | `RL-N04`–`08`, `A04`–`07`, `A10` | Tenant / NSOC | Connector: Admin | Yes |
| `alerts` | `soc` | Alert Management Workbench | Security Alerts | SOC L1–L3, Mgr, Aud | Correlator | L1–L3, Mgr *(triage)* | **Deny** | SOC Mgr *(escalate)* | — | Mgr | N-Admin | `RL-N04`–`08`, `A04`–`07` | Tenant / NSOC | No | Yes |
| `threat_map` | `soc` | Threat Radar Map | Aggregated Alert Geo | SOC L1–L3, Mgr, NCA | — | — | — | — | — | Mgr | N-Admin | `RL-N01`, `N04`–`08`, `A04`–`06` | Tenant / National | No | Yes |
| `voice_dispatcher` | `soc` | Situation Room Dispatcher | Critical Briefings | SOC Mgr, L2–L3, IC | SOC Mgr, IC | — | — | IC *(national)* | IC / Mgr | Yes | N-Admin | `RL-N04`, `N05`, `N09`, `A04`, `A07` | Tenant / National | SEV-1 Broadcast: Yes | Yes |
| `intel_vuln` | `soc` | Threat Intel & Vulnerability Hub | STIX IOCs / CVEs | SOC L1–L3, Mgr, Intel | Intel, L2+ | Intel, L2+ | Mgr *(stale IOC)* | NSOC Mgr *(national IOC)* | Intel *(TLP)* | Intel / Mgr | N-Admin | `RL-N04`–`08`, `A04`–`06` | Tenant / National | TLP-RED: Yes | Yes |
| `cirt_feed` | `soc` | BGD CIRT Threat Hub | National Advisories | All SOC Roles | NSOC Intel | NSOC Intel | — | NSOC Dir | NSOC Dir | Yes | N-Admin | `RL-N04`–`08`, `A04`–`06` | National Broadcast | Advisory Publish: Yes | Yes |
| `dark_web_intel` | `soc` | Dark Web & Credential Exposure | HIBP k-Anon Checks | SOC L2–L3, Mgr | L2–L3 *(query)* | — | — | — | — | Mgr | N-Admin | `RL-N05`, `N07`, `N08`, `A04`, `A06` | Tenant | No | Yes |
| `soar_approvals` | `soc` | SOAR Engine & 4-Eyes Control | SOAR Execution Requests | SOC L2–L3, Mgr, IC, Aud | L2–L3 *(propose)* | — | **Deny** | **IC / SOC Mgr (≠ Proponent)** | — | Aud | N-Admin | `RL-N05`, `N07`–`09`, `A04`, `A06`, `A07` | Tenant / SEV-1 | **Mandatory 4-Eyes** | Yes |
| `soar_playbooks` | `soc` | Runbook & Playbook Library | SOAR Playbooks | SOC L1–L3, Mgr | L3, Det Eng | L3, Mgr | Mgr *(retire)* | SOC Mgr + GISO | SOC Mgr | Yes | N-Admin | `RL-N04`–`08`, `A04`–`06` | Tenant / National | Publish: 4-Eyes | Yes |
| `approvals` | `soc` | Four-Eyes Approval Queue | Dual-Control Approvals | SOC Mgr, IC, GISO, Aud | Initiator | — | **Deny** | **Independent Approver** | — | Aud | N-Admin | `RL-N05`, `N09`, `A04`, `A07`, `N03` | Tenant / National | **Mandatory 4-Eyes** | Yes |
| `asset_registry` | `soc` | National Asset Registry | Assets / Domains / Grants | SOC L1–L3, Admin, Aud | Agency Admin, GSO | Agency Admin | Admin *(decomm)* | GISO *(CII tier)* | — | Admin / Aud | N-Admin | `RL-A03`–`06`, `N04`–`08`, `A10` | Tenant / National | Auth Grant: Admin | Yes |
| `asm_scanner` | `soc` | Attack Surface & Live Exposure | Authorized Domain Scans | SOC L2–L3, Mgr, Admin | L2–L3 *(verified assets only)* | — | — | Asset Grant Required | — | Mgr | N-Admin | `RL-N05`, `N07`, `N08`, `A03`, `A04`, `A06` | Verified Tenant Domains | **Asset Auth Grant** | Yes |
| `defacement_sim` | `soc` | Web Integrity & FIM Probe | HTTP Baseline Hashes | SOC L1–L3, Mgr | L2–L3 *(verified assets only)* | L2+ *(re-baseline)* | — | Mgr *(re-baseline)* | — | Mgr | N-Admin | `RL-N05`–`08`, `A04`–`06` | Verified Tenant URLs | Asset Auth Grant | Yes |
| `network_topology` | `soc` | Zero-Trust Network Topology | Trust Zone Maps | SOC L1–L3, Mgr, GDC | GDC / Admin | GDC / Admin | — | GISO | — | Mgr | N-Admin | `RL-N04`–`08`, `A03`–`06` | Tenant / Infra | No | Yes |
| `scada_ics_defense` | `soc` | SCADA / ICS Passive Defense | Passive OT Observations | SOC L2–L3, Mgr, CII Off | Passive Sensor / L2 *(read-only)* | **HARD 403 ON ACTIVE WRITE** | **Deny** | **Out-of-Band Plant Safety** | — | CISO | N-Admin | `RL-N04`, `N05`, `N08`, `A04`, `A06` | CII Tenant (Passive) | **Hard 403 Interlock** | Yes |
| `bgp_dns_sentinel` | `soc` | BGP & DNS Sentinel | ASN / DNSSEC Probes | SOC L1–L3, Mgr | L2–L3 *(probe)* | — | — | — | — | Mgr | N-Admin | `RL-N05`–`08`, `A04`–`06` | Verified ASNs/Domains | No | Yes |
| `satellite_maritime` | `soc` | Satellite & Maritime Sentinel | Maritime/Sat CII Telemetry | SOC L2–L3, Mgr, CII | Sensor / L2 | — | **Deny** | — | — | CISO | N-Admin | `RL-N04`, `N05`, `N08`, `A04` | Maritime/Sat CII | No | Yes |
| `sector_modules` | `soc` | Sector CII Modules (Banking · OT · PQC) | Sector Profiles & Compliance | SOC Mgr, CISO, Aud | Agency Sec Off | Agency Sec Off | — | Agency CISO / Regulator | — | CISO / Aud | N-Admin | `RL-A02`–`04`, `A10`, `N04`, `S09` | Tenant Sector | Sign-Off: CISO | Yes |
| `pqc_inventory` | `soc` | Post-Quantum Cryptography (PQC) | Crypto Asset Inventory | SOC L2–L3, CISO, Admin | Admin / L2 | Admin / L2 | — | GISO *(migration plan)* | — | CISO | N-Admin | `RL-A02`, `A03`, `A06`, `N03` | Tenant | No | Yes |
| `supply_chain_sbom` | `soc` | Supply Chain & SBOM Security | CycloneDX/SPDX/OSV Scans | SOC L2–L3, DevSecOps, GISO | L2 / GISO *(scan)* | — | — | GISO *(waiver)* | — | GISO | N-Admin | `RL-N03`, `N05`, `N08`, `A04`, `V05` | Platform / Tenant | No | Yes |
| `deepfake_radar` | `soc` | Deepfake & Disinformation Radar | Media Forensic Triage | SOC L2–L3, Intel, Forensic | L2 / Intel *(submit)* | Human Analyst *(review)* | — | NSOC Mgr *(advisory)* | — | Mgr | N-Admin | `RL-N05`–`08`, `A04`, `A08` | Tenant / National | Human Review Mandatory | Yes |

### 4.3 Portal 3 — AI Forensic Studio Modules (3 Modules — `VERIFIED`)

| Module ID | Portal | Module Name | Resource Type | Read | Create | Update | Delete | Approve | Publish | Export | Admin | Role Eligibility | Scope | Approval Required | Audit |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: | :---: |
| `forensic_custody` | `forensics` | Forensic Workspace & Custody | Cases / WORM Evidence / Timelines | Forensic Inv, Custodian, CISO, Aud | Forensic Inv | Inv *(notes/timeline)*; **Evidence Immutable** | **HARD DENY (WORM)** | Custodian *(custody verify)* | — | See `forensic_dossier` | N-Admin *(no delete)* | `RL-A08`, `A09`, `A02`, `A10`, `S05`, `S06`, `N04` | Strict Tenant RLS | Custody Seal: Custodian | Yes |
| `forensic_dossier` | `forensics` | Forensic Dossier & Court Reports | Sealed Evidentiary Dossiers | Inv, Custodian, CISO, Legal, Aud | Forensic Inv *(draft)* | Inv *(pre-seal only)* | **HARD DENY (WORM)** | **Agency Head/CISO + Custodian (4-Eyes)** | Custodian | **Watermarked 4-Eyes Export** | — | `RL-A01`, `A02`, `A08`, `A09`, `S05`, `S06` | Strict Tenant RLS | **Mandatory 4-Eyes + Legal** | Yes |
| `audit` | `forensics` | WORM Cryptographic Audit Ledger | WORM Audit Logs & Merkle Proofs | Auditors, GISO, CISO, Custodian, N-Admin | System Only *(append-only)* | **HARD DENY (WORM)** | **HARD DENY (WORM)** | — | — | Auditor *(watermarked)* | — | `RL-N02`, `N03`, `N10`, `A02`, `A09`, `A10`, `I02` | Tenant / National | Export: Logged | Yes |

### 4.4 Portal 4 — AI Rule Builder Modules (3 Modules — `VERIFIED`)

| Module ID | Portal | Module Name | Resource Type | Read | Create | Update | Delete | Approve | Publish | Export | Admin | Role Eligibility | Scope | Approval Required | Audit |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: | :---: |
| `detection_workbench` | `rules` | Detection Engineering & Testing Lab | Sigma/eBPF Rules & Test Fixtures | Det Eng, Reviewer, Approver, SOC Mgr | Det Eng | Det Eng *(draft)* | **Deny (Archive/Rollback only)** | **Rule Approver (≠ Author)** | Rule Publisher | Yes *(SIEM transpiled)* | N-Admin | `RL-S01`–`04`, `N04`, `N05`, `A04` | Tenant / National | **Mandatory 4-Eyes + Tests** | Yes |
| `ai_rule_builder` | `rules` | AI Sigma Rule Assistant | AI-Drafted Sigma Rules | Det Eng, Reviewer, SOC Mgr | Det Eng *(draft prompt)* | Det Eng | — | **Never Auto-Published** *(routes to Workbench 4-Eyes)* | — | — | AI Gov *(kill switch)* | `RL-S01`–`03`, `N05`, `A04` | Tenant / National | Mandatory Human Review | Yes |
| `rules` | `rules` | Detection Rule Library Inspector | Active Versioned Rules | Det Eng, SOC L1–L3, Mgr, Aud | — | — | — | — | — | Det Eng / Aud | N-Admin | `RL-S01`–`04`, `N04`–`08`, `A04`–`06`, `A10` | Tenant / National | No | Yes |

### 4.5 Portal 5 — Executive CISO & Governance Modules (9 Modules — `VERIFIED`)

| Module ID | Portal | Module Name | Resource Type | Read | Create | Update | Delete | Approve | Publish | Export | Admin | Role Eligibility | Scope | Approval Required | Audit |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: | :---: |
| `ciso_hub` | `executive` | Executive CISO Dashboard | Executive KPIs & Attestations | Agency Head, CISO, GPO, GISO, Aud | CISO *(attestation)* | — | — | CISO | — | Yes *(watermarked)* | N-Admin | `RL-A01`, `A02`, `A10`, `N01`–`03`, `N10` | Tenant / National | Export: Logged | Yes |
| `compliance` | `executive` | ISO 27001 & Assurance Evidence Vault | Controls / Evidence / VAPT / Grants | CISO, Compliance Off, GISO, Aud, Ext Assessors (RO) | Compliance Off, GISO | Compliance Off *(peer-reviewed)* | **Deny (Evidence)** | **Peer Reviewer (≠ Uploader)**; **GISO MFA (Grants)** | — | Watermarked Pack | N-Admin | `RL-A02`, `A10`, `S09`, `N03`, `N10`, `I01`–`03`(RO) | Tenant / Platform | Peer Review + MFA Grants | Yes |
| `agency_workspace` | `executive` | Agency Self-Service Workspace | Agency Overview & L4 AI Kill Switch | Agency Head, CISO, Admin | Agency CISO | Agency CISO *(L4 AI switch)* | — | Agency CISO | — | Yes | Agency Admin | `RL-A01`–`03`, `N02` | Own Agency Tenant | L4 AI Switch: Step-Up | Yes |
| `foundation` | `executive` | Agency Directory, Tenants & RBAC | Tenants / Role Bindings / Requests | GPO, GSO, GISO, Agency Admin/CISO, Aud | Agency Admin *(requests)* | GISO / Agency CISO | **Deny (Revoke only)** | **GISO / Agency CISO (SoD)** | — | Aud | N-Admin | `RL-N02`, `N03`, `A02`, `A03`, `N10` | Tenant / Platform | Role Grant: SoD + MFA | Yes |
| `platform_admin` | `executive` | Platform Admin & AI Kill Switch | 5-Level Kill Switch / Portal Assign / Break-Glass | **PLATFORM_SUPER_ADMIN / GISO / AI Gov ONLY** | N-Admin, GISO, AI Gov | N-Admin, GISO | **Deny (Revoke/Audit)** | **Dual-Control 4-Eyes** *(Global AI / Policy)* | — | N-Aud | **Platform Super Admin Only** | `RL-N02`, `N03`, `S07`, `S08` *(Strictly blocked for `ORG_ADMIN` / `CISO_VIEWER`)* | Global Platform | **Mandatory MFA + 4-Eyes** | Yes |
| `session` | `executive` | Verified Sessions & Identity IAM | Active Sessions / Registered Devices | Own User, GISO, Agency CISO, N-Admin | System | User *(own logout)* / GISO *(revoke)* | — | GISO *(force global revoke)* | — | Aud | N-Admin | All Auth Users (self); `RL-N02`, `N03`, `A02` | Self / Tenant / Global | Force Revoke: MFA | Yes |
| `pilots` | `executive` | Pilot Readiness & Gate G6 | Pilot Readiness Evidence | GPO, GSO, GISO, CISO, Aud | GPO / GSO | GPO / GSO | — | GPO | — | Yes | N-Admin | `RL-N02`, `N03`, `A02`, `A10`, `N10` | Tenant / National | Gate Sign-Off: GPO | Yes |
| `cyber_range` | `executive` | Cyber Range Verification | Adversary Emulation Drills | N-Admin, Agency Admin, NSOC Dir | N-Admin, Agency Admin *(authorized lab)* | Admin | — | GISO *(drill scope)* | — | Yes | N-Admin | `RL-N02`, `A03`, `N04` *(strictly isolated from live OT)* | Authorized Lab Scope | Scope Approval: GISO | Yes |
| `terminal` | `executive` | Sovereign CLI Terminal | Governed API Dispatcher (Zero OS Shell) | N-Admin, Agency Admin | Executed via allowlisted read/inspect APIs only | **No Raw OS Shell** | **Deny** | Per underlying API | — | Logged | N-Admin | `RL-N02`, `A03` | Tenant / Platform | Default-Deny OS Shell | Yes |

---

## 5. COMPLETE API-LEVEL PERMISSION MATRIX (VERIFIED ROUTES)

### 5.1 Track A Sovereign FastAPI Control Plane — All 39 Verified Endpoints
*(Verified 100% against `services/api/app/main.py` and `packages/contracts/schemas/govshield-api-routes.contract.json`.)*

| API ID | Method | Endpoint | Service | Auth | RBAC Permission / Portal Guard (`VERIFIED`) | Tenant / Agency Scope | Approval | Rate Limit | Audit Event | Data Class |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- | :---: | :---: | :---: | :---: |
| `TA-001` | `GET` | `/api/v1/health` | `govshield-api` | Public | None (minimal health probe) | Global | No | Edge | No | C1 |
| `TA-002` | `GET` | `/api/v1/livez` | `govshield-api` | Public | None (K8s liveness) | Global | No | Edge | No | C1 |
| `TA-003` | `GET` | `/api/v1/readyz` | `govshield-api` | Public | None (K8s readiness) | Global | No | Edge | No | C1 |
| `TA-004` | `GET` | `/api/v1/metrics` | `govshield-api` | Bearer Scrape Token | Dedicated metrics scrape token (401 without) | Platform | No | Internal | No | C2 |
| `TA-005` | `GET` | `/api/v1/me` | `govshield-api` | OIDC JWT | Any verified active identity | Own Identity | No | Std | No | C2 |
| `TA-006` | `GET` | `/api/v1/navigation` | `govshield-api` | OIDC JWT | Authoritative default-deny portal/module projection | Active Tenant | No | Std | Deny logged | C2 |
| `TA-007` | `POST` | `/api/v1/auth/revoke` | `govshield-api` | OIDC JWT | Self or `platform_superadmin` (MFA) | Self / Global | No | Strict | `SESSION_REVOKED` | C3 |
| `TA-008` | `POST` | `/api/v1/auth/backchannel-logout` | `govshield-api` | Signed OIDC Logout Token | Keycloak JWKS `logout_token` signature verified | Subject `sub`/`sid` | No | Strict | `BACKCHANNEL_LOGOUT` | C3 |
| `TA-009` | `GET` | `/api/v1/admin/portal-assignments` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` + `command` / `platform_admin` | Global / Filtered | No | Std | Yes | C3 |
| `TA-010` | `POST` | `/api/v1/admin/portal-assignments` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` + `command` / `platform_admin` | Target Tenant | Emergency: SoD ≠ self + ticket | Strict | `PORTAL_ASSIGNED` | C3 |
| `TA-011` | `POST` | `/api/v1/admin/portal-assignments/{assignment_id}/renew` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` + `command` / `platform_admin` | Target Assignment | Emergency: SoD ≠ self | Strict | `PORTAL_ASSIGNED` | C3 |
| `TA-012` | `POST` | `/api/v1/admin/portal-assignments/{assignment_id}/revoke` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` + `command` / `platform_admin` | Target Assignment | No | Strict | `PORTAL_REVOKED` | C3 |
| `TA-013` | `POST` | `/api/v1/events/ingest` | `govshield-api` | mTLS / JWT | `events:ingest` (`agent_ingestor` ONLY) | Own Tenant Claim | No | High-TPS | Metric + DLQ | C3 |
| `TA-014` | `GET` | `/api/v1/alerts` | `govshield-api` | OIDC JWT | `alerts:read` + `soc:siem` portal | Own Tenant RLS | No | Std | Yes | C3 |
| `TA-015` | `PATCH` | `/api/v1/alerts/{alert_id}/triage` | `govshield-api` | OIDC JWT | `alerts:triage` + `soc:siem` portal | Own Tenant RLS | No | Std | `ALERT_TRIAGED` | C3 |
| `TA-016` | `POST` | `/api/v1/alerts/{alert_id}/analyze` | `govshield-api` | OIDC JWT | `ai:analyze` + `soc`/`forensics` portal + Kill Switch check | Own Tenant RLS | Advisory Only | AI Quota | `AI_INFERENCE_AUDIT` | C3 |
| `TA-017` | `GET` | `/api/v1/events/stream` | `govshield-api` | OIDC JWT | `alerts:read` + `soc`/`command` portal (SSE) | Own Tenant RLS | No | Conn Limit | Yes | C3 |
| `TA-018` | `GET` | `/api/v1/rules` | `govshield-api` | OIDC JWT | `rules:rules` portal + `alerts:read`/`rules:manage` | Own Tenant RLS | No | Std | Yes | C2 |
| `TA-019` | `POST` | `/api/v1/approvals/requests` | `govshield-api` | OIDC JWT + MFA | `soc:approvals` + `soc_analyst`/`soc_lead` | Own Tenant RLS | Initiates 4-Eyes | Strict | `APPROVAL_REQUESTED` | C3 |
| `TA-020` | `POST` | `/api/v1/approvals/{approval_id}/decide` | `govshield-api` | OIDC JWT + MFA | `soc:approvals` + `soc_lead`/`platform_superadmin` | Own Tenant RLS | **SoD: Approver ≠ Requester** | Strict | `APPROVAL_DECIDED` | C3 |
| `TA-021` | `POST` | `/api/v1/approvals/{approval_id}/execute` | `govshield-api` | OIDC JWT + MFA | `soc:approvals` + approved non-expired token | Own Tenant RLS | **Single-Use Anti-Replay** | Strict | `APPROVAL_EXECUTED` | C4 |
| `TA-022` | `GET` | `/api/v1/audit/logs` | `govshield-api` | OIDC JWT + MFA | `audit_logs:read` + `forensics:audit` | Own Tenant RLS | No (WORM Read-Only) | Std | Yes | C4 |
| `TA-023` | `GET` | `/api/v1/audit/verify-chain` | `govshield-api` | OIDC JWT + MFA | `audit_logs:read` + `forensics:audit` | Own Tenant RLS | No | Std | Yes | C4 |
| `TA-024` | `POST` | `/api/v1/audit/merkle/verify` | `govshield-api` | OIDC JWT + MFA | `audit_logs:read` + `forensics:audit` | Own Tenant RLS | No | Std | Yes | C4 |
| `TA-025` | `GET` | `/api/v1/compliance/iso27001` | `govshield-api` | OIDC JWT + MFA | `executive` portal + `audit_logs:read` | Own Tenant RLS | No | Std | Yes | C3 |
| `TA-026` | `GET` | `/api/v1/pilots/report` | `govshield-api` | OIDC JWT + MFA | `executive` portal | Own Tenant RLS | No | Std | Yes | C2 |
| `TA-027` | `POST` | `/api/v1/licensing/verify` | `govshield-api` | OIDC JWT + MFA | `licensing:verify` + `executive` portal | Own Tenant / Global | No | Strict | `LICENSE_VERIFIED` | C2 |
| `TA-028` | `POST` | `/api/v1/exports/watermark` | `govshield-api` | OIDC JWT + MFA | Authorized portal + export role | Own Tenant | Logged Watermark | Strict | `EXPORT_WATERMARKED` | C4 |
| `TA-029` | `GET` | `/api/v1/ai/kill-switch/status` | `govshield-api` | OIDC JWT | `soc`/`executive`/`command` portal | Global / Tenant | No | Std | No | C2 |
| `TA-030` | `POST` | `/api/v1/ai/kill-switch/global` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` + `command`/`platform_admin` | Global | **4-Eyes (or Break-Glass w/ Retro Review)** | Strict | `AI_KILLSWITCH_GLOBAL` | C4 |
| `TA-031` | `POST` | `/api/v1/ai/kill-switch/scoped` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` / `tenant_admin` (agency L4) | Scoped Target | Step-Up MFA | Strict | `AI_KILLSWITCH_SCOPED` | C3 |
| `TA-032` | `GET` | `/api/v1/ai/model-cards` | `govshield-api` | OIDC JWT | `alerts:read` + assigned portal | Platform | No | Std | No | C2 |
| `TA-033` | `GET` | `/api/v1/ai/rollouts` | `govshield-api` | OIDC JWT | `alerts:read` + assigned portal | Platform | No | Std | No | C2 |
| `TA-034` | `POST` | `/api/v1/ai/rollouts/promote` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` + `command` | Platform | Eval Pass Required | Strict | `AI_MODEL_PROMOTED` | C3 |
| `TA-035` | `POST` | `/api/v1/ai/rollouts/rollback` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` + `command` | Platform | Emergency Rollback | Strict | `AI_MODEL_ROLLBACK` | C3 |
| `TA-036` | `GET` | `/api/v1/ai/audit/chain` | `govshield-api` | OIDC JWT + MFA | `audit_logs:read` + `forensics:audit` | Own Tenant RLS | No | Std | Yes | C4 |
| `TA-037` | `GET` | `/api/v1/ai/finops/summary` | `govshield-api` | OIDC JWT + MFA | `audit_logs:read` + `executive`/`command` | Own Tenant / Global | No | Std | No | C2 |
| `TA-038` | `GET` | `/api/v1/ai/reliability/metrics` | `govshield-api` | OIDC JWT | `command`/`executive` portal | Platform | No | Std | No | C2 |
| `TA-039` | `POST` | `/api/v1/ai/cache/invalidate` | `govshield-api` | OIDC JWT + MFA | `platform_superadmin` / `tenant_admin` | Own Tenant / Global | No | Strict | `AI_CACHE_INVALIDATED` | C2 |

### 5.2 Track A Standalone Console BFF (25 Verified Routes) & Corporate Web (3 Verified Routes)
- **Track A Console Auth BFF (`/api/auth/*`, `VERIFIED` in `apps/console/src/app/api/auth/`):** `GET /api/auth/login` (PKCE S256), `GET /api/auth/callback`, `POST /api/auth/refresh`, `POST /api/auth/logout` (CSRF + Redis revoke), `POST /api/auth/backchannel-logout` (Keycloak JWKS), `GET /api/auth/session` (`no-store`).
- **Track A Console API Proxy BFF (`/api/console/*`, 19 Verified Routes):** Every mutating route enforces `verifyConsoleMutationOrigin(request)` (CSRF), `requireConsoleBearer(request)`, strict Zod validation, upstream FastAPI authorization, and `Cache-Control: no-store` (`VERIFIED` across `ai-kill-switch`, `alerts`, `alerts/[alertId]/analyze`, `alerts/[alertId]/triage`, `approvals/requests`, `approvals/[approvalId]/decide`, `approvals/[approvalId]/execute`, `audit`, `audit/merkle/verify`, `compliance/iso27001`, `licensing/verify`, `navigation`, `pilots/report`, `portal-assignments`, `portal-assignments/renew`, `portal-assignments/revoke`, `rules`, `status`, plus `GET /api/health`).
- **Track A Corporate Web Public APIs (3 Verified Routes — Zone Z1):** `POST /api/contact` (public inquiry intake, rate-limited, zero operational DB access), `GET /api/health`, `GET /api/live-status` (sanitized non-sensitive readiness strip).

### 5.3 Track B Integrated Express Control Plane — Complete 182-Route Inventory by Domain Router (`VERIFIED`)
*(Verified across `server.ts` [11 routes] and 18 domain router modules under `src/server/routers/` [171 routes] = **182 total Express routes**. Every operational route under `/api/v1/*` fails closed with HTTP 401 RFC 9457 without verified auth, enforces tenant-scoped RBAC + `requirePortalAccess()`, and logs audit events.)*

| Route Group ID | Source Router File | Route Count | Verified Endpoints | Required Portal / Role Guard | Tenant Scope & Key Security Controls |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `TB-01` | `server.ts` | 11 | `GET /api/health`, `/api/public/live-status`, `/metrics` (token-gated), `/.well-known/security.txt`, `/robots.txt`, `/sitemap.xml`, `POST /api/ai/analyze`, `POST /api/contact`, SPA/404 fallbacks | Public Zone Z1 (except `/metrics` token & `/api/ai/analyze` live tenant portal auth) | CSP nonces, HSTS, `/assets/aistudio` blocked (`404`), RFC 9116 security.txt |
| `TB-02` | `commandReadinessRoutes.ts` | 6 | `GET /openapi.json`, `/me`, `/session`, `/navigation`, `/command/overview`, `/platform/readiness` | Auth required; `/command/overview` requires `command` portal (`tenantId=*` restricted to `PLATFORM_SUPER_ADMIN` with explicit `GLOBAL_CROSS_TENANT_FANOUT`) | Fail-closed auth + explicit fan-out disclosure (`F-09`) |
| `TB-03` | `identityGovernanceAdminRoutes.ts` | 14 | `GET/POST /roles/requests`, `POST /admin/roles/requests/:id/decision`, `GET /admin/roles`, `POST /admin/roles/{grant,revoke}`, `POST /admin/break-glass`, `/:id/{revoke,review}`, `POST /admin/sessions/revoke`, `GET/POST /admin/portal-assignments`, `/:id/{revoke,renew}` | Self-onboarding request (blocks cross-user/wildcard/`PLATFORM_SUPER_ADMIN`); `/admin/*` requires `PLATFORM_SUPER_ADMIN` + MFA + SoD | Distributed Redis revocation; break-glass 15–240m TTL + mandatory independent review |
| `TB-04` | `track1SecurityHardeningRoutes.ts` | 13 | `POST /auth/step-up/verify`, `/auth/logout`, `/auth/logout-all`, `GET /critical-actions`, `POST /critical-actions/proposals`, `/:id/decide`, `GET /ai/kill-switch/status`, `POST /ai/kill-switch/{global,external-egress,model,feature,agency,break-glass/review}` | Step-up MFA; Critical actions enforce `requesterUid !== approverUid`, payload SHA-256 binding & anti-replay; L4 agency switch allows `ORG_ADMIN` for own tenant | 5-level Redis-synced AI kill switch; tamper-chained audit log |
| `TB-05` | `siemSocRoutes.ts` | 15 | `GET /siem/pipeline-spec`, `GET/POST /siem/connectors`, `PATCH /siem/connectors/:id/status`, `GET /siem/events`, `POST /siem/ingest`, `GET /siem/alerts`, `POST /siem/correlate`, `POST /siem/alerts/:id/{triage,promote}`, `GET/POST /siem/incidents`, `POST /siem/incidents/:id/transition`, `GET /siem/{mitre-coverage,audit-logs}` | `soc` portal (`SOC_ANALYST`, `SOC_MANAGER`, `PLATFORM_SUPER_ADMIN`; read for `AUDITOR`) | Strict tenant isolation, DLQ, dedup, cross-batch correlation |
| `TB-06` | `detectionEngineeringRoutes.ts` | 14 | `GET/POST /detections/rules`, `POST /detections/rules/:id/{validate,test-run,submit-approval,approve,deploy,rollback,versions}`, `GET /detections/test-runs`, `POST /detections/{validate,test-run,ai-draft,sign-release}` | `rules` portal (`DETECTION_ENGINEER`, `SOC_MANAGER`, `PLATFORM_SUPER_ADMIN`) | Mandatory positive/negative test runs + 4-eyes non-author approval before deploy |
| `TB-07` | `forensicsCustodyRoutes.ts` | 21 | `GET/POST /forensics/cases`, `/:id/evidence`, `/:id/custody`, `POST /:id/verify-custody`, `GET/POST /:id/timeline`, `GET /:id/syntheses`, `POST /syntheses/:id/review`, `POST /:id/{submit-signoff,signoff,seal-export}`, `GET /:id/dossiers`, `GET /dossiers/:id/verify`, `POST /forensics/{seal-manifest,custody-hash,verify-custody,ai-synthesize,export-package}` | `forensics` portal (`FORENSIC_INVESTIGATOR`, `SOC_MANAGER`, `PLATFORM_SUPER_ADMIN`; read/verify for `AUDITOR`) | Immutable WORM storage, SHA-256 chain of custody, human review mandatory on AI synthesis |
| `TB-08` | `intelVulnSoarRoutes.ts` | 8 | `POST /intel/{parse-stix,correlate,export-stix}`, `POST /vulnerabilities/score-risk`, `POST /soar/{validate-playbook,dry-run,evaluate-execution,rollback-plan}` | `soc` portal (`SOC_ANALYST`, `SOC_MANAGER`, `SOAR_OPERATOR`) | Dry-run decoupled from live execution; 4-eyes check on live execution |
| `TB-09` | `sectorAndLiveSensorsRoutes.ts` | 21 | `GET /governance/executive-summary`, `GET/POST /governance/attestations`, `GET /:id/verify`, `GET/POST /sector/profiles`, `POST /:id/sign-off`, `GET/POST /sector/{ot-observations,pqc-assets}`, `POST /sector/{evaluate-compliance,ot-passive-evaluate,assess-pqc}`, `POST /live/{inspect-surface,inspect-asn,scan-sbom,check-hibp-pwned,analyze-media,compliance-attestation}`, `GET /live/runtime-stack` | `soc` (live probes/OT/PQC) & `executive` (attestations/exec summary) | **Hard HTTP 403 passive-only OT/SCADA interlock**; SSRF guard on live probes |
| `TB-10` | `assuranceEvidenceRoutes.ts` | 13 | Observation windows, controls, evidence upload/download/review, VAPT findings create/update, external assessor grants create/revoke, export packs (PDF/ZIP/JSON/CSV) | `executive` portal (`ORG_ADMIN`, `CISO_VIEWER`, `AUDITOR`, `PLATFORM_SUPER_ADMIN`; External Assessor RO) | Peer-review (`reviewer !== uploader`), `VERIFIED_CLOSED` requires linked evidence, MFA grants |
| `TB-11` | `governancePolicyDeviceRoutes.ts` | 9 | `GET/POST /governance/policies`, `GET /governance/data-classification`, `GET/POST /governance/risks`, `POST /governance/risks/:id/accept`, `GET /devices`, `POST /devices/{register,:id/revoke}` | `executive` portal (`ORG_ADMIN`, `CISO_VIEWER`, `PLATFORM_SUPER_ADMIN`) | Formal risk acceptance tracking & client device revocation |
| `TB-12` | `caseAsmAiGovRoutes.ts` | 8 | `POST/GET /cases/{create,list,transition,seal}`, `POST /asm/scan-surface`, `GET /asm/findings`, `POST /ai/governance/audit-inference`, `GET /ai/governance/list-logs` | `soc` / `forensics` / `executive` portals | Authorized asset ownership check for ASM; AI audit ledger |
| `TB-13` | `multiSiemTranspilerRoutes.ts` | 7 | `GET /transpiler/{targets,artifacts,soc-coverage}`, `POST /transpiler/transpile`, `POST /transpiler/artifacts/:id/{submit,review,deploy}` | `rules` portal (`DETECTION_ENGINEER`, `SOC_MANAGER`, `PLATFORM_SUPER_ADMIN`) | Isolated `pysigma_worker` + 4-eyes review & deployment confirmation |
| `TB-14` | `operationsVaultRoutes.ts` | 6 | `GET/POST /operations/backups`, `POST /operations/backups/:id/drill`, `GET/POST /operations/bulletins`, `POST /operations/bulletins/:id/ack` | `command` / `executive` portal (`PLATFORM_SUPER_ADMIN`, `ORG_ADMIN`) | Path-traversal guard; client-asserted `VERIFIED` rejected (`400`); server disk readback SHA-256 |
| `TB-15` | `federatedBenchmarkRoutes.ts` | 5 | `GET /benchmarks/tenant/overview`, `POST /benchmarks/tenant/{consent,submit}`, `GET /benchmarks/national/aggregate`, `GET /benchmarks/audit` | `executive` / `command` portal | Explicit agency opt-in consent + Differential Privacy epsilon budget ledger |
| `TB-16` | `docsCatalogRoutes.ts` | 4 | `GET /docs/catalog`, `GET /docs/document` (public allowlist only), `GET /docs/restricted`, `GET /docs/restricted-document` (auth-gated) | Public for Z1 allowlisted docs; Auth + Role required for restricted runbooks | Restricted docs return 404 on public endpoint; canonical path boundary check |
| `TB-17` | `auditWormChainRoutes.ts` | 3 | `POST /audit/hash-entry`, `POST /audit/verify-jobs`, `POST /audit/reconcile-chain` | `forensics:audit` (`AUDITOR`, `SOC_MANAGER`, `PLATFORM_SUPER_ADMIN`) | Auth-gated 2MB parser; canonical 64-zero genesis hash |
| `TB-18` | `assetRegistryRoutes.ts`, `aiGatewayRoutes.ts`, `sseStreamRoutes.ts` | 5 | 3 Asset Registry routes (`organizations`, `domains`, `grants`), 1 `/ai/gateway` route, 1 `GET /events/stream` SSE route | `soc` / `executive` portal + AI Kill Switch & tenant scoping | Fail-closed Redis rate limits & portal checks |

---

## 6. RESOURCE-LEVEL AUTHORIZATION MATRIX (16 RESOURCE TYPES)

| Resource Type | Authoritative Owner | Authorized Reader | Authorized Writer | Approver | Export Authority | Deletion Authority | Retention Authority | Cross-Agency Policy |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Agency** | Government Platform Owner | GPO, GISO, Own Agency, N-Aud | GPO, GSO | GPO (`AUTH-02`) | GPO / N-Aud | **Soft-Decommission Only** (GPO + Audit) | Gov Data Gov | Metadata visible to National Command |
| **2. Tenant** | Government System Owner | GSO, GISO, Own Tenant Admin | GSO / GDC | GPO + GSO | GSO | Post-retention Crypto Erasure (`RACI-N-006`) | Gov Data Gov | **Strict RLS Isolation** |
| **3. Endpoint** | Originating Agency | Agency SOC/Admin, NSOC *(normalized)* | Agency Admin (`agents:enroll`) | Agency Admin | Agency Admin | De-enroll (Agency Admin) | Agency / GPO | Tenant-isolated |
| **4. Asset** | Originating Agency | Agency SOC/Admin/Aud, NSOC *(CII tier)* | Agency Admin | Agency CISO *(CII tier)* | Agency CISO | Decommission (Agency Admin) | Agency Policy | CII tier shared with NCA/NSOC |
| **5. Alert** | Originating Agency (or NSOC) | Agency SOC/Aud, NSOC *(policy-filtered)* | SOC L1–L3 *(triage only)* | SOC Mgr *(close/escalate)* | SOC Mgr | **Deny (Immutable Event Ref)** | Gov Data Gov | Normalized metadata per policy |
| **6. Incident** | Agency IC (Local) / NCA (SEV-1) | Authorized Incident Team, Aud | Assigned IC / L2–L3 | Agency IC / NCA | IC + CISO / NCA | **Deny (Closed Archive Only)** | Gov Data Gov & Legal | Escalated SEV-1/2 shared w/ NSOC |
| **7. Case** | Agency CISO / National IC | Assigned Investigators, Custodian, Aud | Assigned Investigator | Agency CISO | Custodian + Agency Head | **Deny (Sealed Archive)** | Legal / Gov Data Gov | Explicit warrant/consent only |
| **8. Evidence (WORM)** | Agency Evidence Custodian | Authorized Investigator, Custodian, Aud | Inv *(append-only intake)* | Custodian *(custody)*; Head+Custodian *(export)* | **4-Eyes + Watermark** | **HARD DENY (WORM)** until legal expiry | Legal Advisor & Gov Data Gov | **Strict Prohibition** without NCA/Legal warrant |
| **9. Detection Rule** | National SOC / Agency SOC | Det Eng, SOC, Aud | Det Eng *(draft only)* | **Rule Approver (≠ Author)** | Det Eng / Aud | **Deny (Versioned Rollback/Retire)** | GPO / NSOC | National rules broadcast downward; agency rules local |
| **10. AI Model** | AI Governance Officer | All Auth *(Model Card)* | AI Model Admin *(staging)* | AI Gov Officer + GISO | N/A (Sovereign Weights) | Deprecate/Retire (AI Gov Officer) | GPO | Shared sovereign local inference; zero cross-tenant prompt leakage |
| **11. Risk Record** | Agency CISO / GISO | Agency Head, CISO, NCGB, Aud | Risk Mgr, CISO, GISO | **NCGB (Nat) / Agency Head (Agency)** | CISO / GPO | **Deny (Historical Ledger)** | Gov Audit Auth | Aggregated posture to NCGB |
| **12. Audit Record (WORM)** | Government Audit Authority | Auditors, GISO, CISO (own tenant), N-Admin | **System Append-Only** | None (Immutable) | Auditor *(watermarked)* | **ABSOLUTE HARD DENY (WORM — Even Superadmin)** | Legal / Gov Audit Auth | Tenant-scoped; National Auditor reads across tenants |
| **13. Configuration** | Government System Owner | GSO, GISO, N-Aud, Vendor (JIT) | GSO / GDC *(CAB-approved)* | **CAB (GSO + GISO)** | GSO | Versioned Rollback Only | GSO | Global / Tenant-partitioned |
| **14. Backup** | Gov Infra & DC Ops / GSO | GSO, GDC, DR Witness *(meta)* | Automated Pipeline / GDC | Gov BC/DR Auth *(restore)* | Restricted (Off-site WORM Vault) | Automated Expiry Post-Retention *(WORM Lock)* | Gov BC/DR & Data Gov | Encrypted sovereign vault; tenant keys separated where applicable |
| **15. Report** | Originating Author / Agency | Intended Governance Audience | Authorized Generator | Signatory per Charter §15 | **Watermarked Export** | Retention Expiry Only | Gov Data Gov | Per classification tier (C1–C4) |
| **16. Integration Credential** | Government System Owner / Agency Admin | **Write-Only in Vault/ExternalSecrets (Never Plaintext UI)** | GSO / Agency Admin *(rotation)* | GISO *(new external connector)* | **HARD DENY** | Revoke & Rotate (GSO/GISO) | Rotation Policy (`<= 90d`) | Strictly isolated per tenant/service |

---

## 7. PRIVILEGED ACTION MATRIX (23 HIGH-RISK ACTIONS)

| Action ID | High-Risk Privileged Action | Initiator | Approver 1 | Approver 2 (Dual Control) | MFA / Step-Up | Max Time Limit | Audit Event | Emergency / Break-Glass Policy | Implementation Status |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `PRIV-01` | Create National Platform Administrator | GSO / GPO | GISO | GPO / NCGB Delegate (≠ Initiator) | **Mandatory Step-Up** | Permanent (Qtrly Review) | `ROLE_GRANTED` | Prohibited via break-glass; requires dual approval | `PARTIALLY VERIFIED` (SoD grant exists; 2-approver chain `PROPOSED`) |
| `PRIV-02` | Assign Privileged Role (`ORG_ADMIN`, `SOC_MANAGER`, `command`) | GSO / Agency Admin | GISO *(Nat)* / Agency CISO *(Agency)* | Peer Admin (≠ Requester) | **Mandatory Step-Up** | Standard or TTL | `ROLE_GRANTED` / `PORTAL_ASSIGNED` | Emergency TTL ≤240m w/ ticket + SoD + retro review | `VERIFIED` (`identityGovernanceService.ts`, `security.py`) |
| `PRIV-03` | Modify Access / Security Policy (`PRIVILEGED_POLICY_CHANGE`) | GISO / GSO | GISO (≠ Initiator) | GPO / NCGB (if Charter) | **Mandatory Step-Up** | 24h Proposal TTL | `CRITICAL_ACTION_EXECUTED` | Emergency CAB + 48h retro review | `VERIFIED` (`criticalActionAuthService.ts`) |
| `PRIV-04` | Disable MFA for Any Privileged Account | **PROHIBITED** | **DENIED BY POLICY** | None (Exception requires NCGB + Compensating HW Key) | N/A | 0 (Forbidden) | `POLICY_VIOLATION` | **Zero break-glass bypass of MFA** | `VERIFIED` (`MFA_MANDATORY_ROLES` hard check) |
| `PRIV-05` | Access Another Agency's Raw Data (Cross-Agency Override) | National IC / Investigator | **NCA** *(Crisis)* or **Agency Data Owner** | GISO + Legal Advisor | **Mandatory Step-Up** | ≤ 24h (Ticket/Warrant) | `CROSS_AGENCY_ACCESS` | Emergency SEV-1 warrant logged; auto-expires | `PROPOSED` (warrant workflow); RLS isolation `VERIFIED` |
| `PRIV-06` | Export Restricted Agency Data (C3/C4) | Agency CISO / Investigator | Agency Data Owner / CISO | Agency Evidence Custodian / GISO | **Mandatory Step-Up** | Single-Use Export | `EXPORT_WATERMARKED` | Logged + watermarked; no anonymous export | `VERIFIED` (`exports/watermark`) |
| `PRIV-07` | Export Forensic Evidence / Court Dossier | Forensic Investigator | Agency Evidence Custodian | Agency Head / Legal Advisor | **Mandatory Step-Up** | Single-Use Sealed Pack | `FORENSIC_DOSSIER_EXPORTED` | Requires judicial/NCA written directive | `VERIFIED` (`forensicsCustodyRoutes.ts`) |
| `PRIV-08` | Delete Forensic Evidence (Active Retention / Legal Hold) | **PROHIBITED** | **HARD DENY (WORM)** | Post-expiry disposal requires Legal + Custodian + Auditor | **Mandatory Step-Up** | N/A | `WORM_VIOLATION_BLOCKED` | **Absolute Prohibition** | `VERIFIED` (WORM block); post-expiry workflow `PROPOSED` |
| `PRIV-09` | Modify Chain of Custody Record | **PROHIBITED** | **HARD DENY (WORM)** | Append-only corrective addendum only (Custodian + Witness) | **Mandatory Step-Up** | N/A | `WORM_VIOLATION_BLOCKED` | **Absolute Prohibition** | `VERIFIED` (SHA-256 chain) |
| `PRIV-10` | Publish Production Detection Rules (`DETECTION_RULE_PUBLISH`) | Detection Engineer | Rule Reviewer (≠ Author) | Rule Approver / NSOC Mgr (≠ Author) | **Mandatory Step-Up** | Single-Use Approval | `RULE_PUBLISHED` | Fast-track SEV-1 still requires 2nd human eye | `VERIFIED` (`criticalActionAuthService.ts`, `detectionEngineeringRoutes.ts`) |
| `PRIV-11` | Modify Production Platform Configurations (Helm/Env) | Vendor / GDC | GSO (CAB Chair) | GISO | **Mandatory Step-Up** | Maintenance Window | `CONFIG_CHANGED` | Emergency CAB + 48h retro review | `PARTIALLY VERIFIED` (CI/Helm gates; CAB workflow `PROPOSED`) |
| `PRIV-12` | Deploy Application Release to Production | Vendor Release Mgr | GSO (CAB Chair) | GISO (Cosign/SBOM/CVE check) | **Mandatory Step-Up** | Release Window | `RELEASE_DEPLOYED` | Emergency security hotfix CAB + 48h review | `PARTIALLY VERIFIED` (`verify-production-release.sh`) |
| `PRIV-13` | Rotate Production Secrets / OIDC Client Secrets | GDC / GSO | GSO | GISO | **Mandatory Step-Up** | Immediate Rotation | `SECRET_ROTATED` | Immediate emergency rotation upon suspected leak | `PARTIALLY VERIFIED` (Vault/ExternalSecrets manifests) |
| `PRIV-14` | Modify / Rotate Encryption & Signing Keys (Vault/HSM) | GDC Key Custodian 1 | GISO Key Custodian 2 | Independent Witness (HSM Ceremony) | **Mandatory HSM/MFA** | Ceremony Window | `KEY_ROTATED` | Dual-custodian quorum required (`ADR-018`) | `PROPOSED` (live HSM ceremony); config `VERIFIED` |
| `PRIV-15` | Disable Security Monitoring / Telemetry Ingestion | **PROHIBITED** | GPO + GISO *(Planned Maint Only)* | NCA *(if CII affected)* | **Mandatory Step-Up** | ≤ 4h Window | `MONITORING_SUSPENDED` | Prohibited without compensating visibility | `PROPOSED` |
| `PRIV-16` | Change WORM Audit Retention Policy | Gov Data Gov Auth | Legal Advisor | Gov Audit Authority + GISO | **Mandatory Step-Up** | Permanent Change | `RETENTION_CHANGED` | **Cannot shorten active WORM/legal-hold windows** | `PROPOSED` |
| `PRIV-17` | Initiate Emergency IT Containment (Host/Network Isolation) | SOC L2/L3 / IC | Agency IC / National IC | Independent 2nd Approver (≠ Initiator) | **Mandatory Step-Up** | Single-Use Execution | `APPROVAL_EXECUTED` | Rapid 4-eyes via `/api/v1/approvals/requests` | `VERIFIED` (`approvals` service) |
| `PRIV-18` | Activate Disaster Recovery (DR) Failover | GSO / GDC | Gov BC/DR Authority | GPO *(or NCA in SEV-1)* | **Mandatory Step-Up** | Emergency Cutover | `DR_ACTIVATED` | NCA/GPO emergency activation + witness log | `PROPOSED` workflow (`restore-sovereign-state.sh` `VERIFIED`) |
| `PRIV-19` | Execute DR Failback to Primary Sovereign DC | GSO / GDC | Gov BC/DR Authority | GPO + GISO (WORM verified) | **Mandatory Step-Up** | Planned Window | `DR_FAILBACK_EXECUTED` | Zero data loss reconciliation mandatory | `PROPOSED` |
| `PRIV-20` | Suspend an Onboarded Agency Tenant | GPO / GISO / NCA | GPO *(Non-Crisis)* or NCA *(Crisis)* | GISO | **Mandatory Step-Up** | Until Remediation | `TENANT_SUSPENDED` | Immediate token & mTLS revocation; WORM preserved | `PARTIALLY VERIFIED` (revocation `VERIFIED`; tenant status lock `PROPOSED`) |
| `PRIV-21` | Delete / Decommission a Tenant | GPO | Gov Data Gov Authority | Gov Audit Authority + Agency Head | **Mandatory Step-Up** | Post-Retention Only | `TENANT_DECOMMISSIONED` | **Zero emergency shortcut**; full export & audit first | `PROPOSED` |
| `PRIV-22` | Disable / Reactivate Global AI (`GLOBAL_AI_SHUTDOWN` / `REACTIVATION`) | GISO / N-Admin / NSOC Dir | Independent Approver 1 | Independent Approver 2 *(Reactivation: Mandatory 4-Eyes)* | **Mandatory Step-Up** | Until Approved Reactivation | `AI_KILLSWITCH_GLOBAL` | **Break-glass immediate shutdown allowed**; mandatory 24h independent retro review; reactivation NEVER break-glass | `VERIFIED` (`aiKillSwitchService.ts`, `criticalActionAuthService.ts`) |
| `PRIV-23` | Enable External AI Egress (`EXTERNAL_AI_EGRESS`) | Agency CISO / GPO | **NCGB** | **Gov Data Governance Authority + GISO** | **Mandatory Step-Up** | Time-Bound Exception | `AI_EGRESS_CHANGED` | **Default: OFF**; emergency shutdown single-step; re-enable requires 4-eyes | `VERIFIED` (`EXTERNAL_AI_EGRESS_SHUTDOWN` + local default) |

---

## 8. ABAC POLICY CONDITIONS & DENY-BY-DEFAULT RULES

### 8.1 ABAC Contextual Evaluation Attributes (15 Dimensions)
*(Location and device trust are strictly supplementary defense-in-depth signals and **never** substitute for verified identity, role, and resource-level authorization.)*

| # | ABAC Attribute | Enforcement Rule | Implementation Status |
| :--- | :--- | :--- | :--- |
| 1 | `subject.uid` / `sub` | Cryptographically verified via Keycloak JWKS / Firebase RS256; rejects anonymous/mismatched `sub` | `VERIFIED` |
| 2 | `subject.employment_status` | Active Government/Agency/Contracted status; suspended/terminated accounts immediately revoked via Redis | `PARTIALLY VERIFIED` (revocation `VERIFIED`; HR sync `PROPOSED`) |
| 3 | `subject.agency_id` / `org_id` | Binds operator to originating ministry/agency | `VERIFIED` |
| 4 | `subject.tenant_id` | Non-superadmin requests must match `resource.tenant_id` AND PostgreSQL `app.current_tenant_id` | `VERIFIED` |
| 5 | `subject.clearance_tier` | Required for C3/C4 classified national cases & CII command oversight | `PROPOSED` |
| 6 | `device.trust_status` | Registered, unrevoked client device (`soc.registered_client_devices`, `migration 015`) | `VERIFIED` (Track B registry); Track A device-claim check `PROPOSED` |
| 7 | `auth.mfa_verified` & `acr` | Mandatory MFA (`mfa_verified=true`) for all privileged roles; fresh step-up (`<= 15m`) for critical actions | `VERIFIED` |
| 8 | `session.risk_state` | Token not revoked in Redis (`gs:sess_revoked:*`) and not expired; idle timeout enforced | `VERIFIED` |
| 9 | `network.zone` | Sovereign Government VPN / air-gapped enclave restriction for `command` and `platform_admin` | `VERIFIED` (Helm NetworkPolicies); IP/enclave claim `PROPOSED` |
| 10 | `resource.classification` | Blocks C3/C4 payloads from external AI egress and non-cleared portals | `PARTIALLY VERIFIED` |
| 11 | `incident.assignment` | Restricts sensitive SEV-1/forensic case writes to assigned team or Custodian | `PROPOSED` (case-level ACL) |
| 12 | `assignment.ttl` (`expires_at_iso`) | `TEMPORARY`/`EMERGENCY` portal assignments & external assessor grants auto-expire to `EXPIRED` | `VERIFIED` (`migration 018`, `019`) |
| 13 | `approval.status` & `binding_sha256` | Four-eyes approval must be `APPROVED`, unexpired, unconsumed, and hash-matched to payload + `configVersion` | `VERIFIED` (`criticalActionAuthService.ts`) |
| 14 | `environment.tier` | Prevents dev/staging tokens or rules from executing in `production`/`airgapped` | `PARTIALLY VERIFIED` (separate Keycloak realms/issuers) |
| 15 | `emergency.break_glass` | Requires `incidentTicketRef`, non-self assignment (`requester != target`), TTL ≤240m, and triggers retro review | `VERIFIED` |

### 8.2 Explicit Deny-by-Default Conditions (11 Fail-Closed Rules)
Any request matching **any** condition below is immediately rejected (`HTTP 401`, `403`, or `503` RFC 9457 Problem Details) and logged:
1. Missing, malformed, expired, or signature-invalid Bearer/OIDC token (`401`).
2. Anonymous session or unverified email claim (`401`/`403`).
3. Zero assigned roles or zero active portal assignments (`assignmentSource: 'NONE'`, `403`).
4. Inactive, suspended, or terminated agency membership (`403`).
5. `actor.tenant_id !== resource.tenant_id` for any non-superadmin role (`403`).
6. Requested resource or module outside assigned `authorized_modules[portal_id]` (`403`).
7. Missing MFA on `MFA_MANDATORY_ROLES` or stale step-up authentication on privileged actions (`403`).
8. Missing, expired, self-approved, tampered (`bindingSha256` mismatch), or already-replayed dual-control approval (`403`/`409`).
9. Expired JIT (`TEMPORARY`/`EMERGENCY`) session or expired external assessor grant (`403`).
10. Revoked token/session or unavailable Redis revocation backend in strict fail-closed production mode (`401`/`503`).
11. Unapproved external AI egress (`EXTERNAL_AI_EGRESS=OFF`), active AI kill switch, active OT/SCADA write attempt (`403`), or WORM audit/evidence mutation attempt (`403`).

---

## 9. 10-LAYER AUTHORIZATION ENFORCEMENT SPECIFICATION

1. **Frontend Route Guard (UX Only — Non-Authoritative)**: `EnterpriseConsolePortal.tsx` & `apps/console` render only `GET /api/v1/navigation` portals/modules; direct URL navigation to unassigned routes renders `PermissionDeniedState` (`VERIFIED`).
2. **Console BFF Layer**: Enforces `verifyConsoleMutationOrigin` (CSRF), HttpOnly encrypted OIDC cookies, PKCE S256, Zod payload validation, and `Cache-Control: no-store` (`VERIFIED`).
3. **Backend API Middleware**: Cryptographic JWT/OIDC verification, Redis revocation check, MFA check, RBAC + `authorize_portal_access` (`VERIFIED`).
4. **Application Service Layer**: Enforces Separation of Duties (`requester !== approver`), payload SHA-256 binding, WORM immutability, passive OT 403 interlock, and AI kill-switch fail-closed guards (`VERIFIED`).
5. **Database Query Layer (PostgreSQL RLS)**: `FORCE ROW LEVEL SECURITY` + explicit `USING` and `WITH CHECK` policies bound to `app.current_tenant_id` executed under `NOBYPASSRLS` runtime role (`VERIFIED` in migrations `002`, `013`, `014`, `015`, `016`, `018`, `022`).
6. **Object / Forensic Storage Layer**: Tenant-prefixed MinIO WORM Object Lock buckets with path-traversal rejection and SHA-256 integrity verification (`VERIFIED` code; live Object Lock `PENDING`).
7. **Background Jobs & Correlator Workers**: Workers carry explicit `tenant_id` context per event batch and never aggregate cross-tenant raw data outside DP-budgeted federated consent (`VERIFIED`).
8. **Service-to-Service Communication**: Strict TLS 1.3 / mTLS (`tls://govshield-nats:4222`, `PGSSLMODE=verify-full`, Kubernetes `NetworkPolicy`) (`VERIFIED` Helm manifests).
9. **Export & Download Operations**: Filename `Content-Disposition` sanitization, four-eyes sealing for forensic dossiers, and cryptographic operator watermarking (`VERIFIED`).
10. **Immutable Audit Generation**: Every allow/deny security decision emits a SHA-256 hash-chained WORM audit event (`VERIFIED`).

---

## 10. AUTHORIZATION TESTING SUITE & END-TO-END TRACEABILITY MATRIX

### 10.1 Mandatory Authorization Test Cases (14 Scenarios)

| Test ID | Category | Test Objective & Expected Result | Existing Automated Coverage Status |
| :--- | :--- | :--- | :--- |
| `ATEST-01` | Positive Authorization | Assigned `soc_analyst` accesses `GET /api/v1/alerts` for own tenant → `200 OK` | `VERIFIED` (`socPortalBackend.test.ts`, `services/api/tests/`) |
| `ATEST-02` | Negative Authorization (Default-Deny) | Newly authenticated user (`READ_ONLY` / no assignment) requests any portal API → `403` + `PORTAL_ACCESS_DENIED` audit | `VERIFIED` (`assignedPortalAccessControl.test.ts`, `phase4-track-a-portal-access.test.ts`) |
| `ATEST-03` | Cross-Tenant Isolation (API + SQL RLS) | Tenant A user queries Tenant B alert/evidence/SQL row under `NOBYPASSRLS` → `403` / 0 rows returned | `VERIFIED` (API tests + `verify_postgres_rls_isolation.sql`; live psql run `PENDING`) |
| `ATEST-04` | Cross-Agency Wildcard Block | Non-superadmin requests `/api/v1/command/overview?tenantId=*` → `403` + tenant-isolated denial audit | `VERIFIED` (`commandPortalAudit.test.ts`, `fullPortalAuditHardening.test.ts`) |
| `ATEST-05` | Privilege Escalation Block | Non-admin submits `POST /roles/requests` targeting another UID or `PLATFORM_SUPER_ADMIN`, or `ORG_ADMIN` requests `platform_admin` module → `403` | `VERIFIED` (`fullPortalAuditHardening.test.ts`, `portalAccess.ts`) |
| `ATEST-06` | Broken Object-Level Authorization (BOLA) | Tenant A investigator supplies Tenant B `caseId` or `approvalId` → `403`/`404` fail-closed | `VERIFIED` (`forensicPortalBackend.test.ts`) |
| `ATEST-07` | Unauthenticated / Tampered Token | Missing, expired, anonymous, or invalid-issuer Bearer token on all `/api/v1/*` routes → `401` RFC 9457 | `VERIFIED` (`authPhase2.test.ts`, `round2Hardening.test.ts`) |
| `ATEST-08` | Session Revocation & Back-Channel Logout | Revoked UID/session across replica A is rejected immediately on replica B via Redis → `401 token-revoked` | `VERIFIED` (`track1SecurityHardening.test.ts`, `backchannelLogout.test.ts`) |
| `ATEST-09` | Four-Eyes Self-Approval & Replay Block | Requester attempts to approve own `CriticalAction` or replay executed token or alter payload → `403`/`409` | `VERIFIED` (`track1SecurityHardening.test.ts`) |
| `ATEST-10` | Vendor / JIT TTL Expiration | `TEMPORARY`/`EMERGENCY` assignment past `expires_at_iso` automatically transitions to `EXPIRED` and denies access → `403` | `VERIFIED` (`assignedPortalAccessControl.test.ts`) |
| `ATEST-11` | Forensic Evidence Export & WORM Block | Attempt to `UPDATE`/`DELETE` `audit_logs` or export unsealed dossier without 4-eyes → `403` / SQL trigger error | `VERIFIED` (`forensicPortalBackend.test.ts`, `auditRemediation.test.ts`) |
| `ATEST-12` | Passive OT/SCADA Interlock | Any active write command to OT/SCADA endpoint → hard `403` | `VERIFIED` (`phase0To12Enterprise.test.ts`) |
| `ATEST-13` | External Assessor Read-Only Boundary | External assessor attempts write/mutation or accesses unapproved framework/expired grant → `403` | `VERIFIED` (`assuranceEvidencePhase9.test.ts`) |
| `ATEST-14` | Live Multi-Role 41-Role Keycloak RBAC/ABAC Suite | End-to-end live Keycloak PKCE + 41-role claim + clearance/network ABAC negative suite | `PROPOSED` (Phase 4 live staging test suite) |

### 10.2 End-to-End Traceability Matrix (Role → Permission → Portal → Module → API → Resource → Test Case)

| Governance Role | Core Permission(s) | Portal | Module(s) | Verified API Route(s) | Governed Resource | Verifying Test Case(s) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `RL-N01` National Command Authority | `command:read`, `incident:declare`, `critical:approve` | `command` | `cmd_national_overview`, `cmd_incident_command` | `GET /api/v1/command/overview`, `POST /api/v1/critical-actions/proposals/:id/decide` | National Posture, SEV-1 Incidents | `ATEST-04`, `ATEST-09`, `ATEST-14` |
| `RL-N02` National Platform Admin | `tenants:manage`, `portal:assign`, `ai:killswitch` | `executive`, `command` | `platform_admin`, `foundation`, `cmd_platform_sre` | `POST /api/v1/admin/portal-assignments`, `POST /api/v1/ai/kill-switch/global` | Tenants, Assignments, AI State | `ATEST-05`, `ATEST-09`, `ATEST-10` |
| `RL-A03` Agency Administrator | `agents:enroll`, `assets:manage`, `users:request` | `executive`, `soc` | `agency_workspace`, `foundation`, `asset_registry` | `POST /api/v1/roles/requests`, `POST /api/v1/ai/kill-switch/agency` | Agency Tenant, Assets, Endpoints | `ATEST-03`, `ATEST-05` |
| `RL-A05` Agency SOC L1 | `alerts:read`, `alerts:triage`, `events:read` | `soc` | `soc_siem`, `alerts` | `GET /api/v1/alerts`, `PATCH /api/v1/alerts/{id}/triage` | Alerts, Security Events | `ATEST-01`, `ATEST-03`, `ATEST-07` |
| `RL-A04` Agency SOC Manager | `alerts:triage`, `approvals:decide`, `rules:approve` | `soc`, `rules`, `forensics` | `soar_approvals`, `approvals`, `detection_workbench` | `POST /api/v1/approvals/{id}/decide`, `POST /api/v1/detections/rules/:id/approve` | Approvals, Detection Rules | `ATEST-09`, `ATEST-12` |
| `RL-A08` Agency Forensic Investigator | `forensics:acquire`, `forensics:analyze` | `forensics` | `forensic_custody`, `forensic_dossier` | `POST /api/v1/forensics/cases/:id/evidence`, `/ai-synthesize` | Cases, WORM Evidence | `ATEST-06`, `ATEST-11` |
| `RL-S01` Detection Engineer | `rules:draft`, `rules:test`, `transpiler:run` | `rules` | `detection_workbench`, `ai_rule_builder` | `POST /api/v1/detections/rules`, `/test-run`, `POST /api/v1/transpiler/transpile` | Detection Rules, Test Runs | `ATEST-09`, `ATEST-14` |
| `RL-A10` / `RL-I02` Auditor / Ext Assessor | `audit_logs:read`, `assurance:read` (RO) | `forensics`, `executive` | `audit`, `compliance` | `GET /api/v1/audit/verify-chain`, `POST /api/v1/audit/merkle/verify` | WORM Audit Ledger, Assurance Vault | `ATEST-11`, `ATEST-13` |
| `RL-V08` Vendor IR Engineer (JIT) | Time-bound `EMERGENCY` diagnostic grant | `soc` *(scoped JIT)* | Authorized diagnostic modules only | Scoped via active `TEMPORARY`/`EMERGENCY` assignment | Scoped Incident Context | `ATEST-08`, `ATEST-10` |
| `agent_ingestor` (mTLS Workload) | `events:ingest` ONLY | None (API only) | None | `POST /api/v1/events/ingest` | Telemetry Ingestion Pipeline | `ATEST-03`, `ATEST-07` |
