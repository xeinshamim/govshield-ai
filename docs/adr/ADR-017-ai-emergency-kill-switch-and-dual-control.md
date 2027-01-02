# ADR-017: Runtime AI Emergency Kill Switch & Centralized Critical Action Dual-Control

- **Status:** Accepted
- **Date:** 2026-12-19
- **Owner:** GovShield AI Technologies — AI Safety & Command Governance Engineering
- **Phases Covered:** Phase 5 (Identity & Security), Phase 7 (Workspaces), Phase 8 (AI Governance)

---

## 1. Context

GovShield AI provides AI-assisted forensic summarization, Sigma detection rule drafting, threat triage, and vulnerability analysis across both Track A (FastAPI + Next.js sovereign control plane) and Track B (Express + Vite preview/operations runtime). High-impact actions—such as halting or reactivating AI nationally, blocking external AI provider egress, publishing detection rules, or altering privileged governance policies—require enforceable human authority, separation of duties, and fail-closed emergency containment.

## 2. Problem Statement

Without a synchronized, hierarchical kill-switch and centralized dual-control workflow:
- A compromised or misbehaving model endpoint could continue processing sensitive telemetry across replicas after an operator attempts to pause AI.
- A single privileged administrator could unilaterally re-enable AI or modify high-impact containment policies without peer review.
- Lower-tier tenant administrators could accidentally or maliciously override a national-level emergency shutdown.

## 3. Architectural Decision

### 3.1 Five-Level AI Emergency Kill Switch Hierarchy

Enforce a strict monotonic precedence order: **`GLOBAL > EXTERNAL_EGRESS > MODEL > FEATURE > AGENCY`**.

1. **Server-Side Pre-Invocation Enforcement:**
   - Evaluated prior to every AI model or provider call in both Track A (`services/api/app/ai/kill_switch.py` + `service.py`) and Track B (`src/server/aiKillSwitchService.ts` + `sovereignAiGateway.ts`).
2. **Cluster Propagation & Fail-Closed Defaults:**
   - Synchronized across application pods via pooled Redis state (`gs:ai:kill_switch:state:v1`), backed by durable persistent storage and environment hard overrides (`GOVSHIELD_AI_KILL_SWITCH=true`).
   - If Redis becomes unreachable while operating in fail-closed mode, persisted state and hard environment overrides remain authoritative.
3. **In-Flight Job Cancellation:**
   - Active in-flight AI jobs are tracked via `AbortController` / cancellation tokens and terminated immediately upon shutdown activation.
4. **Non-Overridable Precedence & Honest Fallback:**
   - Lower-level agency administrators are strictly prevented from overriding an active national `GLOBAL` or `EXTERNAL_EGRESS` shutdown.
   - Deterministic Sigma rule matching and core SOC/forensic workflows continue running with an explicit disclosure that deterministic fallback does **not** provide equivalent LLM reasoning or free-form synthesis.

### 3.2 Centralized Critical Action Dual-Control (Four-Eyes)

Implemented via `src/server/criticalActionAuthService.ts` (Track B) and `/api/v1/approvals/*` (Track A):

- **Step-Up MFA Verification:** Fresh MFA verification is required for both proposal creation and independent decision signing.
- **Strict Separation of Duties:** Enforced both in application logic (`requesterUid !== approverUid`) and in PostgreSQL (`CHECK (approver_uid IS NULL OR approver_uid <> requester_uid)`).
- **Cryptographic Payload Binding:** Proposals bind a canonical SHA-256 digest over `{actionType, tenantId, targetResource, scope, configVersion, payload}`. Any state drift or TTL expiry automatically invalidates the proposal.
- **Single-Use Anti-Replay Execution:** Approved proposals transition atomically to `EXECUTED` and cannot be replayed.
- **Break-Glass Emergency Shutdown:** Platform Super Admins may trigger immediate `GLOBAL` AI shutdown without pre-approval, emitting critical WORM audit events and requiring mandatory independent retrospective review—while **reactivation** ALWAYS requires dual-control approval.

### 3.3 Database Persistence (Migration `015`)

- `soc.ai_kill_switch_controls` — current hierarchical state with `FORCE ROW LEVEL SECURITY`.
- `soc.ai_kill_switch_audit` — immutable audit history protected by `soc.prevent_immutable_record_mutation()` WORM trigger.
- `soc.critical_action_proposals` — dual-control proposal ledger with database-level separation-of-duties constraint.

## 4. Security & Operational Impact

| Control Surface | Failure Mode | Result |
|---|---|---|
| Global Kill-Switch Active | Analyst requests AI forensic brief | HTTP 503 / deterministic-only advisory fallback with disclosure |
| Same-User Self-Approval | Proposer attempts to approve own proposal | HTTP 403 rejected in API + DB `CHECK` constraint |
| Payload Drift After Approval | Target config version mutates before execution | Canonical SHA-256 mismatch -> proposal invalidated |

## 5. Rollback / Reconsideration Conditions

All controls are additive and fail-closed. In the event of Redis unavailability, local persisted state and `GOVSHIELD_AI_KILL_SWITCH` environment hard overrides remain authoritative; service recovery is governed through auditable dual-control reactivation.
