# GovShield AI — National Operating Model Governance Pack (`DOC-001` Baseline)

This folder contains the **Phase 0 National Operating Model baseline** (`DOC-001` charter and companion matrices) defining sovereign accountability between the Government of Bangladesh (`G-01`–`G-09`), Vendor engineering/operations (`V-01`–`V-06`), and Independent Oversight/Assurance (`I-01`–`I-03`).

## Document Inventory

| File | Purpose | Status |
| :--- | :--- | :--- |
| [`00_PHASE0_READONLY_AUDIT_AND_QA_REPORT.md`](./00_PHASE0_READONLY_AUDIT_AND_QA_REPORT.md) | Historical Phase 0 read-only evidence baseline & QA audit report | `PROPOSED` (Immutable baseline snapshot) |
| [`01_GovShield_National_Operating_Model_Governance_Charter.md`](./01_GovShield_National_Operating_Model_Governance_Charter.md) | Master National Operating Model Governance Charter (`DOC-001`) | `PROPOSED` (Awaiting legal/Government execution) |
| [`01A_GovShield_Detailed_RACI_Matrix.md`](./01A_GovShield_Detailed_RACI_Matrix.md) | Detailed RACI accountability matrix across Government, Vendor & Independent roles | `PROPOSED` |
| [`01B_GovShield_Role_Permission_Matrix.md`](./01B_GovShield_Role_Permission_Matrix.md) | Role-to-permission & RBAC/ABAC boundary matrix (`vendor` superadmin prohibition) | `PROPOSED` |
| [`01C_GovShield_Government_Vendor_Responsibility_Schedule.md`](./01C_GovShield_Government_Vendor_Responsibility_Schedule.md) | Contractual responsibility demarcation schedule | `PROPOSED` |

## Current Codebase Alignment Addendum (`2027-01-01`)

The Phase 0 documents above remain intentionally preserved as their original read-only baseline snapshots. Since that snapshot, the following additive engineering controls have been implemented and verified in the repository:

- **PostgreSQL Schema:** `31` migrations (`001`–`016` protected + `017`–`031` additive checksum-verified) plus `7` guarded, `CASCADE`-free `DOWN` rollback scripts in [`database/migrations/rollbacks/`](../../../database/migrations/rollbacks/README.md).
- **Track A Control Plane (`services/api/`):** `98` FastAPI routes / `80` unique API paths verified via `npm run contracts:check`, covering additive Modules `M1`–`M7` (`28/28` Python unit tests passing).
- **Track A & B Console UI:** `EnterpriseGovernancePanel.tsx` (`apps/console/`) and `EnterpriseGovernanceSuitePanel.tsx` (`src/components/console/`, backed by `/api/v1/governance-suite*` with read-only role lock, OpenAPI v1 docs, and automated API/security tests).
- **Extended Governance Suite (`DOC-002`–`DOC-275`):** See [`../enterprise-governance-suite/README.md`](../enterprise-governance-suite/README.md).

## Open External Prerequisites

Code implementation does **not** constitute legal execution or institutional approval. Formal Government/Ministry sign-off (`GATE-01`–`GATE-10`), statutory legal counsel opinions (`LEG-01`–`LEG-08`), and unresolved `TBC` thresholds (`TBC-GOV-01`–`32`) remain tracked in [`../enterprise-governance-suite/03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`](../enterprise-governance-suite/03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md).
