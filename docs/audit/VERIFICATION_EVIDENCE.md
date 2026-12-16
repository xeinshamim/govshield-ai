# GovShield AI — Verification Evidence Log

- **Executed:** 2026-12-16
- **Environment:** AI Studio Local Build Container (Node.js 22, Python 3, OpenSSL, Bash; no `go`, `docker`, `helm`, `kubectl`, `trivy`, `syft`, `cosign`, `psql`, `pg_dump`, `mc`, `clang`, `bpftool`, `wix`)

## 1. Executed Commands & Observed Outcomes
1. **`npm test`** -> **EXIT 0 (`56 / 56` tests PASS, `0` failed, `0` skipped, `28.03s`)**
   - Includes `src/server/__tests__/authPhase2.test.ts` (Phase 2 11-scenario auth matrix + Phase 8 defensive security validation), all root server suites (`36` tests), `apps/corporate-web` (`9` tests), and `apps/console` (`11` tests).
2. **`PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -v`** -> **EXIT 0 (`76 / 76` tests PASS, `4.127s`)**
   - Includes new `test_phase5_keycloak_mfa.py` (`4` tests) and `test_encrypted_dr_backup_and_restore_round_trip` verifying updated DR scripts.
   - **Deduplicated Total Unique Automated Tests:** **`132 / 132` PASS** (correcting prior `146/146` double-count per `D-07`).
3. **`bash infrastructure/scripts/verify-production-release.sh`** -> **EXIT 0 (`28 / 28` checks PASS, `0` issues)**
   - Confirms zero plaintext `http://` URLs, 13 migrations + Migration 013 `WITH CHECK`, zero committed agent binaries, Go ingest `:9091` separation, 6 pinned `@sha256:` Dockerfiles, clean Next.js `postcss` lockfiles, Harbor script syntax, Phase 4 PostgreSQL RLS suite, Phase 5 Keycloak refresh token rotation, and Phase 7 endurance harness syntax.
4. **`bash -n` & `DRY_RUN=1` script verification** -> **EXIT 0**
   - Verified `database/tests/run_postgres_rls_tests.sh`, `infrastructure/dr/backup-sovereign-state.sh`, `infrastructure/dr/restore-sovereign-state.sh`, and `infrastructure/harbor/harbor-build-sign-push.sh`.
5. **`make smoke-boot`** -> **EXIT 0 (`Native Node 22 ESM smoke check PASSED`)**
6. **`npx eslint firestore.rules`** -> **EXIT 0 (`0` errors)**
7. **`npm audit --audit-level=high --omit=dev` (root, `apps/console`, `apps/corporate-web`)** -> **EXIT 0 (`0 vulnerabilities` across all 3 lockfiles)**
8. **`python3 infrastructure/benchmarks/staging_endurance_test.py --base-url http://127.0.0.1:3000 --duration-seconds 3 --concurrency 10 --burst-multiplier 2`** -> **EXIT 0 (`LOCAL_OR_SHORT_SMOKE_NOT_STAGING_ENDURANCE`)**
   - Steady state: `2,861` requests in `3.020s` (`947.27 RPS`, `p50=8.669ms`, `p95=22.271ms`, `p99=31.314ms`, `0.0%` 5xx, `2861 x 200 OK`).
   - 2x Burst: `833` requests in `1.025s` (`812.39 RPS`, `p50=21.163ms`, `p95=38.146ms`, `p99=51.094ms`, `0.0%` 5xx, `833 x 200 OK`).
   - Post-burst recovery: `200 OK` in `1.750ms`.
9. **`compile_applet` & `lint_applet`** -> **PASS** (`Build succeeded`, `tsc --noEmit` exit `0`).
10. **`bash infrastructure/scripts/discover-staging-environment.sh`** (`2026-12-16T11:35:32Z`) -> **EXIT 0 (`PRESENT=0/19 | ABSENT=19/19`)**
   - Confirmed host `Linux 4.19.0-gvisor x86_64`, Debian 12 (bookworm), `2` vCPU, `4.0 GiB` RAM, non-git worktree.
   - Verified `0 / 19` staging/CI external dependencies available locally (`Staging Execution Gate: BLOCKED`). Full matrix and provisioning guide recorded in `docs/audit/STAGING_VALIDATION_PLAN.md`.

## 2. Explicitly Unverified / Blocked Items
- Live CI execution (`ci-platform.yml`, `devsecops-pipeline.yml`, `cd-release-rollback.yml`), Go/eBPF/WiX builds, Harbor/Trivy/Syft/Cosign image signing, live PostgreSQL 16 `NOBYPASSRLS` RLS run, live Keycloak MFA E2E, live staging DR restore, 60-minute staging endurance test, live Prometheus alerting drill, and independent third-party VAPT.
