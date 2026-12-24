import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

import { DEFAULT_SAMPLE_SIGMA_YAML, DEFAULT_SAMPLE_TEST_CASES } from '../../shared/detectionSchema.ts';
import type { AuthenticatedRequest, VerifiedServerIdentity } from '../authMiddleware.ts';
import { DetectionRuleStoreService } from '../detectionStoreService.ts';
import { identityGovernance } from '../identityGovernanceService.ts';
import {
  defaultPySigmaWorkerRunner,
  MultiSiemTranspilationService,
  SIEM_TARGET_CATALOG,
  SIEM_TARGET_KEYS,
  TranspilationDomainError,
  type SiemTargetKey,
  type WorkerRunInput,
} from '../transpilationService.ts';
import { v1Router } from '../v1Router.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function uniqueTenant(tag: string): string {
  return `tenant-p11-${tag}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
}

test('Phase 11 isolated Python pySigma worker: live probe, fail-closed 503 when wheels absent, unsafe YAML tag & size cap guards', async () => {
  const tmpDir = makeTempDir('gs-p11-worker-');
  try {
    const ruleStore = new DetectionRuleStoreService(tmpDir);
    const tenantId = uniqueTenant('py');
    const created = ruleStore.createRule({
      tenantId,
      ruleCode: 'gs-p11-webshell',
      version: '1.0.0',
      titleEn: 'Phase 11 Worker Guard Rule',
      titleBn: '',
      engineType: 'SIGMA_OCSF_PIPELINE',
      severity: 'HIGH',
      confidence: 90,
      mitreTactic: 'Persistence',
      mitreTechniques: ['T1505.003'],
      sigmaYaml: DEFAULT_SAMPLE_SIGMA_YAML,
      suppressionNotes: 'Exclude CI runner',
      aiAssisted: false,
      aiInvocationSha256: '',
      provenance: 'REAL',
      actorUid: 'eng-1',
    });

    const svc = new MultiSiemTranspilationService({
      baseDir: tmpDir,
      ruleStore,
    });

    // 1. Live Python worker --mode probe executes cleanly and honestly reports package availability
    const probe = await svc.probeRuntime();
    assert.equal(probe.ok, true);
    assert.ok(probe.pythonVersion.startsWith('3.'), `Unexpected pythonVersion: ${probe.pythonVersion}`);
    assert.equal(SIEM_TARGET_CATALOG.length, 7);
    for (const k of SIEM_TARGET_KEYS) {
      assert.ok(probe.backends[k], `Missing probe backend slot for ${k}`);
      assert.equal(probe.backends[k]!.license, 'LGPL-3.0');
    }

    // 2. When pySigma Python packages are missing, transpileRule MUST fail closed with 503 (never fabricate queries)
    if (!probe.allBackendsAvailable) {
      await assert.rejects(
        () =>
          svc.transpileRule({
            tenantId,
            ruleId: created.rule.id,
            targets: ['splunk_spl'],
            actorUid: 'eng-1',
          }),
        (err: unknown) =>
          err instanceof TranspilationDomainError &&
          err.statusCode === 503 &&
          err.typeSlug === 'pysigma-runtime-unavailable',
      );
    }

    // 3. Direct worker security test: malicious !!python/object tag rejected before YAML parsing
    const workerRunner = defaultPySigmaWorkerRunner(
      path.resolve(process.cwd(), 'services', 'pysigma_worker', 'transpile_worker.py'),
    );
    const evilOut = await workerRunner({
      mode: 'transpile',
      payload: {
        sigmaYaml:
          'title: Evil\ndetection:\n  sel:\n    cmd: !!python/object/apply:os.system ["id"]\n  condition: sel\n',
        targetKey: 'splunk_spl',
        pipelineKey: 'windows_splunk_cim',
        fieldMappingOverrides: {},
      },
    });
    assert.equal(evilOut.ok, false);
    assert.equal(evilOut.errorCode, 'YAML_SAFETY_VIOLATION');

    // 4. Oversized > 32 KiB YAML rejected deterministically
    const hugeOut = await workerRunner({
      mode: 'transpile',
      payload: {
        sigmaYaml: 'title: Huge\ndetection:\n  sel:\n    summary: "' + 'A'.repeat(34000) + '"\n  condition: sel\n',
        targetKey: 'kusto_kql',
        pipelineKey: 'sysmon_to_asim',
        fieldMappingOverrides: {},
      },
    });
    assert.equal(hugeOut.ok, false);
    assert.equal(hugeOut.errorCode, 'YAML_SIZE_EXCEEDED');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 11 MultiSiemTranspilationService lifecycle: test-run gate, four-eyes SoD, MFA deploy, version drift & WORM audit chain', async () => {
  const tmpDir = makeTempDir('gs-p11-life-');
  try {
    const ruleStore = new DetectionRuleStoreService(tmpDir);
    const tenantId = uniqueTenant('life');

    // Create a clean Sigma rule in tenant
    const { rule } = ruleStore.createRule({
      tenantId,
      ruleCode: 'gs-p11-transpile-rule',
      version: '1.0.0',
      titleEn: 'Webroot Webshell Multi-SIEM Rule',
      titleBn: '',
      engineType: 'SIGMA_OCSF_PIPELINE',
      severity: 'CRITICAL',
      confidence: 95,
      mitreTactic: 'Persistence',
      mitreTechniques: ['T1505.003'],
      sigmaYaml: DEFAULT_SAMPLE_SIGMA_YAML,
      suppressionNotes: 'Exclude CI runner',
      aiAssisted: false,
      aiInvocationSha256: '',
      provenance: 'REAL',
      actorUid: 'author-eng-1',
    });

    // Controlled unit-test worker harness simulating installed pySigma IPC contract across all 5 SIEM backends
    const testHarnessRunner = async (input: WorkerRunInput) => {
      if (input.mode === 'probe') {
        return {
          ok: true,
          pythonVersion: '3.11.2',
          pyyamlAvailable: true,
          pysigmaCoreAvailable: true,
          pysigmaVersion: '0.11.21',
          allBackendsAvailable: true,
          missingPackages: [],
        };
      }
      const target = input.payload!.targetKey;
      const sampleQueries: Record<SiemTargetKey, string> = {
        splunk_spl: 'dest IN ("*/var/www/*", "*webroot*") _raw IN ("*eval($_POST*", "*webshell*") NOT user="*ci-deploy-signed*"',
        kusto_kql: 'SecurityEvent | where TargetHostname has_any ("/var/www/", "webroot") and not (ActorUsername has "ci-deploy-signed")',
        elastic_esql: 'FROM logs-* | WHERE file.path LIKE "*/var/www/*" AND NOT user.name LIKE "*ci-deploy-signed*"',
        elastic_lucene: '(file.path:*\\/var\\/www\\/* OR file.path:*webroot*) AND NOT user.name:*ci-deploy-signed*',
        elastic_eql: 'file where file.path like~ "*/var/www/*" and not user.name like~ "*ci-deploy-signed*"',
        qradar_aql: 'SELECT UTF8(payload) FROM events WHERE dstHost ILIKE \'%/var/www/%\' AND NOT (usrName ILIKE \'%ci-deploy-signed%\')',
        secops_yaral: 'rule gs_p11 { events: $e.target.hostname = /\\/var\\/www\\// and not $e.principal.user.userid = /ci-deploy-signed/ condition: $e }',
      };
      return {
        ok: true,
        targetKey: target,
        pipelineKey: input.payload!.pipelineKey,
        backendPackage: SIEM_TARGET_CATALOG.find((t) => t.targetKey === target)!.pysigmaPackage,
        backendVersion: '1.1.0',
        effectiveFieldMapping: { targetAsset: 'dest' },
        transpiledQuery: sampleQueries[target],
        semanticGaps:
          target === 'elastic_esql'
            ? [
                {
                  code: 'UNMAPPED_SIGMA_FIELD',
                  severity: 'MEDIUM' as const,
                  field: 'customField',
                  message: 'Verify destination ES|QL index mapping for custom fields.',
                },
              ]
            : [],
        warnings: ['Verify destination SIEM index retention and CIM alignment.'],
      };
    };

    const svc = new MultiSiemTranspilationService({
      baseDir: tmpDir,
      ruleStore,
      workerRunner: testHarnessRunner,
    });

    // 1. Transpile all 7 formats (5 SIEM backends P1+P2) -> stored as DRAFT with exact parent version & SHA-256
    const batch = await svc.transpileRule({
      tenantId,
      ruleId: rule.id,
      targets: [...SIEM_TARGET_KEYS],
      actorUid: 'author-eng-1',
    });
    assert.equal(batch.artifacts.length, 7);
    assert.equal(batch.failedTargets.length, 0);
    const splunkArt = batch.artifacts.find((a) => a.targetKey === 'splunk_spl')!;
    const esqlArt = batch.artifacts.find((a) => a.targetKey === 'elastic_esql')!;
    assert.equal(splunkArt.parentRuleDigestSha256, rule.ruleDigestSha256);
    assert.equal(splunkArt.approvalStatus, 'DRAFT');
    assert.equal(splunkArt.deploymentStatus, 'NOT_DEPLOYED');
    assert.equal(esqlArt.validationStatus, 'WARNINGS');
    assert.equal(esqlArt.semanticGaps.length, 1);

    // 2. Submission MUST fail while parent rule has no passing test run for current digest
    assert.throws(
      () =>
        svc.submitForApproval({
          tenantId,
          artifactId: splunkArt.id,
          actorUid: 'author-eng-1',
        }),
      (err: unknown) =>
        err instanceof TranspilationDomainError &&
        err.statusCode === 409 &&
        err.typeSlug === 'missing-passing-test-run',
    );

    // 3. Persist passing positive/negative test run matching parent rule's digest -> submission succeeds
    ruleStore.validateAndUpdateDraft({
      tenantId,
      ruleId: rule.id,
      sigmaYaml: rule.sigmaYaml,
      suppressionNotes: rule.suppressionNotes,
      actorUid: 'author-eng-1',
    });
    const testOutcome = await ruleStore.runAndPersistTests({
      tenantId,
      ruleId: rule.id,
      testCases: DEFAULT_SAMPLE_TEST_CASES,
      actorUid: 'author-eng-1',
    });
    assert.equal(testOutcome.report.passed, true);

    const submitted = svc.submitForApproval({
      tenantId,
      artifactId: splunkArt.id,
      actorUid: 'author-eng-1',
    });
    assert.equal(submitted.approvalStatus, 'PENDING_APPROVAL');
    assert.equal(submitted.testPassed, true);

    // 4. Four-Eyes Separation of Duties blocks self-approval
    assert.throws(
      () =>
        svc.reviewArtifact({
          tenantId,
          artifactId: splunkArt.id,
          decision: 'APPROVED',
          reviewNotes: 'Trying self approval',
          reviewerUid: 'author-eng-1',
        }),
      (err: unknown) =>
        err instanceof TranspilationDomainError &&
        err.statusCode === 403 &&
        err.typeSlug === 'sod-violation',
    );

    // Independent second reviewer approves
    const approved = svc.reviewArtifact({
      tenantId,
      artifactId: splunkArt.id,
      decision: 'APPROVED',
      reviewNotes: 'Verified SPL CIM mappings and false-positive exclusion.',
      reviewerUid: 'reviewer-mgr-2',
    });
    assert.equal(approved.approvalStatus, 'APPROVED');

    // 5. Deployment requires MFA verified
    assert.throws(
      () =>
        svc.authorizeDeploy({
          tenantId,
          artifactId: splunkArt.id,
          actorUid: 'reviewer-mgr-2',
          mfaVerified: false,
        }),
      (err: unknown) =>
        err instanceof TranspilationDomainError &&
        err.statusCode === 403 &&
        err.typeSlug === 'mfa-required',
    );

    const deployed = svc.authorizeDeploy({
      tenantId,
      artifactId: splunkArt.id,
      actorUid: 'reviewer-mgr-2',
      mfaVerified: true,
    });
    assert.equal(deployed.deploymentStatus, 'DEPLOYED');

    // 6. Parent rule version drift updates live coverage & blocks stale artifacts from deploy
    ruleStore.createNewVersion({
      tenantId,
      ruleId: rule.id,
      nextVersion: '1.1.0',
      sigmaYaml: `${DEFAULT_SAMPLE_SIGMA_YAML}\n# updated detection tuning`,
      suppressionNotes: 'Updated exclusion tuning',
      changeNotes: 'Tightened webroot path matching',
      actorUid: 'author-eng-1',
    });
    const driftedList = svc.listArtifacts(tenantId, rule.id);
    assert.ok(driftedList.every((a) => a.versionDriftDetected === true));

    const socCoverage = svc.getSocCoverageOverview(tenantId);
    assert.equal(socCoverage.driftedArtifactsCount, 7);
    assert.throws(
      () =>
        svc.submitForApproval({
          tenantId,
          artifactId: esqlArt.id,
          actorUid: 'author-eng-1',
        }),
      (err: unknown) =>
        err instanceof TranspilationDomainError &&
        err.statusCode === 409 &&
        err.typeSlug === 'rule-version-drift',
    );

    // 7. WORM audit chain stays intact
    const chain = svc.verifyAuditChain();
    assert.equal(chain.valid, true);
    assert.ok(chain.totalEvents >= 10);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 11 HTTP RBAC: Rules Portal vs SOC Read-Only Coverage vs Cross-Tenant isolation', async () => {
  const tenantId = uniqueTenant('http-a');
  const otherTenant = uniqueTenant('http-b');

  const rulesEngineer: VerifiedServerIdentity = {
    uid: `uid-rules-p11-${Date.now().toString(36)}`,
    email: 'rules-eng@govshield.local',
    emailVerified: true,
    displayName: 'Phase 11 Detection Engineer',
    isPlatformAdmin: false,
    roles: ['DETECTION_ENGINEER'],
    tenantRoles: { [tenantId]: ['DETECTION_ENGINEER'] },
    assignedPortals: ['rules'],
    defaultPortal: 'rules',
    authorizedModules: { rules: ['rules', 'detection_workbench'] },
    assignmentSource: 'EXPLICIT',
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: true,
    mfaMethod: 'totp',
    issuedAt: Math.floor(Date.now() / 1000),
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  };

  const socAnalyst: VerifiedServerIdentity = {
    uid: `uid-soc-p11-${Date.now().toString(36)}`,
    email: 'soc-analyst@govshield.local',
    emailVerified: true,
    displayName: 'Phase 11 SOC Analyst',
    isPlatformAdmin: false,
    roles: ['SOC_ANALYST'],
    tenantRoles: { [tenantId]: ['SOC_ANALYST'] },
    assignedPortals: ['soc'],
    defaultPortal: 'soc',
    authorizedModules: { soc: ['alerts', 'soc_siem'] },
    assignmentSource: 'EXPLICIT',
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: false,
    mfaMethod: 'none',
    issuedAt: Math.floor(Date.now() / 1000),
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  };

  const rulesGrant = identityGovernance.assignPortalAccess({
    targetUid: rulesEngineer.uid,
    tenantId,
    portalId: 'rules',
    authorizedModules: ['rules', 'detection_workbench'],
    scopeType: 'STANDARD',
    grantedByUid: 'uid-superadmin-test',
    approvedByUid: 'uid-superadmin-approver',
    reason: 'Phase 11 HTTP RBAC test rules grant',
  });
  const socGrant = identityGovernance.assignPortalAccess({
    targetUid: socAnalyst.uid,
    tenantId,
    portalId: 'soc',
    authorizedModules: ['alerts', 'soc_siem'],
    scopeType: 'STANDARD',
    grantedByUid: 'uid-superadmin-test',
    approvedByUid: 'uid-superadmin-approver',
    reason: 'Phase 11 HTTP RBAC test soc grant',
  });

  const personas: Record<string, VerifiedServerIdentity> = {
    rules: rulesEngineer,
    soc: socAnalyst,
  };

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const key = String(req.headers['x-test-persona'] || '');
    if (key && personas[key]) {
      (req as AuthenticatedRequest).authIdentity = personas[key];
    }
    (req as AuthenticatedRequest).correlationId = 'GS-p11-http';
    next();
  });
  app.use('/api/v1', v1Router);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  try {
    // 1. Unauthenticated blocked (401)
    const unauth = await fetch(`${baseUrl}/transpiler/targets`);
    assert.equal(unauth.status, 401);

    // 2. Rules Engineer & SOC Analyst can read targets & live Python worker probe
    const targetsRes = await fetch(`${baseUrl}/transpiler/targets`, {
      headers: { 'x-test-persona': 'rules' },
    });
    assert.equal(targetsRes.status, 200);
    const targetsBody = (await targetsRes.json()) as {
      targets: Array<{ targetKey: string }>;
      runtimeProbe: { ok: boolean };
    };
    assert.equal(targetsBody.targets.length, 7);
    assert.equal(targetsBody.runtimeProbe.ok, true);

    // 3. SOC Analyst CAN read read-only hybrid SIEM coverage & artifacts, MUST get 403 on mutations
    const socCovRes = await fetch(`${baseUrl}/transpiler/soc-coverage?tenantId=${tenantId}`, {
      headers: { 'x-test-persona': 'soc' },
    });
    assert.equal(socCovRes.status, 200);

    const socMutateBlocked = await fetch(`${baseUrl}/transpiler/transpile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-test-persona': 'soc' },
      body: JSON.stringify({ tenantId, ruleId: 'rule-123', targets: ['splunk_spl'] }),
    });
    assert.equal(socMutateBlocked.status, 403);

    // 4. Cross-tenant access blocked cleanly (403)
    const crossTenant = await fetch(`${baseUrl}/transpiler/artifacts?tenantId=${otherTenant}`, {
      headers: { 'x-test-persona': 'rules' },
    });
    assert.equal(crossTenant.status, 403);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    try {
      identityGovernance.revokePortalAccess({
        assignmentId: rulesGrant.id,
        revokedByUid: 'uid-superadmin-test',
        reason: 'Phase 11 test cleanup',
      });
    } catch {
      // ignore
    }
    try {
      identityGovernance.revokePortalAccess({
        assignmentId: socGrant.id,
        revokedByUid: 'uid-superadmin-test',
        reason: 'Phase 11 test cleanup',
      });
    } catch {
      // ignore
    }
  }
});

test('Phase 11 Migration 021 enforces 7 SIEM targets, four-eyes DB constraint, FORCE RLS & WORM audit trigger', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'database/migrations/021_multi_siem_transpilation.sql'),
    'utf8',
  );
  for (const key of SIEM_TARGET_KEYS) {
    assert.match(sql, new RegExp(`'${key}'`));
  }
  assert.match(sql, /chk_transpile_four_eyes CHECK \(reviewer_uid IS NULL OR reviewer_uid <> author_uid\)/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /FORCE ROW LEVEL SECURITY/);
  assert.match(sql, /WITH CHECK/);
  assert.match(sql, /trg_immutable_transpilation_audit_events/);
  assert.match(sql, /govshield_runtime/);
});
