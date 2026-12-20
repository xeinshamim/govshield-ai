import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

import { DetectionRuleStoreService } from '../detectionStoreService.ts';
import { ForensicStudioStoreService } from '../forensicStoreService.ts';
import {
  GovernanceDomainError,
  GovernanceStoreService,
} from '../governanceStoreService.ts';
import { IdentityGovernanceService } from '../identityGovernanceService.ts';
import { OperationsVaultService } from '../operationsService.ts';
import { SocConsoleStoreService } from '../socStoreService.ts';
import { v1Router } from '../v1Router.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Portal 4 Governance Backend: CII/Banking compliance sign-off, passive-only OT 403 interlock, PQC revisions, executive KPI aggregation, HMAC attestation signing/tamper detection & tenant isolation', async () => {
  const tmpDir = makeTempDir('gs-gov-');
  const tenantA = 'tenant-bd-gov-a';
  const tenantB = 'tenant-bd-gov-b';

  try {
    const socStore = new SocConsoleStoreService(tmpDir);
    const forensicStore = new ForensicStudioStoreService(tmpDir);
    const detectionStore = new DetectionRuleStoreService(tmpDir);
    const opsVault = new OperationsVaultService(tmpDir);
    const identityGov = new IdentityGovernanceService(path.join(tmpDir, 'identity-gov.json'));

    const govStore = new GovernanceStoreService(tmpDir, {
      socStore,
      forensicStore,
      detectionStore,
      opsVault,
      identityGov,
    });

    // Seed cross-portal records in tenantA
    await socStore.registerConnector({
      tenantId: tenantA,
      name: 'Bangladesh Bank Core Tap',
      connectorType: 'network_security',
      authMode: 'MTLS_CERT',
      retryPolicy: 'EXPONENTIAL_BACKOFF',
      rateLimitPerMin: 1000,
      otPassiveEnforced: false,
      provenance: 'REAL',
      actorUid: 'uid-ops-1',
      actorRole: 'SOC_ENGINEER',
      correlationId: 'GS-SEED-01',
    });
    opsVault.createAndVerifyBackup({
      tenantId: tenantA,
      type: 'FORENSIC_EVIDENCE_VAULT',
      storageTier: 'ONPREM_AIRGAP_VAULT',
      actorUid: 'uid-ops-1',
    });

    // 1. CII / Banking Compliance Evaluation + Dual-control Sign-off
    const profile = govStore.evaluateAndPersistComplianceProfile(
      {
        tenantId: tenantA,
        sectorTrack: 'BANKING_FINANCE',
        framework: 'BB_ICT_GUIDELINE_2023',
        organizationName: 'Sonali Bank Core Banking',
        targetAssetId: 'asset-cbs-01',
        targetAssetIdentifier: 'cbs.sonalibank.gov.bd',
        assetCriticality: 'CRITICAL_CII',
        cirtNotificationReady: true,
        dataResidencyVerified: true,
        controls: [
          {
            controlCode: 'BB-ICT-04.2',
            title: 'Hardware MFA + dual-control wire governance',
            status: 'COMPLIANT',
            evidenceRef: 'SOC-M4-SWIFT-AUTH-2026',
          },
          {
            controlCode: 'BB-ICT-07.1',
            title: 'Real-time OCSF-1.1 telemetry streaming',
            status: 'COMPLIANT',
            evidenceRef: 'PHASE3-CONNECTOR-VERIFIED',
          },
        ],
      },
      'uid-auditor-author',
    );
    assert.equal(profile.readinessScore, 100);
    assert.equal(profile.complianceGrade, 'SOVEREIGN_COMPLIANT');
    assert.equal(profile.status, 'PENDING_SIGNOFF');

    // Dual-control violation: author cannot self-verify unless platform admin
    assert.throws(
      () =>
        govStore.signOffComplianceProfile({
          tenantId: tenantA,
          profileId: profile.id,
          signOffNotes: 'Self-verifying without peer reviewer',
          actorUid: 'uid-auditor-author',
          isPlatformAdmin: false,
        }),
      (err) => err instanceof GovernanceDomainError && err.statusCode === 403,
    );

    const verifiedProfile = govStore.signOffComplianceProfile({
      tenantId: tenantA,
      profileId: profile.id,
      signOffNotes: 'Reviewed and verified all BB-ICT control artifacts.',
      actorUid: 'uid-ciso-approver',
      isPlatformAdmin: false,
    });
    assert.equal(verifiedProfile.status, 'VERIFIED');
    assert.equal(verifiedProfile.approvedByUid, 'uid-ciso-approver');

    // 2. OT/SCADA Passive Telemetry + Hard 403 Active Interlock
    await assert.rejects(
      () =>
        govStore.recordOtPassiveObservation(
          {
            tenantId: tenantA,
            targetAssetId: 'asset-ot-01',
            targetAssetIdentifier: 'substation-ashuganj.bpdb.gov.bd',
            facilityName: 'Ashuganj 400kV Substation',
            protocol: 'MODBUS_TCP',
            tapMode: 'PASSIVE_SPAN_MIRROR',
            observedFrameAction: 'READ_HOLDING_REGISTER',
            sourceIp: '10.44.1.12',
            destinationPlc: 'PLC-TURBINE-01',
            metricLabel: 'Frequency',
            metricValue: '50.00 Hz',
            activePollingRequested: true,
            allowActiveWriteCommand: false,
            passiveOnlyEnforced: true,
          },
          'uid-ot-1',
        ),
      (err) => err instanceof GovernanceDomainError && err.statusCode === 403,
    );

    const otObs = await govStore.recordOtPassiveObservation(
      {
        tenantId: tenantA,
        targetAssetId: 'asset-ot-01',
        targetAssetIdentifier: 'substation-ashuganj.bpdb.gov.bd',
        facilityName: 'Ashuganj 400kV Substation',
        protocol: 'MODBUS_TCP',
        tapMode: 'UNIDIRECTIONAL_DIODE',
        observedFrameAction: 'UNAUTHORIZED_WRITE_OBSERVED',
        sourceIp: '172.29.14.88',
        destinationPlc: 'PLC-TURBINE-COIL-4012',
        metricLabel: 'Coil Write Attempt',
        metricValue: '0x05 Blocked by Diode',
        activePollingRequested: false,
        allowActiveWriteCommand: false,
        passiveOnlyEnforced: true,
      },
      'uid-ot-1',
    );
    assert.equal(otObs.passiveOnlyEnforced, true);
    assert.equal(otObs.activeCommandAttempted, false);
    assert.equal(otObs.anomalyDetected, true);
    assert.equal(otObs.nistStage, 'RECOMMEND_HUMAN_REVIEW');
    assert.ok(otObs.wormObjectUri.startsWith('worm://'));

    // 3. PQC Readiness Assessment & Revision Upgrade
    const pqc1 = govStore.assessAndPersistPqcAsset(
      {
        tenantId: tenantA,
        targetAssetId: 'asset-cbs-01',
        targetAssetIdentifier: 'cbs.sonalibank.gov.bd',
        assetCriticality: 'CRITICAL_CII',
        sectorTrack: 'BANKING_FINANCE',
        currentAlgorithm: 'RSA_2048',
        targetPqcStandard: 'FIPS_203_ML_KEM_768',
        tlsPosture: 'TLS_1_2',
        dataRetentionYears: 15,
        hsmBackedKeys: false,
      },
      'uid-crypto-1',
    );
    assert.equal(pqc1.quantumVulnerability, 'CRITICAL_LEGACY');
    assert.equal(pqc1.auditRevision, 1);

    const pqc2 = govStore.assessAndPersistPqcAsset(
      {
        tenantId: tenantA,
        targetAssetId: 'asset-cbs-01',
        targetAssetIdentifier: 'cbs.sonalibank.gov.bd',
        assetCriticality: 'CRITICAL_CII',
        sectorTrack: 'BANKING_FINANCE',
        currentAlgorithm: 'ML_KEM_768',
        targetPqcStandard: 'FIPS_203_ML_KEM_768',
        tlsPosture: 'TLS_1_3_PURE_PQC',
        dataRetentionYears: 15,
        hsmBackedKeys: true,
        existingRecordId: pqc1.id,
      },
      'uid-crypto-1',
    );
    assert.equal(pqc2.id, pqc1.id);
    assert.equal(pqc2.quantumVulnerability, 'PQC_READY');
    assert.equal(pqc2.auditRevision, 2);

    // 4. Live Cross-Platform Executive Summary
    const summary = govStore.getExecutiveSummary(tenantA);
    assert.equal(summary.soc.activeConnectors, 1);
    assert.equal(summary.resilience.verifiedBackups, 1);
    assert.equal(summary.sector.verifiedComplianceProfiles, 1);
    assert.equal(summary.sector.otPassiveObservations, 1);
    assert.equal(summary.sector.pqcReadyOrHybridAssets, 1);
    assert.ok(summary.overallHealthScore > 0 && summary.overallHealthScore <= 100);

    // 5. Signed HMAC-SHA256 Executive Attestation + Verification + Tamper Detection
    const attestation = await govStore.createAndSignAttestation({
      tenantId: tenantA,
      framework: 'ISO_27001_2022',
      title: 'Q4 2026 National SOC & CII Attestation',
      notes: 'All critical BB-ICT and PQC upgrades verified.',
      actorUid: 'uid-ciso-1',
    });
    assert.equal(attestation.hmacSha256Signature.length, 64);
    assert.ok(attestation.wormObjectUri.startsWith('worm://'));

    const verifyOk = await govStore.verifyAttestationSignature(tenantA, attestation.id);
    assert.equal(verifyOk.verified, true);
    assert.equal(verifyOk.payloadSha256Match, true);
    assert.equal(verifyOk.hmacValid, true);
    assert.equal(verifyOk.wormIntegrityValid, true);

    // Tamper canonicalPayload in-memory and confirm HMAC + hash verification fails
    attestation.canonicalPayload = `${attestation.canonicalPayload} `;
    const verifyTampered = await govStore.verifyAttestationSignature(tenantA, attestation.id);
    assert.equal(verifyTampered.verified, false);
    assert.equal(verifyTampered.payloadSha256Match, false);
    assert.equal(verifyTampered.hmacValid, false);

    // 6. Evidence Validation & Misleading Compliance Status Prevention & SLA Calculation Tests
    // 6a. Evidence validation rejects placeholder or weak evidence ('test', 'na') for COMPLIANT controls
    assert.throws(
      () =>
        govStore.evaluateAndPersistComplianceProfile(
          {
            tenantId: tenantA,
            sectorTrack: 'CII_NATIONAL',
            framework: 'ISO_27001_2022',
            organizationName: 'Test Gov Entity',
            targetAssetId: 'asset-cbs-01',
            targetAssetIdentifier: 'cbs.sonalibank.gov.bd',
            assetCriticality: 'CRITICAL_CII',
            cirtNotificationReady: true,
            dataResidencyVerified: true,
            controls: [
              {
                controlCode: 'ISO-A.5',
                title: 'Information Security Policies',
                status: 'COMPLIANT',
                evidenceRef: 'test', // should be rejected
              },
            ],
          },
          'uid-auditor-author',
        ),
      (err) => err instanceof GovernanceDomainError && err.statusCode === 400,
    );

    // 6b. Misleading compliance status prevention: partial controls cannot be SOVEREIGN_COMPLIANT, must be CONDITIONAL_REVIEW
    const conditionalProfile = govStore.evaluateAndPersistComplianceProfile(
      {
        tenantId: tenantA,
        sectorTrack: 'CII_NATIONAL',
        framework: 'ISO_27001_2022',
        organizationName: 'Test Gov Entity',
        targetAssetId: 'asset-cbs-01',
        targetAssetIdentifier: 'cbs.sonalibank.gov.bd',
        assetCriticality: 'HIGH',
        cirtNotificationReady: true,
        dataResidencyVerified: true,
        controls: [
          {
            controlCode: 'ISO-A.5',
            title: 'Information Security Policies',
            status: 'COMPLIANT',
            evidenceRef: 'ISO-AUDIT-PASS-2026',
          },
          {
            controlCode: 'ISO-A.8',
            title: 'Asset Management',
            status: 'PARTIAL',
            evidenceRef: 'WORM-EVIDENCE-PENDING-REVIEW',
          },
        ],
      },
      'uid-auditor-author',
    );
    assert.equal(conditionalProfile.complianceGrade, 'CONDITIONAL_REVIEW');
    assert.equal(conditionalProfile.findingsWithSla.length, 1);
    assert.ok(conditionalProfile.findingsWithSla[0].slaDays > 0);
    assert.ok(conditionalProfile.findingsWithSla[0].remediationDeadlineIso.length > 10);

    // 7. Strict Tenant Isolation
    assert.equal(govStore.listComplianceProfiles(tenantB).length, 0);
    assert.equal(govStore.listOtObservations(tenantB).length, 0);
    assert.equal(govStore.listPqcAssets(tenantB).length, 0);
    assert.equal(govStore.listAttestations(tenantB).length, 0);
    await assert.rejects(
      () => govStore.verifyAttestationSignature(tenantB, attestation.id),
      (err) => err instanceof GovernanceDomainError && err.statusCode === 404,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Portal 4 API Security Gate: /api/v1/governance/* and /api/v1/sector/* endpoints fail closed with 401 RFC9457 when unauthenticated', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', v1Router);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const checks: [string, string][] = [
      ['GET', '/api/v1/governance/executive-summary'],
      ['GET', '/api/v1/governance/attestations'],
      ['POST', '/api/v1/governance/attestations'],
      ['GET', '/api/v1/governance/attestations/att-1/verify'],
      ['GET', '/api/v1/sector/profiles'],
      ['POST', '/api/v1/sector/profiles'],
      ['POST', '/api/v1/sector/profiles/sec-1/sign-off'],
      ['GET', '/api/v1/sector/ot-observations'],
      ['POST', '/api/v1/sector/ot-observations'],
      ['GET', '/api/v1/sector/pqc-assets'],
      ['POST', '/api/v1/sector/pqc-assets'],
    ];

    for (const [method, endpoint] of checks) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: { 'content-type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({ tenantId: 'tenant-bd-gov-a' }) : undefined,
      });
      assert.equal(res.status, 401, `${method} ${endpoint} must reject unauthenticated calls with 401`);
      const body = (await res.json()) as { status?: number; type?: string };
      assert.equal(body.status, 401);
      assert.ok(body.type?.includes('unauthorized') || body.type?.includes('authentication'));
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
