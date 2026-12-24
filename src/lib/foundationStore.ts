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
import type { CommandDomainSpec, PortalId as CanonicalPortalId } from '../shared/portalAccess';

export const AUDIT_GENESIS_PREV_HASH = '0'.repeat(64);
export const DEFAULT_PILOT_TENANT_ID = 'tenant-bd-sovereign-pilot';

export type ClassificationBoundary = 'PUBLIC' | 'OFFICIAL' | 'CONFIDENTIAL' | 'RESTRICTED';
export type AiClassificationTier = ClassificationBoundary | 'SECRET';

export type TenantRole =
  | 'PLATFORM_SUPER_ADMIN'
  | 'ORG_ADMIN'
  | 'SOC_MANAGER'
  | 'SOC_ANALYST'
  | 'DETECTION_ENGINEER'
  | 'FORENSIC_INVESTIGATOR'
  | 'AUDITOR'
  | 'CISO_VIEWER'
  | 'READ_ONLY';

export type OrgType =
  | 'ministry'
  | 'department'
  | 'agency'
  | 'bank'
  | 'nbfi'
  | 'telecom'
  | 'energy'
  | 'utility'
  | 'healthcare'
  | 'university'
  | 'transport'
  | 'private'
  | 'other';

export type OrgVerificationStatus =
  | 'CANDIDATE'
  | 'PENDING_REVIEW'
  | 'VERIFIED'
  | 'DISPUTED'
  | 'STALE';

export type RecordProvenance = 'REAL' | 'DEMO' | 'SIMULATED' | 'UNVERIFIED';

export interface ProvenanceMetadata {
  provenance: RecordProvenance;
  source: string;
  environment: string;
  lastUpdatedIso: string;
  freshnessState: 'LIVE' | 'DEMO_BASELINE' | 'STALE' | 'UNAVAILABLE';
}

export interface AuthorizedNavigationSummary {
  assignedPortals: CanonicalPortalId[];
  defaultPortal: CanonicalPortalId | null;
  authorizedModules: Partial<Record<CanonicalPortalId, string[]>>;
  assignmentSource: 'EXPLICIT' | 'ROLE_BOOTSTRAP' | 'NONE';
  isPlatformAdmin?: boolean;
  moduleGrants?: Array<{
    assignmentId: string;
    portalId: CanonicalPortalId;
    moduleId: string;
    tenantId: string;
    scopeType: 'STANDARD' | 'TEMPORARY' | 'EMERGENCY';
    expiresAtIso?: string;
  }>;
  portalLabels?: Array<{
    id: CanonicalPortalId;
    titleEn: string;
    titleBn: string;
    route: string;
  }>;
  assignments?: Array<{
    id: string;
    portalId: CanonicalPortalId;
    tenantId: string;
    scopeType: 'STANDARD' | 'TEMPORARY' | 'EMERGENCY';
    authorizedModules: string[];
    expiresAtIso?: string;
  }>;
}

export interface VerifiedSessionResponse {
  provenance: 'REAL';
  phase: string;
  trustZone: string;
  correlationId: string;
  navigation?: AuthorizedNavigationSummary;
  identity: {
    uid: string;
    email: string;
    emailVerified: boolean;
    displayName: string;
    isPlatformAdmin: boolean;
    roles: string[];
    tenantRoles?: Record<string, string[]>;
    roleSource?: string;
    activeBreakGlassId?: string | null;
    mfaVerified?: boolean;
    mfaMethod?: string;
    issuedAtIso: string;
    expiresAtIso: string;
    assignedPortals?: CanonicalPortalId[];
    defaultPortal?: CanonicalPortalId | null;
    authorizedModules?: Partial<Record<CanonicalPortalId, string[]>>;
    assignmentSource?: 'EXPLICIT' | 'ROLE_BOOTSTRAP' | 'NONE';
  };
}

export interface PlatformReadinessResponse {
  provenance: 'REAL';
  phase: string;
  correlationId: string;
  verifiedAt: string;
  aiProviderConfigured: boolean;
  rateLimiterHealth?: {
    mode: 'redis' | 'memory';
    distributedReady: boolean;
    healthy: boolean;
    lastError: string | null;
  };
  activeControls: { id: string; status: string; detail: string }[];
  gatedPhases: { phase: number; name: string; status: string }[];
}

