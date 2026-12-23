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
import { appendAuditEvent, parseApiError } from './foundationStore';
import {
  ComplianceControlItem,
  ComplianceFramework,
  ComplianceGrade,
  OtFrameAction,
  OtNistStage,
  OtProtocol,
  OtTapMode,
  PqcCurrentAlgorithm,
  PqcTargetStandard,
  QuantumVulnerabilityLevel,
  SectorAssetCriticality,
  SectorProfileStatus,
  SectorTrack,
  TlsPosture,
} from '../shared/sectorSchema';

export interface SectorComplianceProfileRecord {
  id: string;
  tenantId: string;
  sectorTrack: 'CII_NATIONAL' | 'BANKING_FINANCE';
  framework: ComplianceFramework;
  organizationName: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  assetCriticality: SectorAssetCriticality;
  cirtNotificationReady: boolean;
  dataResidencyVerified: boolean;
  controls: ComplianceControlItem[];
  readinessScore: number;
  complianceGrade: ComplianceGrade;
  status: SectorProfileStatus;
  assessmentDigestSha256: string;
  approvedByUid: string;
  signOffNotes: string;
  provenance: 'REAL';
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OtPassiveObservationRecord {
  id: string;
  tenantId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  facilityName: string;
  protocol: OtProtocol;
  tapMode: OtTapMode;
  observedFrameAction: OtFrameAction;
  sourceIp: string;
  destinationPlc: string;
  metricLabel: string;
  metricValue: string;
  passiveOnlyEnforced: boolean;
  activeCommandAttempted: boolean;
  nistStage: OtNistStage;
  anomalyDetected: boolean;
  severity: 'CRITICAL' | 'HIGH' | 'INFO';
  recommendedHumanAction: string;
  observationDigestSha256: string;
  recordedByUid: string;
  provenance: 'REAL';
  createdAtMs: number;
}

export interface PqcCryptoAssetRecord {
  id: string;
  tenantId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  assetCriticality: SectorAssetCriticality;
  sectorTrack: SectorTrack;
  currentAlgorithm: PqcCurrentAlgorithm;
  targetPqcStandard: PqcTargetStandard;
  tlsPosture: TlsPosture;
  dataRetentionYears: number;
  hsmBackedKeys: boolean;
  quantumVulnerability: QuantumVulnerabilityLevel;
  harvestRiskScore: number;
  migrationPriority: 'IMMEDIATE_P1' | 'PLANNED_2027_P2' | 'MAINTAIN_HYBRID' | 'VERIFIED_PQC';
  migrationGuidance: string;
  pqcDigestSha256: string;
  auditRevision: number;
  verifiedByUid: string;
  provenance: 'REAL';
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

function tsToMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: unknown }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

// ----------------------------------------------------------------------------
// LIST QUERIES (Tenant-Scoped & Bounded)
// ----------------------------------------------------------------------------

export async function listSectorComplianceProfiles(
  tenantId: string,
): Promise<SectorComplianceProfileRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];

  try {
    const res = await authFetch(`/api/v1/sector/profiles?tenantId=${encodeURIComponent(tenantId)}`);
    if (res.ok) {
      const data = (await res.json()) as { profiles?: SectorComplianceProfileRecord[] };
      if (Array.isArray(data.profiles)) {
        return data.profiles;
      }
    }
  } catch {
    // Fall back to Firestore
  }

  const path = `tenants/${tenantId}/sectorComplianceProfiles`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'sectorComplianceProfiles'),
      where('tenantId', '==', tenantId),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId || tenantId),
          sectorTrack: (data.sectorTrack || 'CII_NATIONAL') as 'CII_NATIONAL' | 'BANKING_FINANCE',
          framework: (data.framework || 'DSA_CII_DIRECTIVE') as ComplianceFramework,
          organizationName: String(data.organizationName || ''),
          targetAssetId: String(data.targetAssetId || ''),
          targetAssetIdentifier: String(data.targetAssetIdentifier || ''),
          assetCriticality: (data.assetCriticality || 'HIGH') as SectorAssetCriticality,
          cirtNotificationReady: Boolean(data.cirtNotificationReady),
          dataResidencyVerified: Boolean(data.dataResidencyVerified),
          controls: Array.isArray(data.controls) ? (data.controls as ComplianceControlItem[]) : [],
          readinessScore: Number(data.readinessScore || 0),
          complianceGrade: (data.complianceGrade || 'CONDITIONAL_REVIEW') as ComplianceGrade,
          status: (data.status || 'PENDING_SIGNOFF') as SectorProfileStatus,
          assessmentDigestSha256: String(data.assessmentDigestSha256 || ''),
          approvedByUid: String(data.approvedByUid || ''),
          signOffNotes: String(data.signOffNotes || ''),
          provenance: 'REAL' as const,
          createdBy: String(data.createdBy || ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listOtPassiveObservations(
  tenantId: string,
): Promise<OtPassiveObservationRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];

  try {
    const res = await authFetch(`/api/v1/sector/ot-observations?tenantId=${encodeURIComponent(tenantId)}`);
    if (res.ok) {
      const data = (await res.json()) as { observations?: OtPassiveObservationRecord[] };
      if (Array.isArray(data.observations)) {
        return data.observations;
      }
    }
  } catch {
    // Fall back to Firestore
  }

  const path = `tenants/${tenantId}/otPassiveObservations`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'otPassiveObservations'),
      where('tenantId', '==', tenantId),
      limit(80),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId || tenantId),
          targetAssetId: String(data.targetAssetId || ''),
          targetAssetIdentifier: String(data.targetAssetIdentifier || ''),
          facilityName: String(data.facilityName || ''),
          protocol: (data.protocol || 'MODBUS_TCP') as OtProtocol,
          tapMode: (data.tapMode || 'PASSIVE_SPAN_MIRROR') as OtTapMode,
          observedFrameAction: (data.observedFrameAction || 'TELEMETRY_HEARTBEAT') as OtFrameAction,
          sourceIp: String(data.sourceIp || ''),
          destinationPlc: String(data.destinationPlc || ''),
          metricLabel: String(data.metricLabel || ''),
          metricValue: String(data.metricValue || ''),
          passiveOnlyEnforced: Boolean(data.passiveOnlyEnforced),
          activeCommandAttempted: Boolean(data.activeCommandAttempted),
          nistStage: (data.nistStage || 'OBSERVE') as OtNistStage,
          anomalyDetected: Boolean(data.anomalyDetected),
          severity: (data.severity || 'INFO') as 'CRITICAL' | 'HIGH' | 'INFO',
          recommendedHumanAction: String(data.recommendedHumanAction || ''),
          observationDigestSha256: String(data.observationDigestSha256 || ''),
          recordedByUid: String(data.recordedByUid || ''),
          provenance: 'REAL' as const,
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listPqcCryptoAssets(
  tenantId: string,
): Promise<PqcCryptoAssetRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];

  try {
    const res = await authFetch(`/api/v1/sector/pqc-assets?tenantId=${encodeURIComponent(tenantId)}`);
    if (res.ok) {
      const data = (await res.json()) as { assets?: PqcCryptoAssetRecord[] };
      if (Array.isArray(data.assets)) {
        return data.assets;
      }
    }
  } catch {
    // Fall back to Firestore
  }

  const path = `tenants/${tenantId}/pqcCryptoAssets`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'pqcCryptoAssets'),
      where('tenantId', '==', tenantId),
      limit(80),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId || tenantId),
          targetAssetId: String(data.targetAssetId || ''),
          targetAssetIdentifier: String(data.targetAssetIdentifier || ''),
          assetCriticality: (data.assetCriticality || 'HIGH') as SectorAssetCriticality,
          sectorTrack: (data.sectorTrack || 'PQC_CRYPTO') as SectorTrack,
          currentAlgorithm: (data.currentAlgorithm || 'RSA_2048') as PqcCurrentAlgorithm,
          targetPqcStandard: (data.targetPqcStandard || 'FIPS_203_ML_KEM_768') as PqcTargetStandard,
          tlsPosture: (data.tlsPosture || 'TLS_1_3_CLASSIC') as TlsPosture,
          dataRetentionYears: Number(data.dataRetentionYears || 10),
          hsmBackedKeys: Boolean(data.hsmBackedKeys),
          quantumVulnerability: (data.quantumVulnerability || 'CRITICAL_LEGACY') as QuantumVulnerabilityLevel,
          harvestRiskScore: Number(data.harvestRiskScore || 0),
          migrationPriority: (data.migrationPriority || 'IMMEDIATE_P1') as PqcCryptoAssetRecord['migrationPriority'],
          migrationGuidance: String(data.migrationGuidance || ''),
          pqcDigestSha256: String(data.pqcDigestSha256 || ''),
          auditRevision: Number(data.auditRevision || 1),
          verifiedByUid: String(data.verifiedByUid || ''),
          provenance: 'REAL' as const,
          createdBy: String(data.createdBy || ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.harvestRiskScore - a.harvestRiskScore);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ----------------------------------------------------------------------------
