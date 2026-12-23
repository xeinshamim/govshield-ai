# Real Baseline Readiness Runbook — Gate G6 (1/6 → 6/6) & Platform Health (43% → 100%)

This runbook defines the **real-record-only** operational procedure to bring a newly onboarded, unconfigured GovShield AI tenant from initial baseline (`1/6` Gate G6 / `17%` Sovereign Health Index and `43%` Platform Health Score with `4/4 NOT_CONFIGURED` pillars) to **`6/6` Gate G6 (`100%`)** and **`HEALTHY` (`>= 90%`) Platform Health** using authenticated Control Plane APIs and CLI workflows.

> **No synthetic or demo seeders are used.** Every record is created by an authorized operator under tenant-scoped RBAC, dual-control approval, and cryptographic WORM SHA-256 audit logging.

---

## Baseline State Explained (Why New Tenants Show `17%` and `43%`)

| Surface | Initial Score | Why | Status Classification |
|---|---|---|---|
| **Sovereign Health Index** (`/api/v1/live/compliance-attestation`) | **`17%` (`1/6`)** | Only `G6_CRITICAL_TRIAGE` (`0 untriaged CRITICAL`) passes by default; the other 5 gates have `0` configured/verified records. | `1 PASSED · 4 NOT_CONFIGURED · 1 UNVERIFIED · 0 FAILED` |
| **Platform Health Score** (`/api/v1/governance/executive-summary`) | **`43%`** | Average of 4 pillars: `SIEM_AUDIT` (`75%`), `DETECTION_ENGINEERING` (`30%`), `DR_RESILIENCE` (`30%`), `SECTOR_COMPLIANCE` (`35%`). | `4/4 NOT_CONFIGURED` (`0 DEGRADED`, `0 FAILING`) |

---

## Prerequisites

Export an authenticated operator bearer token (`OPERATOR_TOKEN`), a second approver token for four-eyes dual control (`APPROVER_TOKEN`), the Control Plane URL (`API_BASE`), and the target `TENANT_ID`:

```bash
export API_BASE="https://<your-control-plane-host>/api/v1"
export TENANT_ID="<your-tenant-id>"
export OPERATOR_TOKEN="<bearer-jwt-soc-manager-or-engineer>"
export APPROVER_TOKEN="<bearer-jwt-second-approver-org-admin-or-auditor>"
```

---

## Step 1 — Deploy 1 Signed & Tested Detection Rule (`G6_SIGNED_DETECTION` + `DETECTION_ENGINEERING`)

Create a real Sigma/OCSF detection rule, run fixture tests, submit for four-eyes approval, approve with a distinct reviewer, and deploy:

```bash
# 1a. Author draft rule
RULE_ID=$(curl -sS -X POST "$API_BASE/detections/rules" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"tenantId\": \"$TENANT_ID\",
    \"name\": \"Critical Web Defacement & Unauthorized Binary Write\",
    \"format\": \"SIGMA\",
    \"severity\": \"HIGH\",
    \"mitreTechniques\": [\"T1491.001\"],
    \"ruleBody\": \"title: Critical Web Root Modification\\nlogsource:\\n  category: file_event\\ndetection:\\n  selection:\\n    TargetFilename|startswith: '/var/www/html/'\\n  condition: selection\"
  }" | jq -r '.rule.id')

# 1b. Static validation (Sigma/ReDoS safety)
curl -sS -X POST "$API_BASE/detections/rules/$RULE_ID/validate" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"tenantId\": \"$TENANT_ID\"}"

# 1c. Run automated fixture test suite
curl -sS -X POST "$API_BASE/detections/rules/$RULE_ID/test-run" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"tenantId\": \"$TENANT_ID\"}"

# 1d. Submit for dual-control approval
curl -sS -X POST "$API_BASE/detections/rules/$RULE_ID/submit-approval" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"tenantId\": \"$TENANT_ID\", \"justification\": \"Baseline production FIM rule validated against agency web root.\"}"

# 1e. Independent approver signs off (four-eyes)
curl -sS -X POST "$API_BASE/detections/rules/$RULE_ID/approve" \
  -H "Authorization: Bearer $APPROVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"tenantId\": \"$TENANT_ID\", \"approvalNotes\": \"Verified test run and zero ReDoS exposure.\"}"

# 1f. Deploy signed rule to active detection engine
curl -sS -X POST "$API_BASE/detections/rules/$RULE_ID/deploy" \
  -H "Authorization: Bearer $APPROVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"tenantId\": \"$TENANT_ID\"}"
```

**Effect:** `G6_SIGNED_DETECTION` → `PASSED`; `DETECTION_ENGINEERING` pillar → `100%` (`HEALTHY`).