export interface TenantRecord {
  tenantId: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  classificationBoundary: ClassificationBoundary;
  status: 'ACTIVE' | 'SUSPENDED';
  ownerId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TenantMembershipRecord {
  tenantId: string;
  memberUid: string;
  displayLabel: string;
  role: TenantRole;
  status: 'ACTIVE' | 'REVOKED';
  grantedBy: string;
  reason: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OrganizationRecord {
  id: string;
  tenantId: string;
  code: string;
  nameEn: string;
  nameBn: string;
  orgType: OrgType;
  sector: string;
  isCii: boolean;
  verificationStatus: OrgVerificationStatus;
  provenance: RecordProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AuditEventRecord {
  id: string;
  tenantId: string;
  sequence: number;
  correlationId: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  decision: 'ALLOW' | 'DENY';
  summary: string;
  prevHash: string;
  entryHash: string;
  createdAtMs: number;
}

export interface AuditForensicDiff {
  sequence: number;
  reason: string;
  storedEntryHash: string;
  recomputedEntryHash: string;
  storedPrevHash: string;
  expectedPrevHash: string;
  prevSequence: number | null;
  prevEntryHash: string | null;
  nextSequence: number | null;
  nextPrevHash: string | null;
  nextLinksToStoredHash: boolean | null;
  canonicalPayload: string;
  storedPayload: {
    tenantId: string;
    sequence: number;
    correlationId: string;
    actorUid: string;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string;
    decision: 'ALLOW' | 'DENY';
    summary: string;
    prevHash: string;
  };
  diagnosticVerdict:
    | 'CANONICALIZATION_DRIFT_SUSPECTED'
    | 'TAMPER_OR_DRIFT_UNEXPLAINED'
    | 'LINKAGE_OR_SEQUENCE_VIOLATION';
  driftHint: string;
  forensicSnapshotSha256: string;
}

export interface AuditVerifyResult {
  provenance: 'REAL';
  tenantId: string;
  status: 'VERIFIED' | 'TAMPER_DETECTED';
  checkedCount: number;
  orphanedDuplicatesCount?: number;
  orphanedDuplicatesPruned?: number;
  brokenSequences: { sequence: number; reason: string }[];
  forensicDiffs?: AuditForensicDiff[];
  headHash: string;
  checkpointRootSha256: string;
  hmacSignature?: string | null;
  verifiedAt: string;
  correlationId: string;
}

export interface AiInvocationRecord {
  id: string;
  tenantId: string;
  actorUid: string;
  mode: 'forensic_report' | 'stride_assessment' | 'gate_audit' | 'sigma_draft';
  scenarioKey: string;
  classificationTier: AiClassificationTier;
  redactedCount: number;
  inputSha256: string;
  outputSha256: string;
  modelId: string;
  promptVersion: string;
  reviewStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewedBy: string;
  reviewNotes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  return Date.now();
}

function makeShortHex(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function parseApiError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as {
      detail?: unknown;
      error?: unknown;
      title?: unknown;
      correlation_id?: unknown;
      fieldErrors?: unknown;
    };
    const fieldMsg =
      body && body.fieldErrors && typeof body.fieldErrors === 'object'
        ? Object.entries(body.fieldErrors as Record<string, unknown>)
            .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
            .map(([k, v]) => `${k}: ${String(v).trim()}`)
            .join('; ')
        : '';
    const detail = typeof body?.detail === 'string' ? body.detail.trim() : '';
    const errText = typeof body?.error === 'string' ? body.error.trim() : '';
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const corr = typeof body?.correlation_id === 'string' && body.correlation_id.trim()
      ? ` [${body.correlation_id.trim()}]`
      : '';
    const base = detail || errText || title;
    if (base && fieldMsg && !base.includes(fieldMsg)) {
      return `${base} (${fieldMsg})${corr}`;
    }
    if (base) {
      return `${base}${corr}`;
    }
    if (fieldMsg) {
      return `${fieldMsg}${corr}`;
    }
  } catch {
    // Non-JSON error body
  }
  return `Request failed with HTTP ${res.status}`;
}

export async function fetchVerifiedSession(): Promise<VerifiedSessionResponse> {
  const res = await authFetch('/api/v1/me');
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  return (await res.json()) as VerifiedSessionResponse;
}

export async function fetchPlatformReadiness(): Promise<PlatformReadinessResponse> {
  const res = await authFetch('/api/v1/platform/readiness');
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  return (await res.json()) as PlatformReadinessResponse;
}

export interface FirestoreAdminAuthority {
  isFirestorePlatformAdmin: boolean;
  isFirestoreTenantAdmin: boolean;
  membershipRole: TenantRole | null;
}

export async function resolveFirestoreTenantAdmin(tenantId: string): Promise<FirestoreAdminAuthority> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) {
    return { isFirestorePlatformAdmin: false, isFirestoreTenantAdmin: false, membershipRole: null };
  }

  let isFirestorePlatformAdmin = false;
  let isFirestoreTenantAdmin = false;
  let membershipRole: TenantRole | null = null;

  try {
    const adminSnap = await getDoc(doc(db, 'platformAdmins', uid));
    if (adminSnap.exists()) {
      const data = adminSnap.data();
      if (data.status === 'ACTIVE' && data.role === 'PLATFORM_SUPER_ADMIN') {
        isFirestorePlatformAdmin = true;
        isFirestoreTenantAdmin = true;
        membershipRole = 'PLATFORM_SUPER_ADMIN';
      }
    }
  } catch {
    // Non-admin users do not have an active platformAdmins document
  }

  if (tenantId) {
    try {
      const memSnap = await getDoc(doc(db, 'tenants', tenantId, 'memberships', uid));
      if (memSnap.exists()) {
        const data = memSnap.data();
        if (data.status === 'ACTIVE' && typeof data.role === 'string') {
          const role = data.role as TenantRole;
          membershipRole = membershipRole ?? role;
          if (role === 'PLATFORM_SUPER_ADMIN' || role === 'ORG_ADMIN') {
            isFirestoreTenantAdmin = true;
          }
        }
      }
    } catch {
      // Membership document may not exist for this tenant
    }
  }

  return { isFirestorePlatformAdmin, isFirestoreTenantAdmin, membershipRole };
}

