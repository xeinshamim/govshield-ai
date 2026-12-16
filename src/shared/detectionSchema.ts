import { z } from 'zod';
import { SIEM_PROVENANCE_VALUES, SIEM_SEVERITY_VALUES } from './siemSchema.ts';

// ============================================================================
// GovShield AI — Phase 4: Detection Engineering & AI Rule Builder Contracts
// Enforces Sigma YAML validation, positive/negative testing, MITRE mapping,
// dual-control approval, signed release & rollback (strictly separated from eBPF).
// ============================================================================

export const RULE_STATUS_VALUES = [
  'DRAFT',
  'VALIDATED',
  'TESTED',
  'PENDING_APPROVAL',
  'APPROVED',
  'DEPLOYED',
  'ROLLED_BACK',
  'DEPRECATED',
] as const;
export type DetectionRuleStatus = (typeof RULE_STATUS_VALUES)[number];

export const RULE_ENGINE_VALUES = [
  'SIGMA_OCSF_PIPELINE',
  'THRESHOLD_CORRELATION',
  'SCHEDULED_HUNT',
] as const;
export type DetectionEngineType = (typeof RULE_ENGINE_VALUES)[number];

export const MITRE_TACTIC_VALUES = [
  'Initial Access',
  'Execution',
  'Persistence',
  'Privilege Escalation',
  'Defense Evasion',
  'Credential Access',
  'Discovery',
  'Lateral Movement',
  'Collection',
  'Command and Control',
  'Exfiltration',
  'Impact',
  'Impair Process Control',
] as const;
export type MitreTactic = (typeof MITRE_TACTIC_VALUES)[number];

export const ALLOWED_RULE_TRANSITIONS: Record<
  DetectionRuleStatus,
  readonly DetectionRuleStatus[]
> = {
  DRAFT: ['VALIDATED', 'DEPRECATED'],
  VALIDATED: ['TESTED', 'DRAFT', 'DEPRECATED'],
  TESTED: ['PENDING_APPROVAL', 'DRAFT', 'DEPRECATED'],
  PENDING_APPROVAL: ['APPROVED', 'DRAFT', 'DEPRECATED'],
  APPROVED: ['DEPLOYED', 'DEPRECATED'],
  DEPLOYED: ['ROLLED_BACK', 'DEPRECATED'],
  ROLLED_BACK: ['APPROVED', 'DEPLOYED', 'DEPRECATED'],
  DEPRECATED: [],
};

export function canTransitionRule(
  from: DetectionRuleStatus,
  to: DetectionRuleStatus,
): boolean {
  return (ALLOWED_RULE_TRANSITIONS[from] ?? []).includes(to);
}

export const DETECTION_CLASSIFICATION_VALUES = [
  'PUBLIC',
  'OFFICIAL',
  'CONFIDENTIAL',
  'RESTRICTED',
  'SECRET',
] as const;

export const detectionTestCaseSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().min(2).max(160),
  expectedMatch: z.boolean(),
  event: z.object({
    category: z.string().trim().max(40).optional(),
    sourceHost: z.string().trim().max(160).optional(),
    targetAsset: z.string().trim().max(255).optional(),
    actorLabel: z.string().trim().max(120).optional(),
    action: z.string().trim().max(120).optional(),
    outcome: z.string().trim().max(24).optional(),
    summary: z.string().trim().min(2).max(600),
  }),
});
export type DetectionTestCase = z.infer<typeof detectionTestCaseSchema>;

export const validateRuleRequestSchema = z.object({
  sigmaYaml: z.string().min(20).max(6000),
  engineType: z.enum(RULE_ENGINE_VALUES).default('SIGMA_OCSF_PIPELINE'),
});
export type ValidateRuleRequest = z.infer<typeof validateRuleRequestSchema>;

export const testRuleRequestSchema = z.object({
  ruleCode: z.string().trim().min(3).max(64),
  ruleVersion: z.string().trim().min(1).max(24),
  sigmaYaml: z.string().min(20).max(6000),
  testCases: z.array(detectionTestCaseSchema).min(2).max(20),
});
export type TestRuleRequest = z.infer<typeof testRuleRequestSchema>;

export const aiDraftRuleRequestSchema = z.object({
  threatDescription: z.string().trim().min(12).max(2500),
  targetLogSource: z.string().trim().min(2).max(80).default('linux_audit'),
  desiredSeverity: z.enum(SIEM_SEVERITY_VALUES).default('HIGH'),
  declaredClassification: z.enum(DETECTION_CLASSIFICATION_VALUES).default('OFFICIAL'),
});
export type AiDraftRuleRequest = z.infer<typeof aiDraftRuleRequestSchema>;

export const signReleaseRequestSchema = z.object({
  tenantId: z.string().trim().min(3).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  ruleId: z.string().trim().min(2).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  ruleCode: z.string().trim().min(3).max(64),
  ruleVersion: z.string().trim().min(1).max(24),
  ruleDigestSha256: z.string().regex(/^[0-9a-f]{64}$/),
  lastTestReportSha256: z.string().regex(/^[0-9a-f]{64}$/),
  lastTestPassed: z.boolean(),
  authorUid: z.string().trim().min(1).max(128),
  approverUid: z.string().trim().min(1).max(128),
});
export type SignReleaseRequest = z.infer<typeof signReleaseRequestSchema>;

