# GovShield AI — Phase 2–4 System Implementation Blueprint (Additive, Source-Preserving)

| Document Control Field | Value |
| :--- | :--- |
| **Blueprint ID** | `GOVSHIELD-EG-IMPL-BLUEPRINT-01` |
| **Version** | `1.2.0` |
| **Status** | `IMPLEMENTED (M1–M7 CODE, MIGRATIONS 025–031, ROLLBACKS & TRACK A/B UI VERIFIED) — EXTERNAL LEGAL/AUDIT/PROCUREMENT PREREQUISITES REMAIN OPEN` |
| **Evidence Baseline** | Verified baseline: 31 PostgreSQL migrations (`001`–`016` protected + `017`–`031` additive checksum-verified) + 7 guarded `DOWN` rollback scripts (`database/migrations/rollbacks/`), 98 Track A FastAPI routes / 80 unique paths (`services/api/`), Track B Express mirror (`enterpriseGovernanceSuiteRoutes.ts` + `V1_OPENAPI_SPEC` + `enterpriseGovernanceSuite.test.ts`), `apps/console/` BFF + `EnterpriseGovernancePanel`, `src/components/console/EnterpriseGovernanceSuitePanel`, `apps/corporate-web/`, Go ingest (`services/ingest/`), `services/pysigma_worker/`, 12 Helm overlays. |
| **Strict Safety Rule** | Historical migrations (`001`–`024`) and existing RBAC enforcement remain untouched. All `M1`–`M7` additions are additive, tenant-isolated (`FORCE RLS`), MFA/four-eyes gated, and free of self-certified badges or fabricated live metrics. |

---

## 1. Architecture Strategy: Extending GovShield Without Breaking Track A/B

Every missing operational capability identified during the `D001`–`D275` Phase 0 audit maps cleanly into **7 additive backend modules** following existing Track A FastAPI (`services/api/app/`) + PostgreSQL RLS + OpenAPI contract parity (`packages/contracts/schemas/govshield-api-routes.contract.json`) + `apps/console/` patterns:

| Phase / Module | Capability Domain (`DOC` Ref) | Additive DB Migration | Existing Repo Integration Point | External / Buy-vs-Build Note (`DOC-237`) |
| :--- | :--- | :--- | :--- | :--- |
| **M1** | Board Registry, Committees, Resolutions & DoA (`DOC-089`–`091`, `263`) | `025_board_doa_and_decision_registry.sql` | `services/api/app/handlers/governance_workflows.py` (new router) | Sovereign internal governance registry — build natively (RLS + immutable audit hash chain) |
| **M2** | Enterprise Risk, Obligation, Legal Hold & Claims Register (`DOC-096`, `101`, `227`, `259`) | `026_obligations_claims_and_policy_register.sql` | Extends `024_forensic_legal_holds.sql` & `approvals_and_compliance.py` | Integrates directly with existing legal-hold table; enforces `DOC-259` evidence link |
| **M3** | DPO, Privacy, DSAR Portal & Breach Notification Clock (`DOC-201`–`205`) | `027_privacy_dsar_and_breach_clocks.sql` | New FastAPI router `/api/v1/privacy/*` + `apps/console/` portal module | Keeps strict confidentiality barrier (`DOC-199`) & honors `024_forensic_legal_holds.sql` |
| **M4** | Cryptographic Inventory & PQC Transition Tracker (`DOC-158`, `207`, `235`) | `028_crypto_inventory_and_pqc_roadmap.sql` | Reads TLS/mTLS metadata from `services/ingest/` & Helm configs (read-only) | Tracks algorithm, key length, expiry, quantum-risk class, hybrid migration wave |
| **M5** | Source/IP Escrow Verification & Continuity Vault (`DOC-162`, `271`, `273`) | `029_escrow_deposits_and_continuity_vault.sql` | Triggered via `.github/workflows/cd-release-rollback.yml` release SHA artifact | Stores SHA-256 manifests, escrow deposit receipts & restore-drill evidence (**no plaintext keys**) |
| **M6** | External Certification & Assurance Evidence Vault (`DOC-005`, `217`–`225`) | `030_assurance_cert_evidence_vault.sql` | Extends existing `019_enterprise_assurance_evidence.sql` & `assurance.py` | Maps controls to ISO 27001 / SOC 2 / ISO 22301 / ISO 42001 (**strictly zero self-certified badges**) |
| **M7** | ERP / Finance / HRIS Integration Adapter (`DOC-111`–`133`, `187`–`192`) | `031_finance_hr_integration_stubs_and_ledgers.sql` | Read-only webhook/sync adapter interface (no custom full ERP/HRIS rebuild!) | **RECOMMEND BUY/INTEGRATE:** Connect approved sovereign ERP/HRIS via OIDC + signed webhooks rather than rebuilding GL/payroll inside SIEM |

---

## 2. Additive Migration Design Spec (`025`–`031`) — Zero Edits to `001`–`024`

