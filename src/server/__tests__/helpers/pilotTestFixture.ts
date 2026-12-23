import { detectionStoreService } from '../../detectionStoreService.ts';
import { governanceStoreService } from '../../governanceStoreService.ts';
import { caseAsmService } from '../../caseAsmService.ts';
import { identityGovernance } from '../../identityGovernanceService.ts';
import { operationsVault } from '../../operationsService.ts';
import { socStoreService } from '../../socStoreService.ts';

export const TEST_PILOT_TENANT_IDS = new Set<string>([
  'tenant-bd-sovereign-pilot',
  '11111111-1111-4111-8111-111111111111',
]);

const DEMO_SIGMA_YAML = `title: Synthetic Bank Portal FIM Defacement Detection
id: gs-demo-fim-defacement-001
status: stable
description: Detects unauthorized modification of protected banking portal login templates in synthetic pilot baseline.
logsource:
  category: file_event
  product: linux
detection:
  selection:
    target_filename|contains: '/var/www/html/login'
    event_action: 'modified'
  condition: selection
level: critical
tags:
  - attack.impact
  - attack.t1491.001`;

function isDemoAutoSeedAllowed(): boolean {
  return (
    process.env.NODE_ENV !== 'production' ||
    process.env.GOVSHIELD_ALLOW_LOCAL_JSON_STORE === 'true'
  );
}

/**
 * Idempotently populates valid synthetic baseline records for the GovShield pilot demo tenant
 * so Gate G6 readiness criteria (Verified Assets, Active Signed Detection Rules, Verified Sector
 * Compliance Profile, Human-Reviewed AI Audit Logs, and unbroken SHA-256 WORM Audit Chain)
 * evaluate accurately with zero split-brain contradictions.
 */