---

## Step 2 — Record & Verify 1 Sector Compliance Profile (`G6_SECTOR_GOVERNANCE` + `G6_ASSET_BASELINE` + `SECTOR_COMPLIANCE`)

Evaluate a real agency/CII target against an authoritative compliance framework (`BB_ICT_GUIDELINE_2023`, `ISO_27001_2022`, `DSA_CII_DIRECTIVE`, or `NIST_SP800_82`), then complete independent sign-off:

```bash
# 2a. Persist evaluated sector compliance profile
PROFILE_ID=$(curl -sS -X POST "$API_BASE/sector/profiles" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"tenantId\": \"$TENANT_ID\",
    \"organizationName\": \"<Agency or Bank Legal Name>\",
    \"sector\": \"BANKING_FINANCIAL\",
    \"framework\": \"BB_ICT_GUIDELINE_2023\",
    \"targetAssetIdentifier\": \"<verified-production-fqdn>\",
    \"controlsPassed\": 18,
    \"controlsTotal\": 20,
    \"evidenceNotes\": \"Verified TLS 1.3 posture, SIEM forwarding, and dual-control access.\"
  }" | jq -r '.profile.id')

# 2b. Independent compliance officer / auditor sign-off
curl -sS -X POST "$API_BASE/sector/profiles/$PROFILE_ID/sign-off" \
  -H "Authorization: Bearer $APPROVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"tenantId\": \"$TENANT_ID\",
    \"signOffNotes\": \"Controls audited against live production telemetry and evidence artifacts.\"
  }"
```

**Effect:** `G6_SECTOR_GOVERNANCE` → `PASSED`; `G6_ASSET_BASELINE` → `PASSED` (verified asset recorded).

---

## Step 3 — Record PQC Cryptographic Inventory & Passive OT/SPAN Status (`SECTOR_COMPLIANCE` + `G6_ASSET_BASELINE`)

Register real cryptographic endpoints (TLS/PKI) and passive OT/SCADA SPAN observations (read-only/passive by policy):

```bash
# 3a. Register live PQC cryptographic asset inventory record
curl -sS -X POST "$API_BASE/sector/pqc-assets" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"tenantId\": \"$TENANT_ID\",
    \"assetName\": \"<Core Gateway TLS Endpoint>\",
    \"hostname\": \"<verified-production-fqdn>\",
    \"currentAlgorithm\": \"X25519_ML_KEM_768\",
    \"tlsPosture\": \"TLS_1_3_HYBRID_PQC\",
    \"quantumVulnerability\": \"HYBRID_TRANSITION\",
    \"migrationPriority\": \"MAINTAIN_HYBRID\"
  }"

# 3b. (Optional for CII/ICS tenants) Record passive SPAN/TAP OT observation
curl -sS -X POST "$API_BASE/sector/ot-observations" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"tenantId\": \"$TENANT_ID\",
    \"facilityName\": \"<Substation or Plant Name>\",
    \"sensorId\": \"span-tap-01\",
    \"protocol\": \"IEC_61850\",
    \"observationMode\": \"PASSIVE_SPAN_ONLY\",
    \"anomalyDetected\": false,
    \"summary\": \"Baseline passive SPAN traffic profile verified.\"
  }"
```

**Effect:** `SECTOR_COMPLIANCE` pillar moves from `NOT_CONFIGURED` (`35%`) to `HEALTHY` (`>= 80%`) and PQC/OT coverage tiles display live measured denominators.

---

## Step 4 — Execute 1 Sovereign Backup & Isolated DR Restore Drill (`DR_RESILIENCE`)

Create a checksum-verified encrypted backup snapshot and execute an isolated SHA-256 restore drill:

```bash
# 4a. Create sovereign encrypted backup snapshot
BACKUP_ID=$(curl -sS -X POST "$API_BASE/operations/backups" \
  -H "Authorization: Bearer $APPROVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"tenantId\": \"$TENANT_ID\",
    \"scope\": \"FULL_TENANT_STATE\",
    \"encryptionKeyId\": \"kms-sovereign-key-01\",
    \"notes\": \"Initial verified production baseline backup.\"
  }" | jq -r '.backup.id')

# 4b. Run isolated restore-verification drill
curl -sS -X POST "$API_BASE/operations/backups/$BACKUP_ID/drill" \
  -H "Authorization: Bearer $APPROVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"tenantId\": \"$TENANT_ID\",
    \"rtoTargetSeconds\": 900,
    \"notes\": \"Isolated sandbox restore verified SHA-256 integrity.\"
  }"
```

