# GovShield AI — RBAC & ABAC Authorization Matrix (Phase 2 Baseline)

Version: 1.0 · Date: 2026-12-12

## Role Definitions
| Role (`keycloak_role`) | MFA Required | Scope | Primary Responsibility |
| :--- | :--- | :--- | :--- |
| `platform_superadmin` | Mandatory | Global (Break-glass) | Tenant onboarding, global health, offline bundle & license governance |
| `tenant_admin` | Mandatory | Single `tenant_id` | User/role bindings, agent enrollment tokens, retention & backup config |
| `soc_lead` | Mandatory | Single `tenant_id` | Detection rule approval, incident escalation, forensic report sign-off |
| `soc_analyst` | Recommended | Single `tenant_id` | Alert triage, incident investigation, read telemetry, draft AI forensic brief |
| `auditor_readonly` | Mandatory | Single `tenant_id` | Read-only access to WORM audit logs, compliance reports, and incident summaries |
| `agent_ingestor` | mTLS Cert | Single `tenant_id` | Machine identity strictly permitted to publish validated Event Schema v0 payloads |

## Permission Matrix (`resource:action`)

| Permission | `platform_superadmin` | `tenant_admin` | `soc_lead` | `soc_analyst` | `auditor_readonly` | `agent_ingestor` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `tenants:manage` | Allow | Deny | Deny | Deny | Deny | Deny |
| `agents:enroll` | Allow | Allow (own tenant) | Deny | Deny | Deny | Deny |
| `events:ingest` | Deny | Deny | Deny | Deny | Deny | Allow (own tenant) |
| `events:read` | Allow | Allow (own tenant) | Allow (own tenant) | Allow (own tenant) | Allow (own tenant) | Deny |
| `alerts:read` | Allow | Allow (own tenant) | Allow (own tenant) | Allow (own tenant) | Allow (own tenant) | Deny |
| `alerts:triage` | Deny | Deny | Allow (own tenant) | Allow (own tenant) | Deny | Deny |
| `rules:manage` | Allow | Allow (own tenant) | Allow (own tenant) | Deny | Deny | Deny |
| `ai:analyze` | Deny | Deny | Allow (own tenant) | Allow (own tenant) | Deny | Deny |
| `audit_logs:read` | Allow | Allow (own tenant) | Allow (own tenant) | Deny | Allow (own tenant) | Deny |
| `audit_logs:delete` | **Deny (WORM)** | **Deny (WORM)** | **Deny (WORM)** | **Deny (WORM)** | **Deny (WORM)** | **Deny (WORM)** |

## ABAC Enforcement Rules
1. Every non-superadmin request MUST include a verified `tenant_id` claim matching the requested resource's `tenant_id`.
2. `audit_logs` are strictly append-only (WORM); no role—including `platform_superadmin`—may update or delete audit records via API or SQL.
3. AI intelligence endpoints (`ai:analyze`) return human-reviewable recommendations only and never grant response execution privileges.
