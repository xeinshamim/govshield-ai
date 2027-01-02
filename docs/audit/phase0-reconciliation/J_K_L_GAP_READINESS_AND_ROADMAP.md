# Deliverables J, K & L — Gap Register, Production Readiness & Prioritized Roadmap

**Baseline:** Reconciled live repository state (`2027-01-01`).

---

## Deliverable J — Master Gap Register (Missing, Partial, Deferred, Unverified)

### J.1 Enterprise AI & Productivity Capabilities (Section 6 Reconciliation)
| Capability | Reconciled Status | Verified Evidence vs. Actual Missing Work |
|---|---|---|
| **Enterprise AI Chat** | `PARTIAL` | Governed single-request inference exists (`POST /api/v1/ai/analysis-requests`, AI Studio tabs); **missing multi-turn persistent conversation threads, sharing, and file attachment lifecycle** |
| **LLM Agent Registry** | `NOT FOUND` | Distinct from endpoint security agents (`agents/*`); **no autonomous LLM agent registration/versioning catalog** |
| **LLM Agent Runtime** | `NOT FOUND` | **No orchestrator, durable multi-step execution state machine, or cancellation runtime** |
| **AI Tool Gateway** | `PARTIAL` | Governed model/feature kill-switch & `executeSovereignAiInference` exist; **no general permission-aware tool-calling registry** |
| **Task & Project Center** | `PARTIAL` | Incident/case/CAPA workflows exist (`011`, `019`, `030`); **no general enterprise team project/task workspace** |
| **General Workflow Engine** | `PARTIAL` | Security SOAR & 4-eyes approval state machines exist; **no general productivity BPM/workflow builder** |
| **Visual Studio Builder** | `NOT FOUND` | **No schema-driven low-code app builder** |
| **Briefing Scheduler** | `PARTIAL` | Executive summary & pilot report generators exist; **no recurring cron briefing scheduler/delivery engine** |
| **General Integration Hub** | `PARTIAL` | SIEM connectors, STIX feeds, ERP/HRIS stubs (`031`) exist; **no unified self-service OAuth connector lifecycle/sync/retry hub** |
| **Enterprise Admin Center** | `PARTIAL` | `PlatformAdminWorkspace.tsx` & `PlatformAdminView.tsx` manage roles/portals/sessions; **no general enterprise workspace/connector admin center** |
| **Cross-Platform Device Management** | `PARTIAL` | `soc.registered_client_devices` (`015`) + `/api/v1/devices*` + Windows/Linux agents; **missing macOS/Android/iOS/MDM agent runtimes** |

### J.2 Universal Device Protection Gaps (Section 7 Reconciliation)
- **Foundations Present:** Linux (`agents/linux-endpoint`), Windows (`agents/windows-endpoint`), Passive OT/ICS policy scaffolding.
- **Unverified / Missing:** `macOS` (`UNVERIFIED`), `Android` (`NOT FOUND`), `iOS` (`NOT FOUND`), `Windows Server` runtime coverage (`UNVERIFIED`), `Network Printers` (`NOT FOUND`), `Routers / Switches` (`UNVERIFIED`), `Firewalls` (`UNVERIFIED`), `Cloud Workloads` (`UNVERIFIED`), `IoT` (`NOT FOUND`), `Automotive` (`NOT FOUND`).

### J.3 Open UI/UX & Engineering Change Requests (`docs/governance/ui-ux-phase0-audit/`)
- **`CR-UIUX-02` (`PARTIAL`):** Self-hosted `.woff2` binary font files must still be supplied & bundled for offline rendering.
- **`CR-UIUX-03` (`PARTIAL`):** Corporate (`M1`/`M7`) vs. Government (`M2–M6`) vendor `403` guard & Scope Filter enforced; standalone Corporate app remains optional.
- **`CR-UIUX-05` (`PROPOSED`):** Approval/alert drawer consolidation across `soc` sub-views pending UX sign-off.
- **`CR-UIUX-06` (`TRACK A HARDENED`):** `GET /api/v1/siem/shifts` & `POST /api/v1/siem/shifts/handover` promoted into Track A (`032_soc_shift_handovers.sql` + FastAPI WORM ledger + `apps/console` BFF + `AlertsWorkbench.tsx`), alongside `POST /api/v1/rules/{rule_id}/validate` and `POST /api/v1/forensics/custody/verify-hash`.
- **`CR-UIUX-07` (`VERIFY PDF`):** Workspace contains `public/assets/aistudio/Stranex_Core_2713c535.pdf` (requires explicit boundary extraction if PDF claims reconciliation is requested).