export async function listAccessibleTenants(isPlatformAdmin: boolean): Promise<TenantRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) return [];
  const path = 'tenants';
  try {
    const fsAdmin = isPlatformAdmin
      ? await resolveFirestoreTenantAdmin('')
      : { isFirestorePlatformAdmin: false };
    const q = fsAdmin.isFirestorePlatformAdmin
      ? query(collection(db, 'tenants'), limit(100))
      : query(collection(db, 'tenants'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const items: TenantRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        tenantId: String(data.tenantId || d.id),
        slug: String(data.slug || d.id),
        nameEn: String(data.nameEn || ''),
        nameBn: String(data.nameBn || ''),
        classificationBoundary: (data.classificationBoundary || 'OFFICIAL') as ClassificationBoundary,
        status: (data.status || 'ACTIVE') as 'ACTIVE' | 'SUSPENDED',
        ownerId: String(data.ownerId || ''),
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });

    // For non-owner members, check direct membership on pilot tenant before reading tenant metadata
    if (!fsAdmin.isFirestorePlatformAdmin && !items.some((t) => t.tenantId === DEFAULT_PILOT_TENANT_ID)) {
      try {
        const memberSnap = await getDoc(
          doc(db, 'tenants', DEFAULT_PILOT_TENANT_ID, 'memberships', uid),
        );
        if (memberSnap.exists() && memberSnap.data()?.status === 'ACTIVE') {
          const pilotSnap = await getDoc(doc(db, 'tenants', DEFAULT_PILOT_TENANT_ID));
          if (pilotSnap.exists()) {
            const data = pilotSnap.data();
            items.push({
              tenantId: String(data.tenantId || pilotSnap.id),
              slug: String(data.slug || pilotSnap.id),
              nameEn: String(data.nameEn || ''),
              nameBn: String(data.nameBn || ''),
              classificationBoundary: (data.classificationBoundary || 'OFFICIAL') as ClassificationBoundary,
              status: (data.status || 'ACTIVE') as 'ACTIVE' | 'SUSPENDED',
              ownerId: String(data.ownerId || ''),
              createdAtMs: toMs(data.createdAt),
              updatedAtMs: toMs(data.updatedAt),
            });
          }
        }
      } catch {
        // Pilot tenant does not exist or user has no active membership; ignore cleanly
      }
    }

    return items.sort((a, b) => a.createdAtMs - b.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createSovereignTenant(input: {
  tenantId: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  classificationBoundary: ClassificationBoundary;
  actorDisplayLabel: string;
}): Promise<TenantRecord> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const tenantId = input.tenantId.trim();
  const tenantPath = `tenants/${tenantId}`;
  try {
    await setDoc(doc(db, 'tenants', tenantId), {
      tenantId,
      slug: input.slug.trim().toLowerCase(),
      nameEn: input.nameEn.trim(),
      nameBn: input.nameBn.trim(),
      classificationBoundary: input.classificationBoundary,
      status: 'ACTIVE',
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, tenantPath);
  }

  // Create initial admin membership for the creator
  const memberPath = `tenants/${tenantId}/memberships/${uid}`;
  try {
    await setDoc(doc(db, 'tenants', tenantId, 'memberships', uid), {
      tenantId,
      memberUid: uid,
      displayLabel: input.actorDisplayLabel.trim().slice(0, 100) || 'Platform Administrator',
      role: 'PLATFORM_SUPER_ADMIN',
      status: 'ACTIVE',
      grantedBy: uid,
      reason: 'Initial tenant bootstrap administrator binding',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, memberPath);
  }

  // Append Genesis WORM audit event (#1)
  await appendAuditEvent({
    tenantId,
    actorRole: 'PLATFORM_SUPER_ADMIN',
    action: 'tenant.created',
    targetType: 'tenant',
    targetId: tenantId,
    decision: 'ALLOW',
    summary: `Initialized sovereign tenant boundary ${input.slug} (${input.classificationBoundary})`,
  });

  return {
    tenantId,
    slug: input.slug.trim().toLowerCase(),
    nameEn: input.nameEn.trim(),
    nameBn: input.nameBn.trim(),
    classificationBoundary: input.classificationBoundary,
    status: 'ACTIVE',
    ownerId: uid,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function listTenantMemberships(tenantId: string): Promise<TenantMembershipRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/memberships`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'memberships'),
      where('tenantId', '==', tenantId),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          tenantId: String(data.tenantId),
          memberUid: String(data.memberUid || d.id),
          displayLabel: String(data.displayLabel || ''),
          role: data.role as TenantRole,
          status: data.status as 'ACTIVE' | 'REVOKED',
          grantedBy: String(data.grantedBy || ''),
          reason: String(data.reason || ''),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertTenantMembership(input: {
  tenantId: string;
  memberUid: string;
  displayLabel: string;
  role: TenantRole;
  status: 'ACTIVE' | 'REVOKED';
  reason: string;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const memberUid = input.memberUid.trim();
  const path = `tenants/${input.tenantId}/memberships/${memberUid}`;
  const ref = doc(db, 'tenants', input.tenantId, 'memberships', memberUid);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayLabel: input.displayLabel.trim(),
        role: input.role,
        status: input.status,
        reason: input.reason.trim(),
        grantedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        tenantId: input.tenantId,
        memberUid,
        displayLabel: input.displayLabel.trim(),
        role: input.role,
        status: input.status,
        grantedBy: uid,
        reason: input.reason.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: input.status === 'REVOKED' ? 'rbac.role_revoked' : 'rbac.role_assigned',
    targetType: 'membership',
    targetId: memberUid,
    decision: 'ALLOW',
    summary: `Set ${input.displayLabel} role to ${input.role} (${input.status}): ${input.reason}`.slice(0, 390),
  });
}

export async function listTenantOrganizations(tenantId: string): Promise<OrganizationRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/organizations`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'organizations'),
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
          code: String(data.code),
          nameEn: String(data.nameEn),
          nameBn: String(data.nameBn),
          orgType: data.orgType as OrgType,
          sector: String(data.sector),
          isCii: Boolean(data.isCii),
          verificationStatus: data.verificationStatus as OrgVerificationStatus,
          provenance: data.provenance as RecordProvenance,
          createdBy: String(data.createdBy),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createTenantOrganization(input: {
  tenantId: string;
  code: string;
  nameEn: string;
  nameBn: string;
  orgType: OrgType;
  sector: string;
  isCii: boolean;
  provenance: RecordProvenance;
  actorRole: string;
}): Promise<string> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const normalizedCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, '-');
  const orgId = `org-${normalizedCode.toLowerCase()}-${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/organizations/${orgId}`;

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'organizations', orgId), {
      tenantId: input.tenantId,
      code: normalizedCode,
      nameEn: input.nameEn.trim(),
      nameBn: input.nameBn.trim(),
      orgType: input.orgType,
      sector: input.sector.trim(),
      isCii: input.isCii,
      verificationStatus: 'CANDIDATE',
      provenance: input.provenance,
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
    action: 'organization.created',
    targetType: 'organization',
    targetId: orgId,
    decision: 'ALLOW',
    summary: `Registered candidate organization ${normalizedCode} (${input.nameEn}) with provenance ${input.provenance}`.slice(0, 390),
  });

  return orgId;
}

