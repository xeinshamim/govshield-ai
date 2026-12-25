import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';

import {
  buildReversibleRollbackPlan,
  evaluateExecutionGate,
  simulatePlaybookDryRun,
  validateSoarPlaybookDefinition,
} from '../soarService.ts';
import {
  assessVulnerabilityRisk,
  buildTlpGovernedStixExport,
  correlateIocsDeterministic,
  parseAndNormalizeStixBundle,
} from '../threatVulnService.ts';
import { scoreVulnerabilityRequestSchema } from '../../shared/threatVulnSchema.ts';
import { v1Router } from '../v1Router.ts';

test('SOAR Playbook Engine: policy validation, OT safety, dry-run simulation, dual-control 4-eyes enforcement & reversible rollback', () => {
  const tenantId = 'tenant-bd-soar-test';

  // 1. Playbook Validation: Detects duplicate step orders
  const dupCheck = validateSoarPlaybookDefinition({
    tenantId,
    titleEn: 'Duplicate Order Test',
    titleBn: '',
    description: 'Testing duplicate step check',
    declaredRiskTier: 'HIGH_CONTAINMENT',
    otSafeOnly: false,
    mitreTechniques: [],
    steps: [
      {
        stepOrder: 1,
        actionType: 'ISOLATE_HOST',
        title: 'Isolate Host',
        targetScope: '10.0.0.5',
        rollbackAction: 'UNISOLATE_HOST',
        timeoutSec: 30,
      },
      {
        stepOrder: 1,
        actionType: 'BLOCK_IP_EDGE',
        title: 'Block IP',
        targetScope: '198.51.100.22',
        rollbackAction: 'UNBLOCK_FIREWALL_IP',
        timeoutSec: 30,
      },
    ],
  });
  assert.equal(dupCheck.ok, false);
  if (!dupCheck.ok) {
    assert.equal(dupCheck.statusCode, 400);
    assert.ok(dupCheck.error.includes('Duplicate stepOrder'));
  }

  // 2. Playbook Validation: OT Safety prevents active actions when otSafeOnly=true
  const otFail = validateSoarPlaybookDefinition({
    tenantId,
    titleEn: 'OT Unsafe Playbook',
    titleBn: '',
    description: 'Active action in OT safe mode',
    declaredRiskTier: 'HIGH_CONTAINMENT',
    otSafeOnly: true,
    mitreTechniques: [],
    steps: [
      {
        stepOrder: 1,
        actionType: 'BLOCK_IP_EDGE',
        title: 'Block Edge IP',
        targetScope: 'scada_srv',
        rollbackAction: 'UNBLOCK_EDGE_IP',
        timeoutSec: 30,
      },
    ],
  });
  assert.equal(otFail.ok, false);
  if (!otFail.ok) {
    assert.equal(otFail.statusCode, 403);
    assert.ok(otFail.error.includes('OT/SCADA Safety Policy'));
  }

  // 3. Playbook Validation: Valid definition generates SHA-256 digest and risk tier
  const validPlaybook = validateSoarPlaybookDefinition({
    tenantId,
    titleEn: 'Emergency C2 Containment Playbook',
    titleBn: 'জরুরি সি২ প্রতিরোধ প্লেবুক',
    description: 'Isolates endpoint and blocks C2 traffic',
    declaredRiskTier: 'HIGH_CONTAINMENT',
    otSafeOnly: false,
    mitreTechniques: ['T1071.001', 'T1078'],
    steps: [
      {
        stepOrder: 1,
        actionType: 'ENRICH_IOC_LOOKUP',
        title: 'Lookup Threat Actor',
        targetScope: '198.51.100.44',
        rollbackAction: 'NOOP_AUDIT_LOG',
        timeoutSec: 30,
      },
      {
        stepOrder: 2,
        actionType: 'BLOCK_IP_EDGE',
        title: 'Block Inbound/Outbound C2 IP',
        targetScope: '198.51.100.44',
        rollbackAction: 'UNBLOCK_FIREWALL_IP',
        timeoutSec: 60,
      },
      {
        stepOrder: 3,
        actionType: 'QUARANTINE_WORKLOAD',
        title: 'Quarantine Compromised Container',
        targetScope: 'srv-db-01.gov.bd',
        rollbackAction: 'RESTORE_CONTAINER_NETWORK',
        timeoutSec: 90,
      },
    ],
  });
  assert.equal(validPlaybook.ok, true);
  if (validPlaybook.ok) {
    assert.equal(validPlaybook.result.stepCount, 3);
    assert.equal(validPlaybook.result.effectiveRiskTier, 'HIGH_CONTAINMENT');
    assert.equal(validPlaybook.result.requiresDualControl, true);
    assert.equal(validPlaybook.result.definitionDigestSha256.length, 64);
  }

  // 4. Dry-run Simulation: AI autonomous execution is strictly prohibited
  const aiAutoSim = simulatePlaybookDryRun({
    tenantId,
    playbookId: 'pb-01',
    playbookTitle: 'C2 Edge Block',
    riskTier: 'HIGH_CONTAINMENT',
    triggerSource: 'AI_AUTONOMOUS',
    targetAssetId: 'asset-01',
    targetAssetIdentifier: 'core-router.gov.bd',
    targetAssetCriticality: 'CRITICAL_CII',
    targetAssetOtPassive: false,
    incidentId: '',
    steps: [
      {
        stepOrder: 1,
        actionType: 'BLOCK_IP_EDGE',
        title: 'Block C2',
        targetScope: '198.51.100.44',
        rollbackAction: 'UNBLOCK_FIREWALL_IP',
        timeoutSec: 30,
      },
    ],
  });
  assert.equal(aiAutoSim.ok, false);
  if (!aiAutoSim.ok) {
    assert.equal(aiAutoSim.statusCode, 403);
    assert.ok(aiAutoSim.error.includes('Autonomous AI Execution Denied'));
  }

  // 5. Dry-run Simulation: Operator initiated simulation calculates blast radius
  const opSim = simulatePlaybookDryRun({
    tenantId,
    playbookId: 'pb-01',
    playbookTitle: 'C2 Edge Block',
    riskTier: 'HIGH_CONTAINMENT',
    triggerSource: 'SOC_ANALYST_TRIGGER',
    targetAssetId: 'asset-01',
    targetAssetIdentifier: 'core-router.gov.bd',
    targetAssetCriticality: 'CRITICAL_CII',
    targetAssetOtPassive: false,
    incidentId: '',
    steps: [
      {
        stepOrder: 1,
        actionType: 'BLOCK_IP_EDGE',
        title: 'Block C2',
        targetScope: '198.51.100.44',
        rollbackAction: 'UNBLOCK_FIREWALL_IP',
        timeoutSec: 30,
      },
    ],
  });
  assert.equal(opSim.ok, true);
  if (opSim.ok) {
    assert.equal(opSim.result.canProceedToLive, true);
    assert.equal(opSim.result.requiresDualControl, true);
    assert.equal(opSim.result.dryRunDigestSha256.length, 64);
  }

  // 6. Execution Gate: Blocks active containment on passive OT assets
  const otExecBlock = evaluateExecutionGate(
    {
      tenantId,
      playbookId: 'pb-01',
      playbookTitle: 'Emergency PLC Containment',
      riskTier: 'HIGH_CONTAINMENT',
      executionMode: 'LIVE_EXECUTE',
      triggerSource: 'SOC_ANALYST_TRIGGER',
      targetAssetId: 'ot-plc-01',
      targetAssetIdentifier: 'ashuganj-plc-401.bpdb.gov.bd',
      targetAssetCriticality: 'CRITICAL_CII',
      targetAssetOtPassive: true,
      incidentId: '',
      authorizationGrantId: 'grant-verified-123',
      dryRunDigestSha256: 'a'.repeat(64),
      approvalRequest: null,
      steps: [
        {
          stepOrder: 1,
          actionType: 'ISOLATE_HOST',
          title: 'Isolate PLC',
          targetScope: 'ashuganj-plc-401',
          rollbackAction: 'UNISOLATE_HOST',
          timeoutSec: 30,
        },
      ],
    },
    'uid-operator-1',
    false,
  );
  assert.equal(otExecBlock.ok, false);
  if (!otExecBlock.ok) {
    assert.equal(otExecBlock.statusCode, 403);
    assert.ok(otExecBlock.error.includes('OT/SCADA Safety Interlock'));
  }

  // 7. Execution Gate: Separation of duties prevents requester from self-approving
  const selfApprovalBlock = evaluateExecutionGate(
    {
      tenantId,
      playbookId: 'pb-01',
      playbookTitle: 'NBR Emergency Block',
      riskTier: 'HIGH_CONTAINMENT',
      executionMode: 'LIVE_EXECUTE',
      triggerSource: 'SOC_ANALYST_TRIGGER',
      targetAssetId: 'asset-01',
      targetAssetIdentifier: 'app.nbr.gov.bd',
      targetAssetCriticality: 'CRITICAL_CII',
      targetAssetOtPassive: false,
      incidentId: '',
      authorizationGrantId: 'grant-nbr-2026',
      dryRunDigestSha256: 'b'.repeat(64),
      approvalRequest: {
        approvalId: 'appr-01',
        status: 'APPROVED',
        requestedByUid: 'uid-soc-lead',
        approverUid: 'uid-soc-lead', // Self-approval!
        expiresAtMs: Date.now() + 3600000,
      },
      steps: [
        {
          stepOrder: 1,
          actionType: 'BLOCK_IP_EDGE',
          title: 'Block IP',
          targetScope: '198.51.100.44',
          rollbackAction: 'UNBLOCK_FIREWALL_IP',
          timeoutSec: 30,
        },
      ],
    },
    'uid-soc-lead',
    false, // not platform admin
  );
  assert.equal(selfApprovalBlock.ok, false);
  if (!selfApprovalBlock.ok) {
    assert.equal(selfApprovalBlock.statusCode, 403);
    assert.ok(selfApprovalBlock.error.includes('Separation-of-Duties Violation'));
  }

  // 8. Reversible Rollback Plan Generation: Reverses step order and tracks idempotency
  const rollback = buildReversibleRollbackPlan(
    {
      tenantId,
      executionId: 'exec-987',
      playbookId: 'pb-01',
      executionStatus: 'EXECUTED',
      executionPlanDigestSha256: 'a'.repeat(64),
      targetAssetIdentifier: 'srv-db-01.gov.bd',
      rollbackReason: 'False-positive containment on payment switch',
      steps: [
        {
          stepOrder: 1,
          actionType: 'BLOCK_IP_EDGE',
          title: 'Block C2 IP',
          targetScope: '198.51.100.44',
          rollbackAction: 'UNBLOCK_FIREWALL_IP',
          timeoutSec: 30,
        },
        {
          stepOrder: 2,
          actionType: 'ISOLATE_HOST',
          title: 'Isolate Host',
          targetScope: 'srv-db-01.gov.bd',
          rollbackAction: 'UNISOLATE_HOST',
          timeoutSec: 30,
        },
      ],
    },
    'uid-ciso-approver',
  );
  assert.equal(rollback.ok, true);
  if (rollback.ok) {
    assert.equal(rollback.result.reversedSteps.length, 2);
    // Reversed step order: step 2 undone first, then step 1
    assert.equal(rollback.result.reversedSteps[0].originalStepOrder, 2);
    assert.equal(rollback.result.reversedSteps[0].actionType, 'ISOLATE_HOST');
    assert.equal(rollback.result.reversedSteps[0].rollbackAction, 'UNISOLATE_HOST');
    assert.equal(rollback.result.reversedSteps[1].originalStepOrder, 1);
    assert.equal(rollback.result.reversedSteps[1].rollbackAction, 'UNBLOCK_FIREWALL_IP');
    assert.equal(rollback.result.rollbackDigestSha256.length, 64);
  }
});

