import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

import {
  DEFAULT_SAMPLE_SIGMA_YAML,
  DEFAULT_SAMPLE_TEST_CASES,
} from '../../shared/detectionSchema.ts';
import {
  DetectionDomainError,
  DetectionRuleStoreService,
} from '../detectionStoreService.ts';
import { v1Router } from '../v1Router.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Portal 3 Detection Backend: Sigma validation, eBPF separation, positive/negative tests, dual-control approval, WORM signed deployment, rollback, version bump & tenant isolation', async () => {
  const tmpDir = makeTempDir('gs-detection-');
  const tenantA = 'tenant-bd-det-a';
  const tenantB = 'tenant-bd-det-b';

  try {
    const store = new DetectionRuleStoreService(tmpDir);

    // 1. Block kernel eBPF directive on creation
    assert.throws(
      () =>
        store.createRule({
          tenantId: tenantA,
          ruleCode: 'gs-bad-ebpf',
          version: '1.0.0',
          titleEn: 'Forbidden Kernel Hook',
          titleBn: '',
          engineType: 'SIGMA_OCSF_PIPELINE',
          severity: 'HIGH',
          confidence: 80,
          mitreTactic: 'Execution',
          mitreTechniques: ['T1059'],
          sigmaYaml: `title: Bad Kernel Rule\nid: gs-bad-ebpf\nstatus: experimental\nlogsource:\n  category: linux\ndetection:\n  selection:\n    summary|contains: kprobe\n  condition: selection`,
          suppressionNotes: '',
          aiAssisted: false,
          aiInvocationSha256: '',
          provenance: 'REAL',
          actorUid: 'uid-eng-1',
        }),
      (err) => err instanceof DetectionDomainError && err.statusCode === 403,
    );

    // 2. Create valid DRAFT rule -> validate -> run tests -> dual-control approval -> signed WORM deploy
    const created = store.createRule({
      tenantId: tenantA,
      ruleCode: 'gs-webshell-001',
      version: '1.0.0',
      titleEn: 'Suspicious Webroot PHP Webshell Creation',
      titleBn: 'ওয়েবরুটে পিএইচপি ওয়েবশেল শনাক্তকরণ',
      engineType: 'SIGMA_OCSF_PIPELINE',
      severity: 'CRITICAL',
      confidence: 90,
      mitreTactic: 'Persistence',
      mitreTechniques: ['T1505.003'],
      sigmaYaml: DEFAULT_SAMPLE_SIGMA_YAML,
      suppressionNotes: 'Exclude ci-deploy-signed',
      aiAssisted: false,
      aiInvocationSha256: '',
      provenance: 'REAL',
      actorUid: 'uid-eng-1',
    });
    assert.equal(created.rule.status, 'DRAFT');
    assert.equal(created.rule.versions.length, 1);

    // Cannot submit for approval before passing tests
    assert.throws(
      () => store.submitForApproval({ tenantId: tenantA, ruleId: created.rule.id }),
      (err) => err instanceof DetectionDomainError && err.statusCode === 422,
    );

    const validated = store.validateAndUpdateDraft({
      tenantId: tenantA,
      ruleId: created.rule.id,
      sigmaYaml: DEFAULT_SAMPLE_SIGMA_YAML,
      suppressionNotes: 'Exclude authorized signed CI accounts',
      actorUid: 'uid-eng-1',
    });
    assert.equal(validated.rule.status, 'VALIDATED');
    assert.equal(validated.validation.ebpfSeparated, true);
    assert.equal(validated.validation.redosSafe, true);

    const testOutcome = await store.runAndPersistTests({
      tenantId: tenantA,
      ruleId: created.rule.id,
      testCases: DEFAULT_SAMPLE_TEST_CASES,
      actorUid: 'uid-eng-1',
    });
    assert.equal(testOutcome.report.passed, true);
    assert.equal(testOutcome.report.falsePositives, 0);
    assert.equal(testOutcome.rule.status, 'TESTED');

    const submitted = store.submitForApproval({
      tenantId: tenantA,
      ruleId: created.rule.id,
    });
    assert.equal(submitted.status, 'PENDING_APPROVAL');

    // Dual-control violation: author cannot self-approve unless Platform Super Admin
    assert.throws(
      () =>
        store.approveRule({
          tenantId: tenantA,
          ruleId: created.rule.id,
          actorUid: 'uid-eng-1',
          isPlatformAdmin: false,
        }),
      (err) => err instanceof DetectionDomainError && err.statusCode === 403,
    );

    const approved = store.approveRule({
      tenantId: tenantA,
      ruleId: created.rule.id,
      actorUid: 'uid-soc-lead-2',
      isPlatformAdmin: false,
    });
    assert.equal(approved.status, 'APPROVED');

    const deployed = await store.deploySignedRule({
      tenantId: tenantA,
      ruleId: created.rule.id,
      actorUid: 'uid-soc-lead-2',
      isPlatformAdmin: false,
      correlationId: 'GS-det-deploy-1',
    });
    assert.equal(deployed.rule.status, 'DEPLOYED');
    assert.match(deployed.releaseSignatureSha256, /^[0-9a-f]{64}$/);
    assert.ok(deployed.wormUri.startsWith('worm://'));

    // 3. Rollback and version bump lifecycle
    const rolledBack = store.rollbackOrDeprecateRule({
      tenantId: tenantA,
      ruleId: created.rule.id,
      nextStatus: 'ROLLED_BACK',
      reason: 'High noise on legacy CMS patch deployment',
      actorUid: 'uid-soc-lead-2',
    });
    assert.equal(rolledBack.status, 'ROLLED_BACK');

    const bumped = store.createNewVersion({
      tenantId: tenantA,
      ruleId: created.rule.id,
      nextVersion: '1.1.0',
      sigmaYaml: DEFAULT_SAMPLE_SIGMA_YAML,
      suppressionNotes: 'Added CMS patch exclusion filter',
      changeNotes: 'Tightened exclusion filter for CMS patch pipeline',
      actorUid: 'uid-eng-3',
    });
    assert.equal(bumped.rule.version, '1.1.0');
    assert.equal(bumped.rule.versions.length, 2);
    assert.equal(bumped.rule.status, 'VALIDATED');
    assert.equal(bumped.rule.lastTestPassed, false);

    // 4. Tenant isolation check
    assert.equal(store.listRules(tenantB).length, 0);
    assert.equal(store.listTestRuns(tenantB).length, 0);
    assert.throws(
      () => store.submitForApproval({ tenantId: tenantB, ruleId: created.rule.id }),
      (err) => err instanceof DetectionDomainError && err.statusCode === 404,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Portal 3 API Security Gate: /api/v1/detections/* endpoints fail closed with 401 RFC9457 when unauthenticated', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', v1Router);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}/api/v1`;

    for (const [method, endpoint] of [
      ['GET', '/detections/rules?tenantId=tenant-bd-sovereign-pilot'],
      ['GET', '/detections/test-runs?tenantId=tenant-bd-sovereign-pilot'],
      ['POST', '/detections/rules'],
      ['POST', '/detections/rules/rule-1/validate'],
      ['POST', '/detections/rules/rule-1/test-run'],
      ['POST', '/detections/rules/rule-1/approve'],
      ['POST', '/detections/rules/rule-1/deploy'],
      ['POST', '/detections/rules/rule-1/rollback'],
      ['POST', '/detections/rules/rule-1/versions'],
    ] as const) {
      const res = await fetch(`${base}${endpoint}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({ tenantId: 'tenant-bd-sovereign-pilot' }) : undefined,
      });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${endpoint}, got ${res.status}`);
      const problem = (await res.json()) as { type: string; status: number; correlation_id: string };
      assert.equal(problem.status, 401);
      assert.ok(problem.correlation_id.startsWith('GS-'));
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
