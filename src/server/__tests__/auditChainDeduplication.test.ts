import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  computeCanonicalAuditHash,
  diagnoseAuditDigestMismatch,
  verifyCanonicalEventDigest,
  v1Router,
} from '../v1Router.ts';
import { ensureSyntheticPilotDemoSeeded } from './helpers/pilotTestFixture.ts';
import { governanceStoreService } from '../governanceStoreService.ts';
import { operationsVault } from '../operationsService.ts';

const AUDIT_GENESIS_PREV_HASH = '0'.repeat(64);

function createAuthedTestApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as unknown as { authIdentity: unknown }).authIdentity = {
      uid: 'admin-tester-01',
      displayName: 'Admin Tester',
      email: 'admin@govshield.bd',
      isPlatformAdmin: true,
      roles: ['PLATFORM_SUPER_ADMIN'],
      tenantRoles: { 'tenant-bd-sovereign-pilot': ['PLATFORM_SUPER_ADMIN'] },
    };
    next();
  });
  app.use('/api/v1', v1Router);
  return app;
}

test('verifyCanonicalEventDigest is strictly fail-closed and diagnoseAuditDigestMismatch separates drift vs tampering', () => {
  const basePayload = {
    tenantId: 'tenant-bd-sovereign-pilot',
    sequence: 68,
    correlationId: 'req-3552f48c-dad4-4b7a-8a41-5d027b753fa5',
    actorUid: 'bYtN1UCYVdbXQv7EVJ3VZvNLDxq1',
    actorRole: 'SOC_ANALYST',
    action: 'cyber_range.verification_drill_executed',
    targetType: 'cyber_range_drill',
    targetId: 'drill-ot-passive',
    decision: 'ALLOW' as const,
    summary: 'Measured live 3-stage drill (T0855) completed in 450ms: SIEM=202ms, Sigma=128ms, SOAR=120ms.',
    prevHash: AUDIT_GENESIS_PREV_HASH,
  };

  const canonicalHash = computeCanonicalAuditHash(basePayload);
  assert.equal(canonicalHash.length, 64);

  // Strict exact match passes
  assert.equal(verifyCanonicalEventDigest(basePayload, canonicalHash), true);

  // Whitespace drift MUST NOT silently pass strict verification, but diagnostic identifies it
  const withWhitespace = { ...basePayload, summary: `${basePayload.summary}   \n` };
  assert.equal(verifyCanonicalEventDigest(withWhitespace, canonicalHash), false);
  const wsDiag = diagnoseAuditDigestMismatch(withWhitespace, canonicalHash);
  assert.equal(wsDiag.diagnosticVerdict, 'CANONICALIZATION_DRIFT_SUSPECTED');
  assert.equal(wsDiag.storedEntryHash, canonicalHash);
  assert.notEqual(wsDiag.recomputedEntryHash, canonicalHash);

  // CorrelationId prefix drift MUST NOT silently pass strict verification, but diagnostic identifies it
  const strippedCorrelation = { ...basePayload, correlationId: '3552f48c-dad4-4b7a-8a41-5d027b753fa5' };
  assert.equal(verifyCanonicalEventDigest(strippedCorrelation, canonicalHash), false);
  const corrDiag = diagnoseAuditDigestMismatch(strippedCorrelation, canonicalHash);
  assert.equal(corrDiag.diagnosticVerdict, 'CANONICALIZATION_DRIFT_SUSPECTED');

  // Genuine payload tampering fails closed and is classified as unexplained tamper/drift
  const tampered = { ...basePayload, decision: 'DENY' as const };
  assert.equal(verifyCanonicalEventDigest(tampered, canonicalHash), false);
  const tamperDiag = diagnoseAuditDigestMismatch(tampered, canonicalHash);
  assert.equal(tamperDiag.diagnosticVerdict, 'TAMPER_OR_DRIFT_UNEXPLAINED');
});