test('Threat Intelligence & Vulnerability Management: STIX 2.1 ingestion, IOC correlation, TLP policies & CVSS/EPSS scoring', () => {
  const tenantId = 'tenant-bd-intel-test';

  // 1. STIX 2.1 Bundle Normalization: Parses indicators and assigns dedup keys
  const sampleStix = JSON.stringify({
    type: 'bundle',
    id: 'bundle--439b1a5e-2b5d-4f12-9c1a-8bb71c261aa1',
    objects: [
      {
        type: 'indicator',
        id: 'indicator--a1b2c3d4-1111-2222-3333-444455556666',
        pattern: "[ipv4-addr:value = '198.51.100.99']",
        labels: ['malicious-activity', 'c2'],
        description: 'CozyBear C2 IP observed in phishing campaign',
        confidence: 90,
      },
      {
        type: 'indicator',
        id: 'indicator--b2c3d4e5-2222-3333-4444-555566667777',
        pattern: "[file:hashes.'SHA-256' = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855']",
        labels: ['ransomware'],
        description: 'Known dropper hash',
        confidence: 95,
      },
    ],
  });

  const parsed = parseAndNormalizeStixBundle({
    tenantId,
    feedId: 'feed-cirt',
    feedName: 'BGD e-Gov CIRT Tactical Feed',
    defaultTlp: 'TLP_AMBER',
    stixBundleJson: sampleStix,
    defaultTtlDays: 30,
  });
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.result.acceptedCount, 2);
    assert.equal(parsed.result.acceptedIocs[0].iocType, 'IPV4');
    assert.equal(parsed.result.acceptedIocs[0].canonicalValue, '198.51.100.99');
    assert.equal(parsed.result.acceptedIocs[1].iocType, 'SHA256');
    assert.equal(parsed.result.acceptedIocs[0].dedupKeySha256.length, 64);
  }

  // 2. IOC Correlation Engine: Matches candidate IOCs against telemetry
  const correlated = correlateIocsDeterministic({
    tenantId,
    iocs: [
      {
        iocId: 'ioc-1',
        iocType: 'IPV4',
        canonicalValue: '198.51.100.99',
        severity: 'CRITICAL',
        confidence: 90,
        tlpLevel: 'TLP_AMBER',
        threatActor: 'APT29',
        mitreTechniques: ['T1071.001'],
      },
    ],
    assets: [
      {
        assetId: 'asset-web-01',
        canonicalIdentifier: '198.51.100.99',
        organizationName: 'Sonali Bank',
        criticality: 'CRITICAL_CII',
      },
    ],
    events: [],
  });
  assert.equal(correlated.matchCount, 1);
  assert.equal(correlated.matches[0].canonicalValue, '198.51.100.99');
  assert.equal(correlated.matches[0].targetScope, 'DIGITAL_ASSET');

  // 3. TLP Sharing Policy: TLP:RED cannot be exported without elevated sharing clearance
  const tlpRedExport = buildTlpGovernedStixExport(
    {
      tenantId,
      maxTlpAllowed: 'TLP_RED',
      allowTlpRedExport: false,
      iocs: [
        {
          iocId: 'ioc-red-1',
          iocType: 'IPV4',
          canonicalValue: '203.0.113.15',
          stixPattern: "[ipv4-addr:value = '203.0.113.15']",
          severity: 'CRITICAL',
          confidence: 100,
          tlpLevel: 'TLP_RED',
          threatActor: 'State-Sponsored Actor',
          mitreTechniques: ['T1566'],
          description: 'Classified zero-day C2',
        },
      ],
    },
    'uid-intel-analyst',
    'GS-CORR-TLP-01',
  );
  assert.equal(tlpRedExport.ok, false);
  if (!tlpRedExport.ok) {
    assert.equal(tlpRedExport.statusCode, 403);
    assert.ok(tlpRedExport.error.includes('TLP:RED'));
  }

  // 4. Vulnerability Risk Prioritization: CVSS + EPSS + Critical CII weighting
  const scoredVuln = assessVulnerabilityRisk({
    tenantId,
    cveId: 'CVE-2026-3199',
    titleEn: 'Apache Struts Remote Code Execution',
    affectedProduct: 'Apache Struts 2.5',
    assetId: 'asset-cbs-01',
    assetIdentifier: 'cbs.sonalibank.gov.bd',
    cvssTenths: 98, // CVSS 9.8 Critical
    epssPercentile: 94, // 94th percentile exploitation
    kevListed: true,
    assetCriticality: 'CRITICAL_CII',
    internetExposed: true,
    discoverySource: 'PASSIVE_ADVISORY',
    authorizationGrantId: '',
  });
  assert.equal(scoredVuln.ok, true);
  if (scoredVuln.ok) {
    assert.ok(scoredVuln.result.riskScore >= 90);
    assert.equal(scoredVuln.result.priorityTier, 'P1_EMERGENCY');
    assert.equal(scoredVuln.result.slaDays, 2); // 48-hour emergency SLA
    assert.equal(scoredVuln.result.assessmentDigestSha256.length, 64);
  }

  // 5. Active vulnerability scan requires approved Phase 2 authorization grant
  const unauthScan = assessVulnerabilityRisk({
    tenantId,
    cveId: 'CVE-2026-1001',
    titleEn: 'OpenSSL Buffer Overflow',
    affectedProduct: 'OpenSSL 3.0.0',
    assetId: 'asset-cbs-01',
    assetIdentifier: 'cbs.sonalibank.gov.bd',
    cvssTenths: 75,
    epssPercentile: 50,
    kevListed: false,
    assetCriticality: 'CRITICAL_CII',
    internetExposed: true,
    discoverySource: 'AUTHORIZED_SCAN',
    authorizationGrantId: '', // Missing grant!
  });
  assert.equal(unauthScan.ok, false);
  if (!unauthScan.ok) {
    assert.equal(unauthScan.statusCode, 403);
    assert.ok(unauthScan.error.includes('Authorization Gate Policy'));
  }

  // 6. Authentic CWE and GHSA identifiers are accepted; synthetic CVE-YYYY-0000 placeholders are rejected (AUD-P0-01 / AUD-P1-01)
  const cweFinding = assessVulnerabilityRisk({
    tenantId,
    cveId: 'CWE-693',
    titleEn: 'Missing HSTS and CSP HTTP Security Headers',
    affectedProduct: 'HTTPS Edge Gateway',
    assetId: 'asset-web-01',
    assetIdentifier: 'portal.gov.bd',
    cvssTenths: 64,
    epssPercentile: 20,
    kevListed: false,
    assetCriticality: 'HIGH',
    internetExposed: true,
    discoverySource: 'PASSIVE_ADVISORY',
    authorizationGrantId: '',
  });
  assert.equal(cweFinding.ok, true);

  const ghsaFinding = assessVulnerabilityRisk({
    tenantId,
    cveId: 'GHSA-abcd-efgh-1234',
    titleEn: 'SBOM Dependency Advisory without CVE Alias',
    affectedProduct: 'example-pkg 1.0.0 (npm)',
    assetId: 'asset-sbom-01',
    assetIdentifier: 'govshield-ai',
    cvssTenths: 72,
    epssPercentile: 40,
    kevListed: false,
    assetCriticality: 'HIGH',
    internetExposed: true,
    discoverySource: 'SBOM_CORRELATION',
    authorizationGrantId: '',
  });
  assert.equal(ghsaFinding.ok, true);

  const syntheticParse = scoreVulnerabilityRequestSchema.safeParse({
    tenantId,
    cveId: 'CVE-2026-0000',
    titleEn: 'Fabricated placeholder CVE',
    affectedProduct: 'test 1.0',
    assetId: 'asset-01',
    assetIdentifier: 'portal.gov.bd',
    assetCriticality: 'HIGH',
    cvssTenths: 50,
    epssPercentile: 10,
    kevListed: false,
    internetExposed: false,
    discoverySource: 'SBOM_CORRELATION',
  });
  assert.equal(syntheticParse.success, false);

  // 7. Honest SOAR execution plan disclosure: approved live gate explicitly reports connectorExecutionVerified=false (AUD-P0-02)
  const approvedLive = evaluateExecutionGate(
    {
      tenantId,
      playbookId: 'pb-01',
      playbookTitle: 'NBR Emergency Block',
      riskTier: 'HIGH_CONTAINMENT',
      executionMode: 'LIVE_EXECUTE',
      triggerSource: 'SOC_ANALYST_TRIGGER',
      targetAssetId: 'asset-01',
      targetAssetIdentifier: 'app.nbr.gov.bd',
      targetAssetCriticality: 'CRITICAL_CII',
      targetAssetOtPassive: false,
      incidentId: '',
      authorizationGrantId: 'grant-nbr-2026',
      dryRunDigestSha256: 'c'.repeat(64),
      approvalRequest: {
        approvalId: 'appr-02',
        status: 'APPROVED',
        requestedByUid: 'uid-analyst-1',
        approverUid: 'uid-soc-lead-2',
        expiresAtMs: Date.now() + 3600000,
      },
      steps: [
        {
          stepOrder: 1,
          actionType: 'BLOCK_IP_EDGE',
          title: 'Block IP',
          targetScope: '198.51.100.44',
          rollbackAction: 'UNBLOCK_FIREWALL_IP',
          timeoutSec: 30,
        },
      ],
    },
    'uid-soc-lead-2',
    false,
  );
  assert.equal(approvedLive.ok, true);
  if (approvedLive.ok) {
    assert.equal(approvedLive.result.connectorExecutionVerified, false);
    assert.equal(approvedLive.result.connectorReceiptSha256, null);
    assert.equal(approvedLive.result.executionChannel, 'GOVERNANCE_PLAN_RECORDED_NO_CONNECTOR');
    assert.equal(approvedLive.result.stepOutcomes[0].outcome, 'PLAN_APPROVED_NO_CONNECTOR');
  }
});

test('SOAR, Intel & Vulnerabilities API Security Gate: fail closed with 401 RFC9457 when unauthenticated', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', v1Router);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const endpoints = [
      '/api/v1/intel/parse-stix',
      '/api/v1/intel/correlate',
      '/api/v1/intel/export-stix',
      '/api/v1/vulnerabilities/score-risk',
      '/api/v1/soar/validate-playbook',
      '/api/v1/soar/dry-run',
      '/api/v1/soar/evaluate-execution',
      '/api/v1/soar/rollback-plan',
    ];

    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: 'tenant-bd-sovereign-pilot' }),
      });
      assert.equal(res.status, 401, `${ep} must fail closed with 401`);
      const problem = (await res.json()) as { status: number; type: string; correlation_id: string };
      assert.equal(problem.status, 401);
      assert.ok(problem.type?.includes('unauthorized') || problem.type?.includes('authentication'));
      assert.ok(problem.correlation_id.startsWith('GS-'));
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
