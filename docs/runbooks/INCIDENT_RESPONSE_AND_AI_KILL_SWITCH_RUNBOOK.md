# GovShield AI — Incident Response & AI Emergency Kill Switch Runbook (Phase 11)

- **Classification:** L4 Restricted — National SOC & Platform SRE
- **Owner:** National SOC Director & CISO
- **Review Cadence:** Quarterly & Post-Incident
- **Authoritative Implementations:** `services/api/app/ai/kill_switch.py` (Track A), `src/server/sovereignAiGateway.ts` (Track B), Migration `015` (`soc.ai_kill_switch_controls`, `soc.ai_kill_switch_audit`), `ADR-017`

---

## 1. Severity Triage & Escalation SLAs

| Severity | Examples | Acknowledge SLA | Containment Target | Approving Authority |
| :--- | :--- | :--- | :--- | :--- |
| **SEV-1 (National Critical)** | Active ransomware across CII, cross-tenant breach indicator, AI prompt-injection/data-leakage, WORM chain tamper | <= 5 min | <= 15 min | National CISO + Platform Superadmin |
| **SEV-2 (High)** | Confirmed C2 beaconing, compromised privileged account, unauthorized rule tampering, repeated AI schema failure | <= 15 min | <= 60 min | SOC Lead + Agency Admin |
| **SEV-3 (Medium)** | Suspicious lateral scan, degraded collector, stale agent heartbeat, localized quota spike | <= 60 min | <= 4 hours | SOC Analyst |
| **SEV-4 (Low / Informational)** | Policy hygiene warning, benign false-positive signature tuning | <= 24 hours | Next business day | SOC Analyst |

---

## 2. 5-Level Fail-Closed AI Kill Switch Architecture

GovShield AI enforces a **5-level fail-closed kill switch** across both Track A (`services/api/app/ai/kill_switch.py`) and Track B (`src/server/sovereignAiGateway.ts`). Precedence flows strictly from broadest (`GLOBAL`) to narrowest (`AGENCY`), and any active matching scope immediately halts AI execution:

| Level | Scope | Blast Radius | Recommended Use Case |
| :--- | :--- | :--- | :--- |
| **1** | `GLOBAL` | All AI inference across all agencies, models, and features | SEV-1 systemic compromise, model weight integrity doubt, or national directive |
| **2** | `EXTERNAL_EGRESS` | Blocks any external/cloud AI provider calls; sovereign local vLLM/Ollama continues | Suspected external enclave leak, fiber/sovereignty policy change, or external API incident |
| **3** | `MODEL` | Halts one specific `model_id` / version across tenants | Hallucination spike or poisoned weight suspected in a specific model artifact |
| **4** | `FEATURE` | Halts one advisory capability (e.g., `sigma_draft` or `alert_triage`) | Targeted prompt injection against one prompt template |
| **5** | `AGENCY` | Halts AI inference for one specific `tenant_id` | Compromised tenant telemetry stream flooding adversarial inputs |

**Fail-Closed Guarantee:** When the kill switch Redis/database state cannot be verified, GovShield fails **closed** (blocking AI execution and falling back to deterministic Sigma rules `govshield-rule-playbook-v1`) rather than permitting unguarded inference.

---

## 3. Emergency AI Kill Switch Activation Procedures

### Step A — Scoped Containment (Preferred for SEV-2 / Localized Incidents)
1. Authenticate with MFA (`AAL2`) in the **Platform Admin** workspace (Track B `/console` or Track A `apps/console/admin`).
2. Select target scope (`EXTERNAL_EGRESS`, `MODEL`, `FEATURE`, or `AGENCY`), enter the exact target identifier, and provide a mandatory audit justification (`>= 8` characters referencing ticket/incident ID).
3. Submit activation:
   - Track B: `POST /api/v1/ai/kill-switch/activate`
   - Track A: `POST /api/v1/ai/kill-switch/scoped`
4. Verify active in-flight AI jobs abort immediately, new calls fail closed (`HTTP 503` / deterministic fallback), and a new hash-chained row appears in `soc.ai_kill_switch_audit`.

### Step B — Global Emergency Shutdown (Dual Control or Break-Glass)
1. **Standard Dual-Control Path (Preferred):**
   - Initiator creates a four-eyes proposal via `POST /api/v1/critical-actions/proposals` (`actionType: GLOBAL_AI_SHUTDOWN`).
   - Independent second-person MFA-authenticated approver (`approver != requester`) approves the proposal.
   - Initiator or approver executes the approved shutdown token.
2. **Immediate Break-Glass Path (Active SEV-1 Data Leakage Only):**
   - Authorized `platform_superadmin` activates `GLOBAL` with `breakGlass: true` and incident justification.
   - The system immediately halts all AI globally and sets `retrospective_review_required = true` in `soc.ai_kill_switch_controls`, mandating independent CISO post-incident sign-off within 24 hours.
3. **Infrastructure Hard Override (If Control Plane API / DB Is Unreachable):**
   ```bash
   kubectl -n govshield-system create configmap govshield-ai-emergency-override \
     --from-literal=GOVSHIELD_AI_KILL_SWITCH_HARD_OFF=true \
     --dry-run=client -o yaml | kubectl apply -f -
   kubectl -n govshield-system rollout restart deployment/govshield-api
   kubectl -n govshield-system rollout status deployment/govshield-api --timeout=2m
   ```

---

## 4. Compromised Operator Session Global Revocation

1. **Trigger Immediate Global Logout:**
   - Invoke `POST /api/v1/auth/logout` or trigger Keycloak Admin OIDC Back-Channel Logout targeting `/api/auth/backchannel-logout` (Console BFF) and `/api/v1/auth/backchannel-logout` (API).
2. **Revoke Client Devices:**
   - Navigate to **Governance -> Registered Client Devices** and revoke affected endpoints via `POST /api/v1/devices/:deviceId/revoke`.
3. **Verify Enforcement Across Replicas:**
   - Confirm any replay of the revoked access or refresh token immediately returns HTTP `401` (`token_revoked`) on every API replica.
4. **Audit Actor Activity:**
   - Inspect WORM `audit_logs` for the revoked `actor_sub` over the past 72 hours and verify chain continuity (`GET /api/v1/audit/verify-chain`).

---

## 5. Controlled Recovery & Post-Incident Verification

1. **Root-Cause Closure:** Confirm the underlying prompt-injection vector, model defect, or compromised credential is remediated and covered by a regression test (`services/api/eval/run_eval.py`).
2. **Audit Chain Verification:** Verify SHA-256 hash-chain integrity across both `audit_logs` and `soc.ai_kill_switch_audit` (`0` broken links).
3. **Dual-Control Reactivation:** Re-enable `GLOBAL` AI **exclusively** via a fresh four-eyes proposal (`GLOBAL_AI_REACTIVATION`) with independent approver MFA verification. Break-glass cannot be used to re-enable AI.
4. **Remove Hard Override (If Used):** Unset `GOVSHIELD_AI_KILL_SWITCH_HARD_OFF` only after the reactivation proposal is approved and roll-restart `govshield-api`.
5. **Archive Post-Incident Dossier:** Export and seal the complete incident timeline, kill-switch audit logs, and lessons-learned report into the MinIO WORM evidence vault within **24 hours**.