export const DEFAULT_SAMPLE_SIGMA_YAML = `title: Suspicious Webroot PHP Webshell Creation
id: gs-custom-webshell-001
status: experimental
description: Detects creation or modification of executable PHP webshell files under protected government webroot directories.
author: GovShield Detection Engineering
level: critical
logsource:
  category: file_integrity
  product: linux
detection:
  selection:
    targetAsset|contains:
      - /var/www/
      - webroot
    summary|contains:
      - eval($_POST
      - webshell
      - cmd.php
  filter_authorized:
    actorLabel|contains:
      - ci-deploy-signed
  condition: selection and not filter_authorized
falsepositives:
  - Authorized signed deployment pipelines updating CMS templates
tags:
  - attack.persistence
  - attack.t1505.003
`;

export const DEFAULT_SAMPLE_TEST_CASES: DetectionTestCase[] = [
  {
    id: 'pos-1',
    label: 'Positive: Unauthorized cmd.php drop under /var/www/',
    expectedMatch: true,
    event: {
      category: 'FILE_INTEGRITY',
      sourceHost: 'web-ministry-01',
      targetAsset: '/var/www/html/uploads/cmd.php',
      actorLabel: 'www-data',
      action: 'file.create',
      outcome: 'SUCCESS',
      summary: 'Created cmd.php containing eval($_POST[x]) webshell payload in /var/www/html',
    },
  },
  {
    id: 'pos-2',
    label: 'Positive: Webshell modification in webroot',
    expectedMatch: true,
    event: {
      category: 'FILE_INTEGRITY',
      sourceHost: 'portal-edge-02',
      targetAsset: 'portal-webroot-prd',
      actorLabel: 'nginx',
      action: 'file.modify',
      outcome: 'SUCCESS',
      summary: 'FIM hash mismatch detected webshell drop inside protected webroot',
    },
  },
  {
    id: 'neg-1',
    label: 'Negative: Authorized signed CI deployment (must NOT alert)',
    expectedMatch: false,
    event: {
      category: 'FILE_INTEGRITY',
      sourceHost: 'web-ministry-01',
      targetAsset: '/var/www/html/index.php',
      actorLabel: 'ci-deploy-signed',
      action: 'file.modify',
      outcome: 'SUCCESS',
      summary: 'Signed deployment updated template near cmd.php reference during release',
    },
  },
  {
    id: 'neg-2',
    label: 'Negative: Routine log rotation outside webroot (must NOT alert)',
    expectedMatch: false,
    event: {
      category: 'FILE_INTEGRITY',
      sourceHost: 'web-ministry-01',
      targetAsset: '/var/log/nginx/access.log',
      actorLabel: 'logrotate',
      action: 'file.rotate',
      outcome: 'SUCCESS',
      summary: 'Compressed nightly nginx access log archive cleanly',
    },
  },
];

const safeTenantIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(128)
  .regex(/^[a-zA-Z0-9_\-]+$/);

export const createDetectionRuleRequestSchema = z.object({
  tenantId: safeTenantIdSchema,
  ruleCode: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[a-zA-Z0-9_\-]+$/),
  version: z.string().trim().min(1).max(24).default('1.0.0'),
  titleEn: z.string().trim().min(3).max(200),
  titleBn: z.string().trim().max(200).default(''),
  engineType: z.enum(RULE_ENGINE_VALUES).default('SIGMA_OCSF_PIPELINE'),
  severity: z.enum(SIEM_SEVERITY_VALUES).default('HIGH'),
  confidence: z.number().min(0).max(100).default(85),
  mitreTactic: z.string().trim().min(2).max(48).default('Execution'),
  mitreTechniques: z.array(z.string().trim().min(2).max(32)).max(8).default([]),
  sigmaYaml: z.string().min(20).max(6000),
  suppressionNotes: z.string().trim().max(300).default(''),
  aiAssisted: z.boolean().default(false),
  aiInvocationSha256: z.string().trim().max(64).default(''),
  provenance: z.enum(SIEM_PROVENANCE_VALUES).default('REAL'),
});
export type CreateDetectionRuleRequest = z.infer<typeof createDetectionRuleRequestSchema>;

export const validateRuleDraftRequestSchema = z.object({
  tenantId: safeTenantIdSchema,
  sigmaYaml: z.string().min(20).max(6000),
  suppressionNotes: z.string().trim().max(300).default(''),
});
export type ValidateRuleDraftRequest = z.infer<typeof validateRuleDraftRequestSchema>;

export const runRuleTestsAndPersistRequestSchema = z.object({
  tenantId: safeTenantIdSchema,
  testCases: z.array(detectionTestCaseSchema).min(2).max(20),
});
export type RunRuleTestsAndPersistRequest = z.infer<typeof runRuleTestsAndPersistRequestSchema>;

export const ruleTenantActionRequestSchema = z.object({
  tenantId: safeTenantIdSchema,
});
export type RuleTenantActionRequest = z.infer<typeof ruleTenantActionRequestSchema>;

export const rollbackRuleRequestSchema = z.object({
  tenantId: safeTenantIdSchema,
  nextStatus: z.enum(['ROLLED_BACK', 'DEPRECATED']).default('ROLLED_BACK'),
  reason: z.string().trim().min(4).max(400),
});
export type RollbackRuleRequest = z.infer<typeof rollbackRuleRequestSchema>;

export const bumpRuleVersionRequestSchema = z.object({
  tenantId: safeTenantIdSchema,
  nextVersion: z.string().trim().min(1).max(24),
  sigmaYaml: z.string().min(20).max(6000),
  suppressionNotes: z.string().trim().max(300).default(''),
  changeNotes: z.string().trim().min(4).max(400),
});
export type BumpRuleVersionRequest = z.infer<typeof bumpRuleVersionRequestSchema>;

export { SIEM_PROVENANCE_VALUES, SIEM_SEVERITY_VALUES };

