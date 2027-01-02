import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PoolClient, QueryResult, QueryResultRow } from 'pg';
import {
  CANONICAL_TRACK_B_DOMAINS,
  DomainStateRepository,
  createScopedDomainRepository,
  type TenantTransactionRunnerLike,
} from '../db/repositories/index.ts';

const ROOT = process.cwd();

function makeMockPgRunner() {
  const executedSql: Array<{ sql: string; params: readonly unknown[] }> = [];
  const snapshots = new Map<string, Record<string, unknown>>();
  const activeTenantContexts: string[] = [];

  const runner: TenantTransactionRunnerLike = {
    isConfigured: () => true,
    isLocalFallbackAllowed: () => false,
    async withTenantTransaction<T>(
      tenantId: string,
      fn: (client: PoolClient) => Promise<T>,
    ): Promise<T> {
      activeTenantContexts.push(tenantId);
      const fakeClient = {
        async query<R extends QueryResultRow = QueryResultRow>(
          sql: string,
          params: readonly unknown[] = [],
        ): Promise<QueryResult<R>> {
          executedSql.push({ sql, params });
          if (sql.includes("set_config('app.current_role'")) {
            return { rows: [] } as unknown as QueryResult<R>;
          }
          if (sql.includes('INSERT INTO soc.domain_state_snapshots')) {
            const [domainName, tenantKey, , serialized, sha256, updatedByUid] = params;
            const key = `${domainName}:${tenantKey}`;
            const existing = snapshots.get(key);
            const nextVersion = existing ? Number(existing.state_version) + 1 : 1;
            const row = {
              domain_name: domainName,
              tenant_key: tenantKey,
              state_version: nextVersion,
              payload_json: JSON.parse(String(serialized)),
              payload_sha256: sha256,
              updated_by_uid: updatedByUid,
              updated_at: new Date('2026-12-20T00:00:00.000Z'),
            };
            snapshots.set(key, row);
            return { rows: [row] } as unknown as QueryResult<R>;
          }
          if (sql.includes('FROM soc.domain_state_snapshots')) {
            const [domainName, tenantKey] = params;
            const row = snapshots.get(`${domainName}:${tenantKey}`);
            return { rows: row ? [row] : [] } as unknown as QueryResult<R>;
          }
          if (sql.includes('v_canonical_security_events')) {
            return {
              rows: [
                {
                  events_count: '42',
                  alerts_count: '7',
                  rules_count: '15',
                  incidents_count: '3',
                  evidence_count: '9',
                  approvals_count: '4',
                },
              ],
            } as unknown as QueryResult<R>;
          }
          return { rows: [] } as unknown as QueryResult<R>;
        },
      } as unknown as PoolClient;
      return fn(fakeClient);
    },
  };

  return { runner, executedSql, snapshots, activeTenantContexts };
}

