import { authFetch } from './firebase';
import {
  CustodyActionType,
  EvidenceArtifactType,
  ForensicCaseStatus,
  ForensicClassificationTier,
  ForensicTimelineSourceType,
  HumanSignOffStatus,
} from '../shared/forensicSchema';
import { SiemProvenance, SiemSeverity } from '../shared/siemSchema';

export interface ForensicCaseRecord {
  id: string;
  tenantId: string;
  caseCode: string;
  titleEn: string;
  titleBn: string;
  classificationTier: ForensicClassificationTier;
  severity: SiemSeverity;
  status: ForensicCaseStatus;
  linkedIncidentId: string;
  leadInvestigatorUid: string;
  summary: string;
  evidenceCount: number;
  custodyEventCount: number;
  latestSynthesisSha256: string;
  humanSignOffStatus: HumanSignOffStatus;
  signedOffBy: string;
  signOffNotes: string;
  exportPackageSha256: string;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EvidenceManifestRecord {
  id: string;
  tenantId: string;
  caseId: string;
  evidenceCode: string;
  label: string;
  artifactType: EvidenceArtifactType;
  storageRef: string;
  wormObjectKey?: string;
  sizeBytes: number;
  contentSha256: string;
  manifestSha256: string;
  acquisitionMethod: string;
  sourceHost: string;
  excerpt: string;
  classificationTier: ForensicClassificationTier;
  provenance: SiemProvenance;
  collectedBy: string;
  createdAtMs: number;
}

export interface CustodyEventRecord {
  id: string;
  tenantId: string;
  caseId: string;
  evidenceId: string;
  sequence: number;
  action: CustodyActionType;
  actorUid: string;
  actorRole: string;
  fromCustodian: string;
  toCustodian: string;
  locationRef: string;
  notes: string;
  prevCustodyHash: string;
  custodyHash: string;
  createdAtMs: number;
}

export interface ForensicSynthesisRecord {
  id: string;
  tenantId: string;
  caseId: string;
  classificationTier: ForensicClassificationTier;
  citedEvidenceIds: string[];
  verifiedFacts: string[];
  aiHypotheses: string[];
  unknownsAndGaps: string[];
  recommendedNextSteps: string[];
  mitreTechniques: string[];
  executiveSummaryEn: string;
  executiveSummaryBn: string;
  modelId: string;
  promptVersion: string;
  redactedCount: number;
  inputSha256: string;
  outputSha256: string;
  hallucinatedCitationsStripped: number;
  reviewStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewedBy: string;
  reviewNotes: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ForensicTimelineEntryRecord {
  id: string;
  tenantId: string;
  caseId: string;
  occurredAtIso: string;
  occurredAtMs: number;
  sourceType: ForensicTimelineSourceType;
  summary: string;
  evidenceSha256: string;
  linkedEvidenceId: string;
  artifactRef: string;
  recordedByUid: string;
  createdAtMs: number;
}

export interface ForensicExportDossierRecord {
  dossierId: string;
  tenantId: string;
  caseId: string;
  caseCode: string;
  wormObjectKey: string;
  wormObjectUri: string;
  dossierSha256: string;
  custodyRootSha256: string;
  approvedByUid: string;
  exportedByUid: string;
  correlationId: string;
  createdAtIso: string;
}

export interface WormVerificationSummary {
  verified: boolean;
  uri: string;
  sha256: string;
  byteCount: number;
  detail: string;
}

export interface VerifyCustodyApiResponse {
  provenance: 'REAL';
  correlationId: string;
  tenantId: string;
  caseId: string;
  status: 'VERIFIED' | 'TAMPER_DETECTED';
  checkedCount: number;
  brokenSequences: { sequence: number; reason: string }[];
  headHash: string;
  custodyRootSha256: string;
  verifiedAt: string;
}

export interface ForensicExportApiResponse {
  provenance: 'REAL';
  packageVersion: string;
  exportedAt: string;
  exportedByUid: string;
  correlationId: string;
  packageDigestSha256: string;
  dossier: Record<string, unknown>;
  dossierRecord?: ForensicExportDossierRecord;
  wormVerification?: WormVerificationSummary;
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
// READ QUERIES (AUTHORITATIVE SERVER APIs · TENANT-SCOPED)
// ============================================================================

export async function listForensicCases(tenantId: string): Promise<ForensicCaseRecord[]> {
  if (!tenantId) return [];
  const res = await authFetch(
    `/api/v1/forensics/cases?tenantId=${encodeURIComponent(tenantId)}`,
    { method: 'GET' },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { cases: ForensicCaseRecord[] };
  return data.cases ?? [];
}

export async function listEvidenceManifests(
  tenantId: string,
  caseId: string,
): Promise<EvidenceManifestRecord[]> {
  if (!tenantId || !caseId) return [];
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(caseId)}/evidence?tenantId=${encodeURIComponent(tenantId)}`,
    { method: 'GET' },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { manifests: EvidenceManifestRecord[] };
  return data.manifests ?? [];
}

export async function listCustodyEvents(
  tenantId: string,
  caseId: string,
): Promise<CustodyEventRecord[]> {
  if (!tenantId || !caseId) return [];
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(caseId)}/custody?tenantId=${encodeURIComponent(tenantId)}`,
    { method: 'GET' },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { events: CustodyEventRecord[] };
  return data.events ?? [];
}

export async function listForensicSyntheses(
  tenantId: string,
  caseId: string,
): Promise<ForensicSynthesisRecord[]> {
  if (!tenantId || !caseId) return [];
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(caseId)}/syntheses?tenantId=${encodeURIComponent(tenantId)}`,
    { method: 'GET' },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { syntheses: ForensicSynthesisRecord[] };
  return data.syntheses ?? [];
}

export async function listCaseTimeline(
  tenantId: string,
  caseId: string,
): Promise<ForensicTimelineEntryRecord[]> {
  if (!tenantId || !caseId) return [];
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(caseId)}/timeline?tenantId=${encodeURIComponent(tenantId)}`,
    { method: 'GET' },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { entries: ForensicTimelineEntryRecord[] };
  return data.entries ?? [];
}

export async function listCaseDossiers(
  tenantId: string,
  caseId: string,
): Promise<ForensicExportDossierRecord[]> {
  if (!tenantId || !caseId) return [];
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(caseId)}/dossiers?tenantId=${encodeURIComponent(tenantId)}`,
    { method: 'GET' },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { dossiers: ForensicExportDossierRecord[] };
  return data.dossiers ?? [];
}

// ============================================================================
// SERVER-AUTHORITATIVE MUTATIONS + WORM ARCHIVAL + CRYPTO VERIFICATION
// ============================================================================

export async function createForensicCase(input: {
  tenantId: string;
  caseCode: string;
  titleEn: string;
  titleBn: string;
  classificationTier: ForensicClassificationTier;
  severity: SiemSeverity;
  linkedIncidentId: string;
  summary: string;
  actorRole: string;
}): Promise<string> {
  const res = await authFetch('/api/v1/forensics/cases', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      caseCode: input.caseCode.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64),
      titleEn: input.titleEn.trim().slice(0, 200),
      titleBn: input.titleBn.trim().slice(0, 200),
      classificationTier: input.classificationTier,
      severity: input.severity,
      linkedIncidentId: input.linkedIncidentId.trim().slice(0, 128),
      summary: input.summary.trim().slice(0, 1500),
      provenance: 'REAL',
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { forensicCase: ForensicCaseRecord };
  return data.forensicCase.id;
}

export async function registerEvidenceManifest(input: {
  tenantId: string;
  forensicCase: ForensicCaseRecord;
  existingCustodyEvents: CustodyEventRecord[];
  evidenceCode: string;
  label: string;
  artifactType: EvidenceArtifactType;
  storageRef: string;
  sizeBytes: number;
  acquisitionMethod: string;
  sourceHost: string;
  excerpt: string;
  providedContentSha256?: string;
  classificationTier: ForensicClassificationTier;
  actorRole: string;
  custodianLabel: string;
}): Promise<{ evidenceId: string; manifestSha256: string; custodyHash: string; wormUri?: string }> {
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(input.forensicCase.id)}/evidence`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        evidenceCode: input.evidenceCode.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64),
        label: input.label.trim().slice(0, 160),
        artifactType: input.artifactType,
        storageRef: input.storageRef.trim() ? input.storageRef.trim().slice(0, 300) : undefined,
        sizeBytes: Math.max(1, Math.round(input.sizeBytes)),
        acquisitionMethod: input.acquisitionMethod.trim().slice(0, 160),
        sourceHost: input.sourceHost.trim().slice(0, 160),
        excerpt: input.excerpt.trim().slice(0, 1500),
        providedContentSha256: input.providedContentSha256?.trim() || undefined,
        classificationTier: input.classificationTier,
        custodianLabel: input.custodianLabel.trim().slice(0, 120) || undefined,
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as {
    manifest: EvidenceManifestRecord;
    initialCustody: CustodyEventRecord;
    wormVerification?: WormVerificationSummary;
  };
  return {
    evidenceId: data.manifest.id,
    manifestSha256: data.manifest.manifestSha256,
    custodyHash: data.initialCustody.custodyHash,
    wormUri: data.wormVerification?.uri,
  };
}

