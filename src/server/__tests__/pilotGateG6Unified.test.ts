import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateLiveAttestation } from '../liveOpsService.ts';
import { ensureSyntheticPilotDemoSeeded } from './helpers/pilotTestFixture.ts';
import { socStoreService } from '../socStoreService.ts';
import { detectionStoreService } from '../detectionStoreService.ts';
import { governanceStoreService } from '../governanceStoreService.ts';
import { caseAsmService } from '../caseAsmService.ts';
import { identityGovernance } from '../identityGovernanceService.ts';

test('Gate G6 attestation rejects 0/0 and 0/8 AI review and empty/broken WORM chains without contradiction', () => {
  const zeroAi = evaluateLiveAttestation(
    {
      tenantId: 'tenant-unreviewed-check',
      metrics: {
        verifiedAssets: 2,
        totalAssets: 2,
        triagedAlerts: 2,
        totalAlerts: 2,
        untriagedCriticalAlerts: 0,
        deployedRules: 2,
        totalRules: 2,
        reviewedAiCount: 0,
        totalAiCount: 0,
        wormChainValid: true,
        wormEventCount: 12,
        verifiedComplianceProfiles: 1,
        pqcReadyAssets: 1,
        otPassiveObservations: 0,
        executedPlaybooks: 0,
      },
    },
    'auditor-01',
  );

  const aiGateZero = zeroAi.gates.find((g) => g.id === 'G6_HUMAN_AI_OVERSIGHT');
  assert.equal(aiGateZero?.passed, false);
  assert.equal(aiGateZero?.status, 'NOT_CONFIGURED');
  assert.equal(aiGateZero?.actual, '0/0 reviewed');
  assert.equal(zeroAi.passedGates, 5);
  assert.equal(zeroAi.notConfiguredGates, 1);
  assert.equal(zeroAi.failedGates, 0);
  assert.equal(zeroAi.metrics.totalAiCount, 0);
  assert.equal(zeroAi.metrics.reviewedAiCount, 0);

  const brokenWormAndUnreviewed = evaluateLiveAttestation(
    {
      tenantId: 'tenant-broken-check',
      metrics: {
        verifiedAssets: 2,
        totalAssets: 2,
        triagedAlerts: 2,
        totalAlerts: 2,
        untriagedCriticalAlerts: 0,
        deployedRules: 2,
        totalRules: 2,
        reviewedAiCount: 0,
        totalAiCount: 8,
        wormChainValid: true,
        wormEventCount: 0,
        verifiedComplianceProfiles: 1,
        pqcReadyAssets: 1,
        otPassiveObservations: 0,
        executedPlaybooks: 0,
      },
    },
    'auditor-01',
  );

  const wormGate = brokenWormAndUnreviewed.gates.find((g) => g.id === 'G6_WORM_INTEGRITY');
  const aiGateEight = brokenWormAndUnreviewed.gates.find((g) => g.id === 'G6_HUMAN_AI_OVERSIGHT');
  assert.equal(wormGate?.passed, false);
  assert.equal(wormGate?.status, 'UNVERIFIED');
  assert.equal(wormGate?.actual, 'NO ENTRIES (0 entries)');
  assert.equal(brokenWormAndUnreviewed.metrics.wormChainValid, false);
  assert.equal(aiGateEight?.passed, false);
  assert.equal(aiGateEight?.status, 'UNVERIFIED');
  assert.equal(aiGateEight?.actual, '0/8 reviewed');
  assert.equal(brokenWormAndUnreviewed.unverifiedGates, 2);
  assert.equal(brokenWormAndUnreviewed.failedGates, 0);
});

test('ensureSyntheticPilotDemoSeeded populates valid baseline passing 6/6 Gate G6 with exact KPI/checklist parity', async () => {
  const tenantId = 'tenant-bd-sovereign-pilot';
  await ensureSyntheticPilotDemoSeeded(tenantId, { force: true });

  const alerts = socStoreService.listAlerts({ tenantId });
  const rules = detectionStoreService.listRules(tenantId);
  const profiles = governanceStoreService.listComplianceProfiles(tenantId);
  const pqcAssets = governanceStoreService.listPqcAssets(tenantId);
  const otObs = governanceStoreService.listOtObservations(tenantId);
  const aiLogs = caseAsmService.listAiAuditLogs(tenantId);
  const auditChain = identityGovernance.verifyAuditChain();

  const verifiedPqc = pqcAssets.filter(
    (a) => a.migrationPriority === 'VERIFIED_PQC' || a.migrationPriority === 'MAINTAIN_HYBRID',
  ).length;
  const verifiedProfiles = profiles.filter((p) => p.status === 'VERIFIED').length;

  const attested = evaluateLiveAttestation(
    {
      tenantId,
      metrics: {
        verifiedAssets: verifiedPqc + verifiedProfiles,
        totalAssets: pqcAssets.length + profiles.length,
        triagedAlerts: alerts.filter((a) => a.status !== 'OPEN').length,
        totalAlerts: alerts.length,
        untriagedCriticalAlerts: alerts.filter((a) => a.status === 'OPEN' && a.severity === 'CRITICAL').length,
        deployedRules: rules.filter((r) => r.status === 'DEPLOYED').length,
        totalRules: rules.length,
        reviewedAiCount: aiLogs.filter((l) => Boolean(l.humanApproved)).length,
        totalAiCount: aiLogs.length,
        wormChainValid: auditChain.valid,
        wormEventCount: auditChain.totalEvents,
        verifiedComplianceProfiles: verifiedProfiles,
        pqcReadyAssets: verifiedPqc,
        otPassiveObservations: otObs.length,
        executedPlaybooks: 0,
      },
      metricsSource: 'SERVER_AUTHORITATIVE_STORES',
      clientMetricsIgnored: true,
    },
    'demo-auditor-01',
  );

  assert.equal(attested.passedGates, 6);
  assert.equal(attested.totalGates, 6);
  assert.equal(attested.overallReadinessPct, 100);
  assert.equal(attested.metrics.wormChainValid, true);
  assert.ok(attested.metrics.wormEventCount >= 1);
  assert.ok(attested.metrics.reviewedAiCount >= 4);
  assert.equal(attested.metrics.reviewedAiCount, attested.metrics.totalAiCount);

  const wormGate = attested.gates.find((g) => g.id === 'G6_WORM_INTEGRITY');
  const aiGate = attested.gates.find((g) => g.id === 'G6_HUMAN_AI_OVERSIGHT');
  assert.equal(wormGate?.passed, true);
  assert.equal(wormGate?.actual, `VALID (${attested.metrics.wormEventCount} entries)`);
  assert.equal(aiGate?.passed, true);
  assert.equal(aiGate?.actual, `${attested.metrics.reviewedAiCount}/${attested.metrics.totalAiCount} reviewed`);
});