---

## Deliverable K — Production Readiness Scorecard

| Readiness Tier | Current Verdict | Verified Basis & Hard Blockers |
|---|---|---|
| **Local Engineering & Pre-Staging CI Promotion** | **READY (`GO`)** | `251/251` Node tests, `149` executed Python unit tests (`153` total, `0` fail), `contracts:check` + `ownership:check` (`ADR-024`, `102` routes), `lint:security` (`0` errors), `32/32` migration SHA-256 checksums, `verify-production-release.sh` (`0` issues), and `vite build` all pass |
| **Controlled Pilot (`<= 2,500` endpoints)** | **NO-GO (EXTERNAL GATES OPEN)** | Blocked pending remote GitHub Actions CI pass (`Go` race/fuzz, `clang` eBPF, Windows MSI, live TimescaleDB `001–032` RLS replay, `11` Helm renders, `Terraform validate`, `Trivy`/`Syft`/`Cosign`, `Playwright`/`ZAP`/`k6`), Harbor `@sha256:` image push, and live staging DR restore drill |
| **Sovereign National Production Cutover** | **NO-GO (EXTERNAL & GOVERNANCE GATES OPEN)** | Blocked pending Pilot gates + 3-node HA failover soak, live Keycloak IdP MFA E2E, Linux `5.8+` eBPF sensor attach, external third-party CREST/OSCP VAPT + retest, and formal written approvals (`GATE-01..10`, `LEG-01..08`, `TBC-GOV-01..32` currently `PENDING`/`TBC`) |

---

## Deliverable L — Prioritized Dependency Roadmap (Phases `0–5`)

| Phase | Objective | Concrete Scope & Exit Criteria |
|---|---|---|
| **Phase 0 — Source Reconciliation & Ownership (`DONE`)** | Align docs & controls with live `001–032` codebase | Delivered `ADR-024` + `npm run ownership:check`, Deliverables `A–L`, `bun.lock` cleanup, 4-layer attachment quarantine, green Node & Python suites |
| **Phase 1 — Cybersecurity Core Hardening (`IN PROGRESS — CORE PROMOTED`)** | Promote core SOC/Detection/Forensics workflows from Track B to Track A + verify remote CI | **Completed locally:** Migration `032` + rollback, Track A `/siem/shifts*`, `/rules/{rule_id}/validate`, `/forensics/custody/verify-hash`, and `apps/console` BFF/UI parity. **Remaining:** Execute full remote CI pipeline, asset registry & multi-SIEM transpiler Track A promotion, and live PostgreSQL `001–032` RLS replay |
| **Phase 2 — Universal Device Protection Expansion** | Validate Windows/Linux agents at scale & extend endpoints | Execute Windows Server + Linux kernel `5.8+` telemetry validation; implement macOS native agent, Android Enterprise & Apple iOS MDM telemetry/posture connectors |
| **Phase 3 — Infrastructure, Network, Cloud & OT/ICS** | Expand visibility beyond hosts | Build SNMP/vendor API collectors (routers, switches, firewalls, printers), cloud posture connectors, IoT discovery, and validated passive OT/ICS/SCADA protocol parsers |
| **Phase 4 — Governed AI & Enterprise Productivity** | Build missing platform modules only after Phases 1–3 solidify | Implement persistent Enterprise AI Chat, AI Agent Registry & Orchestrator Runtime (strictly non-autonomous on privileged actions), permission-aware Tool Gateway, Briefing Scheduler, Integration Hub, Task/Workflow engine |
| **Phase 5 — Government-Grade Validation & Cutover** | Independent assurance & sovereign acceptance | Execute Harbor signed builds, 24h HA staging soak, timed DR restore (`verify_audit_worm_chain()`), independent VAPT + retest, close `GATE-01..10` / `LEG-01..08` / `TBC-GOV-01..32`, and obtain written CISO & Government sign-off |
