import { authFetch } from './firebase';
import { parseApiError } from './foundationStore';
import type {
  PipelinePresetDescriptor,
  PipelinePresetKey,
  PySigmaRuntimeProbe,
  SemanticGapEntry,
  SiemTargetDescriptor,
  SiemTargetKey,
  SigmaTranspiledArtifact,
  TranspilationAuditEvent,
} from '../server/transpilationService';

export type {
  PipelinePresetDescriptor,
  PipelinePresetKey,
  PySigmaRuntimeProbe,
  SemanticGapEntry,
  SiemTargetDescriptor,
  SiemTargetKey,
  SigmaTranspiledArtifact,
  TranspilationAuditEvent,
};

export interface TranspilerTargetsResponse {
  provenance: 'REAL';
  correlationId: string;
  targets: SiemTargetDescriptor[];
  pipelines: PipelinePresetDescriptor[];
  runtimeProbe: PySigmaRuntimeProbe;
}

export interface TranspilerArtifactsResponse {
  provenance: 'REAL';
  correlationId: string;
  tenantId: string;
  artifacts: SigmaTranspiledArtifact[];
  auditEvents: TranspilationAuditEvent[];
  auditChain: { valid: boolean; totalEvents: number; brokenAtId?: string };
}

export interface SocSiemCoverageResponse {
  provenance: 'REAL';
  correlationId: string;
  tenantId: string;
  totalRules: number;
  totalArtifacts: number;
  deployedArtifactsCount: number;
  driftedArtifactsCount: number;
  artifactsWithSemanticGapsCount: number;
  targetCoverageSummary: Array<{
    targetKey: SiemTargetKey;
    siemVendor: string;
    queryLanguage: string;
    priorityTier: 'P1' | 'P2';
    totalArtifacts: number;
    deployedCount: number;
    driftedCount: number;
  }>;
  coverageRows: Array<{
    ruleId: string;
    ruleCode: string;
    version: string;
    titleEn: string;
    severity: string;
    ruleStatus: string;
    ruleDigestSha256: string;
    targets: Partial<
      Record<
        SiemTargetKey,
        {
          artifactId: string;
          approvalStatus: string;
          deploymentStatus: string;
          versionDriftDetected: boolean;
          semanticGapCount: number;
          parentRuleVersion: string;
        }
      >
    >;
  }>;
}

export async function fetchTranspilerTargets(): Promise<TranspilerTargetsResponse> {
  const res = await authFetch('/api/v1/transpiler/targets');
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as TranspilerTargetsResponse;
}

export async function fetchTranspilerArtifacts(
  tenantId: string,
  ruleId?: string,
): Promise<TranspilerArtifactsResponse> {
  const params = new URLSearchParams({ tenantId });
  if (ruleId) params.set('ruleId', ruleId);
  const res = await authFetch(`/api/v1/transpiler/artifacts?${params.toString()}`);
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as TranspilerArtifactsResponse;
}

export async function executeMultiSiemTranspile(input: {
  tenantId: string;
  ruleId: string;
  targets: SiemTargetKey[];
  pipelineKey?: PipelinePresetKey;
  fieldMappingOverrides?: Record<string, string>;
}): Promise<{
  artifacts: SigmaTranspiledArtifact[];
  failedTargets: Array<{
    targetKey: SiemTargetKey;
    errorCode: string;
    message: string;
    semanticGaps: SemanticGapEntry[];
  }>;
}> {
  const res = await authFetch('/api/v1/transpiler/transpile', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as {
    artifacts: SigmaTranspiledArtifact[];
    failedTargets: Array<{
      targetKey: SiemTargetKey;
      errorCode: string;
      message: string;
      semanticGaps: SemanticGapEntry[];
    }>;
  };
}

export async function submitTranspiledArtifact(
  tenantId: string,
  artifactId: string,
): Promise<SigmaTranspiledArtifact> {
  const res = await authFetch(`/api/v1/transpiler/artifacts/${encodeURIComponent(artifactId)}/submit`, {
    method: 'POST',
    body: JSON.stringify({ tenantId }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { artifact: SigmaTranspiledArtifact };
  return data.artifact;
}

export async function reviewTranspiledArtifact(input: {
  tenantId: string;
  artifactId: string;
  decision: 'APPROVED' | 'REJECTED';
  reviewNotes: string;
}): Promise<SigmaTranspiledArtifact> {
  const res = await authFetch(
    `/api/v1/transpiler/artifacts/${encodeURIComponent(input.artifactId)}/review`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        decision: input.decision,
        reviewNotes: input.reviewNotes,
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { artifact: SigmaTranspiledArtifact };
  return data.artifact;
}

export async function deployTranspiledArtifact(
  tenantId: string,
  artifactId: string,
  mfaAssertion?: string,
): Promise<SigmaTranspiledArtifact> {
  const headers: Record<string, string> = {};
  if (mfaAssertion) {
    headers['X-GovShield-MFA-Assertion'] = mfaAssertion;
  }
  const res = await authFetch(`/api/v1/transpiler/artifacts/${encodeURIComponent(artifactId)}/deploy`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ tenantId }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { artifact: SigmaTranspiledArtifact };
  return data.artifact;
}

export async function fetchSocSiemCoverage(tenantId: string): Promise<SocSiemCoverageResponse> {
  const params = new URLSearchParams({ tenantId });
  const res = await authFetch(`/api/v1/transpiler/soc-coverage?${params.toString()}`);
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as SocSiemCoverageResponse;
}
