import { authFetch } from './firebase';

export type AssuranceFramework = 'ISO27001_2022' | 'SOC2_TYPE_II' | 'VAPT';
export type AssuranceControlStatus =
  | 'NOT_ASSESSED'
  | 'IN_PROGRESS'
  | 'EVIDENCE_READY'
  | 'EXCEPTION_LOGGED'
  | 'NOT_APPLICABLE';
export type VaptSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type VaptFindingStatus =
  | 'OPEN'
  | 'IN_REMEDIATION'
  | 'READY_FOR_RETEST'
  | 'VERIFIED_CLOSED'
  | 'RISK_ACCEPTED';
export type ExportPackFormat = 'json' | 'csv' | 'pdf' | 'zip';

export interface AssuranceObservationWindowClient {
  id: string;
  tenantId: string;
  framework: AssuranceFramework;
  frameworkVersion: string;
  title: string;
  scopeDescription: string;
  periodStartIso: string;
  periodEndIso: string;
  status: 'PLANNED' | 'COLLECTING' | 'IN_EXTERNAL_REVIEW' | 'ARCHIVED';
  externalAssessorOrg?: string;
  externalAttestationRef?: string;
  createdByUid: string;
  createdAtIso: string;
}

export interface AssuranceControlClient {
  id: string;
  tenantId: string;
  framework: AssuranceFramework;
  controlCode: string;
  domainName: string;
  title: string;
  ownerUid: string;
  status: AssuranceControlStatus;
  applicabilityNotes: string;
  exceptionNotes: string;
  remediationDueIso?: string;
  lastCollectedIso?: string;
  updatedByUid: string;
  updatedAtIso: string;
}

export interface AssuranceEvidenceClient {
  id: string;
  tenantId: string;
  framework: AssuranceFramework;
  controlCode: string;
  windowId?: string;
  sourceSystem: string;
  originalFilename: string;
  mimeType: string;
  byteCount: number;
  wormUri: string;
  sha256Digest: string;
  provenanceDetail: string;
  collectedByUid: string;
  collectedAtIso: string;
  reviewStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewerUid?: string;
  reviewedAtIso?: string;
  reviewNotes?: string;
}