// 1. CII & BANKING COMPLIANCE EVALUATION + ADMIN SIGN-OFF
// ----------------------------------------------------------------------------

export async function evaluateAndSaveSectorCompliance(input: {
  tenantId: string;
  sectorTrack: 'CII_NATIONAL' | 'BANKING_FINANCE';
  framework: ComplianceFramework;
  organizationName: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  assetCriticality: SectorAssetCriticality;
  cirtNotificationReady: boolean;
  dataResidencyVerified: boolean;
  controls: ComplianceControlItem[];
}): Promise<{
  profileId: string;
  readinessScore: number;
  complianceGrade: ComplianceGrade;
  assessmentDigestSha256: string;
}> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  let profileId = `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  let readinessScore = 0;
  let complianceGrade: ComplianceGrade = 'REMEDIATION_REQUIRED';
  let assessmentDigestSha256 = '';

  try {
    const res = await authFetch('/api/v1/sector/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (res.ok) {
      const serverRes = (await res.json()) as { profile: SectorComplianceProfileRecord };
      if (serverRes.profile) {
        profileId = serverRes.profile.id;
        readinessScore = serverRes.profile.readinessScore;
        complianceGrade = serverRes.profile.complianceGrade;
        assessmentDigestSha256 = serverRes.profile.assessmentDigestSha256;
      }
    }
  } catch {
    // Fall back to evaluate-compliance endpoint
  }

  if (!assessmentDigestSha256) {
    const res = await authFetch('/api/v1/sector/evaluate-compliance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res));
    }
    const evalRes = (await res.json()) as {
      readinessScore: number;
      complianceGrade: ComplianceGrade;
      recommendedStatus: SectorProfileStatus;
      assessmentDigestSha256: string;
    };
    readinessScore = evalRes.readinessScore;
    complianceGrade = evalRes.complianceGrade;
    assessmentDigestSha256 = evalRes.assessmentDigestSha256;
  }

  const path = `tenants/${input.tenantId}/sectorComplianceProfiles/${profileId}`;
  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'sectorComplianceProfiles', profileId), {
      tenantId: input.tenantId,
      sectorTrack: input.sectorTrack,
      framework: input.framework,
      organizationName: input.organizationName.trim().slice(0, 160),
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier.trim().slice(0, 255),
      assetCriticality: input.assetCriticality,
      cirtNotificationReady: input.cirtNotificationReady,
      dataResidencyVerified: input.dataResidencyVerified,
      controls: input.controls.slice(0, 10),
      readinessScore,
      complianceGrade,
      status: 'PENDING_SIGNOFF',
      assessmentDigestSha256,
      approvedByUid: '',
      signOffNotes: '',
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
    actorRole: 'SECTOR_COMPLIANCE_AUDITOR',
    action: 'sector.compliance.evaluated',
    targetType: 'sectorComplianceProfile',
    targetId: profileId,
    decision: 'ALLOW',
    summary: `Evaluated ${input.framework} compliance for ${input.targetAssetIdentifier}: score ${readinessScore}/100 (${complianceGrade}).`,
  });

  return {
    profileId,
    readinessScore,
    complianceGrade,
    assessmentDigestSha256,
  };
}

export async function signOffSectorComplianceProfile(input: {
  tenantId: string;
  profileId: string;
  signOffNotes: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  try {
    const res = await authFetch(`/api/v1/sector/profiles/${encodeURIComponent(input.profileId)}/sign-off`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: input.tenantId,
        signOffNotes: input.signOffNotes,
      }),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res));
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  const path = `tenants/${input.tenantId}/sectorComplianceProfiles/${input.profileId}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'sectorComplianceProfiles', input.profileId), {
      status: 'VERIFIED',
      approvedByUid: uid,
      signOffNotes: input.signOffNotes.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: 'ORG_ADMIN',
    action: 'sector.compliance.verified',
    targetType: 'sectorComplianceProfile',
    targetId: input.profileId,
    decision: 'ALLOW',
    summary: `Tenant Admin verified sector compliance attestation ${input.profileId}.`,
  });
}

