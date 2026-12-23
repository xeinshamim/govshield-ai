import {
  collection,
  doc,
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
  IocStatus,
  IocType,
  RemediationCampaignStatus,
  ThreatFeedSourceType,
  ThreatFeedStatus,
  TlpLevel,
  VulnAssetCriticality,
  VulnDiscoverySource,
  VulnPriorityTier,
  VulnStatus,
} from '../shared/threatVulnSchema';
import { SiemProvenance, SiemSeverity } from '../shared/siemSchema';
import {
  hasAuthoritativePatchEvidence,
  PatchVerificationEvidence,
  PatchVerificationMethod,
  sha256HexBrowser,
  validatePatchVerificationEvidence,
} from '../shared/patchVerificationPolicy';

export { hasAuthoritativePatchEvidence, sha256HexBrowser, validatePatchVerificationEvidence };
export type { PatchVerificationEvidence, PatchVerificationMethod };

export interface ThreatFeedRecord {
  id: string;
  tenantId: string;
  name: string;
  sourceType: ThreatFeedSourceType;
  endpointRef: string;
  defaultTlp: TlpLevel;
  trustScore: number;
  status: ThreatFeedStatus;
  ingestedCount: number;
  lastBundleSha256: string;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ThreatIocRecord {
  id: string;
  tenantId: string;
  feedId: string;
  stixId: string;
  iocType: IocType;
  canonicalValue: string;
  dedupKeySha256: string;
  stixPattern: string;
  severity: SiemSeverity;
  confidence: number;
  tlpLevel: TlpLevel;
  threatActor: string;
  mitreTechniques: string[];
  description: string;
  status: IocStatus;
  expiresAtMs: number;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface VulnerabilityFindingRecord {
  id: string;
  tenantId: string;
  cveId: string;
  titleEn: string;
  affectedProduct: string;
  assetId: string;
  assetIdentifier: string;
  assetCriticality: VulnAssetCriticality;
  cvssTenths: number;
  epssPercentile: number;
  kevListed: boolean;
  internetExposed: boolean;
  riskScore: number;
  priorityTier: VulnPriorityTier;
  slaDueAtMs: number;
  discoverySource: VulnDiscoverySource;
  authorizationGrantId: string;
  assessmentDigestSha256: string;
  status: VulnStatus;
  remediationNotes: string;
  riskAcceptedBy: string;
  riskAcceptanceReason: string;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RemediationCampaignRecord {
  id: string;
  tenantId: string;
  titleEn: string;
  titleBn: string;
  priorityTier: VulnPriorityTier;
  targetCveIds: string[];
  targetAssetIds: string[];
  ownerLabel: string;
  status: RemediationCampaignStatus;
  slaDueAtMs: number;
  completedCount: number;
  totalCount: number;
  notes: string;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CorrelateIocsApiResponse {
  provenance: 'REAL';
  correlationId: string;
  tenantId: string;
  checkedIocs: number;
  checkedAssets: number;
  checkedEvents: number;
  matchCount: number;
  matches: {
    matchId: string;
    iocId: string;
    iocType: IocType;
    canonicalValue: string;
    severity: SiemSeverity;
    confidence: number;
    threatActor: string;
    mitreTechniques: string[];
    targetScope: 'DIGITAL_ASSET' | 'SECURITY_EVENT';
    targetId: string;
    targetLabel: string;
    matchReason: string;
  }[];
  correlatedAt: string;
}

export interface ExportStixApiResponse {
  provenance: 'REAL';
  exportedAt: string;
  exportedByUid: string;
  correlationId: string;
  maxTlpAllowed: TlpLevel;
  exportedCount: number;
  withheldByTlpCount: number;
  exportDigestSha256: string;
  stixBundle: Record<string, unknown>;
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
    const fieldMsg = body.fieldErrors
      ? Object.entries(body.fieldErrors)
          .map(([k, v]) => `${k}: ${v}`)
          .join('; ')
      : '';
    const base = body.detail || body.error || body.title || '';
    if (base && fieldMsg && !base.includes(fieldMsg)) {
      return `${base} (${fieldMsg})`;
    }
    return base || fieldMsg || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

// ============================================================================
// READ QUERIES (TENANT-SCOPED & BOUNDED)
// ============================================================================

export async function listThreatFeeds(tenantId: string): Promise<ThreatFeedRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/threatFeeds`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'threatFeeds'),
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
          name: String(data.name),
          sourceType: data.sourceType as ThreatFeedSourceType,
          endpointRef: String(data.endpointRef),
          defaultTlp: data.defaultTlp as TlpLevel,
          trustScore: Number(data.trustScore || 0),
          status: data.status as ThreatFeedStatus,
          ingestedCount: Number(data.ingestedCount || 0),
          lastBundleSha256: String(data.lastBundleSha256 || ''),
          provenance: data.provenance as SiemProvenance,
          createdBy: String(data.createdBy),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listThreatIocs(tenantId: string): Promise<ThreatIocRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/iocs`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'iocs'),
      where('tenantId', '==', tenantId),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId),
          feedId: String(data.feedId),
          stixId: String(data.stixId),
          iocType: data.iocType as IocType,
          canonicalValue: String(data.canonicalValue),
          dedupKeySha256: String(data.dedupKeySha256),
          stixPattern: String(data.stixPattern),
          severity: data.severity as SiemSeverity,
          confidence: Number(data.confidence || 0),
          tlpLevel: data.tlpLevel as TlpLevel,
          threatActor: String(data.threatActor || ''),
          mitreTechniques: Array.isArray(data.mitreTechniques)
            ? (data.mitreTechniques as string[])
            : [],
          description: String(data.description || ''),
          status: data.status as IocStatus,
          expiresAtMs: Number(data.expiresAtMs || 0),
          provenance: data.provenance as SiemProvenance,
          createdBy: String(data.createdBy),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listVulnerabilityFindings(
  tenantId: string,
): Promise<VulnerabilityFindingRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/vulnerabilities`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'vulnerabilities'),
      where('tenantId', '==', tenantId),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId),
          cveId: String(data.cveId),
          titleEn: String(data.titleEn),
          affectedProduct: String(data.affectedProduct),
          assetId: String(data.assetId),
          assetIdentifier: String(data.assetIdentifier),
          assetCriticality: data.assetCriticality as VulnAssetCriticality,
          cvssTenths: Number(data.cvssTenths || 0),
          epssPercentile: Number(data.epssPercentile || 0),
          kevListed: Boolean(data.kevListed),
          internetExposed: Boolean(data.internetExposed),
          riskScore: Number(data.riskScore || 0),
          priorityTier: data.priorityTier as VulnPriorityTier,
          slaDueAtMs: Number(data.slaDueAtMs || 0),
          discoverySource: data.discoverySource as VulnDiscoverySource,
          authorizationGrantId: String(data.authorizationGrantId || ''),
          assessmentDigestSha256: String(data.assessmentDigestSha256),
          status: data.status as VulnStatus,
          remediationNotes: String(data.remediationNotes || ''),
          riskAcceptedBy: String(data.riskAcceptedBy || ''),
          riskAcceptanceReason: String(data.riskAcceptanceReason || ''),
          provenance: data.provenance as SiemProvenance,
          createdBy: String(data.createdBy),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.riskScore - a.riskScore || b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listRemediationCampaigns(
  tenantId: string,
): Promise<RemediationCampaignRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/remediationCampaigns`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'remediationCampaigns'),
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
          titleEn: String(data.titleEn),
          titleBn: String(data.titleBn || ''),
          priorityTier: data.priorityTier as VulnPriorityTier,
          targetCveIds: Array.isArray(data.targetCveIds) ? (data.targetCveIds as string[]) : [],
          targetAssetIds: Array.isArray(data.targetAssetIds)
            ? (data.targetAssetIds as string[])
            : [],
          ownerLabel: String(data.ownerLabel || ''),
          status: data.status as RemediationCampaignStatus,
          slaDueAtMs: Number(data.slaDueAtMs || 0),
          completedCount: Number(data.completedCount || 0),
          totalCount: Number(data.totalCount || 1),
          notes: String(data.notes || ''),
          provenance: data.provenance as SiemProvenance,
          createdBy: String(data.createdBy),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ============================================================================
// MUTATIONS + SERVER STIX/CORRELATION/RISK + WORM AUDIT
// ============================================================================

export async function createThreatFeed(input: {
  tenantId: string;
  name: string;
  sourceType: ThreatFeedSourceType;
  endpointRef: string;
  defaultTlp: TlpLevel;
  trustScore: number;
  actorRole: string;
}): Promise<string> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const feedId = `feed_${Date.now()}_${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/threatFeeds/${feedId}`;
  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'threatFeeds', feedId), {
      tenantId: input.tenantId,
      name: input.name.trim().slice(0, 120),
      sourceType: input.sourceType,
      endpointRef: input.endpointRef.trim().slice(0, 240),
      defaultTlp: input.defaultTlp,
      trustScore: Math.min(100, Math.max(0, Math.round(input.trustScore))),
      status: 'ACTIVE',
      ingestedCount: 0,
      lastBundleSha256: '',
      provenance: 'REAL',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'intel.feed_registered',
    targetType: 'threat_feed',
    targetId: feedId,
    decision: 'ALLOW',
    summary: `Registered STIX/CTI feed "${input.name.trim()}" [${input.sourceType}/${input.defaultTlp}]`.slice(0, 390),
  });

  return feedId;
}

