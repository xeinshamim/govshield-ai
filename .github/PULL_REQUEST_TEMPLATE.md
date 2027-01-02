## Summary
<!-- Describe what this change does, why it is needed, and link the tracking issue or ADR. -->

- **Related Issue / RFC / ADR:** <!-- e.g. ADR-023, SEC-104 -->
- **Target Runtime Track:**
  - [ ] Track A (Sovereign Production: `services/api`, `services/ingest`, `agents/*`, `apps/console`, `apps/corporate-web`, `database/`, `infrastructure/`)
  - [ ] Track B (Workspace Preview: `server.ts`, `src/`)
  - [ ] Shared Contracts / Docs / CI Governance

---

## Code Provenance & Authorship Disclosure (Mandatory)
<!-- GovShield AI enforces honest, auditable software provenance. Select all that apply. -->
- [ ] **Human-Authored:** Written directly by the submitting engineer(s).
- [ ] **Human-Reviewed AI-Assisted:** Generated or refactored with AI assistance and line-by-line reviewed, tested, and accepted by the submitting human engineer.
- [ ] **Third-Party / Generated Artifact:** Includes lockfiles, OpenAPI snapshots, or schema exports (specify generator command below).
- [ ] **Commit Signing:** All commits in this PR are GPG/SSH signed (`git commit -S`).

---

## Security, Multi-Tenancy & Sovereign Safety Checklist (Mandatory)
- [ ] **Default-Deny Auth & RBAC/ABAC:** Every new or modified endpoint enforces verified JWT/OIDC authentication and explicit server-side permission checks.
- [ ] **Tenant Isolation / RLS:** No client-supplied `tenant_id` is trusted without server-side authorization; PostgreSQL queries execute under `FORCE ROW LEVEL SECURITY` (`govshield_active_tenant_uuid()`).
- [ ] **Immutable Migrations:** Historical SQL migrations (`001`–`022`) were **NOT** edited; any schema change is additive with updated checksums and rollback instructions.
- [ ] **Forensic & Operational Safety:** WORM evidence integrity, passive-only OT/SCADA interlocks, and four-eyes dual-control approval boundaries remain intact.
- [ ] **AI Governance:** AI cannot execute privileged response actions autonomously; prompt-injection/PII redaction and kill-switch fail-closed guards are preserved.
- [ ] **Zero Hardcoded Secrets / Zero External CDN Assets:** No secrets, tokens, or external font/CDN URLs introduced.

---

## Verification Evidence (Attach Actual Command Outputs Only)
- [ ] `npm run lint` (TypeScript type check)
- [ ] `npm run lint:security` (ESLint security rules + TS static security check)
- [ ] `npm run tokens:check` (Design token parity)
- [ ] `npm run contracts:check` (OpenAPI 3.1 parity)
- [ ] `npm test` (Root + Track A console + corporate-web test suites)
- [ ] `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -t services/api`
- [ ] `bash database/verify_migration_checksums.sh`
- [ ] `bash infrastructure/scripts/verify-production-release.sh`
- [ ] `npm run build`

---

## Human Reviewer Sign-Off
- **Domain Owner Review (`CODEOWNERS`):** `@reviewer-domain`
- **Security / AppSec Review (Required for Auth, DB, Crypto, AI, Agents, Infra, CI):** `@reviewer-appsec`