// ----------------------------------------------------------------------------
// 2. OT / SCADA PASSIVE TELEMETRY EVALUATION & WORM PERSISTENCE
// ----------------------------------------------------------------------------

export async function recordOtPassiveObservation(input: {
  tenantId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  facilityName: string;
  protocol: OtProtocol;
  tapMode: OtTapMode;
  observedFrameAction: OtFrameAction;
  sourceIp: string;
  destinationPlc: string;
  metricLabel: string;
  metricValue: string;
  activePollingRequested?: boolean;
  allowActiveWriteCommand?: boolean;
  passiveOnlyEnforced?: boolean;
}): Promise<{
  observationId: string;
  nistStage: OtNistStage;
  anomalyDetected: boolean;
  observationDigestSha256: string;
}> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const safeIdRegex = /^[a-zA-Z0-9_\-]+$/;
  const cleanTenantId = input.tenantId.trim();
  if (!safeIdRegex.test(cleanTenantId) || cleanTenantId.length > 128) {
    throw new Error('Invalid tenant identifier for OT/SCADA telemetry.');
  }

  const rawTargetAssetId = input.targetAssetId.trim();
  const cleanTargetAssetId = safeIdRegex.test(rawTargetAssetId)
    ? rawTargetAssetId.slice(0, 128)
    : rawTargetAssetId
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 128) || 'ot-asset-01';

  const cleanTargetAssetIdentifier = input.targetAssetIdentifier.trim().slice(0, 255);
  const cleanFacilityName = input.facilityName.trim().slice(0, 160);
  const cleanSourceIp = input.sourceIp.trim().slice(0, 64);
  const cleanDestinationPlc = input.destinationPlc.trim().slice(0, 120);
  const cleanMetricLabel = input.metricLabel.trim().slice(0, 80);
  const cleanMetricValue = input.metricValue.trim().slice(0, 80);

  if (cleanTargetAssetIdentifier.length < 2) {
    throw new Error('Target asset identifier must be at least 2 characters.');
  }
  if (cleanFacilityName.length < 2) {
    throw new Error('Facility name must be at least 2 characters.');
  }
  if (cleanSourceIp.length < 3) {
    throw new Error('Source host/IP must be at least 3 characters.');
  }
  if (cleanDestinationPlc.length < 2) {
    throw new Error('Destination PLC/RTU must be at least 2 characters.');
  }
  if (cleanMetricLabel.length < 2) {
    throw new Error('Metric label must be at least 2 characters.');
  }
  if (cleanMetricValue.length < 1) {
    throw new Error('Observed sensor metric value is required.');
  }

  const normalizedPayload = {
    tenantId: cleanTenantId,
    targetAssetId: cleanTargetAssetId,
    targetAssetIdentifier: cleanTargetAssetIdentifier,
    facilityName: cleanFacilityName,
    protocol: input.protocol,
    tapMode: input.tapMode,
    observedFrameAction: input.observedFrameAction,
    sourceIp: cleanSourceIp,
    destinationPlc: cleanDestinationPlc,
    metricLabel: cleanMetricLabel,
    metricValue: cleanMetricValue,
    activePollingRequested: Boolean(input.activePollingRequested),
    allowActiveWriteCommand: Boolean(input.allowActiveWriteCommand),
    passiveOnlyEnforced: input.passiveOnlyEnforced !== false,
  };

  let observationId = `ot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  let nistStage: OtNistStage = 'OBSERVE';
  let anomalyDetected = false;
  let severity: 'CRITICAL' | 'HIGH' | 'INFO' = 'INFO';
  let recommendedHumanAction = 'No anomaly detected.';
  let observationDigestSha256 = '';

  try {
    const res = await authFetch('/api/v1/sector/ot-observations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalizedPayload),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res));
    }
    const serverRes = (await res.json()) as { observation: OtPassiveObservationRecord };
    if (serverRes.observation) {
      observationId = serverRes.observation.id;
      nistStage = serverRes.observation.nistStage;
      anomalyDetected = serverRes.observation.anomalyDetected;
      severity = serverRes.observation.severity;
      recommendedHumanAction = serverRes.observation.recommendedHumanAction;
      observationDigestSha256 = serverRes.observation.observationDigestSha256;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
    const res = await authFetch('/api/v1/sector/ot-passive-evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalizedPayload),
    });
    if (!res.ok) throw new Error(await parseApiError(res));
    const evalRes = (await res.json()) as {
      nistStage: OtNistStage;
      anomalyDetected: boolean;
      severity: 'CRITICAL' | 'HIGH' | 'INFO';
      recommendedHumanAction: string;
      observationDigestSha256: string;
    };
    nistStage = evalRes.nistStage;
    anomalyDetected = evalRes.anomalyDetected;
    severity = evalRes.severity;
    recommendedHumanAction = evalRes.recommendedHumanAction;
    observationDigestSha256 = evalRes.observationDigestSha256;
  }

  const path = `tenants/${cleanTenantId}/otPassiveObservations/${observationId}`;
  try {
    await setDoc(doc(db, 'tenants', cleanTenantId, 'otPassiveObservations', observationId), {
      tenantId: cleanTenantId,
      targetAssetId: cleanTargetAssetId,
      targetAssetIdentifier: cleanTargetAssetIdentifier,
      facilityName: cleanFacilityName,
      protocol: normalizedPayload.protocol,
      tapMode: normalizedPayload.tapMode,
      observedFrameAction: normalizedPayload.observedFrameAction,
      sourceIp: cleanSourceIp,
      destinationPlc: cleanDestinationPlc,
      metricLabel: cleanMetricLabel,
      metricValue: cleanMetricValue,
      passiveOnlyEnforced: true,
      activeCommandAttempted: false,
      nistStage,
      anomalyDetected,
      severity,
      recommendedHumanAction: (recommendedHumanAction || 'No anomaly detected.').slice(0, 400),
      observationDigestSha256,
      recordedByUid: uid,
      provenance: 'REAL',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: cleanTenantId,
    actorRole: 'OT_PASSIVE_OBSERVER',
    action: anomalyDetected ? 'ot.passive.anomaly_observed' : 'ot.passive.heartbeat_recorded',
    targetType: 'otPassiveObservation',
    targetId: observationId,
    decision: 'ALLOW',
    summary: `OT passive ${normalizedPayload.tapMode} captured ${normalizedPayload.protocol} (${normalizedPayload.observedFrameAction}) on ${cleanFacilityName} [stage=${nistStage}].`.slice(0, 390),
  });

  return {
    observationId,
    nistStage,
    anomalyDetected,
    observationDigestSha256,
  };
}

// ----------------------------------------------------------------------------
// 3. PQC READINESS ASSESSMENT & CRYPTO MIGRATION INVENTORY
// ----------------------------------------------------------------------------

export async function assessAndSavePqcCryptoAsset(input: {
  tenantId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  assetCriticality: SectorAssetCriticality;
  sectorTrack: SectorTrack;
  currentAlgorithm: PqcCurrentAlgorithm;
  targetPqcStandard: PqcTargetStandard;
  tlsPosture: TlsPosture;
  dataRetentionYears: number;
  hsmBackedKeys: boolean;
  existingRecord?: PqcCryptoAssetRecord | null;
}): Promise<{
  pqcAssetId: string;
  quantumVulnerability: QuantumVulnerabilityLevel;
  harvestRiskScore: number;
  pqcDigestSha256: string;
}> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  let pqcAssetId = input.existingRecord?.id || `pqc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  let quantumVulnerability: QuantumVulnerabilityLevel = 'CRITICAL_LEGACY';
  let harvestRiskScore = 0;
  let migrationPriority: PqcCryptoAssetRecord['migrationPriority'] = 'IMMEDIATE_P1';
  let migrationGuidance = '';
  let pqcDigestSha256 = '';

  try {
    const res = await authFetch('/api/v1/sector/pqc-assets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: input.tenantId,
        targetAssetId: input.targetAssetId,
        targetAssetIdentifier: input.targetAssetIdentifier,
        assetCriticality: input.assetCriticality,
        sectorTrack: input.sectorTrack,
        currentAlgorithm: input.currentAlgorithm,
        targetPqcStandard: input.targetPqcStandard,
        tlsPosture: input.tlsPosture,
        dataRetentionYears: input.dataRetentionYears,
        hsmBackedKeys: input.hsmBackedKeys,
        existingRecordId: input.existingRecord?.id,
      }),
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res));
    }
    const serverRes = (await res.json()) as { asset: PqcCryptoAssetRecord };
    if (serverRes.asset) {
      pqcAssetId = serverRes.asset.id;
      quantumVulnerability = serverRes.asset.quantumVulnerability;
      harvestRiskScore = serverRes.asset.harvestRiskScore;
      migrationPriority = serverRes.asset.migrationPriority;
      migrationGuidance = serverRes.asset.migrationGuidance;
      pqcDigestSha256 = serverRes.asset.pqcDigestSha256;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
    const res = await authFetch('/api/v1/sector/assess-pqc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await parseApiError(res));
    const evalRes = (await res.json()) as {
      quantumVulnerability: QuantumVulnerabilityLevel;
      harvestRiskScore: number;
      migrationPriority: PqcCryptoAssetRecord['migrationPriority'];
      migrationGuidance: string;
      pqcDigestSha256: string;
    };
    quantumVulnerability = evalRes.quantumVulnerability;
    harvestRiskScore = evalRes.harvestRiskScore;
    migrationPriority = evalRes.migrationPriority;
    migrationGuidance = evalRes.migrationGuidance;
    pqcDigestSha256 = evalRes.pqcDigestSha256;
  }

  if (input.existingRecord) {
    const path = `tenants/${input.tenantId}/pqcCryptoAssets/${pqcAssetId}`;
    try {
      await updateDoc(doc(db, 'tenants', input.tenantId, 'pqcCryptoAssets', pqcAssetId), {
        assetCriticality: input.assetCriticality,
        sectorTrack: input.sectorTrack,
        currentAlgorithm: input.currentAlgorithm,
        targetPqcStandard: input.targetPqcStandard,
        tlsPosture: input.tlsPosture,
        dataRetentionYears: input.dataRetentionYears,
        hsmBackedKeys: input.hsmBackedKeys,
        quantumVulnerability,
        harvestRiskScore,
        migrationPriority,
        migrationGuidance: migrationGuidance.slice(0, 400),
        pqcDigestSha256,
        auditRevision: input.existingRecord.auditRevision + 1,
        verifiedByUid: quantumVulnerability === 'PQC_READY' ? uid : '',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }

    await appendAuditEvent({
      tenantId: input.tenantId,
      actorRole: 'CRYPTO_ARCHITECT',
      action: 'pqc.asset.reassessed',
      targetType: 'pqcCryptoAsset',
      targetId: pqcAssetId,
      decision: 'ALLOW',
      summary: `Reassessed PQC posture for ${input.targetAssetIdentifier}: ${quantumVulnerability} (HNDL ${harvestRiskScore}/100).`,
    });

    return {
      pqcAssetId,
      quantumVulnerability,
      harvestRiskScore,
      pqcDigestSha256,
    };
  }

  const path = `tenants/${input.tenantId}/pqcCryptoAssets/${pqcAssetId}`;
  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'pqcCryptoAssets', pqcAssetId), {
      tenantId: input.tenantId,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier.trim().slice(0, 255),
      assetCriticality: input.assetCriticality,
      sectorTrack: input.sectorTrack,
      currentAlgorithm: input.currentAlgorithm,
      targetPqcStandard: input.targetPqcStandard,
      tlsPosture: input.tlsPosture,
      dataRetentionYears: input.dataRetentionYears,
      hsmBackedKeys: input.hsmBackedKeys,
      quantumVulnerability,
      harvestRiskScore,
      migrationPriority,
      migrationGuidance: migrationGuidance.slice(0, 400),
      pqcDigestSha256,
      auditRevision: 1,
      verifiedByUid: quantumVulnerability === 'PQC_READY' ? uid : '',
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
    actorRole: 'CRYPTO_ARCHITECT',
    action: 'pqc.asset.inventoried',
    targetType: 'pqcCryptoAsset',
    targetId: pqcAssetId,
    decision: 'ALLOW',
    summary: `Inventoried PQC readiness for ${input.targetAssetIdentifier}: ${input.currentAlgorithm} -> ${input.targetPqcStandard} (HNDL ${harvestRiskScore}/100).`,
  });

  return {
    pqcAssetId,
    quantumVulnerability,
    harvestRiskScore,
    pqcDigestSha256,
  };
}