export async function appendCustodyEvent(input: {
  tenantId: string;
  forensicCase: ForensicCaseRecord;
  existingCustodyEvents: CustodyEventRecord[];
  evidenceId: string;
  action: CustodyActionType;
  fromCustodian: string;
  toCustodian: string;
  locationRef: string;
  notes: string;
  actorRole: string;
}): Promise<string> {
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(input.forensicCase.id)}/custody`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        evidenceId: input.evidenceId,
        action: input.action,
        fromCustodian: input.fromCustodian.trim().slice(0, 120),
        toCustodian: input.toCustodian.trim().slice(0, 120),
        locationRef: input.locationRef.trim().slice(0, 160),
        notes: input.notes.trim().slice(0, 400),
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { custodyEvent: CustodyEventRecord };
  return data.custodyEvent.custodyHash;
}

export async function verifyCaseCustodyLive(
  tenantId: string,
  caseId: string,
  _events?: CustodyEventRecord[],
): Promise<VerifyCustodyApiResponse> {
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(caseId)}/verify-custody`,
    {
      method: 'POST',
      body: JSON.stringify({ tenantId }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as VerifyCustodyApiResponse;
}

export async function addTimelineAnnotation(input: {
  tenantId: string;
  caseId: string;
  occurredAtIso: string;
  sourceType?: ForensicTimelineSourceType;
  summary: string;
  linkedEvidenceId?: string;
  artifactRef?: string;
}): Promise<ForensicTimelineEntryRecord> {
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(input.caseId)}/timeline`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        occurredAtIso: input.occurredAtIso,
        sourceType: input.sourceType ?? 'INVESTIGATOR_NOTE',
        summary: input.summary.trim().slice(0, 600),
        linkedEvidenceId: input.linkedEvidenceId?.trim() || undefined,
        artifactRef: input.artifactRef?.trim() || undefined,
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { entry: ForensicTimelineEntryRecord };
  return data.entry;
}

export async function generateAndPersistForensicSynthesis(input: {
  tenantId: string;
  forensicCase: ForensicCaseRecord;
  evidenceManifests: EvidenceManifestRecord[];
  declaredClassification: ForensicClassificationTier;
  analystFocus: string;
  actorRole: string;
}): Promise<string> {
  const res = await authFetch('/api/v1/forensics/ai-synthesize', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      caseId: input.forensicCase.id,
      caseCode: input.forensicCase.caseCode,
      caseTitle: input.forensicCase.titleEn,
      declaredClassification: input.declaredClassification,
      analystFocus: input.analystFocus.trim().slice(0, 1500),
      evidenceManifests: input.evidenceManifests.slice(0, 12).map((e) => ({
        evidenceId: e.id,
        evidenceCode: e.evidenceCode,
        label: e.label,
        artifactType: e.artifactType,
        contentSha256: e.contentSha256,
        sourceHost: e.sourceHost,
        excerpt: e.excerpt,
      })),
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { storedSynthesis?: ForensicSynthesisRecord };
  return data.storedSynthesis?.id ?? `synth_${Date.now()}`;
}

export async function reviewForensicSynthesis(input: {
  tenantId: string;
  synthesis: ForensicSynthesisRecord;
  decision: 'APPROVED' | 'REJECTED';
  reviewNotes: string;
  actorRole: string;
}): Promise<void> {
  const res = await authFetch(
    `/api/v1/forensics/syntheses/${encodeURIComponent(input.synthesis.id)}/review`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        decision: input.decision,
        reviewNotes: input.reviewNotes.trim().slice(0, 500),
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
}

export async function submitCaseForSignOff(input: {
  tenantId: string;
  forensicCase: ForensicCaseRecord;
  actorRole: string;
}): Promise<void> {
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(input.forensicCase.id)}/submit-signoff`,
    {
      method: 'POST',
      body: JSON.stringify({ tenantId: input.tenantId }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
}

export async function signOffForensicCase(input: {
  tenantId: string;
  forensicCase: ForensicCaseRecord;
  decision: 'APPROVED' | 'REJECTED';
  signOffNotes: string;
  actorRole: string;
}): Promise<void> {
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(input.forensicCase.id)}/signoff`,
    {
      method: 'POST',
      body: JSON.stringify({
        tenantId: input.tenantId,
        decision: input.decision,
        signOffNotes: input.signOffNotes.trim().slice(0, 500),
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
}

export async function sealAndExportForensicCase(input: {
  tenantId: string;
  forensicCase: ForensicCaseRecord;
  evidenceManifests: EvidenceManifestRecord[];
  custodyEvents: CustodyEventRecord[];
  approvedSynthesis?: ForensicSynthesisRecord;
  actorRole: string;
}): Promise<ForensicExportApiResponse> {
  const res = await authFetch(
    `/api/v1/forensics/cases/${encodeURIComponent(input.forensicCase.id)}/seal-export`,
    {
      method: 'POST',
      body: JSON.stringify({ tenantId: input.tenantId }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as ForensicExportApiResponse;
}

export async function verifyExportDossierWorm(
  tenantId: string,
  dossierId: string,
): Promise<{
  dossier: ForensicExportDossierRecord;
  wormVerification: WormVerificationSummary;
  canonicalDigestMatch: boolean;
}> {
  const res = await authFetch(
    `/api/v1/forensics/dossiers/${encodeURIComponent(dossierId)}/verify?tenantId=${encodeURIComponent(tenantId)}`,
    { method: 'GET' },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as {
    dossier: ForensicExportDossierRecord;
    wormVerification: WormVerificationSummary;
    canonicalDigestMatch: boolean;
  };
}
