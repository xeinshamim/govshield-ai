import { z } from 'zod';
import { SIEM_SEVERITY_VALUES, type SiemSeverity } from './siemSchema.ts';
import { ASSET_CRITICALITY_VALUES, type VulnAssetCriticality } from './threatVulnSchema.ts';

// ============================================================================
// 1. SECURITY CASE MANAGEMENT SCHEMAS
// ============================================================================

export const CASE_STATUS_VALUES = [
  'OPEN',
  'INVESTIGATING',
  'CONTAINED',
  'REMEDIATED',
  'CLOSED',
] as const;
export type CaseStatus = (typeof CASE_STATUS_VALUES)[number];

export const CASE_PRIORITY_VALUES = ['P1_CRITICAL', 'P2_HIGH', 'P3_MEDIUM', 'P4_LOW'] as const;
export type CasePriority = (typeof CASE_PRIORITY_VALUES)[number];

export const CASE_CATEGORY_VALUES = [
  'RANSOMWARE_OUTBREAK',
  'C2_BEACONING',
  'DATA_EXFILTRATION',
  'CREDENTIAL_COMPROMISE',
  'WEB_APPLICATION_ATTACK',
  'OT_SCADA_ANOMALY',
  'INSIDER_THREAT',
  'PHISHING_CAMPAIGN',
] as const;
export type CaseCategory = (typeof CASE_CATEGORY_VALUES)[number];

export const ALLOWED_CASE_TRANSITIONS: Record<CaseStatus, readonly CaseStatus[]> = {
  OPEN: ['INVESTIGATING', 'CLOSED'],
  INVESTIGATING: ['CONTAINED', 'REMEDIATED', 'CLOSED'],
  CONTAINED: ['REMEDIATED', 'INVESTIGATING'],
  REMEDIATED: ['CLOSED', 'INVESTIGATING'],
  CLOSED: ['OPEN'],
};

export function canTransitionCase(from: CaseStatus, to: CaseStatus): boolean {
  if (from === to) return true;
  return ALLOWED_CASE_TRANSITIONS[from]?.includes(to) ?? false;
}

const safeIdSchema = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/);
const sha256Regex = /^[0-9a-f]{64}$/i;

export const createCaseRequestSchema = z.object({
  tenantId: safeIdSchema,
  titleEn: z.string().trim().min(5).max(180),
  titleBn: z.string().trim().max(180).default(''),
  category: z.enum(CASE_CATEGORY_VALUES),
  severity: z.enum(SIEM_SEVERITY_VALUES),
  priority: z.enum(CASE_PRIORITY_VALUES),
  summary: z.string().trim().min(10).max(1000),
  linkedAlertIds: z.array(safeIdSchema).max(50).default([]),
  linkedEvidenceIds: z.array(safeIdSchema).max(50).default([]),
  linkedAssetIdentifiers: z.array(z.string().trim().max(255)).max(50).default([]),
  mitreTechniques: z.array(z.string().trim().max(32)).max(16).default([]),
});
export type CreateCaseRequest = z.infer<typeof createCaseRequestSchema>;

export const transitionCaseRequestSchema = z.object({
  tenantId: safeIdSchema,
  caseId: safeIdSchema,
  targetStatus: z.enum(CASE_STATUS_VALUES),
  investigatorNotes: z.string().trim().min(5).max(1000),
  assignedInvestigatorUid: z.string().trim().max(128).optional(),
});
export type TransitionCaseRequest = z.infer<typeof transitionCaseRequestSchema>;

export const sealCaseDossierRequestSchema = z.object({
  tenantId: safeIdSchema,
  caseId: safeIdSchema,
  findingsSummary: z.string().trim().min(15).max(2000),
  legalHoldEnforced: z.boolean().default(true),
});
export type SealCaseDossierRequest = z.infer<typeof sealCaseDossierRequestSchema>;

// ============================================================================
// 2. ATTACK SURFACE MANAGEMENT (ASM) & DISCOVERY SCHEMAS
// ============================================================================

export const EXPOSURE_TYPE_VALUES = [
  'OPEN_CRITICAL_PORT',
  'EXPIRED_OR_WEAK_TLS',
  'UNPROTECTED_ADMIN_PANEL',
  'LEAKED_CREDENTIAL_ENDPOINT',
  'LEGACY_SERVICE_BANNER',
  'UNVERIFIED_SUBDOMAIN',
] as const;
export type ExposureType = (typeof EXPOSURE_TYPE_VALUES)[number];

export const ASM_RISK_TIERS = ['EMERGENCY', 'HIGH', 'ELEVATED', 'LOW'] as const;
export type AsmRiskTier = (typeof ASM_RISK_TIERS)[number];

export const scanSurfaceRequestSchema = z.object({
  tenantId: safeIdSchema,
  targetDomainOrIp: z.string().trim().min(3).max(255),
  assetCriticality: z.enum(ASSET_CRITICALITY_VALUES),
  openPorts: z.array(z.number().int().min(1).max(65535)).max(30),
  tlsCipherSuite: z.string().trim().max(120).default('TLS_AES_256_GCM_SHA384'),
  tlsValidUntilMs: z.number().int().positive(),
  serviceBanners: z.record(z.string(), z.string().max(200)).default({}),
  authorizationGrantId: z.string().trim().max(128).default(''),
});
export type ScanSurfaceRequest = z.infer<typeof scanSurfaceRequestSchema>;

// ============================================================================
// 3. AI MODEL GOVERNANCE & PROMPT DEFENSE SCHEMAS
// ============================================================================

export const AI_DECISION_TYPES = [
  'THREAT_TRIAGE_ASSIST',
  'FORENSIC_SUMMARY',
  'SIGMA_RULE_DRAFT',
  'VULN_EXPLOIT_ASSESS',
] as const;
export type AiDecisionType = (typeof AI_DECISION_TYPES)[number];

export const auditAiInferenceRequestSchema = z.object({
  tenantId: safeIdSchema,
  decisionType: z.enum(AI_DECISION_TYPES),
  promptContext: z.string().trim().min(5).max(10_000),
  modelGeneratedOutput: z.string().trim().min(5).max(10_000),
  groundedTelemetryIds: z.array(safeIdSchema).min(1).max(25),
  claimedMitreTechniques: z.array(z.string().trim().max(32)).max(10).default([]),
  humanApproverUid: z.string().trim().max(128).default(''),
});
export type AuditAiInferenceRequest = z.infer<typeof auditAiInferenceRequestSchema>;