// ----------------------------------------------------------------------------
// 4. EXECUTIVE GOVERNANCE & SOVEREIGN ATTESTATIONS
// ----------------------------------------------------------------------------

export interface ExecutivePlatformSummary {
  provenance: 'REAL';
  tenantId: string;
  generatedAt: string;
  overallHealthScore: number;
  soc: {
    activeConnectors: number;
    totalConnectors: number;
    ingestedEvents: number;
    openAlerts: number;
    criticalOpenAlerts: number;
    openIncidents: number;
    mitreDetectedTechniques: number;
    auditChainStatus: 'VERIFIED' | 'TAMPER_DETECTED';
    auditEventsCount: number;
  };
  forensics: {
    totalCases: number;
    openCases: number;
    sealedCases: number;
    totalEvidenceArtifacts: number;
  };
  detections: {
    totalRules: number;
    deployedSignedRules: number;
    passingTestRuns: number;
  };
  sector: {
    complianceProfiles: number;
    verifiedComplianceProfiles: number;
    avgComplianceScore: number;
    otPassiveObservations: number;
    otAnomaliesDetected: number;
    pqcInventoriedAssets: number;
    pqcReadyOrHybridAssets: number;
  };
  resilience: {
    verifiedBackups: number;
    totalBackups: number;
    passedRestoreDrills: number;
    totalRestoreDrills: number;
  };
  identity?: {
    activeRoleBindings: number;
    activeBreakGlassGrants: number;
  };
  healthPillars?: {
    id: 'SIEM_AUDIT' | 'DETECTION_ENGINEERING' | 'DR_RESILIENCE' | 'SECTOR_COMPLIANCE';
    label: string;
    score: number;
    status: 'HEALTHY' | 'NOT_CONFIGURED' | 'DEGRADED' | 'FAILING';
    failingSubChecks: string[];
  }[];
  frameworkReadiness?: {
    framework: ComplianceFramework;
    scorePct: number;
    evidenceCount: number;
    status: 'STRONG' | 'MODERATE' | 'ATTENTION_REQUIRED';
  }[];
  correlationId?: string;
}