export async function updateOrganizationVerification(input: {
  tenantId: string;
  orgId: string;
  code: string;
  verificationStatus: OrgVerificationStatus;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');
  const path = `tenants/${input.tenantId}/organizations/${input.orgId}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'organizations', input.orgId), {
      verificationStatus: input.verificationStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'organization.status_updated',
    targetType: 'organization',
    targetId: input.orgId,
    decision: 'ALLOW',
    summary: `Updated organization ${input.code} verification status to ${input.verificationStatus}`.slice(0, 390),
  });
}

export async function deleteTenantOrganization(input: {
  tenantId: string;
  orgId: string;
  code: string;
  verificationStatus: OrgVerificationStatus;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const path = `tenants/${input.tenantId}/organizations/${input.orgId}`;
  try {
    await deleteDoc(doc(db, 'tenants', input.tenantId, 'organizations', input.orgId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'organization.deleted',
    targetType: 'organization',
    targetId: input.orgId,
    decision: 'ALLOW',
    summary: `Deleted organization ${input.code} (${input.verificationStatus}) from tenant registry`.slice(0, 390),
  });
}

function canonicalizeAuditChain(rawEvents: AuditEventRecord[]): AuditEventRecord[] {
  if (rawEvents.length <= 1) return rawEvents;

  // Group by sequence number
  const bySeq = new Map<number, AuditEventRecord[]>();
  for (const ev of rawEvents) {
    const list = bySeq.get(ev.sequence) || [];
    list.push(ev);
    bySeq.set(ev.sequence, list);
  }

  const distinctSeqs = Array.from(bySeq.keys()).sort((a, b) => a - b);
  const canonical: AuditEventRecord[] = [];
  let currentPrevHash = AUDIT_GENESIS_PREV_HASH;

  for (let i = 0; i < distinctSeqs.length; i++) {
    const seq = distinctSeqs[i];
    const candidates = bySeq.get(seq)!;

    // Look for candidates matching current chain pointer
    const matchingPrev = candidates.filter((c) => c.prevHash === currentPrevHash);
    let chosen: AuditEventRecord | undefined;

    if (matchingPrev.length === 1) {
      chosen = matchingPrev[0];
    } else if (matchingPrev.length > 1) {
      // If multiple candidates share currentPrevHash (concurrent branch):
      // Look forward to see which candidate connects to seq + 1
      const nextSeqCandidates = bySeq.get(seq + 1);
      if (nextSeqCandidates && nextSeqCandidates.length > 0) {
        chosen = matchingPrev.find((c) =>
          nextSeqCandidates.some((next) => next.prevHash === c.entryHash),
        );
      }
      if (!chosen) {
        // Fallback to latest creation
        chosen = [...matchingPrev].sort((a, b) => b.createdAtMs - a.createdAtMs)[0];
      }
    } else {
      // Fallback if sequence gap or genesis
      chosen = candidates[0];
    }

    if (chosen) {
      canonical.push(chosen);
      currentPrevHash = chosen.entryHash;
    }
  }

  return canonical;
}

export async function listRawAuditEvents(tenantId: string): Promise<AuditEventRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/auditEvents`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'auditEvents'),
      where('tenantId', '==', tenantId),
      limit(500),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId),
          sequence: Number(data.sequence),
          correlationId: String(data.correlationId),
          actorUid: String(data.actorUid),
          actorRole: String(data.actorRole),
          action: String(data.action),
          targetType: String(data.targetType),
          targetId: String(data.targetId),
          decision: data.decision as 'ALLOW' | 'DENY',
          summary: String(data.summary),
          prevHash: String(data.prevHash),
          entryHash: String(data.entryHash),
          createdAtMs: toMs(data.createdAt),
        };
      })
      .sort((a, b) => a.sequence - b.sequence || a.createdAtMs - b.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listAuditEvents(tenantId: string): Promise<AuditEventRecord[]> {
  const mapped = await listRawAuditEvents(tenantId);
  return canonicalizeAuditChain(mapped);
}

// In-flight per-tenant queue ensuring serial execution of appendAuditEvent calls within the client session
const auditAppendQueues = new Map<string, Promise<unknown>>();

async function doAppendAuditEvent(input: {
  tenantId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  decision: 'ALLOW' | 'DENY';
  summary: string;
  correlationId?: string;
}): Promise<AuditEventRecord> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');
  const existing = await listAuditEvents(input.tenantId);
  const last = existing.length > 0 ? existing[existing.length - 1] : null;
  const sequence = last ? last.sequence + 1 : 1;
  const prevHash = last ? last.entryHash : AUDIT_GENESIS_PREV_HASH;

  // Compute canonical SHA-256 entryHash server-side using verified session actorUid
  const hashRes = await authFetch('/api/v1/audit/hash-entry', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      sequence,
      correlationId: input.correlationId,
      actorRole: input.actorRole,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      decision: input.decision,
      summary: input.summary,
      prevHash,
    }),
  });

  if (!hashRes.ok) {
    throw new Error(await parseApiError(hashRes));
  }

  const hashData = (await hashRes.json()) as {
    actorUid: string;
    correlationId: string;
    entryHash: string;
  };

  const eventId = `evt-${String(sequence).padStart(6, '0')}-${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/auditEvents/${eventId}`;

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'auditEvents', eventId), {
      tenantId: input.tenantId,
      sequence,
      correlationId: hashData.correlationId,
      actorUid: hashData.actorUid,
      actorRole: input.actorRole,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      decision: input.decision,
      summary: input.summary,
      prevHash,
      entryHash: hashData.entryHash,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    id: eventId,
    tenantId: input.tenantId,
    sequence,
    correlationId: hashData.correlationId,
    actorUid: hashData.actorUid,
    actorRole: input.actorRole,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    decision: input.decision,
    summary: input.summary,
    prevHash,
    entryHash: hashData.entryHash,
    createdAtMs: Date.now(),
  };
}