All proposed tables follow existing PostgreSQL conventions verified in `database/migrations/`:
- `tenant_id UUID NOT NULL` with **Row-Level Security (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`)** bound to session GUC.
- `evidence_status TEXT CHECK (evidence_status IN ('VERIFIED','PARTIALLY VERIFIED','PROPOSED','UNVERIFIED','NOT IMPLEMENTED','BLOCKED','TBC','NOT APPLICABLE'))`.
- Immutable append-only audit triggers chaining into existing Merkle/audit log (`audit_and_merkle.py`).
- Checksums registered in `CHECKSUMS_ADDITIVE.sha256` ONLY after written approval & migration verification (`bash database/verify_migration_checksums.sh`).

### Summary of Core Tables per Migration
1. **`025_board_doa_and_decision_registry.sql`:** `gov_board_members`, `gov_board_committees`, `gov_board_resolutions`, `gov_doa_thresholds`, `gov_executive_decisions` (no vendor `platform_superadmin` override).
2. **`026_obligations_claims_and_policy_register.sql`:** `gov_legal_obligations`, `gov_regulatory_changes`, `gov_public_claims` (requires non-null `evidence_artifact_ref` before status = `VERIFIED` per `DOC-259`), `gov_claim_reviews`.
3. **`027_privacy_dsar_and_breach_clocks.sql`:** `gov_dsar_requests`, `gov_transfer_impact_assessments` (shared between `DOC-166` & `DOC-203`), `gov_breach_notifications`, `gov_disposal_approvals` (FK check preventing purge when `forensic_legal_holds` active!).
4. **`028_crypto_inventory_and_pqc_roadmap.sql`:** `sec_crypto_assets`, `sec_cert_expiry_alerts`, `sec_pqc_migration_waves` (stores metadata only — never raw private key material).
5. **`029_escrow_deposits_and_continuity_vault.sql`:** `cont_escrow_deposits`, `cont_restore_drills`, `cont_maintenance_fund_snapshots`, `cont_supplier_exit_plans`.
6. **`030_assurance_cert_evidence_vault.sql`:** `assur_standard_mappings`, `assur_audit_nonconformities`, `assur_capa_items`, `assur_cert_scopes` (enforces `is_certified = false` default unless third-party certificate hash + expiry attached).
7. **`031_finance_hr_integration_stubs_and_ledgers.sql`:** `ext_budget_variance_snapshots`, `ext_insurance_policy_metadata`, `ext_workforce_clearance_status` (minimal clearance boolean/expiry only — no salaries/sensitive HR PII stored in SIEM DB!).

---

## 3. Proposed API Routes & RBAC Guards (Contract-First)

Every new endpoint must first be registered in `packages/contracts/schemas/govshield-api-routes.contract.json` and pass `npm run contracts:check`:

- **Governance & DoA:** `GET/POST /api/v1/governance/decisions`, `GET /api/v1/governance/doa-thresholds`, `POST /api/v1/governance/resolutions` (Maker-checker required; `org_type=independent` strictly `403` on writes).
- **Public Claims (`DOC-259`):** `GET/POST /api/v1/governance/public-claims`, `POST /api/v1/governance/public-claims/{id}/verify` (blocks `VERIFIED` state without evidence URI + independent reviewer).
- **Privacy & DSAR:** `POST /api/v1/privacy/dsar`, `GET /api/v1/privacy/dsar/{id}`, `POST /api/v1/privacy/tia`, `POST /api/v1/privacy/breach-clocks` (restricted to `DPO` / `Legal` role claims).
- **Crypto / PQC Inventory:** `GET /api/v1/security/crypto-inventory`, `POST /api/v1/security/crypto-inventory/scan` (read-only collector).
- **Escrow & Continuity:** `GET /api/v1/continuity/escrow-deposits`, `POST /api/v1/continuity/restore-drills`.
- **Assurance Vault:** `GET /api/v1/assurance/standards/{framework}/coverage`, `POST /api/v1/assurance/capa` (read-only for `I-01`–`I-03` auditors).

---

## 4. Non-Code Prerequisites (Cannot Be Solved by Code Alone)

Code implementation **cannot** create legal validity or third-party trust. The following require external human/institutional action:
1. **External Certifications (`ISO/IEC 27001`, `SOC 2`, `ISO 22301`, `ISO/IEC 42001`):** Require an accredited third-party certification body audit after live operating evidence accumulates (typically 3–12 months observation).
2. **Real ERP / HRIS / Insurance / Banking:** Select & procure licensed enterprise software / sovereign bank accounts / actual cyber & E&O insurance policies via `DOC-072`/`DOC-111`–`133`.
3. **Physical Source-Code Escrow:** Execute a signed tripartite agreement with a licensed escrow custodian and deposit verified release bundles outside the primary hosting account.
4. **HSM / Sovereign PKI Ceremony:** Procure FIPS-validated sovereign HSM hardware and perform witnessed key ceremonies (`M`-of-`N` quorum per `TBC-GOV-14`).

---

## 5. Execution Status & Acceptance Criteria

1. **[OPEN — EXTERNAL]** Obtain signed **`GATE-01`–`10`** approvals and legal memos (`LEG-01`–`08`) in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
2. **[DONE — CODE]** Updated `packages/contracts/` schemas → implemented additive migrations `025`–`031` + `CHECKSUMS_ADDITIVE.sha256` (`bash database/verify_migration_checksums.sh` passing).
3. **[DONE — CODE]** Implemented Track A FastAPI `M1`–`M7` handlers + `28/28` unit tests + Track B Express preview mirror (`enterpriseGovernanceSuiteRoutes.ts`, `V1_OPENAPI_SPEC`, `enterpriseGovernanceSuite.test.ts`) passing `contracts:check`, `lint:security`, and Track A boundary check.
4. **[DONE — CODE]** Integrated `M1`–`M7` UI panels into both `apps/console/` (`EnterpriseGovernancePanel.tsx`) and Track B preview (`EnterpriseGovernanceSuitePanel.tsx` with read-only role lock).
5. **[DONE — SQL ARTIFACTS / STAGING DB PENDING]** Added 7 guarded, `CASCADE`-free `DOWN` rollback scripts in `database/migrations/rollbacks/` (`CHECKSUMS_ROLLBACKS.sha256` verified `7/7 OK`); live PostgreSQL execution test remains required on staging before production rollout. Historical migrations `001`–`024` are never modified.
