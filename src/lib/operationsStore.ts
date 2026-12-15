import { authFetch } from './firebase';
import type { RecordProvenance } from './foundationStore';

export type BackupLifecycleStatus =
  | 'REQUESTED'
  | 'RUNNING'
  | 'STORED'
  | 'CHECKSUM_VERIFIED'
  | 'RESTORE_TESTED'
  | 'FAILED';

export interface SovereignBackupRecord {
  id: string;
  jobId: string;
  name: string;
  type:
    | 'FULL_SOVEREIGN_SNAPSHOT'
    | 'FIRESTORE_DATA_EXPORT'
    | 'WORM_AUDIT_ARCHIVE'
    | 'DETECTION_SIGMA_RULES'
    | 'FORENSIC_EVIDENCE_VAULT';
  storageTier: 'SOVEREIGN_TIER4_CLOUD' | 'ONPREM_AIRGAP_VAULT' | 'ENCRYPTED_COLD_TAPE';
  objectLocation: string;
  encryptionKeyVersion: string;
  retentionPolicy: string;
  byteCount: number;
  sizeMb: number;
  sha256Checksum: string;
  status: BackupLifecycleStatus;
  verificationEvidenceRef: string | null;
  verifierUid: string | null;
  targetTenantId: string;
  createdByUid: string;
  createdAtIso: string;
  storedAtIso?: string;
  verifiedAtIso?: string;
  restoreTestedAtIso?: string;
  failureReason?: string;
  provenance: RecordProvenance;
  source: string;
  environment: string;
}

export interface RecoveryDrillRecord {
  id: string;
  backupId: string;
  targetTenantId: string;
  drillMode: 'ISOLATED_ARCHIVE_RESTORE' | 'SIMULATED';
  provenance: 'REAL' | 'SIMULATED';
  executedByUid: string;
  startedAtIso: string;
  completedAtIso: string;
  measuredRpoSec: number | null;
  measuredRtoMs: number;
  invariantChecks: {
    check: string;
    passed: boolean;
    detail: string;
  }[];
  passed: boolean;
  evidenceDigestSha256: string;
  summary: string;
}

export interface TacticalBulletin {
  id: string;
  tenantId: string;
  priority: 'P1_CRITICAL' | 'P2_HIGH' | 'P3_NORMAL';
  titleEn: string;
  titleBn: string;
  authorUid: string;
  authorOfficer: string;
  department: string;
  messageEn: string;
  messageBn: string;
  createdAtIso: string;
  acknowledgedByUids: string[];
  acknowledgedCount: number;
  provenance: RecordProvenance;
  source: string;
  environment: string;
}

export interface FinOpsCategory {
  id: string;
  nameEn: string;
  nameBn: string;
  allocatedLakh: number;
  consumedLakh: number;
  projectedLakh: number;
  trend: 'STABLE' | 'RISING' | 'ALERT';
}

export interface FinOpsState {
  provenance: RecordProvenance;
  source: string;
  monthName: string;
  totalBudgetDefaultLakh: number;
  totalSpentLakh: number;
  categories: FinOpsCategory[];
  gpuComputeHours: number;
  aiInferenceTokensTotal: number;
  avgCostPerAlertBdt: number;
  storageGbTotal: number;
}

export interface OnCallMember {
  id: string;
  provenance: RecordProvenance;
  roleTitleEn: string;
  roleTitleBn: string;
  officerName: string;
  agencyOrUnit: string;
  contactSecure: string;
  shiftHours: string;
  status: 'ON_DUTY' | 'STANDBY' | 'ESCALATED';
}

export interface IncidentDispatch {
  id: string;
  provenance: RecordProvenance;
  code: string;
  titleEn: string;
  titleBn: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  status: 'ACTIVE_WAR_ROOM' | 'INVESTIGATING' | 'CONTAINED' | 'POST_MORTEM';
  leadCommander: string;
  affectedSector: string;
  participantsCount: number;
  openedAtMs: number;
}

