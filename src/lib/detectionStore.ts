import { authFetch } from './firebase';
import {
  DetectionEngineType,
  DetectionRuleStatus,
  DetectionTestCase,
} from '../shared/detectionSchema';
import { SiemProvenance, SiemSeverity } from '../shared/siemSchema';

export interface DetectionRuleVersionSnapshot {
  version: string;
  sigmaYaml: string;
  ruleDigestSha256: string;
  suppressionNotes: string;
  changeNotes: string;
  authorUid: string;
  createdAtMs: number;
}

export interface DetectionRuleRecord {
  id: string;
  tenantId: string;
  ruleCode: string;
  version: string;
  titleEn: string;
  titleBn: string;
  engineType: DetectionEngineType;
  severity: SiemSeverity;
  confidence: number;
  mitreTactic: string;
  mitreTechniques: string[];
  sigmaYaml: string;
  ruleDigestSha256: string;
  suppressionNotes: string;
  status: DetectionRuleStatus;
  aiAssisted: boolean;
  aiInvocationSha256: string;
  lastTestPassed: boolean;
  lastTestReportSha256: string;
  releaseSignatureSha256: string;
  releaseWormUri?: string;
  rollbackReason: string;
  provenance: SiemProvenance;
  createdBy: string;
  approvedBy: string;
  deployedBy: string;
  versions?: DetectionRuleVersionSnapshot[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RuleTestRunRecord {
  id: string;
  tenantId: string;
  ruleId: string;
  ruleVersion: string;
  ruleDigestSha256: string;
  totalCases: number;
  positiveExpected: number;
  positiveMatched: number;
  negativeExpected: number;
  falsePositives: number;
  passed: boolean;
  testReportSha256: string;
  summary: string;
  executedBy: string;
  createdAtMs: number;
}

export interface SigmaValidationApiResponse {
  provenance: 'REAL';
  correlationId: string;
  valid: boolean;
  engineType: DetectionEngineType;
  ruleDigestSha256: string;
  ebpfSeparated: boolean;
  redosSafe: boolean;
  errors: string[];
  warnings: string[];
  parsed: {
    title: string;
    id: string;
    status: string;
    level: SiemSeverity;
    logsourceCategory: string;
    logsourceProduct: string;
    condition: string;
    mitreTechniques: string[];
  };
}

export interface DetectionTestRunApiResponse {
  provenance: 'REAL';
  correlationId: string;
  ruleCode: string;
  ruleVersion: string;
  ruleDigestSha256: string;
  totalCases: number;
  positiveExpected: number;
  positiveMatched: number;
  negativeExpected: number;
  falsePositives: number;
  passed: boolean;
  testReportSha256: string;
  summary: string;
  outcomes: {
    id: string;
    label: string;
    expectedMatch: boolean;
    actualMatch: boolean;
    passed: boolean;
    matchedTokens: string[];
    excludedByFilter: boolean;
  }[];
}

export interface AiSigmaDraftApiResponse {
  provenance: 'REAL';
  correlationId: string;
  titleEn: string;
  titleBn: string;
  ruleCode: string;
  severity: SiemSeverity;
  mitreTactic: string;
  mitreTechniques: string[];
  sigmaYaml: string;
  suppressionNotes: string;
  verifiedFacts: string[];
  aiHypotheses: string[];
  unknowns: string[];
  suggestedTestCases: DetectionTestCase[];
  validation: SigmaValidationApiResponse;
  aiGovernance: {
    classificationTier: string;
    redactedEntitiesCount: number;
    inputSha256: string;
    outputSha256: string;
    modelId: string;
    promptVersion: string;
    requiresValidationAndDualApproval: true;
  };
}

async function parseApiError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as {
      detail?: string;
      error?: string;
      title?: string;
      fieldErrors?: Record<string, string>;
    };
    const fieldMsg = body.fieldErrors ? Object.values(body.fieldErrors).join('; ') : '';
    return body.detail || body.error || fieldMsg || body.title || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

// ============================================================================
// SERVER API CALLS (VALIDATED, WORM-AUDITED & POSTGRES RLS READY)
// ============================================================================

export async function validateSigmaRuleLive(
  sigmaYaml: string,
  engineType: DetectionEngineType,
): Promise<SigmaValidationApiResponse> {
  const res = await authFetch('/api/v1/detections/validate', {
    method: 'POST',
    body: JSON.stringify({ sigmaYaml, engineType }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as SigmaValidationApiResponse;
}

export async function generateAiSigmaDraftLive(input: {
  threatDescription: string;
  targetLogSource: string;
  desiredSeverity: SiemSeverity;
  declaredClassification: 'PUBLIC' | 'OFFICIAL' | 'CONFIDENTIAL' | 'RESTRICTED' | 'SECRET';
}): Promise<AiSigmaDraftApiResponse> {
  const res = await authFetch('/api/v1/detections/ai-draft', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as AiSigmaDraftApiResponse;
}

export async function listDetectionRules(tenantId: string): Promise<DetectionRuleRecord[]> {
  if (!tenantId) return [];
  const res = await authFetch(
    `/api/v1/detections/rules?tenantId=${encodeURIComponent(tenantId)}`,
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { rules?: DetectionRuleRecord[] };
  return Array.isArray(data.rules) ? data.rules : [];
}

export async function listRuleTestRuns(
  tenantId: string,
  ruleId?: string,
): Promise<RuleTestRunRecord[]> {
  if (!tenantId) return [];
  const params = new URLSearchParams({ tenantId });
  if (ruleId) params.set('ruleId', ruleId);
  const res = await authFetch(`/api/v1/detections/test-runs?${params.toString()}`);
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { testRuns?: RuleTestRunRecord[] };
  return Array.isArray(data.testRuns) ? data.testRuns : [];
}

export async function createDraftDetectionRule(input: {
  tenantId: string;
  ruleCode: string;
  version: string;
  titleEn: string;
  titleBn: string;
  engineType: DetectionEngineType;
  severity: SiemSeverity;
  confidence: number;
  mitreTactic: string;
  mitreTechniques: string[];
  sigmaYaml: string;
  suppressionNotes: string;
  aiAssisted: boolean;
  aiInvocationSha256?: string;
  provenance: SiemProvenance;
  actorRole?: string;
}): Promise<{ ruleId: string; rule: DetectionRuleRecord; validation: SigmaValidationApiResponse }> {
  const res = await authFetch('/api/v1/detections/rules', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      ruleCode: input.ruleCode,
      version: input.version,
      titleEn: input.titleEn,
      titleBn: input.titleBn,
      engineType: input.engineType,
      severity: input.severity,
      confidence: input.confidence,
      mitreTactic: input.mitreTactic,
      mitreTechniques: input.mitreTechniques,
      sigmaYaml: input.sigmaYaml,
      suppressionNotes: input.suppressionNotes,
      aiAssisted: input.aiAssisted,
      aiInvocationSha256: input.aiInvocationSha256 ?? '',
      provenance: input.provenance,
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as {
    correlationId: string;
    rule: DetectionRuleRecord;
    validation: Omit<SigmaValidationApiResponse, 'provenance' | 'correlationId'>;
  };
  return {
    ruleId: data.rule.id,
    rule: data.rule,
    validation: {
      provenance: 'REAL',
      correlationId: data.correlationId,
      ...data.validation,
    },
  };
}

export async function validateAndPromoteDraft(input: {
  tenantId: string;
  rule: DetectionRuleRecord;
  sigmaYaml: string;
  suppressionNotes: string;
  actorRole?: string;
}): Promise<SigmaValidationApiResponse> {
  const res = await authFetch(
    `/api/v1/detections/rules/${encodeURIComponent(input.rule.id)}/validate`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        sigmaYaml: input.sigmaYaml,
        suppressionNotes: input.suppressionNotes,
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as {
    correlationId: string;
    validation: Omit<SigmaValidationApiResponse, 'provenance' | 'correlationId'>;
  };
  return {
    provenance: 'REAL',
    correlationId: data.correlationId,
    ...data.validation,
  };
}

export async function executeAndPersistRuleTestRun(input: {
  tenantId: string;
  rule: DetectionRuleRecord;
  testCases: DetectionTestCase[];
  actorRole?: string;
}): Promise<DetectionTestRunApiResponse> {
  const res = await authFetch(
    `/api/v1/detections/rules/${encodeURIComponent(input.rule.id)}/test-run`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        testCases: input.testCases,
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as {
    correlationId: string;
    report: Omit<DetectionTestRunApiResponse, 'provenance' | 'correlationId'>;
  };
  return {
    provenance: 'REAL',
    correlationId: data.correlationId,
    ...data.report,
  };
}

export async function submitRuleForApproval(input: {
  tenantId: string;
  rule: DetectionRuleRecord;
  actorRole?: string;
}): Promise<DetectionRuleRecord> {
  const res = await authFetch(
    `/api/v1/detections/rules/${encodeURIComponent(input.rule.id)}/submit-approval`,
    {
      method: 'POST',
      body: JSON.stringify({ tenantId: input.tenantId }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { rule: DetectionRuleRecord };
  return data.rule;
}

export async function approveDetectionRule(input: {
  tenantId: string;
  rule: DetectionRuleRecord;
  actorRole?: string;
}): Promise<DetectionRuleRecord> {
  const res = await authFetch(
    `/api/v1/detections/rules/${encodeURIComponent(input.rule.id)}/approve`,
    {
      method: 'POST',
      body: JSON.stringify({ tenantId: input.tenantId }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { rule: DetectionRuleRecord };
  return data.rule;
}

export async function deploySignedDetectionRule(input: {
  tenantId: string;
  rule: DetectionRuleRecord;
  actorRole?: string;
}): Promise<string> {
  const res = await authFetch(
    `/api/v1/detections/rules/${encodeURIComponent(input.rule.id)}/deploy`,
    {
      method: 'POST',
      body: JSON.stringify({ tenantId: input.tenantId }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as {
    releaseSignatureSha256: string;
    wormUri: string;
    rule: DetectionRuleRecord;
  };
  return data.releaseSignatureSha256;
}

export async function rollbackOrDeprecateRule(input: {
  tenantId: string;
  rule: DetectionRuleRecord;
  nextStatus: 'ROLLED_BACK' | 'DEPRECATED';
  reason: string;
  actorRole?: string;
}): Promise<DetectionRuleRecord> {
  const res = await authFetch(
    `/api/v1/detections/rules/${encodeURIComponent(input.rule.id)}/rollback`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        nextStatus: input.nextStatus,
        reason: input.reason,
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { rule: DetectionRuleRecord };
  return data.rule;
}

export async function createDetectionRuleVersion(input: {
  tenantId: string;
  ruleId: string;
  nextVersion: string;
  sigmaYaml: string;
  suppressionNotes: string;
  changeNotes: string;
}): Promise<{ rule: DetectionRuleRecord; validation: SigmaValidationApiResponse }> {
  const res = await authFetch(
    `/api/v1/detections/rules/${encodeURIComponent(input.ruleId)}/versions`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        nextVersion: input.nextVersion,
        sigmaYaml: input.sigmaYaml,
        suppressionNotes: input.suppressionNotes,
        changeNotes: input.changeNotes,
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as {
    correlationId: string;
    rule: DetectionRuleRecord;
    validation: Omit<SigmaValidationApiResponse, 'provenance' | 'correlationId'>;
  };
  return {
    rule: data.rule,
    validation: {
      provenance: 'REAL',
      correlationId: data.correlationId,
      ...data.validation,
    },
  };
}
