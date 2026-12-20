# ADR-017: Runtime AI Emergency Kill Switch & Centralized Critical Action Dual-Control

- **Status:** Accepted
- **Date:** 2026-12-19
- **Phases Covered:** Phase 5 (Identity & Security), Phase 7 (Workspaces), Phase 8 (AI Governance)

## 1. Context
GovShield AI provides AI-assisted forensic summarization, Sigma rule drafting, threat triage, and vulnerability analysis across both Track A (FastAPI + Next.js sovereign control plane) and Track B (Express + Vite preview/operations runtime). High-impact actions—such as halting or reactivating AI nationally, blocking external AI provider egress, publishing detection rules, or changing privileged policies—require enforceable human authority and fail-closed emergency containment.

## 2. Decision
1. **5-Level AI Emergency Kill Switch Hierarchy (`GLOBAL > EXTERNAL_EGRESS > MODEL > FEATURE > AGENCY`):**
   - Enforced server-side before every AI model/egress call in both Track A (`services/api/app/ai/kill_switch.py` + `service.py`) and Track B (`src/server/aiKillSwitchService.ts` + `sovereignAiGateway.ts`).
   - Synchronized across application instances via Redis (`gs:ai:kill_switch:state:v1`) with atomic persistent storage and environment hard overrides (`GOVSHIELD_AI_KILL_SWITCH=true`).
   - Active in-flight AI jobs are tracked via `AbortController` and cancelled immediately on shutdown.
   - Lower-level agency administrators are strictly prevented from overriding an active national global shutdown.
   - Deterministic rule matching and core SOC/forensic workflows continue running with an explicit disclosure that deterministic fallback does **not** provide equivalent AI reasoning or synthesis.
2. **Centralized Critical Action Authorization (`src/server/criticalActionAuthService.ts`):**
   - Enforces fresh step-up MFA authentication, strict separation of duties (`requesterUid !== approverUid`), canonical SHA-256 binding to `{actionType, tenantId, targetResource, scope, configVersion, payload}`, automatic invalidation on drift/expiry, single-use anti-replay consumption, and SHA-256 hash-chained audit logging.
   - Emergency break-glass global shutdown is permitted only for Platform Super Admins, emits immediate critical security notifications, requires mandatory independent retrospective review (separate reviewer), and always requires dual-control approval for reactivation.
3. **Database Schema Persistence (Migration `015`):**
   - Adds `soc.ai_kill_switch_controls`, `soc.ai_kill_switch_audit` (protected by `soc.prevent_immutable_record_mutation()` WORM trigger), and `soc.critical_action_proposals` (protected by `CHECK (approver_uid IS NULL OR approver_uid <> requester_uid)`).

## 3. Rollback / Reconsideration Conditions
All controls are additive and fail-closed. In the event of Redis unavailability, local persisted state and environment hard overrides remain authoritative; recovery is governed by `GOVSHIELD_AI_KILL_SWITCH` environment controls and dual-control reactivation.