export interface RoadmapMilestone {
  id: string;
  provenance: RecordProvenance;
  version: string;
  titleEn: string;
  titleBn: string;
  targetQuarter: string;
  status: 'COMPLETED' | 'ACTIVE_DEPLOYMENT' | 'SCHEDULED';
  progressPercent: number;
  deliverablesCount: number;
  completedDeliverables: number;
  keyExitGate: string;
}

export const IS_PRODUCTION_BUILD = Boolean(import.meta.env.PROD);

async function parseOpsError(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as { detail?: string; error?: string; title?: string };
    return json.detail || json.error || json.title || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

export async function fetchOperationsBackups(tenantId: string): Promise<{
  provenance: RecordProvenance;
  source: string;
  environment: string;
  fetchedAtIso: string;
  backups: SovereignBackupRecord[];
  drills: RecoveryDrillRecord[];
}> {
  const res = await authFetch(`/api/v1/operations/backups?tenantId=${encodeURIComponent(tenantId)}`);
  if (!res.ok) throw new Error(await parseOpsError(res));
  return res.json();
}

export async function createServerBackup(input: {
  tenantId: string;
  type: SovereignBackupRecord['type'];
  storageTier: SovereignBackupRecord['storageTier'];
}): Promise<{ provenance: RecordProvenance; backup: SovereignBackupRecord }> {
  const res = await authFetch('/api/v1/operations/backups', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseOpsError(res));
  return res.json();
}

export async function runServerRecoveryDrill(
  backupId: string,
  tenantId: string,
): Promise<{ provenance: RecordProvenance; drill: RecoveryDrillRecord }> {
  const res = await authFetch(`/api/v1/operations/backups/${encodeURIComponent(backupId)}/drill`, {
    method: 'POST',
    body: JSON.stringify({ tenantId }),
  });
  if (!res.ok) throw new Error(await parseOpsError(res));
  return res.json();
}

export async function fetchOperationsBulletins(tenantId: string): Promise<{
  provenance: RecordProvenance;
  source: string;
  environment: string;
  fetchedAtIso: string;
  bulletins: TacticalBulletin[];
}> {
  const res = await authFetch(`/api/v1/operations/bulletins?tenantId=${encodeURIComponent(tenantId)}`);
  if (!res.ok) throw new Error(await parseOpsError(res));
  return res.json();
}

export async function createServerBulletin(input: {
  tenantId: string;
  priority: TacticalBulletin['priority'];
  title: string;
  message: string;
  department?: string;
}): Promise<{ provenance: RecordProvenance; bulletin: TacticalBulletin }> {
  const res = await authFetch('/api/v1/operations/bulletins', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseOpsError(res));
  return res.json();
}

export async function acknowledgeServerBulletin(
  bulletinId: string,
  tenantId: string,
): Promise<{ provenance: RecordProvenance; bulletin: TacticalBulletin }> {
  const res = await authFetch(`/api/v1/operations/bulletins/${encodeURIComponent(bulletinId)}/ack`, {
    method: 'POST',
    body: JSON.stringify({ tenantId }),
  });
  if (!res.ok) throw new Error(await parseOpsError(res));
  return res.json();
}

// Explicit DEMO-only reference data; automatically withheld in production builds when live telemetry is absent.
export const DEMO_ON_CALL: OnCallMember[] = IS_PRODUCTION_BUILD
  ? []
  : [
      {
        id: 'roc-demo-01',
        provenance: 'DEMO',
        roleTitleEn: 'Incident Commander (Demo Fixture)',
        roleTitleBn: 'ইনসিডেন্ট কমান্ডার (ডেমো নমুনা)',
        officerName: 'Duty Commander Alpha',
        agencyOrUnit: 'National Cyber Command Center (Demo)',
        contactSecure: 'DEMO-VOIP: #9901',
        shiftHours: '08:00 – 20:00 BST',
        status: 'ON_DUTY',
      },
      {
        id: 'roc-demo-02',
        provenance: 'DEMO',
        roleTitleEn: 'Lead SOC Supervisor (Demo Fixture)',
        roleTitleBn: 'এসওসি সুপারভাইজার (ডেমো নমুনা)',
        officerName: 'SOC Duty Lead Beta',
        agencyOrUnit: 'GovShield Tier-3 SOC Core (Demo)',
        contactSecure: 'DEMO-VOIP: #9924',
        shiftHours: '08:00 – 20:00 BST',
        status: 'ON_DUTY',
      },
    ];

export const DEMO_DISPATCHES: IncidentDispatch[] = IS_PRODUCTION_BUILD
  ? []
  : [
      {
        id: 'dsp-demo-01',
        provenance: 'DEMO',
        code: 'DEMO-INC-094',
        titleEn: 'Sample Water SCADA Valve Protocol Anomaly (Demo Scenario)',
        titleBn: 'নমুনা পানি শোধনাগার SCADA অসঙ্গতি (ডেমো পরিস্থিতি)',
        severity: 'CRITICAL',
        status: 'ACTIVE_WAR_ROOM',
        leadCommander: 'Duty Commander Alpha (Demo)',
        affectedSector: 'Critical Utility & Water Treatment (Demo)',
        participantsCount: 8,
        openedAtMs: Date.now() - 1000 * 60 * 35,
      },
    ];

export const DEMO_FINOPS: FinOpsState | null = IS_PRODUCTION_BUILD
  ? null
  : {
      provenance: 'DEMO',
      source: 'demo-cost-model-baseline',
      monthName: 'December 2026 (Demo Baseline)',
      totalBudgetDefaultLakh: 24.5,
      totalSpentLakh: 16.8,
      categories: [
        {
          id: 'cat-dc',
          nameEn: 'Tier-4 Sovereign Data Center (Demo Estimate)',
          nameBn: 'টিয়ার-৪ সভরেইন ডেটা সেন্টার (ডেমো হিসাব)',
          allocatedLakh: 8.5,
          consumedLakh: 7.2,
          projectedLakh: 8.1,
          trend: 'STABLE',
        },
        {
          id: 'cat-gpu',
          nameEn: 'Sovereign GPU Compute Cluster (Demo Estimate)',
          nameBn: 'সভরেইন জিপিইউ ক্লাস্টার (ডেমো হিসাব)',
          allocatedLakh: 6.0,
          consumedLakh: 4.8,
          projectedLakh: 5.7,
          trend: 'STABLE',
        },
        {
          id: 'cat-storage',
          nameEn: 'Immutable WORM Forensic Storage (Demo Estimate)',
          nameBn: 'অপরিবর্তনযোগ্য WORM ফরেনসিক স্টোরেজ (ডেমো হিসাব)',
          allocatedLakh: 4.0,
          consumedLakh: 2.1,
          projectedLakh: 3.2,
          trend: 'STABLE',
        },
      ],
      gpuComputeHours: 1248,
      aiInferenceTokensTotal: 3420000,
      avgCostPerAlertBdt: 4.25,
      storageGbTotal: 8420,
    };

export const DEMO_ROADMAP: RoadmapMilestone[] = IS_PRODUCTION_BUILD
  ? []
  : [
      {
        id: 'rdm-01',
        provenance: 'DEMO',
        version: 'v1.0 Sovereign Pilot',
        titleEn: 'National Security Operations Baseline & Phase 1–8 Core',
        titleBn: 'জাতীয় সাইবার ডিফেন্স বেসলাইন ও কোর ফেজ ১–৮',
        targetQuarter: 'Q4 2026',
        status: 'ACTIVE_DEPLOYMENT',
        progressPercent: 92,
        deliverablesCount: 42,
        completedDeliverables: 39,
        keyExitGate: 'Gate G6 Pilot Readiness Cleared',
      },
      {
        id: 'rdm-02',
        provenance: 'DEMO',
        version: 'v1.1 Inter-Agency Fed',
        titleEn: 'CII Sector Gateway Federation (Banking & Power Grid)',
        titleBn: 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার ইন্টার-এজেন্সি ফেডারেশন',
        targetQuarter: 'Q1 2027',
        status: 'SCHEDULED',
        progressPercent: 35,
        deliverablesCount: 28,
        completedDeliverables: 10,
        keyExitGate: '4-Eyes SOAR Dual Control Certification',
      },
    ];
