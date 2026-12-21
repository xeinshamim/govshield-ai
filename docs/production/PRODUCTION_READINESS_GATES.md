# GovShield AI — Production Readiness Gates

**Last Reconciled:** 2026-12-21  
**Overall Program Gate Status:** **`NOT_READY_FOR_PRODUCTION` / `BLOCKED` on External CI, Staging, DB, IdP, DR, Load & VAPT Gates**  
*(Repository code and local unit/build suites for Node.js, TypeScript, and Python pass `187/187` deduplicated tests; Phase 1 Go fixes and Phases 2–4 hardening are complete in source and awaiting Go 1.23 / Linux CI & Staging execution.)*

---

## 1. Mandatory Gate Matrix

| Gate ID | Gate Name | Acceptance Criteria | Current Status | Evidence / Blocker |
| :--- | :--- | :--- | :--- | :--- |
| **G-01** | **TypeScript, Next.js & Vite Builds + Unit Tests** | `tsc --noEmit`, `eslint firestore.rules`, `vite build`, `next build` (Console & Corporate Web), `109/109` deduplicated JS/TS tests pass | `UNIT_TESTED` (**PASS**) | Root `npm test` `109/109` (`87` Track B + `9` Corporate Web + `13` Console BFF); standalone `apps/corporate-web` (`9/9`) & `apps/console` (`13/13`) lockfile tests/builds also PASS |
| **G-02** | **Python Control Plane Unit & Security Tests** | `services/api` `unittest` suite passes under both `GOVSHIELD_ENV=testing` and default env | `UNIT_TESTED` (**PASS**) | `78/78` PASS in both environments |
| **G-03** | **Go Agents & Ingest Race Tests + `go.sum` Lockfile** | `go test -race ./... && go vet ./...` across `agents/linux-endpoint`, `agents/windows-endpoint`, `services/ingest`; authentic `services/ingest/go.sum` verified | `BLOCKED` | Phase 1 fixes (`DEF-001`..`003`) implemented in source; `go` 1.23 absent in sandbox (`DEF-004` blocked) |
| **G-04** | **PostgreSQL 16 Migrations `001`–`016` & `NOBYPASSRLS` Isolation** | Clean & idempotent advisory-locked `./database/migrate.sh`, `public`+`soc` zero-policy/`WITH CHECK` audit == 0, `run_postgres_rls_tests.sh` PASS under `govshield_app` & `govshield_runtime` | `BLOCKED` | Pinned `database/migrations/CHECKSUMS.sha256` cryptographically verified (`16/16 OK` + automated tamper test, `DEF-009`, `DEF-011`, `DEF-012`); live `psql`/DB absent locally |
| **G-05** | **Phase 2 Container Hardening & Signed Supply Chain** | Hardened Dockerfiles + `.dockerignore`, Trivy 0 Critical/High, Syft CycloneDX SBOM, Cosign sign + verify, Helm deploy + rollback | `BLOCKED` | Phase 2 Dockerfile & `.dockerignore` hardening `IMPLEMENTED` in source (`verify-production-release.sh`: `0 issues`, Harbor `DRY_RUN=1` PASS); live `docker`/`trivy`/`syft`/`cosign`/`helm` execution absent locally |
| **G-06** | **Live Keycloak 26 OIDC + MFA + Back-Channel Logout E2E** | Real PKCE `S256`, TOTP/WebAuthn AAL2 enforcement, refresh rotation, instant SID/SUB logout across replicas | `BLOCKED` | Live Keycloak 26 & Redis cluster absent |
| **G-07** | **Live Disaster Recovery & WORM Continuity Drill** | Encrypted backup + restore of PG/Keycloak/NATS/MinIO with measured `RTO_SECONDS` and `verify_audit_worm_chain() == 0` | `BLOCKED` | Live stateful cluster & `pg_dump`/`mc` absent |
| **G-08** | **60-Minute Staging Endurance, Burst & Alerting Drill** | `staging_endurance_test.py --duration-seconds 3600` meets latency/error SLOs; Prometheus/Alertmanager fires & routes alerts | `BLOCKED` | Staging K8s cluster absent |
| **G-09** | **Independent Accredited Third-Party VAPT** | Accredited assessor report + re-test sign-off with `0` Critical and `0` High open findings | `NOT_EXECUTED` | External security firm engagement required |