export async function ensureSyntheticPilotDemoSeeded(
  tenantId: string,
  options?: { force?: boolean },
): Promise<{ seeded: boolean; actions: string[] }> {
  if (!options?.force && (!isDemoAutoSeedAllowed() || !TEST_PILOT_TENANT_IDS.has(tenantId))) {
    return { seeded: false, actions: [] };
  }

  const actions: string[] = [];
  const authorUid = 'demo-soc-analyst-01';
  const approverUid = 'demo-soc-lead-01';

  // 1. Verified PQC / National Digital Asset baseline (>= 1 verified synthetic asset)
  const existingPqc = governanceStoreService.listPqcAssets(tenantId);
  const hasVerifiedAsset = existingPqc.some(
    (a) => a.migrationPriority === 'VERIFIED_PQC' || a.migrationPriority === 'MAINTAIN_HYBRID',
  );
  if (!hasVerifiedAsset) {
    governanceStoreService.assessAndPersistPqcAsset(
      {
        tenantId,
        targetAssetId: 'asset-demo-ibanking-01',
        targetAssetIdentifier: 'ibanking-demo.pilot-bank.bd',
        assetCriticality: 'CRITICAL_CII',
        sectorTrack: 'BANKING_FINANCE',
        currentAlgorithm: 'X25519_KYBER768_HYBRID',
        targetPqcStandard: 'FIPS_203_ML_KEM_768',
        tlsPosture: 'TLS_1_3_HYBRID_PQC',
        dataRetentionYears: 10,
        hsmBackedKeys: true,
      },
      approverUid,
    );
    actions.push('pqc_verified_asset');
  }

  // 2. Signed & Tested Active Detection Rule (>= 1 deployed rule)
  const existingRules = detectionStoreService.listRules(tenantId);
  const hasDeployedRule = existingRules.some((r) => r.status === 'DEPLOYED');
  if (!hasDeployedRule) {
    const created = detectionStoreService.createRule({
      tenantId,
      ruleCode: 'GS-DEMO-FIM-001',
      version: '1.0.0',
      titleEn: 'Synthetic Bank Portal FIM Defacement Detection',
      titleBn: 'সিন্থেটিক ব্যাংক পোর্টাল FIM বিকৃতি শনাক্তকরণ',
      engineType: 'SIGMA_OCSF_PIPELINE',
      severity: 'CRITICAL',
      confidence: 95,
      mitreTactic: 'Impact',
      mitreTechniques: ['T1491.001'],
      sigmaYaml: DEMO_SIGMA_YAML,
      suppressionNotes: 'Synthetic pilot baseline rule verified on staging fixtures.',
      aiAssisted: false,
      aiInvocationSha256: '',
      provenance: 'DEMO',
      actorUid: authorUid,
    });

    await detectionStoreService.runAndPersistTests({
      tenantId,
      ruleId: created.rule.id,
      actorUid: authorUid,
      testCases: [
        {
          id: 'tc-demo-pos-1',
          label: 'Positive FIM login.php modification',
          expectedMatch: true,
          event: {
            category: 'file_event',
            sourceHost: 'ibanking-web-01',
            targetAsset: '/var/www/html/login.php',
            actorLabel: 'www-data',
            action: 'modified',
            outcome: 'SUCCESS',
            summary: 'Unauthorized modification on /var/www/html/login.php (event_action=modified)',
          },
        },
        {
          id: 'tc-demo-neg-1',
          label: 'Negative benign log rotation',
          expectedMatch: false,
          event: {
            category: 'file_event',
            sourceHost: 'ibanking-web-01',
            targetAsset: '/var/log/nginx/access.log',
            actorLabel: 'logrotate',
            action: 'rotated',
            outcome: 'SUCCESS',
            summary: 'Routine log rotation of /var/log/nginx/access.log',
          },
        },
      ],
    });

    detectionStoreService.submitForApproval({
      tenantId,
      ruleId: created.rule.id,
    });

    detectionStoreService.approveRule({
      tenantId,
      ruleId: created.rule.id,
      actorUid: approverUid,
      isPlatformAdmin: false,
    });

    await detectionStoreService.deploySignedRule({
      tenantId,
      ruleId: created.rule.id,
      actorUid: approverUid,
      isPlatformAdmin: false,
      correlationId: `demo-seed-rule-${tenantId}`,
    });
    actions.push('signed_detection_rule');
  }

  // 3. Verified Sector Compliance Profile (>= 1 verified profile)
  // Prune any legacy un-scored profile for synthetic demo tenants
  const stale = governanceStoreService.listComplianceProfiles(tenantId).filter((p) => p.status === 'VERIFIED' && p.readinessScore === 0);
  for (const s of stale) {
    const idx = (governanceStoreService as unknown as { state: { complianceProfiles: Array<{ id: string }> } }).state.complianceProfiles.findIndex((cp) => cp.id === s.id);
    if (idx !== -1) {
      (governanceStoreService as unknown as { state: { complianceProfiles: Array<{ id: string }> }; persistState: () => void }).state.complianceProfiles.splice(idx, 1);
      (governanceStoreService as unknown as { persistState: () => void }).persistState();
    }
  }

  const existingProfiles = governanceStoreService.listComplianceProfiles(tenantId);
  const hasVerifiedProfile = existingProfiles.some((p) => p.status === 'VERIFIED' && p.readinessScore >= 80);
  if (!hasVerifiedProfile) {
    const profile = governanceStoreService.evaluateAndPersistComplianceProfile(
      {
        tenantId,
        sectorTrack: 'BANKING_FINANCE',
        framework: 'BB_ICT_GUIDELINE_2023',
        organizationName: 'Bangladesh Sovereign Pilot Bank (Synthetic Demo)',
        targetAssetId: 'asset-demo-ibanking-01',
        targetAssetIdentifier: 'ibanking-demo.pilot-bank.bd',
        assetCriticality: 'CRITICAL_CII',
        cirtNotificationReady: true,
        dataResidencyVerified: true,
        controls: [
          {
            controlCode: 'BB-ICT-01',
            title: '24x7 SIEM & WORM Audit Chain Integrity',
            status: 'COMPLIANT',
            evidenceRef: 'WORM-SHA256-DEMO-VERIFIED',
          },
          {
            controlCode: 'BB-ICT-02',
            title: 'MFA & Dual-Control Separation of Duties',
            status: 'COMPLIANT',
            evidenceRef: 'IAM-4EYES-DEMO-VERIFIED',
          },
          {
            controlCode: 'BB-ICT-03',
            title: 'Web Integrity FIM & TLS 1.3 Hybrid PQC Baseline',
            status: 'COMPLIANT',
            evidenceRef: 'FIM-TLS13-DEMO-VERIFIED',
          },
        ],
      },
      authorUid,
    );

    governanceStoreService.signOffComplianceProfile({
      tenantId,
      profileId: profile.id,
      signOffNotes: 'Verified synthetic pilot baseline under dual-control review.',
      actorUid: approverUid,
      isPlatformAdmin: false,
    });
    actions.push('verified_sector_profile');
  }

  // 4. Matching tenant-scoped ai_audit_logs with human-reviewed outputs (4/4 reviewed)
  const existingAiLogs = caseAsmService.listAiAuditLogs(tenantId);
  const hasReviewedAi = existingAiLogs.some((l) => Boolean(l.humanApproved));
  if (existingAiLogs.length === 0 || !hasReviewedAi) {
    const samples: Array<{
      decisionType: 'THREAT_TRIAGE_ASSIST' | 'FORENSIC_SUMMARY' | 'SIGMA_RULE_DRAFT' | 'VULN_EXPLOIT_ASSESS';
      prompt: string;
      output: string;
      mitre: string[];
    }> = [
      {
        decisionType: 'THREAT_TRIAGE_ASSIST',
        prompt: 'Synthetic FIM alert triage for ibanking-demo.pilot-bank.bd login template hash drift.',
        output: 'Advisory triage brief: isolate web node and compare SHA-256 baseline against golden artifact.',
        mitre: ['T1491.001'],
      },
      {
        decisionType: 'FORENSIC_SUMMARY',
        prompt: 'Synthetic forensic timeline correlation for pilot banking perimeter TLS inspection.',
        output: 'Advisory summary: TLS 1.3 hybrid key exchange confirmed with zero unauthorized certificate changes.',
        mitre: ['T1595'],
      },
      {
        decisionType: 'SIGMA_RULE_DRAFT',
        prompt: 'Synthetic Sigma rule verification summary for GS-DEMO-FIM-001.',
        output: 'Advisory verification: 100% positive fixture recall with 0 false positives on nginx log rotation.',
        mitre: ['T1491.001'],
      },
      {
        decisionType: 'VULN_EXPLOIT_ASSESS',
        prompt: 'Synthetic CVE SLA posture check for pilot banking gateway packages.',
        output: 'Advisory assessment: no unpatched critical CVEs open on ibanking-demo.pilot-bank.bd.',
        mitre: ['T1190'],
      },
    ];

    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i];
      caseAsmService.auditAiInference(
        {
          tenantId,
          decisionType: sample.decisionType,
          promptContext: sample.prompt,
          modelGeneratedOutput: sample.output,
          groundedTelemetryIds: [`evt-demo-pilot-00${i + 1}`],
          claimedMitreTechniques: sample.mitre,
          humanApproverUid: approverUid,
        },
        authorUid,
      );
    }
    actions.push('human_reviewed_ai_logs');
  }

  // 5. Ensure unbroken WORM SHA-256 audit chain has >= 1 valid entry
  const chainStatus = identityGovernance.verifyAuditChain();
  if (chainStatus.totalEvents === 0) {
    identityGovernance.grantRole({
      grantedByUid: 'system-pilot-seeder',
      targetUid: approverUid,
      tenantId,
      roles: ['SOC_MANAGER', 'AUDITOR'],
      reason: 'Synthetic pilot demo baseline role assignment for Gate G6 WORM genesis verification.',
      mfaRequired: true,
    });
    actions.push('worm_audit_genesis');
  }

  // 6. Ensure verified sovereign backup and restore drill exist for Gate G6 DR resilience
  const existingBackups = operationsVault.listBackups(tenantId);
  const verifiedBackups = existingBackups.filter(
    (b) => b.status === 'CHECKSUM_VERIFIED' || b.status === 'RESTORE_TESTED',
  );
  const existingDrills = operationsVault.listDrills(tenantId);
  const passingDrills = existingDrills.filter((d) => d.passed);

  if (verifiedBackups.length === 0) {
    const bkp = operationsVault.createAndVerifyBackup({
      tenantId,
      type: 'WORM_AUDIT_ARCHIVE',
      storageTier: 'SOVEREIGN_TIER4_CLOUD',
      actorUid: authorUid,
      retentionDays: 365,
    });
    operationsVault.runIsolatedRestoreDrill({
      tenantId,
      backupId: bkp.id,
      actorUid: approverUid,
    });
    actions.push('dr_backup_and_drill_verified');
  } else if (passingDrills.length === 0) {
    operationsVault.runIsolatedRestoreDrill({
      tenantId,
      backupId: verifiedBackups[0].id,
      actorUid: approverUid,
    });
    actions.push('dr_drill_verified');
  }

  // 7. Ensure >= 1 active baseline SIEM telemetry connector exists for Pillar 1 health
  const existingConnectors = socStoreService.listConnectors(tenantId);
  const hasActiveConnector = existingConnectors.some((c) => c.status === 'ACTIVE');
  if (!hasActiveConnector) {
    await socStoreService.registerConnector({
      tenantId,
      name: 'Pilot Banking Perimeter OCSF Collector (Synthetic)',
      connectorType: 'syslog',
      authMode: 'MTLS_CERT',
      retryPolicy: 'EXPONENTIAL_BACKOFF',
      rateLimitPerMin: 5000,
      otPassiveEnforced: false,
      provenance: 'DEMO',
      actorUid: authorUid,
      actorRole: 'SOC_MANAGER',
      correlationId: `demo-seed-conn-${tenantId}`,
    });
    actions.push('siem_baseline_connector');
  }

  return { seeded: actions.length > 0, actions };
}