export interface GovernanceAttestationRecord {
  id: string;
  tenantId: string;
  framework: ComplianceFramework;
  title: string;
  notes: string;
  readinessScore: number;
  controlsSummary: Record<string, unknown>;
  canonicalPayload: string;
  payloadSha256: string;
  hmacSha256Signature: string;
  wormObjectUri: string;
  attestedByUid: string;
  provenance: 'REAL';
  createdAtMs: number;
  createdAtIso: string;
}

export interface AttestationVerificationResult {
  verified: boolean;
  payloadSha256Match: boolean;
  hmacValid: boolean;
  wormIntegrityValid: boolean;
  message: string;
  attestation?: GovernanceAttestationRecord;
}

export async function fetchExecutiveSummary(tenantId: string): Promise<ExecutivePlatformSummary> {
  const res = await authFetch(`/api/v1/governance/executive-summary?tenantId=${encodeURIComponent(tenantId)}`);
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as ExecutivePlatformSummary;
}

export async function listGovernanceAttestations(tenantId: string): Promise<GovernanceAttestationRecord[]> {
  const res = await authFetch(`/api/v1/governance/attestations?tenantId=${encodeURIComponent(tenantId)}`);
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { attestations?: GovernanceAttestationRecord[] };
  return Array.isArray(data.attestations) ? data.attestations : [];
}

export async function createGovernanceAttestation(input: {
  tenantId: string;
  framework: ComplianceFramework;
  title: string;
  notes?: string;
}): Promise<GovernanceAttestationRecord> {
  const res = await authFetch('/api/v1/governance/attestations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  const data = (await res.json()) as { attestation: GovernanceAttestationRecord };
  return data.attestation;
}

export async function verifyGovernanceAttestation(
  attestationId: string,
  tenantId: string,
): Promise<AttestationVerificationResult> {
  const res = await authFetch(
    `/api/v1/governance/attestations/${encodeURIComponent(attestationId)}/verify?tenantId=${encodeURIComponent(tenantId)}`,
  );
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as AttestationVerificationResult;
}