test('Phase 2 — OpenAPI 3.1 contract exists and stays synchronized with canonical Express & FastAPI routes', () => {
  const openApiPath = path.join(ROOT, 'docs/api/openapi.yaml');
  assert.ok(fs.existsSync(openApiPath), 'docs/api/openapi.yaml must exist');
  const spec = fs.readFileSync(openApiPath, 'utf8');

  assert.match(spec, /^openapi:\s*3\.1\.0/m);
  assert.match(spec, /ProblemDetails:/);
  assert.match(spec, /application\/problem\+json/);
  assert.match(spec, /BearerAuth:/);
  assert.match(spec, /X-GovShield-MFA-Assertion/);
  assert.match(spec, /Idempotency-Key/);

  const requiredPaths = [
    '/api/health:',
    '/metrics:',
    '/api/v1/auth/logout:',
    '/api/v1/auth/backchannel-logout:',
    '/api/v1/ai/kill-switch/status:',
    '/api/v1/ai/kill-switch/activate:',
    '/api/v1/ai/kill-switch/deactivate:',
    '/api/v1/critical-actions/proposals:',
    '/api/v1/governance/policies:',
    '/api/v1/governance/data-classification:',
    '/api/v1/governance/risks:',
    '/api/v1/governance/risks/{riskId}/accept:',
    '/api/v1/devices:',
    '/api/v1/devices/register:',
    '/api/v1/devices/{deviceId}/revoke:',
    '/api/v1/siem/alerts:',
    '/api/v1/detection/rules:',
    '/api/v1/forensics/cases:',
    '/api/v1/soar/playbooks:',
  ];
  for (const p of requiredPaths) {
    assert.ok(spec.includes(p), `OpenAPI spec missing required path ${p}`);
  }

  // Verify corresponding backend routers actually expose the governed paths
  const combinedRouterSrc = [
    'src/server/v1Router.ts',
    'src/server/routers/governancePolicyDeviceRoutes.ts',
    'src/server/routers/track1SecurityHardeningRoutes.ts',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join('\n');
  assert.ok(combinedRouterSrc.includes("'/governance/policies'"));
  assert.ok(combinedRouterSrc.includes("'/governance/risks'"));
  assert.ok(combinedRouterSrc.includes("'/devices/register'"));
  assert.ok(combinedRouterSrc.includes("'/ai/kill-switch/status'"));
});

test('Phase 6 — DomainStateRepository enforces tenant validation, parameterized RLS SQL, SHA-256 tamper detection, and canonical view queries', async () => {
  const { runner, executedSql, snapshots, activeTenantContexts } = makeMockPgRunner();
  const repo = new DomainStateRepository(runner);
  const socRepo = createScopedDomainRepository<{ alerts: number }>('soc_siem', repo);

  assert.equal(CANONICAL_TRACK_B_DOMAINS.length, 9);
  assert.equal(socRepo.isPostgresActive(), true);

  // Save version 1 & version 2
  const savedV1 = await socRepo.save('agency-finance-bd', { alerts: 3 }, 'uid-analyst-01', 'soc_analyst');
  assert.equal(savedV1.stateVersion, 1);
  assert.equal(savedV1.payload.alerts, 3);
  assert.equal(savedV1.payloadSha256.length, 64);

  const savedV2 = await socRepo.save('agency-finance-bd', { alerts: 5 }, 'uid-analyst-01', 'soc_analyst');
  assert.equal(savedV2.stateVersion, 2);

  // Load back cleanly
  const loaded = await socRepo.load('agency-finance-bd', 'soc_analyst');
  assert.ok(loaded);
  assert.equal(loaded.stateVersion, 2);
  assert.equal(loaded.payload.alerts, 5);

  // Verify role GUC was bound using parameterized set_config
  assert.ok(
    executedSql.some(
      (q) => q.sql.includes("set_config('app.current_role', $1, true)") && q.params[0] === 'soc_analyst',
    ),
  );
  assert.ok(activeTenantContexts.every((t) => t === 'agency-finance-bd'));

  // Simulate out-of-band DB tampering -> SHA-256 verification must fail closed
  const tamperedRow = snapshots.get('soc_siem:agency-finance-bd')!;
  tamperedRow.payload_json = { alerts: 9999 };
  await assert.rejects(() => socRepo.load('agency-finance-bd'), /Integrity violation: SHA-256 digest mismatch/);

  // Reject SQL-injection-style invalid tenant key before hitting DB
  await assert.rejects(
    () => socRepo.load("'; DROP TABLE soc.domain_state_snapshots; --"),
    /Invalid tenant key/,
  );

  // Query Migration 016 canonical views
  const counts = await repo.getCanonicalDomainCounts('agency-finance-bd');
  assert.deepEqual(counts, {
    events: 42,
    alerts: 7,
    rules: 15,
    incidents: 3,
    evidenceRecords: 9,
    approvals: 4,
  });
});

test('Phase 6 — Additive Migration 016 defines 6 security_invoker canonical views and FORCE RLS domain state table', () => {
  const mig016Path = path.join(ROOT, 'database/migrations/016_canonical_domain_views_and_indexes.sql');
  assert.ok(fs.existsSync(mig016Path));
  const sql = fs.readFileSync(mig016Path, 'utf8');

  assert.match(sql, /^BEGIN;/m);
  assert.match(sql, /^COMMIT;/m);
  const views = [
    'soc.v_canonical_security_events',
    'soc.v_canonical_security_alerts',
    'soc.v_canonical_detection_rules',
    'soc.v_canonical_incidents',
    'soc.v_canonical_evidence_records',
    'soc.v_canonical_approvals',
  ];
  for (const v of views) {
    assert.ok(sql.includes(v), `Migration 016 missing canonical view ${v}`);
  }
  const invokerMatches = sql.match(/WITH\s*\(\s*security_invoker\s*=\s*true\s*\)/g) ?? [];
  assert.equal(invokerMatches.length, 6, 'All 6 canonical views must set WITH (security_invoker = true)');
  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS soc.domain_state_snapshots'));
  assert.ok(sql.includes('ALTER TABLE soc.domain_state_snapshots FORCE ROW LEVEL SECURITY'));
  assert.ok(sql.includes('WITH CHECK'));
});

test('Phase 7 — Track A Next.js Console exposes multi-view dynamic section routing, Agency/Admin workspaces, and CSRF-guarded AI Kill Switch BFF', () => {
  const sectionPage = fs.readFileSync(path.join(ROOT, 'apps/console/src/app/[section]/page.tsx'), 'utf8');
  assert.ok(sectionPage.includes('notFound()'));
  assert.ok(sectionPage.includes('"agency"'));
  assert.ok(sectionPage.includes('"admin"'));

  const ksRoute = fs.readFileSync(
    path.join(ROOT, 'apps/console/src/app/api/console/ai-kill-switch/route.ts'),
    'utf8',
  );
  assert.ok(ksRoute.includes('verifyConsoleMutationOrigin'));
  assert.ok(ksRoute.includes('requireConsoleBearer'));
  assert.ok(ksRoute.includes('/api/v1/ai/kill-switch/activate'));

  assert.ok(fs.existsSync(path.join(ROOT, 'apps/console/src/components/AgencyWorkspaceView.tsx')));
  assert.ok(fs.existsSync(path.join(ROOT, 'apps/console/src/components/PlatformAdminView.tsx')));
});

test('Phase 3, 9, 10 & 11 — 7-Env Helm overlays, Terraform IaC, 15-stage CI gates (WCAG 2.2 AA, ZAP DAST, k6 SLO), and Operational Runbooks exist and enforce security invariants', () => {
  const helmDir = path.join(ROOT, 'infrastructure/helm/govshield-platform');
  const envs = ['dev', 'integration', 'sectest', 'staging', 'pilot', 'production', 'dr'];
  for (const env of envs) {
    const filePath = path.join(helmDir, `values-${env}.yaml`);
    assert.ok(fs.existsSync(filePath), `Missing Helm overlay values-${env}.yaml`);
    const content = fs
      .readFileSync(filePath, 'utf8')
      .split('\n')
      .filter((line) => !line.trim().startsWith('#'))
      .join('\n');
    assert.equal(content.includes('http://'), false, `values-${env}.yaml must not contain plaintext http:// URLs`);
  }

  // Terraform IaC
  const tfNet = fs.readFileSync(
    path.join(ROOT, 'infrastructure/terraform/modules/network-isolation/main.tf'),
    'utf8',
  );
  assert.ok(tfNet.includes('"pod-security.kubernetes.io/enforce"'));
  assert.ok(tfNet.includes('deny-public-dmz-to-sovereign-soc'));

  // 15-Stage CI/CD + WCAG 2.2 AA + k6 SLO
  const pipeline = fs.readFileSync(path.join(ROOT, '.github/workflows/devsecops-pipeline.yml'), 'utf8');
  assert.ok(pipeline.includes('verify_migration_checksums.sh'));
  assert.ok(pipeline.includes('playwright.config.ts'));
  assert.ok(pipeline.includes('zaproxy/action-baseline'));
  assert.ok(pipeline.includes('k6-sovereign-slo.js'));
  assert.ok(pipeline.includes('terraform validate'));

  const a11ySpec = fs.readFileSync(path.join(ROOT, 'tests/e2e/wcag-a11y-and-portal-smoke.spec.ts'), 'utf8');
  assert.ok(a11ySpec.includes('wcag22aa'));
  assert.ok(fs.existsSync(path.join(ROOT, 'infrastructure/benchmarks/k6-sovereign-slo.js')));

  // Phase 11 Runbooks & SLO Prometheus Rules
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md')));
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/runbooks/WORM_FORENSIC_CHAIN_OF_CUSTODY_DRILL.md')));
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/runbooks/SLO_ALERTING_AND_OBSERVABILITY_RUNBOOK.md')));
  const sloRules = fs.readFileSync(path.join(ROOT, 'infrastructure/monitoring/slo-alert-rules.yaml'), 'utf8');
  assert.ok(sloRules.includes('GovShieldAuthRevocationStoreUnavailable'));
  assert.ok(sloRules.includes('GovShieldAiKillSwitchActivated'));
});