export async function updateThreatFeedStatus(input: {
  tenantId: string;
  feed: ThreatFeedRecord;
  status: ThreatFeedStatus;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');
  const path = `tenants/${input.tenantId}/threatFeeds/${input.feed.id}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'threatFeeds', input.feed.id), {
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'intel.feed_status_changed',
    targetType: 'threat_feed',
    targetId: input.feed.id,
    decision: 'ALLOW',
    summary: `Updated feed "${input.feed.name}" status ${input.feed.status} -> ${input.status}`.slice(0, 390),
  });
}

export async function ingestStixBundleIntoFeed(input: {
  tenantId: string;
  feed: ThreatFeedRecord;
  existingIocs: ThreatIocRecord[];
  stixBundleJson: string;
  defaultTlp: TlpLevel;
  defaultTtlDays: number;
  actorRole: string;
}): Promise<{
  persistedCount: number;
  skippedDuplicateCount: number;
  rejectedCount: number;
  bundleDigestSha256: string;
}> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');
  if (input.feed.status !== 'ACTIVE') {
    throw new Error(`Feed "${input.feed.name}" is ${input.feed.status}; activate feed before ingesting STIX bundles.`);
  }

  const res = await authFetch('/api/v1/intel/parse-stix', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      feedId: input.feed.id,
      feedName: input.feed.name,
      defaultTlp: input.defaultTlp,
      defaultTtlDays: input.defaultTtlDays,
      stixBundleJson: input.stixBundleJson,
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));

  const parsed = (await res.json()) as {
    correlationId: string;
    bundleId: string;
    bundleDigestSha256: string;
    duplicateCount: number;
    rejectedCount: number;
    acceptedIocs: {
      stixId: string;
      iocType: IocType;
      canonicalValue: string;
      dedupKeySha256: string;
      stixPattern: string;
      severity: SiemSeverity;
      confidence: number;
      tlpLevel: TlpLevel;
      threatActor: string;
      mitreTechniques: string[];
      description: string;
      expiresAtMs: number;
    }[];
  };

  const existingDedupKeys = new Set(input.existingIocs.map((i) => i.dedupKeySha256));
  let persistedCount = 0;
  let skippedDuplicateCount = parsed.duplicateCount;

  for (const item of parsed.acceptedIocs) {
    if (existingDedupKeys.has(item.dedupKeySha256)) {
      skippedDuplicateCount += 1;
      continue;
    }
    const iocId = `ioc_${item.dedupKeySha256.slice(0, 16)}`;
    const iocPath = `tenants/${input.tenantId}/iocs/${iocId}`;
    try {
      await setDoc(doc(db, 'tenants', input.tenantId, 'iocs', iocId), {
        tenantId: input.tenantId,
        feedId: input.feed.id,
        stixId: item.stixId.slice(0, 128),
        iocType: item.iocType,
        canonicalValue: item.canonicalValue.slice(0, 255),
        dedupKeySha256: item.dedupKeySha256,
        stixPattern: item.stixPattern.slice(0, 320),
        severity: item.severity,
        confidence: item.confidence,
        tlpLevel: item.tlpLevel,
        threatActor: item.threatActor.slice(0, 120),
        mitreTechniques: item.mitreTechniques.slice(0, 8),
        description: item.description.slice(0, 400),
        status: 'ACTIVE',
        expiresAtMs: item.expiresAtMs,
        provenance: 'REAL',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingDedupKeys.add(item.dedupKeySha256);
      persistedCount += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, iocPath);
    }
  }

  // Update feed ingestion counters monotonically
  const feedPath = `tenants/${input.tenantId}/threatFeeds/${input.feed.id}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'threatFeeds', input.feed.id), {
      ingestedCount: input.feed.ingestedCount + persistedCount,
      lastBundleSha256: parsed.bundleDigestSha256,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, feedPath);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'intel.stix_bundle_ingested',
    targetType: 'threat_feed',
    targetId: input.feed.id,
    decision: 'ALLOW',
    summary: `Ingested STIX bundle ${parsed.bundleId} into ${input.feed.name}: ${persistedCount} new IOCs, ${skippedDuplicateCount} duplicates skipped, ${parsed.rejectedCount} rejected`.slice(0, 390),
    correlationId: parsed.correlationId,
  });

  return {
    persistedCount,
    skippedDuplicateCount,
    rejectedCount: parsed.rejectedCount,
    bundleDigestSha256: parsed.bundleDigestSha256,
  };
}