export async function appendAuditEvent(input: {
  tenantId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  decision: 'ALLOW' | 'DENY';
  summary: string;
  correlationId?: string;
}): Promise<AuditEventRecord> {
  const previous = auditAppendQueues.get(input.tenantId) || Promise.resolve();
  let release: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  auditAppendQueues.set(input.tenantId, current);

  try {
    await previous.catch(() => {});
    return await doAppendAuditEvent(input);
  } finally {
    release!();
    if (auditAppendQueues.get(input.tenantId) === current) {
      auditAppendQueues.delete(input.tenantId);
    }
  }
}

export async function verifyTenantAuditChain(
  tenantId: string,
  events: AuditEventRecord[],
): Promise<AuditVerifyResult> {
  const res = await authFetch('/api/v1/audit/verify-jobs', {
    method: 'POST',
    body: JSON.stringify({
      tenantId,
      events: events.map((e) => ({
        tenantId: e.tenantId,
        sequence: e.sequence,
        correlationId: e.correlationId,
        actorUid: e.actorUid,
        actorRole: e.actorRole,
        action: e.action,
        targetType: e.targetType,
        targetId: e.targetId,
        decision: e.decision,
        summary: e.summary,
        prevHash: e.prevHash,
        entryHash: e.entryHash,
      })),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }

  return (await res.json()) as AuditVerifyResult;
}

export async function reconcileTenantAuditChain(tenantId: string): Promise<AuditVerifyResult> {
  const rawEvents = await listRawAuditEvents(tenantId);
  const res = await authFetch('/api/v1/audit/reconcile-chain', {
    method: 'POST',
    body: JSON.stringify({
      tenantId,
      events: rawEvents.map((e) => ({
        tenantId: e.tenantId,
        sequence: e.sequence,
        correlationId: e.correlationId,
        actorUid: e.actorUid,
        actorRole: e.actorRole,
        action: e.action,
        targetType: e.targetType,
        targetId: e.targetId,
        decision: e.decision,
        summary: e.summary,
        prevHash: e.prevHash,
        entryHash: e.entryHash,
      })),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }

  return (await res.json()) as AuditVerifyResult;
}

/**
 * Append-only WORM policy response for a verified integrity violation.
 * Preserves all historical rows untouched and records a forensic incident entry.
 */
export async function recordWormTamperIncident(input: {
  tenantId: string;
  actorRole: string;
  verifyResult: AuditVerifyResult;
}): Promise<AuditEventRecord> {
  const seqList = input.verifyResult.brokenSequences
    .map((b) => `seq-${b.sequence}`)
    .slice(0, 6)
    .join(',');
  const primaryDiff = input.verifyResult.forensicDiffs?.[0];
  const snapshotTag = primaryDiff
    ? ` snapshot=${primaryDiff.forensicSnapshotSha256.slice(0, 16)} verdict=${primaryDiff.diagnosticVerdict}`
    : '';
  return appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: 'audit.tamper_incident_recorded',
    targetType: 'audit_chain',
    targetId: (seqList || 'chain-integrity').slice(0, 120),
    decision: 'DENY',
    summary: `WORM integrity alert logged (${input.verifyResult.brokenSequences.length} violation(s) at ${seqList || 'unknown'}; root=${input.verifyResult.checkpointRootSha256.slice(0, 16)}; corr=${input.verifyResult.correlationId}${snapshotTag}). Historical rows preserved untouched.`.slice(
      0,
      390,
    ),
  });
}

export async function listAiInvocations(tenantId: string): Promise<AiInvocationRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/aiInvocations`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'aiInvocations'),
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
          actorUid: String(data.actorUid),
          mode: data.mode as AiInvocationRecord['mode'],
          scenarioKey: String(data.scenarioKey),
          classificationTier: data.classificationTier as AiClassificationTier,
          redactedCount: Number(data.redactedCount || 0),
          inputSha256: String(data.inputSha256),
          outputSha256: String(data.outputSha256),
          modelId: String(data.modelId),
          promptVersion: String(data.promptVersion),
          reviewStatus: data.reviewStatus as AiInvocationRecord['reviewStatus'],
          reviewedBy: String(data.reviewedBy || ''),
          reviewNotes: String(data.reviewNotes || ''),
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordAiInvocation(input: {
  tenantId: string;
  mode: AiInvocationRecord['mode'];
  scenarioKey: string;
  classificationTier: AiClassificationTier;
  redactedCount?: number;
  inputSha256: string;
  outputSha256: string;
  modelId: string;
  promptVersion: string;
  actorRole: string;
}): Promise<string> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const zeroHash = '0'.repeat(64);
  const normalizeHash = (val: unknown): string => {
    const clean = String(val ?? '').trim().toLowerCase();
    return /^[0-9a-f]{64}$/.test(clean) ? clean : zeroHash;
  };
  const safeScenarioKey = String(input.scenarioKey || 'custom').trim().slice(0, 64) || 'custom';
  const safeRedactedCount = Math.max(
    0,
    Math.min(500, Math.trunc(Number(input.redactedCount ?? 0) || 0)),
  );
  const safeInputSha256 = normalizeHash(input.inputSha256);
  const safeOutputSha256 = normalizeHash(input.outputSha256);
  const rawModelId = String(input.modelId || 'gemini-2.5-flash').trim().slice(0, 80);
  const safeModelId = rawModelId.length >= 2 ? rawModelId : 'gemini-2.5-flash';
  const rawPromptVersion = String(input.promptVersion || 'v1.1-sovereign-hardened').trim().slice(0, 32);
  const safePromptVersion = rawPromptVersion.length >= 2 ? rawPromptVersion : 'v1.1-sovereign-hardened';
  const safeActorRole = String(input.actorRole || 'SOC_ANALYST').trim().slice(0, 64) || 'SOC_ANALYST';

  const invocationId = `ai-${Date.now()}-${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/aiInvocations/${invocationId}`;

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'aiInvocations', invocationId), {
      tenantId: input.tenantId,
      actorUid: uid,
      mode: input.mode,
      scenarioKey: safeScenarioKey,
      classificationTier: input.classificationTier,
      redactedCount: safeRedactedCount,
      inputSha256: safeInputSha256,
      outputSha256: safeOutputSha256,
      modelId: safeModelId,
      promptVersion: safePromptVersion,
      reviewStatus: 'PENDING_REVIEW',
      reviewedBy: '',
      reviewNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: safeActorRole,
    action: 'ai.invocation_recorded',
    targetType: 'ai_invocation',
    targetId: invocationId,
    decision: 'ALLOW',
    summary: `Sovereign AI ${input.mode} (${input.classificationTier}, redacted=${safeRedactedCount}) awaiting human review`.slice(0, 390),
  });

  return invocationId;
}

export async function reviewAiInvocation(input: {
  tenantId: string;
  invocationId: string;
  decision: 'APPROVED' | 'REJECTED';
  reviewNotes: string;
  actorRole: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const path = `tenants/${input.tenantId}/aiInvocations/${input.invocationId}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'aiInvocations', input.invocationId), {
      reviewStatus: input.decision,
      reviewedBy: uid,
      reviewNotes: input.reviewNotes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: input.actorRole,
    action: input.decision === 'APPROVED' ? 'ai.output_approved' : 'ai.output_rejected',
    targetType: 'ai_invocation',
    targetId: input.invocationId,
    decision: input.decision === 'APPROVED' ? 'ALLOW' : 'DENY',
    summary: `Human analyst ${input.decision} AI invocation ${input.invocationId}: ${input.reviewNotes}`.slice(0, 390),
  });
}

// ============================================================
// SERVER IDENTITY GOVERNANCE, ROLE REQUESTS & BREAK-GLASS API
// ============================================================

export type ServerRole = TenantRole | 'AUTHENTICATED_OPERATOR';

export interface ServerRoleBindingRecord {
  id: string;
  uid: string;
  tenantId: string;
  roles: ServerRole[];
  status: 'ACTIVE' | 'REVOKED';
  mfaRequired: boolean;
  grantedByUid: string;
  grantedAtIso: string;
  revokedByUid?: string;
  revokedAtIso?: string;
  reason: string;
}

export interface ServerRoleRequestRecord {
  id: string;
  targetUid: string;
  tenantId: string;
  roles: ServerRole[];
  justification: string;
  mfaRequired: boolean;
  requestedByUid: string;
  requestedByDisplayLabel?: string;
  requestedAtIso: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  decidedByUid?: string;
  decidedAtIso?: string;
  reviewNotes?: string;
  resultingBindingId?: string;
}

export interface ServerBreakGlassGrantRecord {
  id: string;
  uid: string;
  tenantId: string;
  roles: ServerRole[];
  reason: string;
  incidentTicketRef: string;
  issuedByUid: string;
  issuedAtIso: string;
  expiresAtIso: string;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  revokedByUid?: string;
  revokedAtIso?: string;
  reviewedByUid?: string;
  reviewedAtIso?: string;
  reviewNotes?: string;
}

export interface ServerIdentityAuditRecord {
  id: string;
  timestampIso: string;
  eventType: string;
  actorUid: string;
  targetUid: string;
  tenantId: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

export interface ServerGovernanceSnapshot {
  provenance: 'REAL';
  correlationId: string;
  roleBindings: ServerRoleBindingRecord[];
  roleRequests: ServerRoleRequestRecord[];
  breakGlassGrants: ServerBreakGlassGrantRecord[];
  recentAuditEvents: ServerIdentityAuditRecord[];
}

function buildGovernanceHeaders(mfaAssertion?: string): Record<string, string> {
  const clean = mfaAssertion?.trim();
  return clean ? { 'X-GovShield-Mfa-Assertion': clean } : {};
}

export async function listServerRoleRequests(): Promise<ServerRoleRequestRecord[]> {
  const res = await authFetch('/api/v1/roles/requests');
  if (!res.ok) throw new Error(await parseApiError(res));
  const json = (await res.json()) as { requests?: ServerRoleRequestRecord[] };
  return Array.isArray(json.requests) ? json.requests : [];
}

export async function submitServerRoleRequest(input: {
  targetUid: string;
  tenantId: string;
  roles: ServerRole[];
  justification: string;
  mfaRequired?: boolean;
}): Promise<ServerRoleRequestRecord> {
  const res = await authFetch('/api/v1/roles/requests', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const json = (await res.json()) as { request: ServerRoleRequestRecord };
  return json.request;
}

export async function fetchServerRoleGovernance(): Promise<ServerGovernanceSnapshot> {
  const res = await authFetch('/api/v1/admin/roles');
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as ServerGovernanceSnapshot;
}

export async function decideServerRoleRequest(input: {
  requestId: string;
  decision: 'APPROVE' | 'REJECT';
  reviewNotes: string;
  mfaAssertion?: string;
}): Promise<{ request: ServerRoleRequestRecord; binding?: ServerRoleBindingRecord }> {
  const res = await authFetch(`/api/v1/admin/roles/requests/${encodeURIComponent(input.requestId)}/decision`, {
    method: 'POST',
    headers: buildGovernanceHeaders(input.mfaAssertion),
    body: JSON.stringify({
      decision: input.decision,
      reviewNotes: input.reviewNotes,
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as { request: ServerRoleRequestRecord; binding?: ServerRoleBindingRecord };
}

export async function grantServerRole(input: {
  targetUid: string;
  tenantId: string;
  roles: ServerRole[];
  reason: string;
  mfaRequired?: boolean;
  mfaAssertion?: string;
}): Promise<ServerRoleBindingRecord> {
  const res = await authFetch('/api/v1/admin/roles/grant', {
    method: 'POST',
    headers: buildGovernanceHeaders(input.mfaAssertion),
    body: JSON.stringify({
      targetUid: input.targetUid,
      tenantId: input.tenantId,
      roles: input.roles,
      reason: input.reason,
      mfaRequired: input.mfaRequired,
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const json = (await res.json()) as { binding: ServerRoleBindingRecord };
  return json.binding;
}

export async function revokeServerRole(input: {
  bindingId: string;
  reason: string;
  mfaAssertion?: string;
}): Promise<ServerRoleBindingRecord> {
  const res = await authFetch('/api/v1/admin/roles/revoke', {
    method: 'POST',
    headers: buildGovernanceHeaders(input.mfaAssertion),
    body: JSON.stringify({
      bindingId: input.bindingId,
      reason: input.reason,
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const json = (await res.json()) as { binding: ServerRoleBindingRecord };
  return json.binding;
}

export async function issueServerBreakGlass(input: {
  targetUid: string;
  tenantId: string;
  roles: ServerRole[];
  reason: string;
  incidentTicketRef: string;
  ttlMinutes: number;
  mfaAssertion?: string;
}): Promise<ServerBreakGlassGrantRecord> {
  const res = await authFetch('/api/v1/admin/break-glass', {
    method: 'POST',
    headers: buildGovernanceHeaders(input.mfaAssertion),
    body: JSON.stringify({
      targetUid: input.targetUid,
      tenantId: input.tenantId,
      roles: input.roles,
      reason: input.reason,
      incidentTicketRef: input.incidentTicketRef,
      ttlMinutes: input.ttlMinutes,
    }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const json = (await res.json()) as { grant: ServerBreakGlassGrantRecord };
  return json.grant;
}

export async function revokeServerBreakGlass(input: {
  grantId: string;
  reason: string;
  mfaAssertion?: string;
}): Promise<ServerBreakGlassGrantRecord> {
  const res = await authFetch(`/api/v1/admin/break-glass/${encodeURIComponent(input.grantId)}/revoke`, {
    method: 'POST',
    headers: buildGovernanceHeaders(input.mfaAssertion),
    body: JSON.stringify({ reason: input.reason }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const json = (await res.json()) as { grant: ServerBreakGlassGrantRecord };
  return json.grant;
}

export async function reviewServerBreakGlass(input: {
  grantId: string;
  reviewNotes: string;
  mfaAssertion?: string;
}): Promise<ServerBreakGlassGrantRecord> {
  const res = await authFetch(`/api/v1/admin/break-glass/${encodeURIComponent(input.grantId)}/review`, {
    method: 'POST',
    headers: buildGovernanceHeaders(input.mfaAssertion),
    body: JSON.stringify({ reviewNotes: input.reviewNotes }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const json = (await res.json()) as { grant: ServerBreakGlassGrantRecord };
  return json.grant;
}

// ============================================================
// ASSIGNED-PORTAL-ONLY ACCESS CONTROL & COMMAND OVERVIEW API
// ============================================================

export interface PortalAssignmentRecordClient {
  id: string;
  uid: string;
  tenantId: string;
  portalId: CanonicalPortalId;
  authorizedModules: string[];
  scopeType: 'STANDARD' | 'TEMPORARY' | 'EMERGENCY';
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  grantedByUid: string;
  approvedByUid?: string;
  grantedAtIso: string;
  reason: string;
  expiresAtIso?: string;
  incidentTicketRef?: string;
  revokedByUid?: string;
  revokedAtIso?: string;
  revokeReason?: string;
}

export interface PortalAssignmentsSnapshot {
  provenance: 'REAL';
  correlationId: string;
  assignments: PortalAssignmentRecordClient[];
  portalCatalog: Partial<Record<CanonicalPortalId, string[]>>;
  commandDomains?: CommandDomainSpec[];
  summary?: {
    total: number;
    active: number;
    expiringSoon24h: number;
    expired: number;
    revoked: number;
    emergency: number;
    denialEvents: number;
  };
  portalAuditEvents: ServerIdentityAuditRecord[];
}

export interface CommandOverviewResponse {
  provenance: 'REAL';
  trustZone: string;
  correlationId: string;
  tenantId: string;
  domains: CommandDomainSpec[];
  metrics: {
    openAlerts: number;
    activeIncidents: number;
    openForensicCases: number;
    deployedDetections: number;
    pendingApprovals: number;
    activePolicies: number;
    openHighRisks: number;
    verifiedComplianceProfiles: number;
    pqcAssetsTracked: number;
    backupsVerified: number;
    totalBackups: number;
    bulletinsCount: number;
    recentPortalDenials: number;
  };
  killSwitchSummary: {
    globalDisabled: boolean;
    externalEgressDisabled: boolean;
    configVersion: number;
  };
  rateLimiterReady: boolean;
  telemetryStatus: 'ACTIVE' | 'CONNECTED_EMPTY_TENANT';
  fetchedAtIso: string;
}

export async function fetchAuthorizedNavigation(tenantId?: string): Promise<AuthorizedNavigationSummary> {
  const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
  const res = await authFetch(`/api/v1/navigation${qs}`);
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as AuthorizedNavigationSummary;
}

export async function fetchCommandOverview(tenantId?: string): Promise<CommandOverviewResponse> {
  const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
  const res = await authFetch(`/api/v1/command/overview${qs}`);
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as CommandOverviewResponse;
}

export async function listPortalAssignmentsApi(filters?: {
  uid?: string;
  tenantId?: string;
  portalId?: CanonicalPortalId;
  status?: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  scopeType?: 'STANDARD' | 'TEMPORARY' | 'EMERGENCY';
}): Promise<PortalAssignmentsSnapshot> {
  const params = new URLSearchParams();
  if (filters?.uid) params.set('uid', filters.uid);
  if (filters?.tenantId) params.set('tenantId', filters.tenantId);
  if (filters?.portalId) params.set('portalId', filters.portalId);
  if (filters?.status) params.set('status', filters.status);
  if (filters?.scopeType) params.set('scopeType', filters.scopeType);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await authFetch(`/api/v1/admin/portal-assignments${qs}`);
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as PortalAssignmentsSnapshot;
}

export async function assignPortalAccessApi(input: {
  targetUid: string;
  tenantId: string;
  portalId: CanonicalPortalId;
  authorizedModules: string[];
  scopeType: 'STANDARD' | 'TEMPORARY' | 'EMERGENCY';
  reason: string;
  ttlMinutes?: number;
  incidentTicketRef?: string;
  mfaAssertion?: string;
}): Promise<PortalAssignmentRecordClient> {
  const ticketRef = input.incidentTicketRef?.trim();
  const payload: Record<string, unknown> = {
    targetUid: input.targetUid.trim(),
    tenantId: input.tenantId.trim() || '*',
    portalId: input.portalId,
    authorizedModules: input.authorizedModules,
    scopeType: input.scopeType,
    reason: input.reason.trim(),
  };
  if (typeof input.ttlMinutes === 'number' && Number.isFinite(input.ttlMinutes)) {
    payload.ttlMinutes = Math.round(input.ttlMinutes);
  }
  if (ticketRef) {
    payload.incidentTicketRef = ticketRef;
  }

  const res = await authFetch('/api/v1/admin/portal-assignments', {
    method: 'POST',
    headers: buildGovernanceHeaders(input.mfaAssertion),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const json = (await res.json()) as { assignment: PortalAssignmentRecordClient };
  return json.assignment;
}

export async function revokePortalAccessApi(input: {
  assignmentId: string;
  reason: string;
  revokeActiveSessions?: boolean;
  mfaAssertion?: string;
}): Promise<{ assignment: PortalAssignmentRecordClient; sessionRevocation?: unknown }> {
  const res = await authFetch(
    `/api/v1/admin/portal-assignments/${encodeURIComponent(input.assignmentId)}/revoke`,
    {
      method: 'POST',
      headers: buildGovernanceHeaders(input.mfaAssertion),
      body: JSON.stringify({
        reason: input.reason.trim(),
        revokeActiveSessions: Boolean(input.revokeActiveSessions),
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as { assignment: PortalAssignmentRecordClient; sessionRevocation?: unknown };
}

export async function renewPortalAccessApi(input: {
  assignmentId: string;
  ttlMinutes: number;
  reason: string;
  mfaAssertion?: string;
}): Promise<{ assignment: PortalAssignmentRecordClient }> {
  const res = await authFetch(
    `/api/v1/admin/portal-assignments/${encodeURIComponent(input.assignmentId)}/renew`,
    {
      method: 'POST',
      headers: buildGovernanceHeaders(input.mfaAssertion),
      body: JSON.stringify({
        ttlMinutes: Math.round(input.ttlMinutes),
        reason: input.reason.trim(),
      }),
    },
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as { assignment: PortalAssignmentRecordClient };
}