export interface AssuranceVaptFindingClient {
  id: string;
  tenantId: string;
  assessorReference: string;
  title: string;
  severity: VaptSeverity;
  affectedScope: string;
  status: VaptFindingStatus;
  slaDueIso?: string;
  remediationNotes: string;
  remediationEvidenceId?: string;
  retestVerifiedBy?: string;
  retestVerifiedAtIso?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ExternalAssessorGrantClient {
  id: string;
  tenantId: string;
  assessorUid: string;
  assessorEmail: string;
  assessorOrg: string;
  allowedFrameworks: AssuranceFramework[];
  readOnly: true;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  grantedByUid: string;
  reason: string;
  grantedAtIso: string;
  expiresAtIso: string;
  revokedByUid?: string;
  revokedAtIso?: string;
  revokeReason?: string;
}

export interface AssuranceExportManifestClient {
  exportId: string;
  tenantId: string;
  framework: AssuranceFramework;
  frameworkVersion: string;
  assessmentScope: string;
  observationPeriod: { startIso: string; endIso: string; windowId?: string };
  generatedAtIso: string;
  requestedByUid: string;
  formats: ExportPackFormat[];
  counts: { controls: number; evidenceItems: number; vaptFindings: number };
  manifestSha256: string;
  hmacSignature: string;
  wormUri: string;
}

export interface AssuranceOverviewResponse {
  provenance: 'REAL';
  framework: AssuranceFramework;
  frameworkVersion: string;
  certificationDisclaimer: string;
  readOnlyAssessorMode?: boolean;
  auditChain: { valid: boolean; totalEvents: number };
  summary: {
    totalControls: number;
    evidenceReadyControls: number;
    exceptionsLogged: number;
    totalEvidenceItems: number;
    approvedEvidenceItems: number;
    pendingReviewEvidence: number;
    openVaptFindings: number;
    activeAssessorGrants: number;
    totalExports: number;
  };
  windows: AssuranceObservationWindowClient[];
  controls: AssuranceControlClient[];
  evidence: AssuranceEvidenceClient[];
  vaptFindings: AssuranceVaptFindingClient[];
  assessorGrants: ExternalAssessorGrantClient[];
  exports: AssuranceExportManifestClient[];
}

async function parseError(res: Response): Promise<string> {
  const body = (await res.json().catch(() => ({}))) as { detail?: string; title?: string };
  return body.detail || body.title || `HTTP ${res.status}`;
}

export async function fetchAssuranceOverview(
  tenantId: string,
  framework: AssuranceFramework,
): Promise<AssuranceOverviewResponse> {
  const qs = new URLSearchParams({ tenantId, framework }).toString();
  const res = await authFetch(`/api/v1/assurance/overview?${qs}`);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as AssuranceOverviewResponse;
}

export async function createObservationWindowApi(input: {
  tenantId: string;
  framework: AssuranceFramework;
  title: string;
  scopeDescription: string;
  periodStartIso: string;
  periodEndIso: string;
  externalAssessorOrg?: string;
}): Promise<AssuranceObservationWindowClient> {
  const res = await authFetch('/api/v1/assurance/windows', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { window: AssuranceObservationWindowClient }).window;
}

export async function collectLiveAssuranceEvidenceApi(input: {
  tenantId: string;
  framework: AssuranceFramework;
  windowId?: string;
}): Promise<{ collected: AssuranceEvidenceClient[]; summary: string }> {
  const res = await authFetch('/api/v1/assurance/evidence/collect', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as { collected: AssuranceEvidenceClient[]; summary: string };
}

export async function uploadAssuranceEvidenceApi(input: {
  tenantId: string;
  framework: AssuranceFramework;
  controlCode: string;
  originalFilename: string;
  mimeType: string;
  contentBase64: string;
  provenanceDetail: string;
  sourceSystem?: 'MANUAL_UPLOAD' | 'VAPT_REPORT_UPLOAD';
}): Promise<AssuranceEvidenceClient> {
  const res = await authFetch('/api/v1/assurance/evidence/upload', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { evidence: AssuranceEvidenceClient }).evidence;
}

export async function reviewAssuranceEvidenceApi(input: {
  tenantId: string;
  evidenceId: string;
  decision: 'APPROVED' | 'REJECTED';
  reviewNotes: string;
}): Promise<AssuranceEvidenceClient> {
  const res = await authFetch(`/api/v1/assurance/evidence/${encodeURIComponent(input.evidenceId)}/review`, {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      decision: input.decision,
      reviewNotes: input.reviewNotes,
    }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { evidence: AssuranceEvidenceClient }).evidence;
}

export async function createVaptFindingApi(input: {
  tenantId: string;
  assessorReference: string;
  title: string;
  severity: VaptSeverity;
  affectedScope: string;
  slaDueIso?: string;
  remediationNotes?: string;
}): Promise<AssuranceVaptFindingClient> {
  const res = await authFetch('/api/v1/assurance/vapt-findings', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { finding: AssuranceVaptFindingClient }).finding;
}

export async function updateVaptFindingApi(input: {
  tenantId: string;
  findingId: string;
  status?: VaptFindingStatus;
  remediationNotes?: string;
  remediationEvidenceId?: string;
}): Promise<AssuranceVaptFindingClient> {
  const res = await authFetch(`/api/v1/assurance/vapt-findings/${encodeURIComponent(input.findingId)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      tenantId: input.tenantId,
      status: input.status,
      remediationNotes: input.remediationNotes,
      remediationEvidenceId: input.remediationEvidenceId,
    }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { finding: AssuranceVaptFindingClient }).finding;
}

export async function createAssessorGrantApi(input: {
  tenantId: string;
  assessorUid: string;
  assessorEmail: string;
  assessorOrg: string;
  allowedFrameworks: AssuranceFramework[];
  ttlHours: number;
  reason: string;
  mfaAssertion?: string;
}): Promise<ExternalAssessorGrantClient> {
  const res = await authFetch('/api/v1/assurance/assessor-grants', {
    method: 'POST',
    headers: input.mfaAssertion ? { 'X-GovShield-MFA-Assertion': input.mfaAssertion } : undefined,
    body: JSON.stringify({
      tenantId: input.tenantId,
      assessorUid: input.assessorUid,
      assessorEmail: input.assessorEmail,
      assessorOrg: input.assessorOrg,
      allowedFrameworks: input.allowedFrameworks,
      ttlHours: input.ttlHours,
      reason: input.reason,
    }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { grant: ExternalAssessorGrantClient }).grant;
}

export async function revokeAssessorGrantApi(input: {
  tenantId: string;
  grantId: string;
  reason: string;
  mfaAssertion?: string;
}): Promise<ExternalAssessorGrantClient> {
  const res = await authFetch(`/api/v1/assurance/assessor-grants/${encodeURIComponent(input.grantId)}/revoke`, {
    method: 'POST',
    headers: input.mfaAssertion ? { 'X-GovShield-MFA-Assertion': input.mfaAssertion } : undefined,
    body: JSON.stringify({ tenantId: input.tenantId, reason: input.reason }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { grant: ExternalAssessorGrantClient }).grant;
}

export async function generateAssuranceExportApi(input: {
  tenantId: string;
  framework: AssuranceFramework;
  windowId?: string;
  formats: ExportPackFormat[];
  includeOriginalFiles?: boolean;
}): Promise<{
  manifest: AssuranceExportManifestClient;
  blob: Blob;
  filename: string;
}> {
  const res = await authFetch('/api/v1/assurance/exports', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseError(res));
  const json = (await res.json()) as {
    manifest: AssuranceExportManifestClient;
    filename: string;
    mimeType: string;
    contentBase64: string;
  };
  const binary = atob(json.contentBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {
    manifest: json.manifest,
    filename: json.filename,
    blob: new Blob([bytes], { type: json.mimeType }),
  };
}

export async function downloadOriginalEvidenceApi(tenantId: string, evidenceId: string): Promise<void> {
  const res = await authFetch(
    `/api/v1/assurance/evidence/${encodeURIComponent(evidenceId)}/download?tenantId=${encodeURIComponent(tenantId)}`,
  );
  if (!res.ok) throw new Error(await parseError(res));
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || `evidence-${evidenceId}.bin`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