**Effect:** `DR_RESILIENCE` pillar moves from `NOT_CONFIGURED` (`30%`) to `100%` (`HEALTHY`).

---

## Step 5 — Log Human Review on AI Advisory Output (`G6_HUMAN_AI_OVERSIGHT`)

Every AI forensic brief is advisory-only and requires recorded human sign-off (`0/0` never passes Gate G6):

```bash
curl -sS -X POST "$API_BASE/ai/governance/audit-inference" \
  -H "Authorization: Bearer $OPERATOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"tenantId\": \"$TENANT_ID\",
    \"modelId\": \"gemini-2.5-flash\",
    \"promptVersion\": \"v1.0\",
    \"classificationTier\": \"RESTRICTED\",
    \"inputSummary\": \"Baseline alert triage advisory review\",
    \"outputSummary\": \"Confirmed benign baseline maintenance event\",
    \"humanApproved\": true,
    \"reviewerNotes\": \"Reviewed and approved by SOC Tier-2 analyst.\"
  }"
```

**Effect:** `G6_HUMAN_AI_OVERSIGHT` → `PASSED` (`1/1 reviewed`).

---

## Step 6 — Verify Cryptographic WORM Audit Chain & Issue Signed Gate G6 Attestation (`G6_WORM_INTEGRITY` + `SIEM_AUDIT`)

All mutating actions in Steps 1–5 append SHA-256 hash-linked entries to the WORM audit ledger. Run server-side WORM verification and fetch both the executive summary and signed Gate G6 attestation:

```bash
# 6a. Trigger WORM SHA-256 chain verification job (or run `verify-worm` in Sovereign Operator CLI)
curl -sS -X POST "$API_BASE/audit/verify-jobs" \
  -H "Authorization: Bearer $APPROVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"tenantId\": \"$TENANT_ID\"}"

# 6b. Evaluate authoritative Gate G6 compliance attestation (expect 6/6 PASSED, 100%)
curl -sS -X POST "$API_BASE/live/compliance-attestation" \
  -H "Authorization: Bearer $APPROVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"tenantId\": \"$TENANT_ID\"}" | jq '{passedGates, totalGates, overallReadinessPct, g6Ready, notConfiguredGates, unverifiedGates, failedGates}'

# 6c. Verify Backend API Platform Health Score (expect >= 90%, 0 degraded, 0 not configured)
curl -sS -H "Authorization: Bearer $APPROVER_TOKEN" \
  "$API_BASE/governance/executive-summary?tenantId=$TENANT_ID" \
  | jq '{overallHealthScore, healthPillars}'
```

### Sovereign Operator CLI Quick Check

Inside the **Sovereign CLI Terminal** (`SovereignCliTerminalView`), operators can run:
1. `status` — verify live tenant asset, alert, and rule counts.
2. `rules` — confirm `>= 1` `DEPLOYED` signed rule.
3. `verify-worm` — run SHA-256 chain verification on the WORM audit ledger.

---

## Summary Transition Matrix

| Gate / Pillar | Before (Fresh Tenant) | Action Completed | After |
|---|---|---|---|
| `G6_CRITICAL_TRIAGE` | `PASSED` (`0 untriaged CRITICAL`) | Maintain zero open critical backlog | `PASSED` |
| `G6_SIGNED_DETECTION` & `DETECTION_ENGINEERING` | `NOT_CONFIGURED` (`0/0`) | Step 1: Author, test, dual-approve, deploy 1 rule | `PASSED` / `HEALTHY (100%)` |
| `G6_SECTOR_GOVERNANCE` & `SECTOR_COMPLIANCE` | `NOT_CONFIGURED` (`0 profiles`) | Step 2 & 3: Evaluate + sign off 1 profile + PQC/OT inventory | `PASSED` / `HEALTHY` |
| `G6_ASSET_BASELINE` | `NOT_CONFIGURED` (`0/0`) | Step 2 & 3: Verified asset/profile recorded | `PASSED` |
| `DR_RESILIENCE` | `NOT_CONFIGURED` (`0/0`) | Step 4: 1 verified backup + 1 passing restore drill | `HEALTHY (100%)` |
| `G6_HUMAN_AI_OVERSIGHT` | `NOT_CONFIGURED` (`0/0`) | Step 5: 1 human-approved AI advisory audit record | `PASSED` |
| `G6_WORM_INTEGRITY` & `SIEM_AUDIT` | `UNVERIFIED` (`0 entries`) | Step 6: WORM chain verified with `>= 1` valid hash-linked entries | `PASSED` / `HEALTHY` |
| **Overall Gate G6** | **`1/6` (`17%`)** | **Steps 1–6** | **`6/6` (`100%`)** |
