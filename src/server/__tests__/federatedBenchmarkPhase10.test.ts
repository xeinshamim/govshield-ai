import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

import type { AuthenticatedRequest, VerifiedServerIdentity } from '../authMiddleware.ts';
import { identityGovernance } from '../identityGovernanceService.ts';
import {
  DEFAULT_COHORT_THRESHOLD,
  FederatedBenchmarkError,
  FederatedBenchmarkService,
  HARD_MIN_COHORT_FLOOR,
  assertValidEpochQuarter,
  validateScalarMetricsStrict,
} from '../federatedBenchmarkService.ts';
import { v1Router } from '../v1Router.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function uniqueTenant(tag: string): string {
  return `tenant-p10-${tag}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
}

const VALID_METRICS = {
  criticalPatchSlaPct: 84,
  mfaEnforcedPct: 92,
  detectionMitreCoveragePct: 71,
  backupDrillReadinessPct: 88,
  alertTriageVelocityScore: 76,
  assuranceControlReadinessPct: 65,
};

test('Phase 10 ingress validation rejects raw logs, IPs, CVEs, unknown fields, and arbitrary date-range slicing', () => {
  const clean = validateScalarMetricsStrict(VALID_METRICS);
  assert.equal(clean.mfaEnforcedPct, 92);

  // Unknown raw field (IP / CVE / narrative) rejected
  assert.throws(
    () => validateScalarMetricsStrict({ ...VALID_METRICS, sourceIp: '10.20.30.40' }),
    (err: unknown) => err instanceof FederatedBenchmarkError && err.statusCode === 400 && err.typeSlug === 'raw-data-rejected',
  );
  assert.throws(
    () => validateScalarMetricsStrict({ ...VALID_METRICS, mfaEnforcedPct: '92.1.2.3' }),
    (err: unknown) => err instanceof FederatedBenchmarkError && err.statusCode === 400 && err.typeSlug === 'raw-data-rejected',
  );
  assert.throws(
    () => validateScalarMetricsStrict({ ...VALID_METRICS, criticalPatchSlaPct: 140 }),
    (err: unknown) => err instanceof FederatedBenchmarkError && err.statusCode === 400 && err.typeSlug === 'raw-data-rejected',
  );

  // Arbitrary date ranges blocked — only fixed quarterly epochs allowed
  assert.equal(assertValidEpochQuarter('2026-Q4'), '2026-Q4');
  assert.throws(
    () => assertValidEpochQuarter('2026-10-01..2026-10-02'),
    (err: unknown) =>
      err instanceof FederatedBenchmarkError && err.statusCode === 400 && err.typeSlug === 'invalid-epoch-quarter',
  );
});

test('Phase 10 FederatedBenchmarkService: consent gate, cohort k-floor/default, anti-differencing guard, Laplace DP budget & audit chain', () => {
  const tmpDir = makeTempDir('gs-p10-svc-');
  const epoch = '2026-Q4';
  try {
    const svc = new FederatedBenchmarkService(tmpDir);
    const agencies = Array.from({ length: 6 }, (_, i) => uniqueTenant(`ag${i + 1}`));

    // 1. Tenant-local preview succeeds without uploading anything, and submit is blocked before opt-in
    const preview = svc.computeTenantLocalPreview(agencies[0], epoch);
    assert.equal(preview.epochQuarter, epoch);
    assert.equal(preview.sourceDigestSha256.length, 64);

    assert.throws(
      () => svc.submitLocalMetrics({ tenantId: agencies[0], epochQuarter: epoch, metrics: VALID_METRICS, actorUid: 'u1' }),
      (err: unknown) =>
        err instanceof FederatedBenchmarkError && err.statusCode === 403 && err.typeSlug === 'federation-consent-required',
    );

    // 2. Enroll 4 agencies in PUBLIC_ADMIN and submit metrics -> suppressed under default k=5 & under forced floor k<3 check
    for (let i = 0; i < 4; i++) {
      svc.updateConsent({
        tenantId: agencies[i],
        sectorCategory: 'PUBLIC_ADMIN',
        optInStatus: 'OPTED_IN',
        purposeScope: 'National cross-agency cyber readiness benchmarking.',
        allowDifferentialPrivacy: true,
        actorUid: `ciso-${i}`,
      });
      svc.submitLocalMetrics({
        tenantId: agencies[i],
        epochQuarter: epoch,
        metrics: { ...VALID_METRICS, mfaEnforcedPct: 70 + i * 5 },
        actorUid: `ciso-${i}`,
      });
    }

    const underDefaultK = svc.queryAggregateBenchmark({
      epochQuarter: epoch,
      sectorScope: 'ALL_SECTORS',
      actorUid: 'cmd-lead',
    });
    assert.equal(underDefaultK.cohortMet, false);
    assert.equal(underDefaultK.suppressed, true);
    assert.equal(underDefaultK.suppressionReason, 'COHORT_THRESHOLD_NOT_MET');
    assert.equal(underDefaultK.minCohortThreshold, DEFAULT_COHORT_THRESHOLD);
    assert.equal(underDefaultK.percentiles.length, 0);

    // Requesting minCohortThreshold=1 must enforce HARD_MIN_COHORT_FLOOR = 3 (verify in 2026-Q3 so 2026-Q4 stays clean)
    for (let i = 0; i < 3; i++) {
      svc.submitLocalMetrics({
        tenantId: agencies[i],
        epochQuarter: '2026-Q3',
        metrics: { ...VALID_METRICS, mfaEnforcedPct: 70 + i * 5 },
        actorUid: `ciso-${i}`,
      });
    }
    const floorCheck = svc.queryAggregateBenchmark({
      epochQuarter: '2026-Q3',
      sectorScope: 'ALL_SECTORS',
      minCohortThreshold: 1,
      applyDifferentialPrivacy: false,
      actorUid: 'cmd-lead',
      budgetScopeKey: 'test-floor',
    });
    assert.equal(floorCheck.minCohortThreshold, HARD_MIN_COHORT_FLOOR);
    assert.equal(floorCheck.cohortMet, true);

    // 3. Add a 5th agency in HEALTHCARE -> ALL_SECTORS meets k=5, BUT querying PUBLIC_ADMIN (4 peers, remainder=1 < 3) triggers COHORT_DIFFERENCING_GUARD
    svc.updateConsent({
      tenantId: agencies[4],
      sectorCategory: 'HEALTHCARE',
      optInStatus: 'OPTED_IN',
      purposeScope: 'National cross-agency cyber readiness benchmarking.',
      allowDifferentialPrivacy: true,
      actorUid: 'ciso-4',
    });
    svc.submitLocalMetrics({
      tenantId: agencies[4],
      epochQuarter: epoch,
      metrics: VALID_METRICS,
      actorUid: 'ciso-4',
    });

    const national5 = svc.queryAggregateBenchmark({
      epochQuarter: epoch,
      sectorScope: 'ALL_SECTORS',
      minCohortThreshold: 5,
      applyDifferentialPrivacy: true,
      actorUid: 'cmd-lead',
      budgetScopeKey: 'nat-diff-test',
    });
    assert.equal(national5.cohortMet, true);
    assert.equal(national5.suppressed, false);
    assert.equal(national5.percentiles.length, 6);
    assert.equal(national5.dpApplied, true);
    assert.ok(national5.dpEpsilonSpentThisQuery > 0);
    // Output must contain zero tenant IDs or rank positions
    const serialized = JSON.stringify(national5);
    for (const id of agencies) {
      assert.equal(serialized.includes(id), false);
    }

    const sectorDiffBlocked = svc.queryAggregateBenchmark({
      epochQuarter: epoch,
      sectorScope: 'PUBLIC_ADMIN',
      minCohortThreshold: 3,
      applyDifferentialPrivacy: true,
      actorUid: 'cmd-lead',
      budgetScopeKey: 'sector-diff-test',
    });
    assert.equal(sectorDiffBlocked.cohortMet, false);
    assert.equal(sectorDiffBlocked.suppressed, true);
    assert.equal(sectorDiffBlocked.suppressionReason, 'COHORT_DIFFERENCING_GUARD');

    // 4. Sequential delta differencing: add 1 single agency (#6) -> symmetric delta vs published ALL_SECTORS = 1 < 3 -> blocked!
    svc.updateConsent({
      tenantId: agencies[5],
      sectorCategory: 'PUBLIC_ADMIN',
      optInStatus: 'OPTED_IN',
      purposeScope: 'National cross-agency cyber readiness benchmarking.',
      allowDifferentialPrivacy: true,
      actorUid: 'ciso-5',
    });
    svc.submitLocalMetrics({
      tenantId: agencies[5],
      epochQuarter: epoch,
      metrics: VALID_METRICS,
      actorUid: 'ciso-5',
    });
    const sequentialDiffBlocked = svc.queryAggregateBenchmark({
      epochQuarter: epoch,
      sectorScope: 'ALL_SECTORS',
      minCohortThreshold: 5,
      applyDifferentialPrivacy: true,
      actorUid: 'cmd-lead',
      budgetScopeKey: 'nat-diff-seq',
    });
    assert.equal(sequentialDiffBlocked.suppressed, true);
    assert.equal(sequentialDiffBlocked.suppressionReason, 'COHORT_DIFFERENCING_GUARD');

    // 5. Differential privacy budget exhaustion blocks further noisy queries (429)
    // Repeatedly query same 5-peer scenario in a fresh epoch to spend all 4.0 epsilon (0.5 per call x 8 = 4.0)
    const dpEpoch = '2027-Q1';
    for (let i = 0; i < 5; i++) {
      svc.submitLocalMetrics({ tenantId: agencies[i], epochQuarter: dpEpoch, metrics: VALID_METRICS, actorUid: `u-${i}` });
    }
    for (let q = 0; q < 8; q++) {
      const res = svc.queryAggregateBenchmark({
        epochQuarter: dpEpoch,
        sectorScope: 'ALL_SECTORS',
        minCohortThreshold: 5,
        applyDifferentialPrivacy: true,
        queryEpsilon: 0.5,
        actorUid: 'cmd-lead',
        budgetScopeKey: 'dp-cap-test',
      });
      assert.equal(res.cohortMet, true);
    }
    assert.throws(
      () =>
        svc.queryAggregateBenchmark({
          epochQuarter: dpEpoch,
          sectorScope: 'ALL_SECTORS',
          minCohortThreshold: 5,
          applyDifferentialPrivacy: true,
          queryEpsilon: 0.5,
          actorUid: 'cmd-lead',
          budgetScopeKey: 'dp-cap-test',
        }),
      (err: unknown) => err instanceof FederatedBenchmarkError && err.statusCode === 429 && err.typeSlug === 'dp-budget-exhausted',
    );

    const chain = svc.verifyAuditChain();
    assert.equal(chain.valid, true);
    assert.ok(chain.totalEvents >= 10);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 10 HTTP /api/v1/benchmarks RBAC, tenant boundary & Command Portal isolation', async () => {
  const tenantId = uniqueTenant('http');
  const otherTenant = uniqueTenant('other');

  const execUser: VerifiedServerIdentity = {
    uid: `uid-exec-${tenantId}`,
    email: 'ciso@agency.gov.bd',
    emailVerified: true,
    displayName: 'Agency CISO',
    isPlatformAdmin: false,
    roles: ['CISO_VIEWER'],
    tenantRoles: { [tenantId]: ['CISO_VIEWER'] },
    assignedPortals: ['executive'],
    defaultPortal: 'executive',
    authorizedModules: { executive: ['ciso_hub', 'compliance'] },
    assignmentSource: 'EXPLICIT',
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: true,
    mfaMethod: 'totp',
    issuedAt: Math.floor(Date.now() / 1000),
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  };

  const commandUser: VerifiedServerIdentity = {
    uid: `uid-cmd-${tenantId}`,
    email: 'commander@national-cert.gov.bd',
    emailVerified: true,
    displayName: 'National SOC Lead',
    isPlatformAdmin: false,
    roles: ['AUDITOR'],
    tenantRoles: {},
    assignedPortals: ['command'],
    defaultPortal: 'command',
    authorizedModules: { command: ['cmd_national_reporting', 'cmd_national_overview'] },
    assignmentSource: 'EXPLICIT',
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: true,
    mfaMethod: 'totp',
    issuedAt: Math.floor(Date.now() / 1000),
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  };

  const cmdAssignment = identityGovernance.assignPortalAccess({
    targetUid: commandUser.uid,
    tenantId: '*',
    portalId: 'command',
    authorizedModules: ['cmd_national_reporting', 'cmd_national_overview'],
    scopeType: 'STANDARD',
    grantedByUid: 'uid-superadmin-test',
    approvedByUid: 'uid-superadmin-approver',
    reason: 'Phase 10 HTTP test command grant',
  });

  const personas: Record<string, VerifiedServerIdentity> = {
    exec: execUser,
    command: commandUser,
  };

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const key = String(req.headers['x-test-persona'] || '');
    if (key && personas[key]) {
      (req as AuthenticatedRequest).authIdentity = personas[key];
    }
    (req as AuthenticatedRequest).correlationId = 'GS-p10-http';
    next();
  });
  app.use('/api/v1', v1Router);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  try {
    // 1. Unauthenticated blocked (401)
    const unauth = await fetch(`${baseUrl}/benchmarks/national/aggregate`);
    assert.equal(unauth.status, 401);

    // 2. Executive CISO can read own tenant overview (local preview), blocked from another tenant & Command routes
    const ownOverview = await fetch(`${baseUrl}/benchmarks/tenant/overview?tenantId=${tenantId}&epochQuarter=2026-Q4`, {
      headers: { 'x-test-persona': 'exec' },
    });
    assert.equal(ownOverview.status, 200);
    const overviewJson = (await ownOverview.json()) as {
      localPreview: { metrics: Record<string, number> };
      cohortComparison: { suppressed: boolean };
    };
    assert.equal(typeof overviewJson.localPreview.metrics.mfaEnforcedPct, 'number');
    assert.equal(overviewJson.cohortComparison.suppressed, true);

    const crossTenant = await fetch(`${baseUrl}/benchmarks/tenant/overview?tenantId=${otherTenant}`, {
      headers: { 'x-test-persona': 'exec' },
    });
    assert.equal(crossTenant.status, 403);

    const execNationalBlocked = await fetch(`${baseUrl}/benchmarks/national/aggregate`, {
      headers: { 'x-test-persona': 'exec' },
    });
    assert.equal(execNationalBlocked.status, 403);

    const execAuditBlocked = await fetch(`${baseUrl}/benchmarks/audit`, {
      headers: { 'x-test-persona': 'exec' },
    });
    assert.equal(execAuditBlocked.status, 403);

    // 3. Executive opt-in consent + scalar submit, while raw payload is rejected 400
    const consentRes = await fetch(`${baseUrl}/benchmarks/tenant/consent`, {
      method: 'POST',
      headers: { 'x-test-persona': 'exec', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        sectorCategory: 'PUBLIC_ADMIN',
        optInStatus: 'OPTED_IN',
        purposeScope: 'Authorized quarterly resilience comparison across agencies.',
        allowDifferentialPrivacy: true,
      }),
    });
    assert.equal(consentRes.status, 200);

    const rawRejected = await fetch(`${baseUrl}/benchmarks/tenant/submit`, {
      method: 'POST',
      headers: { 'x-test-persona': 'exec', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        epochQuarter: '2026-Q4',
        metrics: { ...VALID_METRICS, incidentLogLine: '192.168.1.50 failed root ssh' },
      }),
    });
    assert.equal(rawRejected.status, 400);

    const submitOk = await fetch(`${baseUrl}/benchmarks/tenant/submit`, {
      method: 'POST',
      headers: { 'x-test-persona': 'exec', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        epochQuarter: '2026-Q4',
        metrics: VALID_METRICS,
      }),
    });
    assert.equal(submitOk.status, 201);

    // 4. Command Portal CAN read /national/aggregate and /benchmarks/audit, and CANNOT read tenant-specific /tenant/overview without tenant membership
    const cmdAgg = await fetch(`${baseUrl}/benchmarks/national/aggregate?epochQuarter=2026-Q4`, {
      headers: { 'x-test-persona': 'command' },
    });
    assert.equal(cmdAgg.status, 200);

    const cmdAudit = await fetch(`${baseUrl}/benchmarks/audit`, {
      headers: { 'x-test-persona': 'command' },
    });
    assert.equal(cmdAudit.status, 200);

    const cmdRawTenantBlocked = await fetch(`${baseUrl}/benchmarks/tenant/overview?tenantId=${tenantId}`, {
      headers: { 'x-test-persona': 'command' },
    });
    assert.equal(cmdRawTenantBlocked.status, 403);
  } finally {
    identityGovernance.revokePortalAccess({
      assignmentId: cmdAssignment.id,
      revokedByUid: 'uid-superadmin-test',
      reason: 'Phase 10 test cleanup',
    });
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Phase 10 Migration 020 enforces RLS, cohort hard floor >= 3, DP cap check, and immutable audit trigger', () => {
  const migPath = path.resolve(process.cwd(), 'database/migrations/020_federated_risk_benchmarking.sql');
  assert.ok(fs.existsSync(migPath), 'Migration 020 must exist');
  const sql = fs.readFileSync(migPath, 'utf8');

  const requiredTokens = [
    'soc.federated_agency_consents',
    'soc.federated_local_metric_snapshots',
    'soc.federated_dp_budget_ledger',
    'soc.federated_published_cohorts',
    'soc.federated_benchmark_audit_events',
    'FORCE ROW LEVEL SECURITY',
    'WITH CHECK',
    'peer_count >= 3 AND peer_count >= min_cohort_threshold',
    'epsilon_spent <= epsilon_cap',
    'trg_immutable_federated_audit_events',
    'govshield_runtime',
  ];

  for (const token of requiredTokens) {
    assert.ok(sql.includes(token), `Migration 020 missing required security token: ${token}`);
  }
});
