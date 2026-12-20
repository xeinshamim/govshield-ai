# GovShield AI — Incident Response & AI Emergency Kill Switch Runbook (Phase 11)

- **Classification:** L4 Restricted — National SOC & Platform SRE
- **Owner:** National SOC Director & CISO
- **Review Cadence:** Quarterly & Post-Incident

## 1. Severity Triage & Escalation SLAs

| Severity | Examples | Acknowledge SLA | Containment Target | Approving Authority |
| :--- | :--- | :--- | :--- | :--- |
| **SEV-1 (National Critical)** | Active ransomware across CII, cross-tenant breach indicator, AI prompt-injection/data-leakage | ≤ 5 min | ≤ 15 min | National CISO + Platform Superadmin |
| **SEV-2 (High)** | Confirmed C2 beaconing, compromised privileged account, unauthorized rule tampering | ≤ 15 min | ≤ 60 min | SOC Lead + Agency Admin |
| **SEV-3 (Medium)** | Suspicious lateral scan, degraded collector, stale agent heartbeat | ≤ 60 min | ≤ 4 hours | SOC Analyst |

## 2. Emergency AI Kill Switch Activation Procedure

GovShield AI enforces a 5-level fail-closed kill switch (`GLOBAL`, `EXTERNAL_EGRESS`, `MODEL`, `FEATURE`, `AGENCY`) across both Track B (`src/server/sovereignAiGateway.ts`) and Track A (`services/api/app/ai/kill_switch.py`).

### Step A — Scoped Containment (Preferred)
1. Authenticate with MFA in the **Platform Admin** workspace (Track B `/console` or Track A `apps/console/admin`).
2. Select target scope (`EXTERNAL_EGRESS`, `MODEL`, `FEATURE`, or `AGENCY`) and enter a mandatory audit justification (≥ 8 chars).
3. Submit activation (`POST /api/v1/ai/kill-switch/activate`). Active in-flight AI jobs are aborted immediately and new executions fail closed (`503` / deterministic fallback).

### Step B — Global Emergency Shutdown (Break-Glass or Dual Control)
1. Standard path: Create a four-eyes proposal via `POST /api/v1/critical-actions/proposals` (`actionType: GLOBAL_AI_SHUTDOWN`), obtain independent second-person MFA approval, then execute.
2. Immediate Break-Glass path (SEV-1 active leakage): Activate `GLOBAL` with `breakGlass: true` (triggers mandatory independent retrospective review flag in `soc.ai_kill_switch_controls`).
3. Infrastructure Hard Override (if API is unreachable): Set `GOVSHIELD_AI_KILL_SWITCH_HARD_OFF=true` in Kubernetes Secret/ConfigMap and roll restart `govshield-api`.

## 3. Compromised Operator Session Global Revocation
1. Trigger global logout (`POST /api/v1/auth/logout` or Keycloak Admin Back-Channel Logout to `/api/auth/backchannel-logout` & `/api/v1/auth/backchannel-logout`).
2. Revoke affected client devices in **Governance → Registered Client Devices** (`POST /api/v1/devices/:deviceId/revoke`).
3. Confirm revoked session returns HTTP `401` (`token_revoked`) across all API replicas immediately.

## 4. Controlled Recovery & Post-Incident Verification
1. Complete root-cause remediation and verify SHA-256 hash chain integrity on `soc.ai_kill_switch_audit`.
2. Reactivate `GLOBAL` AI only via a fresh dual-control proposal (`GLOBAL_AI_REACTIVATION`) with independent approver MFA verification.
3. Archive post-incident timeline in the WORM evidence vault within 24 hours.