test('Audit verifier emits forensicDiffs on Seq #68-style tampering and /audit/reconcile-chain NEVER masks tampering', async () => {
  const app = createAuthedTestApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    const tenantId = 'tenant-bd-sovereign-pilot';

    // Seq #1 (acts like Seq #67 predecessor)
    const ev1Payload = {
      tenantId,
      sequence: 1,
      correlationId: 'GS-0001',
      actorUid: 'admin-tester-01',
      actorRole: 'SOC_MANAGER',
      action: 'system.bootstrap',
      targetType: 'system',
      targetId: 'root',
      decision: 'ALLOW' as const,
      summary: 'System bootstrap initiated.',
      prevHash: AUDIT_GENESIS_PREV_HASH,
    };
    const ev1Hash = computeCanonicalAuditHash(ev1Payload);
    const ev1 = { ...ev1Payload, entryHash: ev1Hash };

    // Seq #2 (acts like tampered Seq #68: stored entryHash was from original summary, then summary mutated in DB)
    const ev2OriginalPayload = {
      tenantId,
      sequence: 2,
      correlationId: 'GS-0068',
      actorUid: 'admin-tester-01',
      actorRole: 'SOC_ANALYST',
      action: 'cyber_range.verification_drill_executed',
      targetType: 'cyber_range_drill',
      targetId: 'drill-01',
      decision: 'ALLOW' as const,
      summary: 'Original immutable summary before out-of-band edit.',
      prevHash: ev1Hash,
    };
    const ev2StoredHash = computeCanonicalAuditHash(ev2OriginalPayload);
    const ev2Tampered = {
      ...ev2OriginalPayload,
      summary: 'MUTATED summary in storage without recomputing entryHash.',
      entryHash: ev2StoredHash,
    };

    // Seq #3 (acts like Seq #69: chains cleanly onto ev2StoredHash)
    const ev3Payload = {
      tenantId,
      sequence: 3,
      correlationId: 'GS-0069',
      actorUid: 'admin-tester-01',
      actorRole: 'SOC_ANALYST',
      action: 'incident.triaged',
      targetType: 'incident',
      targetId: 'inc-01',
      decision: 'ALLOW' as const,
      summary: 'Incident triaged and sealed.',
      prevHash: ev2StoredHash,
    };
    const ev3Hash = computeCanonicalAuditHash(ev3Payload);
    const ev3 = { ...ev3Payload, entryHash: ev3Hash };

    // 1. /audit/verify-jobs MUST detect the tamper and emit exact forensic diff
    const verifyRes = await fetch(`${baseUrl}/audit/verify-jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, events: [ev1, ev2Tampered, ev3] }),
    });
    const verifyBody = (await verifyRes.json()) as {
      status: string;
      brokenSequences: { sequence: number; reason: string }[];
      forensicDiffs: {
        sequence: number;
        storedEntryHash: string;
        recomputedEntryHash: string;
        prevSequence: number | null;
        nextSequence: number | null;
        nextLinksToStoredHash: boolean | null;
        diagnosticVerdict: string;
        canonicalPayload: string;
      }[];
    };

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyBody.status, 'TAMPER_DETECTED');
    assert.equal(verifyBody.brokenSequences.length, 1);
    assert.equal(verifyBody.brokenSequences[0].sequence, 2);
    assert.equal(verifyBody.forensicDiffs.length, 1);
    assert.equal(verifyBody.forensicDiffs[0].storedEntryHash, ev2StoredHash);
    assert.equal(
      verifyBody.forensicDiffs[0].recomputedEntryHash,
      computeCanonicalAuditHash({
        ...ev2OriginalPayload,
        summary: ev2Tampered.summary,
      }),
    );
    assert.equal(verifyBody.forensicDiffs[0].prevSequence, 1);
    assert.equal(verifyBody.forensicDiffs[0].nextSequence, 3);
    assert.equal(verifyBody.forensicDiffs[0].nextLinksToStoredHash, true);
    assert.equal(verifyBody.forensicDiffs[0].diagnosticVerdict, 'TAMPER_OR_DRIFT_UNEXPLAINED');
    assert.ok(verifyBody.forensicDiffs[0].canonicalPayload.includes('MUTATED summary'));

    // 2. /audit/reconcile-chain MUST FAIL CLOSED and NEVER mask tampering as VERIFIED
    const reconcileRes = await fetch(`${baseUrl}/audit/reconcile-chain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, events: [ev1, ev2Tampered, ev3] }),
    });
    const reconcileBody = (await reconcileRes.json()) as {
      status: string;
      brokenSequences: unknown[];
      hmacSignature: string | null;
      forensicDiffs: unknown[];
    };

    assert.equal(reconcileRes.status, 200);
    assert.equal(reconcileBody.status, 'TAMPER_DETECTED');
    assert.equal(reconcileBody.brokenSequences.length, 1);
    assert.equal(reconcileBody.forensicDiffs.length, 1);
    assert.equal(reconcileBody.hmacSignature, null);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Audit chain verification resolves clean duplicate sequence forks via canonical pathfinding', async () => {
  const app = createAuthedTestApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    const tenantId = 'tenant-bd-sovereign-pilot';
    const ev1Payload = {
      tenantId,
      sequence: 1,
      correlationId: 'req-0001',
      actorUid: 'admin-tester-01',
      actorRole: 'SOC_MANAGER',
      action: 'system.bootstrap',
      targetType: 'system',
      targetId: 'root',
      decision: 'ALLOW' as const,
      summary: 'System bootstrap initiated.',
      prevHash: AUDIT_GENESIS_PREV_HASH,
    };
    const ev1Hash = computeCanonicalAuditHash(ev1Payload);
    const ev1 = { ...ev1Payload, entryHash: ev1Hash };

    const ev2APayload = {
      tenantId,
      sequence: 2,
      correlationId: 'req-0002-A',
      actorUid: 'admin-tester-01',
      actorRole: 'SOC_ANALYST',
      action: 'soar.dry_run_simulated',
      targetType: 'PlaybookExecution',
      targetId: 'exec-01',
      decision: 'ALLOW' as const,
      summary: 'Dry-run passed (LOW) for playbook pb-01.',
      prevHash: ev1Hash,
    };
    const ev2AHash = computeCanonicalAuditHash(ev2APayload);
    const ev2A = { ...ev2APayload, entryHash: ev2AHash };

    const ev2BPayload = {
      tenantId,
      sequence: 2,
      correlationId: 'req-0002-B',
      actorUid: 'admin-tester-01',
      actorRole: 'SOC_ANALYST',
      action: 'cyber_range.verification_drill_executed',
      targetType: 'cyber_range_drill',
      targetId: 'drill-01',
      decision: 'ALLOW' as const,
      summary: 'Measured live 3-stage drill completed in 350ms.',
      prevHash: ev1Hash,
    };
    const ev2BHash = computeCanonicalAuditHash(ev2BPayload);
    const ev2B = { ...ev2BPayload, entryHash: ev2BHash };

    const ev3Payload = {
      tenantId,
      sequence: 3,
      correlationId: 'req-0003',
      actorUid: 'admin-tester-01',
      actorRole: 'SOC_ANALYST',
      action: 'incident.triaged',
      targetType: 'incident',
      targetId: 'inc-01',
      decision: 'ALLOW' as const,
      summary: 'Incident triaged and sealed.',
      prevHash: ev2AHash,
    };
    const ev3Hash = computeCanonicalAuditHash(ev3Payload);
    const ev3 = { ...ev3Payload, entryHash: ev3Hash };

    const verifyRes = await fetch(`${baseUrl}/audit/verify-jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, events: [ev1, ev2A, ev2B, ev3] }),
    });
    const verifyBody = (await verifyRes.json()) as {
      status: string;
      checkedCount: number;
      orphanedDuplicatesCount: number;
      brokenSequences: unknown[];
    };

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyBody.status, 'VERIFIED');
    assert.equal(verifyBody.checkedCount, 3);
    assert.equal(verifyBody.orphanedDuplicatesCount, 1);
    assert.equal(verifyBody.brokenSequences.length, 0);

    const reconcileRes = await fetch(`${baseUrl}/audit/reconcile-chain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, events: [ev1, ev2A, ev2B, ev3] }),
    });
    const reconcileBody = (await reconcileRes.json()) as {
      status: string;
      checkedCount: number;
      orphanedDuplicatesPruned: number;
      hmacSignature: string | null;
    };

    assert.equal(reconcileRes.status, 200);
    assert.equal(reconcileBody.status, 'VERIFIED');
    assert.equal(reconcileBody.checkedCount, 3);
    assert.equal(reconcileBody.orphanedDuplicatesPruned, 1);
    assert.equal(typeof reconcileBody.hmacSignature, 'string');
    assert.equal(reconcileBody.hmacSignature?.length, 64);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Platform Health Score counts RESTORE_TESTED backups, avoids duplicate seeding, and reports failing sub-checks on unseeded tenants', async () => {
  const beforeBackupCount = operationsVault.listBackups('tenant-bd-sovereign-pilot').length;
  await ensureSyntheticPilotDemoSeeded('tenant-bd-sovereign-pilot');
  const afterFirstBackupCount = operationsVault.listBackups('tenant-bd-sovereign-pilot').length;
  await ensureSyntheticPilotDemoSeeded('tenant-bd-sovereign-pilot');
  const afterSecondBackupCount = operationsVault.listBackups('tenant-bd-sovereign-pilot').length;

  // Idempotent: second run must NOT create duplicate backups when RESTORE_TESTED backups already exist
  assert.equal(afterSecondBackupCount, afterFirstBackupCount);
  assert.ok(afterFirstBackupCount >= Math.max(1, beforeBackupCount));

  const pilotSummary = governanceStoreService.getExecutiveSummary('tenant-bd-sovereign-pilot');
  assert.ok(
    pilotSummary.overallHealthScore >= 90,
    `Expected Platform Health Score >= 90%, got ${pilotSummary.overallHealthScore}%`,
  );
  assert.equal(pilotSummary.soc.auditChainStatus, 'VERIFIED');
  assert.ok(pilotSummary.resilience.verifiedBackups >= 1, 'RESTORE_TESTED backups must count as verified');
  assert.equal(pilotSummary.healthPillars.length, 4);
  assert.ok(pilotSummary.healthPillars.every((p) => p.status === 'HEALTHY'));

  // Unseeded tenant yields 43% with explicit sub-check breakdown and NOT_CONFIGURED (not DEGRADED/FAILING)
  const emptySummary = governanceStoreService.getExecutiveSummary('tenant-unseeded-diagnostic-check');
  assert.equal(emptySummary.overallHealthScore, 43);
  assert.equal(emptySummary.healthPillars.length, 4);
  const byId = Object.fromEntries(emptySummary.healthPillars.map((p) => [p.id, p]));
  assert.equal(byId.SIEM_AUDIT.score, 75);
  assert.equal(byId.DETECTION_ENGINEERING.score, 30);
  assert.equal(byId.DR_RESILIENCE.score, 30);
  assert.equal(byId.SECTOR_COMPLIANCE.score, 35);
  assert.equal(byId.SIEM_AUDIT.status, 'NOT_CONFIGURED');
  assert.equal(byId.DETECTION_ENGINEERING.status, 'NOT_CONFIGURED');
  assert.equal(byId.DR_RESILIENCE.status, 'NOT_CONFIGURED');
  assert.equal(byId.SECTOR_COMPLIANCE.status, 'NOT_CONFIGURED');
  assert.ok(byId.DETECTION_ENGINEERING.failingSubChecks.length > 0);
  assert.ok(byId.DR_RESILIENCE.failingSubChecks.length > 0);
  assert.ok(byId.SECTOR_COMPLIANCE.failingSubChecks.length > 0);
});