export async function updateIocStatus(input: {
  tenantId: string;
  ioc: ThreatIocRecord;
  status: IocStatus;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');
  const path = `tenants/${input.tenantId}/iocs/${input.ioc.id}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'iocs', input.ioc.id), {
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'intel.ioc_status_updated',
    targetType: 'threat_ioc',
    targetId: input.ioc.id,
    decision: 'ALLOW',
    summary: `Updated IOC ${input.ioc.iocType}:${input.ioc.canonicalValue} status -> ${input.status}`.slice(0, 390),
  });
}

export async function runLiveIocCorrelation(input: {
  tenantId: string;
  iocs: ThreatIocRecord[];
  assets: { assetId: string; canonicalIdentifier: string; organizationName: string; criticality: VulnAssetCriticality }[];
  events: { eventId: string; sourceHost: string; sourceIp: string; targetAsset: string; summary: string }[];
}): Promise<CorrelateIocsApiResponse> {
  const activeIocs = input.iocs.filter((i) => i.status === 'ACTIVE' || i.status === 'MATCHED');
  const res = await authFetch('/api/v1/intel/correlate', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      iocs: activeIocs.slice(0, 200).map((i) => ({
        iocId: i.id,
        iocType: i.iocType,
        canonicalValue: i.canonicalValue,
        severity: i.severity,
        confidence: i.confidence,
        tlpLevel: i.tlpLevel,
        threatActor: i.threatActor,
        mitreTechniques: i.mitreTechniques,
      })),
      assets: input.assets.slice(0, 200),
      events: input.events.slice(0, 200),
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as CorrelateIocsApiResponse;
}

export async function exportTlpStixBundle(input: {
  tenantId: string;
  iocs: ThreatIocRecord[];
  maxTlpAllowed: TlpLevel;
  allowTlpRedExport: boolean;
  actorRole: string;
}): Promise<ExportStixApiResponse> {
  const activeIocs = input.iocs.filter((i) => i.status === 'ACTIVE' || i.status === 'MATCHED');
  const res = await authFetch('/api/v1/intel/export-stix', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      maxTlpAllowed: input.maxTlpAllowed,
      allowTlpRedExport: input.allowTlpRedExport,
      iocs: activeIocs.slice(0, 200).map((i) => ({
        iocId: i.id,
        iocType: i.iocType,
        canonicalValue: i.canonicalValue,
        stixPattern: i.stixPattern,
        severity: i.severity,
        confidence: i.confidence,
        tlpLevel: i.tlpLevel,
        threatActor: i.threatActor,
        mitreTechniques: i.mitreTechniques,
        description: i.description,
      })),
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const out = (await res.json()) as ExportStixApiResponse;

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'intel.stix_bundle_exported',
    targetType: 'threat_ioc',
    targetId: input.tenantId,
    decision: 'ALLOW',
    summary: `Exported TLP-governed STIX 2.1 bundle (${out.exportedCount} IOCs, ${out.withheldByTlpCount} withheld, maxTlp=${input.maxTlpAllowed})`.slice(0, 390),
    correlationId: out.correlationId,
  });

  return out;
}

export async function createScoredVulnerability(input: {
  tenantId: string;
  cveId: string;
  titleEn: string;
  affectedProduct: string;
  assetId: string;
  assetIdentifier: string;
  assetCriticality: VulnAssetCriticality;
  cvssTenths: number;
  epssPercentile: number;
  kevListed: boolean;
  internetExposed: boolean;
  discoverySource: VulnDiscoverySource;
  authorizationGrantId: string;
  remediationNotes: string;
  actorRole: string;
}): Promise<{ vulnId: string; riskScore: number; priorityTier: VulnPriorityTier }> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const cleanCve = input.cveId.trim().toUpperCase();
  const scoreRes = await authFetch('/api/v1/vulnerabilities/score-risk', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      cveId: cleanCve,
      titleEn: input.titleEn.trim().slice(0, 200),
      affectedProduct: input.affectedProduct.trim().slice(0, 160),
      assetId: input.assetId,
      assetIdentifier: input.assetIdentifier.trim().slice(0, 255),
      assetCriticality: input.assetCriticality,
      cvssTenths: Math.min(100, Math.max(0, Math.round(input.cvssTenths))),
      epssPercentile: Math.min(100, Math.max(0, Math.round(input.epssPercentile))),
      kevListed: input.kevListed,
      internetExposed: input.internetExposed,
      discoverySource: input.discoverySource,
      authorizationGrantId: input.authorizationGrantId.trim().slice(0, 128),
    }),
  });
  if (!scoreRes.ok) throw new Error(await parseApiError(scoreRes));
  const scored = (await scoreRes.json()) as {
    correlationId: string;
    riskScore: number;
    priorityTier: VulnPriorityTier;
    slaDueAtMs: number;
    assessmentDigestSha256: string;
  };

  const vulnId = `vuln_${cleanCve.replace(/[^A-Z0-9]/g, '_')}_${Date.now()}_${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/vulnerabilities/${vulnId}`;
  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'vulnerabilities', vulnId), {
      tenantId: input.tenantId,
      cveId: cleanCve,
      titleEn: input.titleEn.trim().slice(0, 200),
      affectedProduct: input.affectedProduct.trim().slice(0, 160),
      assetId: input.assetId,
      assetIdentifier: input.assetIdentifier.trim().slice(0, 255),
      assetCriticality: input.assetCriticality,
      cvssTenths: Math.min(100, Math.max(0, Math.round(input.cvssTenths))),
      epssPercentile: Math.min(100, Math.max(0, Math.round(input.epssPercentile))),
      kevListed: input.kevListed,
      internetExposed: input.internetExposed,
      riskScore: scored.riskScore,
      priorityTier: scored.priorityTier,
      slaDueAtMs: scored.slaDueAtMs,
      discoverySource: input.discoverySource,
      authorizationGrantId: input.authorizationGrantId.trim().slice(0, 128),
      assessmentDigestSha256: scored.assessmentDigestSha256,
      status: 'OPEN',
      remediationNotes: input.remediationNotes.trim().slice(0, 500),
      riskAcceptedBy: '',
      riskAcceptanceReason: '',
      provenance: 'REAL',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'vuln.finding_registered',
    targetType: 'vulnerability',
    targetId: vulnId,
    decision: 'ALLOW',
    summary: `Registered ${cleanCve} on ${input.assetIdentifier} [Risk ${scored.riskScore}/100 · ${scored.priorityTier}]`.slice(0, 390),
    correlationId: scored.correlationId,
  });

  return { vulnId, riskScore: scored.riskScore, priorityTier: scored.priorityTier };
}

export async function updateVulnerabilityWorkflow(input: {
  tenantId: string;
  vuln: VulnerabilityFindingRecord;
  nextStatus: VulnStatus;
  remediationNotes: string;
  riskAcceptanceReason?: string;
  patchVerificationEvidence?: PatchVerificationEvidence;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const path = `tenants/${input.tenantId}/vulnerabilities/${input.vuln.id}`;
  if (input.nextStatus === 'RISK_ACCEPTED') {
    const cleanReason = (input.riskAcceptanceReason || '').trim().slice(0, 500);
    if (cleanReason.length < 8) {
      throw new Error('Dual-control risk acceptance requires a justification of at least 8 characters.');
    }
    try {
      await updateDoc(doc(db, 'tenants', input.tenantId, 'vulnerabilities', input.vuln.id), {
        status: 'RISK_ACCEPTED',
        riskAcceptedBy: uid,
        riskAcceptanceReason: cleanReason,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }

    await appendAuditEvent({
      tenantId: input.tenantId,
      actorRole: input.actorRole,
      action: 'vuln.risk_accepted',
      targetType: 'vulnerability',
      targetId: input.vuln.id,
      decision: 'ALLOW',
      summary: `Admin accepted risk on ${input.vuln.cveId} (${input.vuln.assetIdentifier}): ${cleanReason}`.slice(0, 390),
    });
    return;
  }

  let persistedNotes = input.remediationNotes.trim().slice(0, 500);
  let auditAction = 'vuln.status_updated';
  let auditSummary = `Updated ${input.vuln.cveId} status ${input.vuln.status} -> ${input.nextStatus}`;

  if (input.nextStatus === 'PATCH_VERIFIED') {
    const check = validatePatchVerificationEvidence(input.patchVerificationEvidence);
    if (!check.valid || !check.formattedProof) {
      throw new Error(
        check.reason ||
          'PATCH_VERIFIED requires authoritative verification evidence (method, reference, and 64-hex SHA-256 digest).',
      );
    }
    persistedNotes = check.formattedProof;
    auditAction = 'vuln.patch_verified';
    auditSummary = `Verified patch for ${input.vuln.cveId} (${input.vuln.assetIdentifier}) via ${input.patchVerificationEvidence!.verificationMethod} ref=${input.patchVerificationEvidence!.evidenceRef} sha256=${input.patchVerificationEvidence!.evidenceDigestSha256.slice(0, 16)}`;
  }

  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'vulnerabilities', input.vuln.id), {
      status: input.nextStatus,
      remediationNotes: persistedNotes,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: auditAction,
    targetType: 'vulnerability',
    targetId: input.vuln.id,
    decision: 'ALLOW',
    summary: auditSummary.slice(0, 390),
  });
}

export async function createRemediationCampaign(input: {
  tenantId: string;
  titleEn: string;
  titleBn: string;
  priorityTier: VulnPriorityTier;
  targetCveIds: string[];
  targetAssetIds: string[];
  ownerLabel: string;
  slaDays: number;
  notes: string;
  actorRole: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  const cleanCves = input.targetCveIds.map((s) => s.trim().toUpperCase()).filter(Boolean).slice(0, 12);
  const cleanAssets = input.targetAssetIds.map((s) => s.trim()).filter(Boolean).slice(0, 12);
  const totalCount = Math.max(1, cleanAssets.length || cleanCves.length || 1);
  const slaDueAtMs = Date.now() + Math.max(1, Math.min(365, Math.round(input.slaDays))) * 24 * 60 * 60 * 1000;

  const campaignId = `camp_${Date.now()}_${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/remediationCampaigns/${campaignId}`;
  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'remediationCampaigns', campaignId), {
      tenantId: input.tenantId,
      titleEn: input.titleEn.trim().slice(0, 200),
      titleBn: input.titleBn.trim().slice(0, 200),
      priorityTier: input.priorityTier,
      targetCveIds: cleanCves,
      targetAssetIds: cleanAssets,
      ownerLabel: input.ownerLabel.trim().slice(0, 120),
      status: 'PLANNED',
      slaDueAtMs,
      completedCount: 0,
      totalCount,
      notes: input.notes.trim().slice(0, 500),
      provenance: 'REAL',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'vuln.campaign_created',
    targetType: 'remediation_campaign',
    targetId: campaignId,
    decision: 'ALLOW',
    summary: `Created SLA remediation campaign "${input.titleEn.trim()}" [${input.priorityTier}, ${totalCount} targets]`.slice(0, 390),
  });

  return campaignId;
}

export async function updateRemediationCampaignProgress(input: {
  tenantId: string;
  campaign: RemediationCampaignRecord;
  status: RemediationCampaignStatus;
  completedCount: number;
  notes: string;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');
  const safeCompleted = Math.min(input.campaign.totalCount, Math.max(0, Math.round(input.completedCount)));
  const path = `tenants/${input.tenantId}/remediationCampaigns/${input.campaign.id}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'remediationCampaigns', input.campaign.id), {
      status: input.status,
      completedCount: safeCompleted,
      notes: input.notes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'vuln.campaign_updated',
    targetType: 'remediation_campaign',
    targetId: input.campaign.id,
    decision: 'ALLOW',
    summary: `Updated campaign "${input.campaign.titleEn}" -> ${input.status} (${safeCompleted}/${input.campaign.totalCount})`.slice(0, 390),
  });
}
