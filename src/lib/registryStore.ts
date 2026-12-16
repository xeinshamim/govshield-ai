import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  authFetch,
  db,
  handleFirestoreError,
  OperationType,
  requireVerifiedAuthUid,
} from './firebase';
import { appendAuditEvent } from './foundationStore';
import {
  ASSET_CATEGORY_MAP,
  AssetCriticality,
  AssetProvenance,
  AuthorizationActivity,
  AuthorizationGrantStatus,
  canTransitionVerification,
  DigitalAssetType,
  SourceCategory,
  SourceTrustLevel,
  VerificationEvidenceType,
  VerificationStatus,
} from '../shared/assetRegistryTaxonomy';

export interface DigitalAssetRecord {
  id: string;
  tenantId: string;
  organizationName: string;
  organizationNameBn: string;
  categoryCode: string;
  assetType: DigitalAssetType;
  canonicalIdentifier: string;
  criticality: AssetCriticality;
  otPassiveOnly: boolean;
  provenance: AssetProvenance;
  sourceName: string;
  sourceUrl: string;
  sourceCategory: SourceCategory;
  sourceTrustLevel: SourceTrustLevel;
  importBatchId: string;
  verificationStatus: VerificationStatus;
  evidenceType: string;
  evidenceRef: string;
  verificationNotes: string;
  submittedBy: string;
  verifiedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AssetImportBatchRecord {
  id: string;
  tenantId: string;
  batchLabel: string;
  format: 'csv' | 'json';
  sourceName: string;
  sourceCategory: SourceCategory;
  sourceTrustLevel: SourceTrustLevel;
  provenance: AssetProvenance;
  manifestSha256: string;
  totalRows: number;
  acceptedRows: number;
  rejectedRows: number;
  duplicateRows: number;
  status: 'STAGED' | 'REJECTED';
  importedBy: string;
  createdAtMs: number;
}

export interface AuthorizationGrantRecord {
  id: string;
  tenantId: string;
  assetId: string;
  assetIdentifier: string;
  organizationName: string;
  allowedActivities: AuthorizationActivity[];
  explicitExclusions: string;
  writtenAuthRef: string;
  documentSha256: string;
  maxRequestsPerMinute: number;
  emergencyDeskRef: string;
  applicablePolicy: string;
  validFromMs: number;
  validUntilMs: number;
  status: AuthorizationGrantStatus;
  requesterUid: string;
  approverUid: string;
  decisionNotes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StagedCandidatePreview {
  suggestedAssetId: string;
  tenantId: string;
  organizationName: string;
  organizationNameBn: string;
  categoryCode: string;
  assetType: DigitalAssetType;
  canonicalIdentifier: string;
  criticality: AssetCriticality;
  otPassiveOnly: boolean;
  provenance: AssetProvenance;
  sourceName: string;
  sourceUrl: string;
  sourceCategory: SourceCategory;
  sourceTrustLevel: SourceTrustLevel;
  verificationStatus: 'DISCOVERED' | 'CANDIDATE';
}

export interface StageImportPreviewResponse {
  provenance: 'REAL';
  correlationId: string;
  actorUid: string;
  policyNotice: string;
  batch: {
    batchId: string;
    manifestSha256: string;
    totalRows: number;
    acceptedRows: number;
    rejectedRows: number;
    duplicateRows: number;
    status: 'STAGED' | 'REJECTED';
    stagedAssets: StagedCandidatePreview[];
    rejections: { rowNumber: number; rawIdentifier: string; reason: string }[];
  };
}

export interface AuthorizationEvaluationResponse {
  provenance: 'REAL';
  decision: 'ALLOW' | 'DENY';
  reasonCode: string;
  summary: string;
  evaluatedAt: string;
  correlationId: string;
  decisionDigestSha256: string;
  checks: { code: string; passed: boolean; detail: string }[];
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function makeShortHex(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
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

export async function sha256HexBrowser(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function listDigitalAssets(tenantId: string): Promise<DigitalAssetRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/digitalAssets`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'digitalAssets'),
      where('tenantId', '==', tenantId),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId),
          organizationName: String(data.organizationName),
          organizationNameBn: String(data.organizationNameBn || ''),
          categoryCode: String(data.categoryCode),
          assetType: data.assetType as DigitalAssetType,
          canonicalIdentifier: String(data.canonicalIdentifier),
          criticality: data.criticality as AssetCriticality,
          otPassiveOnly: Boolean(data.otPassiveOnly),
          provenance: data.provenance as AssetProvenance,
          sourceName: String(data.sourceName),
          sourceUrl: String(data.sourceUrl || ''),
          sourceCategory: data.sourceCategory as SourceCategory,
          sourceTrustLevel: data.sourceTrustLevel as SourceTrustLevel,
          importBatchId: String(data.importBatchId || ''),
          verificationStatus: data.verificationStatus as VerificationStatus,
          evidenceType: String(data.evidenceType || ''),
          evidenceRef: String(data.evidenceRef || ''),
          verificationNotes: String(data.verificationNotes || ''),
          submittedBy: String(data.submittedBy),
          verifiedBy: String(data.verifiedBy || ''),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listAssetImportBatches(tenantId: string): Promise<AssetImportBatchRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/assetImportBatches`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'assetImportBatches'),
      where('tenantId', '==', tenantId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId),
          batchLabel: String(data.batchLabel),
          format: data.format as 'csv' | 'json',
          sourceName: String(data.sourceName),
          sourceCategory: data.sourceCategory as SourceCategory,
          sourceTrustLevel: data.sourceTrustLevel as SourceTrustLevel,
          provenance: data.provenance as AssetProvenance,
          manifestSha256: String(data.manifestSha256),
          totalRows: Number(data.totalRows || 0),
          acceptedRows: Number(data.acceptedRows || 0),
          rejectedRows: Number(data.rejectedRows || 0),
          duplicateRows: Number(data.duplicateRows || 0),
          status: data.status as 'STAGED' | 'REJECTED',
          importedBy: String(data.importedBy),
          createdAtMs: toMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listAuthorizationGrants(tenantId: string): Promise<AuthorizationGrantRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/authorizationGrants`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'authorizationGrants'),
      where('tenantId', '==', tenantId),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId),
          assetId: String(data.assetId),
          assetIdentifier: String(data.assetIdentifier),
          organizationName: String(data.organizationName),
          allowedActivities: Array.isArray(data.allowedActivities)
            ? (data.allowedActivities as AuthorizationActivity[])
            : [],
          explicitExclusions: String(data.explicitExclusions || ''),
          writtenAuthRef: String(data.writtenAuthRef),
          documentSha256: String(data.documentSha256),
          maxRequestsPerMinute: Number(data.maxRequestsPerMinute || 10),
          emergencyDeskRef: String(data.emergencyDeskRef),
          applicablePolicy: String(data.applicablePolicy),
          validFromMs: Number(data.validFromMs),
          validUntilMs: Number(data.validUntilMs),
          status: data.status as AuthorizationGrantStatus,
          requesterUid: String(data.requesterUid),
          approverUid: String(data.approverUid || ''),
          decisionNotes: String(data.decisionNotes || ''),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCandidateAsset(input: {
  tenantId: string;
  organizationName: string;
  organizationNameBn: string;
  categoryCode: string;
  assetType: DigitalAssetType;
  identifier: string;
  criticality: AssetCriticality;
  otPassiveOnly: boolean;
  provenance: AssetProvenance;
  sourceName: string;
  sourceUrl: string;
  sourceCategory: SourceCategory;
  sourceTrustLevel: SourceTrustLevel;
  actorRole: string;
}): Promise<string> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  // Validate and canonicalize via server staging endpoint (1-row JSON batch) so all server-side SSRF/hostname checks apply
  const preview = await previewStageImport({
    tenantId: input.tenantId,
    batchLabel: `Direct-${input.identifier.slice(0, 40)}`,
    sourceName: input.sourceName,
    sourceCategory: input.sourceCategory,
    sourceTrustLevel: input.sourceTrustLevel,
    provenance: input.provenance,
    format: 'json',
    rawPayload: JSON.stringify([
      {
        organizationName: input.organizationName,
        organizationNameBn: input.organizationNameBn,
        categoryCode: input.categoryCode,
        assetType: input.assetType,
        identifier: input.identifier,
        criticality: input.criticality,
        otPassiveOnly: input.otPassiveOnly,
        sourceUrl: input.sourceUrl,
      },
    ]),
  });

  if (preview.batch.stagedAssets.length === 0) {
    const reason = preview.batch.rejections[0]?.reason || 'Asset identifier failed canonical validation.';
    throw new Error(reason);
  }

  const normalized = preview.batch.stagedAssets[0];
  const assetId = `${normalized.suggestedAssetId}_${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/digitalAssets/${assetId}`;

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'digitalAssets', assetId), {
      tenantId: input.tenantId,
      organizationName: normalized.organizationName,
      organizationNameBn: normalized.organizationNameBn,
      categoryCode: normalized.categoryCode,
      assetType: normalized.assetType,
      canonicalIdentifier: normalized.canonicalIdentifier,
      criticality: normalized.criticality,
      otPassiveOnly: normalized.otPassiveOnly,
      provenance: normalized.provenance,
      sourceName: normalized.sourceName,
      sourceUrl: normalized.sourceUrl,
      sourceCategory: normalized.sourceCategory,
      sourceTrustLevel: normalized.sourceTrustLevel,
      importBatchId: '',
      verificationStatus: normalized.verificationStatus,
      evidenceType: '',
      evidenceRef: '',
      verificationNotes: '',
      submittedBy: uid,
      verifiedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'registry.asset_registered',
    targetType: 'digital_asset',
    targetId: assetId,
    decision: 'ALLOW',
    summary: `Registered ${normalized.canonicalIdentifier} (${normalized.categoryCode}, ${normalized.provenance}) as ${normalized.verificationStatus}`.slice(0, 390),
  });

  return assetId;
}

export function sanitizeFirestoreId(raw: string, prefix = 'ast'): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = `${prefix}_${cleaned || 'node'}`;
  return base.slice(0, 120);
}

export async function ensureCandidateAsset(input: {
  tenantId: string;
  organizationName: string;
  organizationNameBn?: string;
  categoryCode: string;
  assetType: DigitalAssetType;
  identifier: string;
  criticality: AssetCriticality;
  otPassiveOnly: boolean;
  sourceName: string;
  actorRole: string;
  existingAssets?: DigitalAssetRecord[];
}): Promise<{ id: string; canonicalIdentifier: string }> {
  const normalizedTarget = input.identifier.trim().toLowerCase();
  const pool = input.existingAssets ?? (await listDigitalAssets(input.tenantId));
  const match = pool.find(
    (a) => a.canonicalIdentifier.trim().toLowerCase() === normalizedTarget,
  );
  if (match) {
    return { id: match.id, canonicalIdentifier: match.canonicalIdentifier };
  }

  const createdId = await createCandidateAsset({
    tenantId: input.tenantId,
    organizationName: input.organizationName.trim().slice(0, 160) || input.identifier,
    organizationNameBn: (input.organizationNameBn || input.organizationName).trim().slice(0, 160),
    categoryCode: input.categoryCode,
    assetType: input.assetType,
    identifier: input.identifier,
    criticality: input.criticality,
    otPassiveOnly: input.otPassiveOnly,
    provenance: 'REAL',
    sourceName: input.sourceName.trim().slice(0, 160) || 'GovShield Console Telemetry',
    sourceUrl: '',
    sourceCategory: 'DIRECT_SUBMISSION',
    sourceTrustLevel: 'INSTITUTIONAL',
    actorRole: input.actorRole || 'SOC_ANALYST',
  });

  return { id: createdId, canonicalIdentifier: normalizedTarget };
}

export async function previewStageImport(input: {
  tenantId: string;
  batchLabel: string;
  sourceName: string;
  sourceCategory: SourceCategory;
  sourceTrustLevel: SourceTrustLevel;
  provenance: AssetProvenance;
  format: 'csv' | 'json';
  rawPayload: string;
}): Promise<StageImportPreviewResponse> {
  const res = await authFetch('/api/v1/registry/stage-import', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  return (await res.json()) as StageImportPreviewResponse;
}

export async function commitStagedImportBatch(input: {
  tenantId: string;
  batchLabel: string;
  format: 'csv' | 'json';
  sourceName: string;
  sourceCategory: SourceCategory;
  sourceTrustLevel: SourceTrustLevel;
  provenance: AssetProvenance;
  preview: StageImportPreviewResponse;
  actorRole: string;
}): Promise<{ batchId: string; createdCount: number; skippedExistingCount: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  const batch = input.preview.batch;
  const batchPath = `tenants/${input.tenantId}/assetImportBatches/${batch.batchId}`;

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'assetImportBatches', batch.batchId), {
      tenantId: input.tenantId,
      batchLabel: input.batchLabel.trim().slice(0, 120),
      format: input.format,
      sourceName: input.sourceName.trim().slice(0, 160),
      sourceCategory: input.sourceCategory,
      sourceTrustLevel: input.sourceTrustLevel,
      provenance: input.provenance,
      manifestSha256: batch.manifestSha256,
      totalRows: batch.totalRows,
      acceptedRows: batch.acceptedRows,
      rejectedRows: batch.rejectedRows,
      duplicateRows: batch.duplicateRows,
      status: batch.status,
      importedBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, batchPath);
  }

  let createdCount = 0;
  let skippedExistingCount = 0;

  for (const item of batch.stagedAssets) {
    const assetRef = doc(db, 'tenants', input.tenantId, 'digitalAssets', item.suggestedAssetId);
    const existingSnap = await getDoc(assetRef);
    if (existingSnap.exists()) {
      skippedExistingCount += 1;
      continue;
    }
    const assetPath = `tenants/${input.tenantId}/digitalAssets/${item.suggestedAssetId}`;
    try {
      await setDoc(assetRef, {
        tenantId: input.tenantId,
        organizationName: item.organizationName,
        organizationNameBn: item.organizationNameBn,
        categoryCode: item.categoryCode,
        assetType: item.assetType,
        canonicalIdentifier: item.canonicalIdentifier,
        criticality: item.criticality,
        otPassiveOnly: item.otPassiveOnly,
        provenance: item.provenance,
        sourceName: item.sourceName,
        sourceUrl: item.sourceUrl,
        sourceCategory: item.sourceCategory,
        sourceTrustLevel: item.sourceTrustLevel,
        importBatchId: batch.batchId,
        verificationStatus: item.verificationStatus,
        evidenceType: '',
        evidenceRef: '',
        verificationNotes: '',
        submittedBy: uid,
        verifiedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdCount += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, assetPath);
    }
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'registry.staging_batch_committed',
    targetType: 'asset_import_batch',
    targetId: batch.batchId,
    decision: 'ALLOW',
    summary: `Staged batch ${input.batchLabel} (created=${createdCount}, skipped=${skippedExistingCount}, rejected=${batch.rejectedRows}, sha256=${batch.manifestSha256.slice(0, 12)})`.slice(0, 390),
    correlationId: input.preview.correlationId,
  });

  return { batchId: batch.batchId, createdCount, skippedExistingCount };
}

export async function transitionAssetVerification(input: {
  tenantId: string;
  asset: DigitalAssetRecord;
  nextStatus: VerificationStatus;
  evidenceType?: VerificationEvidenceType | '';
  evidenceRef?: string;
  verificationNotes: string;
  actorRole: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  if (!canTransitionVerification(input.asset.verificationStatus, input.nextStatus)) {
    throw new Error(
      `Invalid verification transition: ${input.asset.verificationStatus} -> ${input.nextStatus}`,
    );
  }

  if (input.nextStatus === 'VERIFIED') {
    if (!input.evidenceType) {
      throw new Error('Verification requires an approved evidence type.');
    }
    if (!input.evidenceRef || input.evidenceRef.trim().length < 4) {
      throw new Error('Verification requires an institutional evidence reference (min 4 characters).');
    }
  }

  const path = `tenants/${input.tenantId}/digitalAssets/${input.asset.id}`;
  const updatePayload: Record<string, unknown> = {
    verificationStatus: input.nextStatus,
    verificationNotes: input.verificationNotes.trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  };

  if (input.nextStatus === 'VERIFIED') {
    updatePayload.evidenceType = input.evidenceType;
    updatePayload.evidenceRef = input.evidenceRef!.trim().slice(0, 240);
    updatePayload.verifiedBy = uid;
  }

  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'digitalAssets', input.asset.id), updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  const selfOverrideNote =
    input.nextStatus === 'VERIFIED' && input.asset.submittedBy === uid ? ' [ADMIN_SELF_OVERRIDE]' : '';

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: input.nextStatus === 'VERIFIED' ? 'registry.asset_verified' : 'registry.asset_status_transition',
    targetType: 'digital_asset',
    targetId: input.asset.id,
    decision: 'ALLOW',
    summary: `Asset ${input.asset.canonicalIdentifier}: ${input.asset.verificationStatus} -> ${input.nextStatus}${selfOverrideNote} (${input.verificationNotes || 'reviewed'})`.slice(0, 390),
  });
}

export async function deleteDigitalAsset(input: {
  tenantId: string;
  asset: DigitalAssetRecord;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Signed-in verified session required.');

  const path = `tenants/${input.tenantId}/digitalAssets/${input.asset.id}`;
  try {
    await deleteDoc(doc(db, 'tenants', input.tenantId, 'digitalAssets', input.asset.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'registry.asset_deleted',
    targetType: 'digital_asset',
    targetId: input.asset.id,
    decision: 'ALLOW',
    summary: `Deleted digital asset ${input.asset.canonicalIdentifier} (${input.asset.verificationStatus})`.slice(0, 390),
  });
}

export async function requestAuthorizationGrant(input: {
  tenantId: string;
  asset: DigitalAssetRecord;
  allowedActivities: AuthorizationActivity[];
  explicitExclusions: string;
  writtenAuthRef: string;
  documentSha256Input: string;
  maxRequestsPerMinute: number;
  emergencyDeskRef: string;
  applicablePolicy: string;
  validFromMs: number;
  validUntilMs: number;
  actorRole: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');
  if (input.allowedActivities.length === 0) {
    throw new Error('Select at least one authorized activity.');
  }
  if (input.validUntilMs <= input.validFromMs) {
    throw new Error('Expiration timestamp must be strictly after start timestamp.');
  }

  const cleanedSha = input.documentSha256Input.trim().toLowerCase();
  const documentSha256 = /^[0-9a-f]{64}$/.test(cleanedSha)
    ? cleanedSha
    : await sha256HexBrowser(`${input.writtenAuthRef.trim()}|${input.asset.canonicalIdentifier}|${cleanedSha}`);

  const grantId = `grant_${Date.now()}_${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/authorizationGrants/${grantId}`;

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'authorizationGrants', grantId), {
      tenantId: input.tenantId,
      assetId: input.asset.id,
      assetIdentifier: input.asset.canonicalIdentifier,
      organizationName: input.asset.organizationName,
      allowedActivities: input.allowedActivities,
      explicitExclusions: input.explicitExclusions.trim().slice(0, 400),
      writtenAuthRef: input.writtenAuthRef.trim().slice(0, 120),
      documentSha256,
      maxRequestsPerMinute: Math.max(1, Math.min(10000, Math.round(input.maxRequestsPerMinute))),
      emergencyDeskRef: input.emergencyDeskRef.trim().slice(0, 120),
      applicablePolicy: input.applicablePolicy.trim().slice(0, 120),
      validFromMs: Math.round(input.validFromMs),
      validUntilMs: Math.round(input.validUntilMs),
      status: 'PENDING',
      requesterUid: uid,
      approverUid: '',
      decisionNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'authz.grant_requested',
    targetType: 'authorization_grant',
    targetId: grantId,
    decision: 'ALLOW',
    summary: `Requested grant ${input.writtenAuthRef} for ${input.asset.canonicalIdentifier} scopes=[${input.allowedActivities.join(',')}]`.slice(0, 390),
  });

  return grantId;
}

export async function updateAuthorizationGrantStatus(input: {
  tenantId: string;
  grant: AuthorizationGrantRecord;
  nextStatus: 'APPROVED' | 'SUSPENDED' | 'REVOKED' | 'EXPIRED';
  decisionNotes: string;
  actorRole: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  const path = `tenants/${input.tenantId}/authorizationGrants/${input.grant.id}`;
  const payload: Record<string, unknown> = {
    status: input.nextStatus,
    decisionNotes: input.decisionNotes.trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  };

  if (input.nextStatus === 'APPROVED') {
    payload.approverUid = uid;
  }

  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'authorizationGrants', input.grant.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  const selfOverrideNote =
    input.nextStatus === 'APPROVED' && input.grant.requesterUid === uid ? ' [ADMIN_SELF_OVERRIDE]' : '';

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: `authz.grant_${input.nextStatus.toLowerCase()}`,
    targetType: 'authorization_grant',
    targetId: input.grant.id,
    decision: input.nextStatus === 'APPROVED' ? 'ALLOW' : 'DENY',
    summary: `AuthorizationGrant ${input.grant.writtenAuthRef} on ${input.grant.assetIdentifier} set to ${input.nextStatus}${selfOverrideNote}: ${input.decisionNotes || 'recorded'}`.slice(0, 390),
  });
}

export async function evaluateAuthorizationGateLive(input: {
  tenantId: string;
  asset: DigitalAssetRecord;
  grant: AuthorizationGrantRecord | null;
  requestedActivity: AuthorizationActivity;
  requestedRpm: number;
  evaluationTimeMs?: number;
  recordAudit?: boolean;
  actorRole: string;
}): Promise<AuthorizationEvaluationResponse> {
  const res = await authFetch('/api/v1/authorizations/evaluate', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      requestedActivity: input.requestedActivity,
      requestedRpm: input.requestedRpm,
      evaluationTimeMs: input.evaluationTimeMs,
      asset: {
        id: input.asset.id,
        tenantId: input.asset.tenantId,
        canonicalIdentifier: input.asset.canonicalIdentifier,
        categoryCode: input.asset.categoryCode,
        assetType: input.asset.assetType,
        verificationStatus: input.asset.verificationStatus,
        otPassiveOnly: input.asset.otPassiveOnly,
        provenance: input.asset.provenance,
      },
      grant: input.grant
        ? {
            id: input.grant.id,
            tenantId: input.grant.tenantId,
            assetId: input.grant.assetId,
            status: input.grant.status,
            allowedActivities: input.grant.allowedActivities,
            explicitExclusions: input.grant.explicitExclusions,
            writtenAuthRef: input.grant.writtenAuthRef,
            documentSha256: input.grant.documentSha256,
            validFromMs: input.grant.validFromMs,
            validUntilMs: input.grant.validUntilMs,
            maxRequestsPerMinute: input.grant.maxRequestsPerMinute,
            applicablePolicy: input.grant.applicablePolicy,
          }
        : null,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }

  const evaluation = (await res.json()) as AuthorizationEvaluationResponse;

  if (input.recordAudit) {
    await appendAuditEvent({
      tenantId: input.tenantId,
      actorRole: input.actorRole,
      action: 'authz.gate_evaluated',
      targetType: 'digital_asset',
      targetId: input.asset.id,
      decision: evaluation.decision,
      summary: `Gate ${evaluation.decision} (${evaluation.reasonCode}) for ${input.requestedActivity} on ${input.asset.canonicalIdentifier} [receipt=${evaluation.decisionDigestSha256.slice(0, 12)}]`.slice(0, 390),
      correlationId: evaluation.correlationId,
    });
  }

  return evaluation;
}

export function getCategoryLabel(categoryCode: string, bn: boolean): string {
  const cat = ASSET_CATEGORY_MAP[categoryCode];
  if (!cat) return categoryCode;
  return `${cat.index}. ${bn ? cat.labelBn : cat.labelEn}`;
}
