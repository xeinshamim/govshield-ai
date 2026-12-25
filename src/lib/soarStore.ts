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
  writeBatch,
} from 'firebase/firestore';
import {
  authFetch,
  db,
  handleFirestoreError,
  OperationType,
  requireVerifiedAuthUid,
} from './firebase';
import { appendAuditEvent } from './foundationStore';
import {
  ApprovalStatus,
  ExecutionMode,
  ExecutionStatus,
  PlaybookStatus,
  SoarActionType,
  SoarPlaybookStep,
  SoarRiskTier,
  TriggerSource,
} from '../shared/soarSchema';
import { VulnAssetCriticality } from '../shared/threatVulnSchema';
import { SiemProvenance } from '../shared/siemSchema';

export interface SoarPlaybookRecord {
  id: string;
  tenantId: string;
  titleEn: string;
  titleBn: string;
  description: string;
  riskTier: SoarRiskTier;
  otSafeOnly: boolean;
  requiresDualControl: boolean;
  mitreTechniques: string[];
  steps: SoarPlaybookStep[];
  stepCount: number;
  definitionDigestSha256: string;
  status: PlaybookStatus;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ApprovalRequestRecord {
  id: string;
  tenantId: string;
  playbookId: string;
  playbookTitle: string;
  riskTier: SoarRiskTier;
  targetAssetId: string;
  targetAssetIdentifier: string;
  incidentId: string;
  authorizationGrantId: string;
  dryRunDigestSha256: string;
  blastRadiusSummary: string;
  justification: string;
  requestedByUid: string;
  approverUid: string;
  decisionNotes: string;
  status: ApprovalStatus;
  expiresAtMs: number;
  provenance: SiemProvenance;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StepExecutionOutcomeRecord {
  stepOrder: number;
  actionType: SoarActionType;
  title: string;
  outcome: 'DRY_RUN_SIMULATED' | 'EXECUTED_CONTROLLED' | 'PLAN_APPROVED_NO_CONNECTOR';
  rollbackAction: string;
}

export interface PlaybookExecutionRecord {
  id: string;
  tenantId: string;
  playbookId: string;
  playbookTitle: string;
  riskTier: SoarRiskTier;
  executionMode: ExecutionMode;
  triggerSource: TriggerSource;
  targetAssetId: string;
  targetAssetIdentifier: string;
  incidentId: string;
  authorizationGrantId: string;
  approvalRequestId: string;
  dryRunDigestSha256: string;
  executionPlanDigestSha256: string;
  idempotencyKeySha256: string;
  status: ExecutionStatus;
  stepOutcomes: StepExecutionOutcomeRecord[];
  rollbackRecordId: string;
  executedByUid: string;
  provenance: SiemProvenance;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ReversedStepRecord {
  originalStepOrder: number;
  actionType: SoarActionType;
  rollbackAction: string;
  status: 'REVERTED_CONTROLLED';
}

export interface RollbackRecordItem {
  id: string;
  tenantId: string;
  executionId: string;
  playbookId: string;
  targetAssetIdentifier: string;
  rollbackReason: string;
  reversedSteps: ReversedStepRecord[];
  rollbackDigestSha256: string;
  rolledBackByUid: string;
  provenance: SiemProvenance;
  createdAtMs: number;
}

export interface DryRunSimulationApiResponse {
  provenance: 'REAL';
  correlationId: string;
  tenantId: string;
  playbookId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  canProceedToLive: boolean;
  requiresDualControl: boolean;
  requiresAuthorizationGrant: boolean;
  blastRadiusLevel: 'MINIMAL' | 'CONTAINED' | 'HIGH_CII_IMPACT' | 'BLOCKED_SAFETY';
  blastRadiusSummary: string;
  blockingReasons: string[];
  stepPreviews: {
    stepOrder: number;
    actionType: SoarActionType;
    title: string;
    projectedEffect: string;
    reversible: boolean;
    rollbackAction: string;
    blockedReason: string | null;
  }[];
  dryRunDigestSha256: string;
  simulatedAt: string;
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

// ============================================================================
// READ QUERIES (TENANT-SCOPED & BOUNDED)
// ============================================================================

export async function listSoarPlaybooks(tenantId: string): Promise<SoarPlaybookRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/soarPlaybooks`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'soarPlaybooks'),
      where('tenantId', '==', tenantId),
      limit(60),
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
          description: String(data.description || ''),
          riskTier: data.riskTier as SoarRiskTier,
          otSafeOnly: Boolean(data.otSafeOnly),
          requiresDualControl: Boolean(data.requiresDualControl),
          mitreTechniques: Array.isArray(data.mitreTechniques)
            ? data.mitreTechniques.map(String)
            : [],
          steps: Array.isArray(data.steps) ? (data.steps as SoarPlaybookStep[]) : [],
          stepCount: Number(data.stepCount || 0),
          definitionDigestSha256: String(data.definitionDigestSha256 || ''),
          status: data.status as PlaybookStatus,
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

export async function listApprovalRequests(tenantId: string): Promise<ApprovalRequestRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/approvalRequests`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'approvalRequests'),
      where('tenantId', '==', tenantId),
      limit(80),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId),
          playbookId: String(data.playbookId),
          playbookTitle: String(data.playbookTitle),
          riskTier: data.riskTier as SoarRiskTier,
          targetAssetId: String(data.targetAssetId),
          targetAssetIdentifier: String(data.targetAssetIdentifier),
          incidentId: String(data.incidentId || ''),
          authorizationGrantId: String(data.authorizationGrantId || ''),
          dryRunDigestSha256: String(data.dryRunDigestSha256),
          blastRadiusSummary: String(data.blastRadiusSummary),
          justification: String(data.justification),
          requestedByUid: String(data.requestedByUid),
          approverUid: String(data.approverUid || ''),
          decisionNotes: String(data.decisionNotes || ''),
          status: data.status as ApprovalStatus,
          expiresAtMs: Number(data.expiresAtMs || 0),
          provenance: data.provenance as SiemProvenance,
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listPlaybookExecutions(tenantId: string): Promise<PlaybookExecutionRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/playbookExecutions`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'playbookExecutions'),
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
          playbookId: String(data.playbookId),
          playbookTitle: String(data.playbookTitle),
          riskTier: data.riskTier as SoarRiskTier,
          executionMode: data.executionMode as ExecutionMode,
          triggerSource: data.triggerSource as TriggerSource,
          targetAssetId: String(data.targetAssetId),
          targetAssetIdentifier: String(data.targetAssetIdentifier),
          incidentId: String(data.incidentId || ''),
          authorizationGrantId: String(data.authorizationGrantId || ''),
          approvalRequestId: String(data.approvalRequestId || ''),
          dryRunDigestSha256: String(data.dryRunDigestSha256),
          executionPlanDigestSha256: String(data.executionPlanDigestSha256),
          idempotencyKeySha256: String(data.idempotencyKeySha256),
          status: data.status as ExecutionStatus,
          stepOutcomes: Array.isArray(data.stepOutcomes)
            ? (data.stepOutcomes as StepExecutionOutcomeRecord[])
            : [],
          rollbackRecordId: String(data.rollbackRecordId || ''),
          executedByUid: String(data.executedByUid),
          provenance: data.provenance as SiemProvenance,
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listRollbackRecords(tenantId: string): Promise<RollbackRecordItem[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];
  const path = `tenants/${tenantId}/rollbackRecords`;
  try {
    const q = query(
      collection(db, 'tenants', tenantId, 'rollbackRecords'),
      where('tenantId', '==', tenantId),
      limit(80),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tenantId: String(data.tenantId),
          executionId: String(data.executionId),
          playbookId: String(data.playbookId),
          targetAssetIdentifier: String(data.targetAssetIdentifier),
          rollbackReason: String(data.rollbackReason),
          reversedSteps: Array.isArray(data.reversedSteps)
            ? (data.reversedSteps as ReversedStepRecord[])
            : [],
          rollbackDigestSha256: String(data.rollbackDigestSha256),
          rolledBackByUid: String(data.rolledBackByUid),
          provenance: data.provenance as SiemProvenance,
          createdAtMs: toMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ============================================================================
// WRITE OPERATIONS (SERVER-VALIDATED + AUDIT CHAINED)
// ============================================================================

export async function createSoarPlaybook(input: {
  tenantId: string;
  titleEn: string;
  titleBn: string;
  description: string;
  declaredRiskTier: SoarRiskTier;
  otSafeOnly: boolean;
  mitreTechniques: string[];
  steps: SoarPlaybookStep[];
  activateImmediately: boolean;
}): Promise<{ playbookId: string; definitionDigestSha256: string }> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const res = await authFetch('/api/v1/soar/validate-playbook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tenantId: input.tenantId,
      titleEn: input.titleEn,
      titleBn: input.titleBn,
      description: input.description,
      declaredRiskTier: input.declaredRiskTier,
      otSafeOnly: input.otSafeOnly,
      mitreTechniques: input.mitreTechniques,
      steps: input.steps,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }

  const validated = (await res.json()) as {
    effectiveRiskTier: SoarRiskTier;
    requiresDualControl: boolean;
    otSafeOnly: boolean;
    stepCount: number;
    definitionDigestSha256: string;
  };

  const playbookId = `pb_${Date.now()}_${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/soarPlaybooks/${playbookId}`;
  const initialStatus: PlaybookStatus = input.activateImmediately ? 'ACTIVE' : 'DRAFT';

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'soarPlaybooks', playbookId), {
      tenantId: input.tenantId,
      titleEn: input.titleEn.trim().slice(0, 180),
      titleBn: input.titleBn.trim().slice(0, 180),
      description: input.description.trim().slice(0, 500),
      riskTier: validated.effectiveRiskTier,
      otSafeOnly: validated.otSafeOnly,
      requiresDualControl: validated.requiresDualControl,
      mitreTechniques: input.mitreTechniques.slice(0, 8),
      steps: input.steps.slice(0, 8),
      stepCount: validated.stepCount,
      definitionDigestSha256: validated.definitionDigestSha256,
      status: initialStatus,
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
    actorRole: 'DETECTION_ENGINEER',
    action: 'soar.playbook_created',
    targetType: 'SoarPlaybook',
    targetId: playbookId,
    decision: 'ALLOW',
    summary: `Created SOAR playbook "${input.titleEn.trim()}" (${validated.effectiveRiskTier}, ${validated.stepCount} steps, status=${initialStatus}).`,
  });

  return { playbookId, definitionDigestSha256: validated.definitionDigestSha256 };
}

export async function updateSoarPlaybookStatus(input: {
  tenantId: string;
  playbookId: string;
  newStatus: PlaybookStatus;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');
  const path = `tenants/${input.tenantId}/soarPlaybooks/${input.playbookId}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'soarPlaybooks', input.playbookId), {
      status: input.newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: 'ORG_ADMIN',
    action: 'soar.playbook_status_updated',
    targetType: 'SoarPlaybook',
    targetId: input.playbookId,
    decision: 'ALLOW',
    summary: `Updated SOAR playbook ${input.playbookId} status to ${input.newStatus}.`,
  });
}

export async function runSoarDryRunSimulation(input: {
  tenantId: string;
  playbook: SoarPlaybookRecord;
  triggerSource: TriggerSource;
  targetAssetId: string;
  targetAssetIdentifier: string;
  targetAssetCriticality: VulnAssetCriticality;
  targetAssetOtPassive: boolean;
  incidentId?: string;
}): Promise<{
  simulation: DryRunSimulationApiResponse;
  executionId: string;
}> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified authentication session required.');
  if (input.playbook.status !== 'ACTIVE') {
    throw new Error(
      `Security policy only permits playbook dry-runs and executions for ACTIVE playbooks (playbook "${input.playbook.titleEn}" is currently ${input.playbook.status}). Activate the playbook first.`,
    );
  }
  const safeIdRegex = /^[a-zA-Z0-9_\-]+$/;
  const cleanTargetAssetId = safeIdRegex.test(input.targetAssetId.trim())
    ? input.targetAssetId.trim().slice(0, 128)
    : input.targetAssetId
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 128) || 'soar-target-01';
  const cleanTargetAssetIdentifier =
    input.targetAssetIdentifier.trim().length >= 2
      ? input.targetAssetIdentifier.trim().slice(0, 255)
      : 'soar-target.local';
  const cleanPlaybookTitle =
    input.playbook.titleEn.trim().length >= 3
      ? input.playbook.titleEn.trim().slice(0, 180)
      : 'SOAR Playbook';

  const dryRunRes = await authFetch('/api/v1/soar/dry-run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tenantId: input.tenantId,
      playbookId: input.playbook.id,
      playbookTitle: input.playbook.titleEn,
      riskTier: input.playbook.riskTier,
      triggerSource: input.triggerSource,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier,
      targetAssetCriticality: input.targetAssetCriticality,
      targetAssetOtPassive: input.targetAssetOtPassive,
      incidentId: input.incidentId || '',
      steps: input.playbook.steps,
    }),
  });
  if (!dryRunRes.ok) {
    throw new Error(await parseApiError(dryRunRes));
  }

  const simulation = (await dryRunRes.json()) as DryRunSimulationApiResponse;

  // Persist DRY_RUN_PASSED execution trace ONLY when safety checks pass
  let executionId = '';
  if (simulation.canProceedToLive) {
    const gateRes = await authFetch('/api/v1/soar/evaluate-execution', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: input.tenantId,
        playbookId: input.playbook.id,
        playbookTitle: cleanPlaybookTitle,
        riskTier: input.playbook.riskTier,
        executionMode: 'DRY_RUN',
        triggerSource: input.triggerSource,
        targetAssetId: cleanTargetAssetId,
        targetAssetIdentifier: cleanTargetAssetIdentifier,
        targetAssetCriticality: input.targetAssetCriticality,
        targetAssetOtPassive: input.targetAssetOtPassive,
        incidentId: input.incidentId || '',
        authorizationGrantId: '',
        dryRunDigestSha256: simulation.dryRunDigestSha256,
        approvalRequest: null,
        steps: input.playbook.steps,
      }),
    });
    if (!gateRes.ok) {
      throw new Error(await parseApiError(gateRes));
    }

    const evaluated = (await gateRes.json()) as {
      executionPlanDigestSha256: string;
      idempotencyKeySha256: string;
      stepOutcomes: StepExecutionOutcomeRecord[];
    };

    const sanitizedOutcomes = evaluated.stepOutcomes.slice(0, 8).map((s) => {
      const cleanTitle = String(s.title || '').trim().slice(0, 140);
      const cleanRollback = String(s.rollbackAction || '').trim().slice(0, 160);
      return {
        stepOrder: Math.trunc(s.stepOrder),
        actionType: String(s.actionType || 'PASSIVE_NOTIFY_CERT').trim().slice(0, 32),
        title: cleanTitle.length >= 3 ? cleanTitle : 'Playbook Step',
        outcome:
          s.outcome === 'PLAN_APPROVED_NO_CONNECTOR'
            ? 'PLAN_APPROVED_NO_CONNECTOR'
            : s.outcome === 'EXECUTED_CONTROLLED'
              ? 'EXECUTED_CONTROLLED'
              : 'DRY_RUN_SIMULATED',
        rollbackAction: cleanRollback.length >= 3 ? cleanRollback : 'Revert step',
      };
    });

    executionId = `exec_${Date.now()}_${makeShortHex()}`;
    const path = `tenants/${input.tenantId}/playbookExecutions/${executionId}`;
    try {
      await setDoc(doc(db, 'tenants', input.tenantId, 'playbookExecutions', executionId), {
        tenantId: input.tenantId,
        playbookId: input.playbook.id,
        playbookTitle: cleanPlaybookTitle,
        riskTier: input.playbook.riskTier,
        executionMode: 'DRY_RUN',
        triggerSource: input.triggerSource,
        targetAssetId: cleanTargetAssetId,
        targetAssetIdentifier: cleanTargetAssetIdentifier,
        incidentId: (input.incidentId || '').trim().slice(0, 128),
        authorizationGrantId: '',
        approvalRequestId: '',
        dryRunDigestSha256: simulation.dryRunDigestSha256,
        executionPlanDigestSha256: evaluated.executionPlanDigestSha256,
        idempotencyKeySha256: evaluated.idempotencyKeySha256,
        status: 'DRY_RUN_PASSED',
        stepOutcomes: sanitizedOutcomes,
        rollbackRecordId: '',
        executedByUid: uid,
        provenance: 'REAL',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }

    await appendAuditEvent({
      tenantId: input.tenantId,
      actorRole: 'SOC_ANALYST',
      action: 'soar.dry_run_simulated',
      targetType: 'PlaybookExecution',
      targetId: executionId,
      decision: 'ALLOW',
      summary: `Dry-run passed (${simulation.blastRadiusLevel}) for playbook ${input.playbook.id} on ${input.targetAssetIdentifier}.`,
    });
  } else {
    await appendAuditEvent({
      tenantId: input.tenantId,
      actorRole: 'SOC_ANALYST',
      action: 'soar.dry_run_blocked_safety',
      targetType: 'SoarPlaybook',
      targetId: input.playbook.id,
      decision: 'DENY',
      summary: `Dry-run blocked by safety policy for ${input.targetAssetIdentifier}: ${simulation.blockingReasons[0] || 'policy violation'}.`,
    });
  }

  return { simulation, executionId };
}

export async function createApprovalRequest(input: {
  tenantId: string;
  playbook: SoarPlaybookRecord;
  targetAssetId: string;
  targetAssetIdentifier: string;
  incidentId?: string;
  authorizationGrantId?: string;
  dryRunDigestSha256: string;
  blastRadiusSummary: string;
  justification: string;
  ttlHours: number;
}): Promise<{ approvalId: string }> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified authentication session required.');
  if (input.playbook.status !== 'ACTIVE') {
    throw new Error(
      `Approval tickets require an ACTIVE SOAR playbook (playbook "${input.playbook.titleEn}" is currently ${input.playbook.status}). Activate the playbook first.`,
    );
  }

  const approvalId = `apr_${Date.now()}_${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/approvalRequests/${approvalId}`;
  const expiresAtMs = Date.now() + Math.max(1, Math.min(72, input.ttlHours)) * 60 * 60 * 1000;

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'approvalRequests', approvalId), {
      tenantId: input.tenantId,
      playbookId: input.playbook.id,
      playbookTitle: input.playbook.titleEn.trim().slice(0, 180),
      riskTier: input.playbook.riskTier,
      targetAssetId: input.targetAssetId.trim().slice(0, 128),
      targetAssetIdentifier: input.targetAssetIdentifier.trim().slice(0, 255),
      incidentId: (input.incidentId || '').trim().slice(0, 128),
      authorizationGrantId: (input.authorizationGrantId || '').trim().slice(0, 128),
      dryRunDigestSha256: input.dryRunDigestSha256,
      blastRadiusSummary: input.blastRadiusSummary.trim().slice(0, 500),
      justification: input.justification.trim().slice(0, 500),
      requestedByUid: uid,
      approverUid: '',
      decisionNotes: '',
      status: 'PENDING',
      expiresAtMs,
      provenance: 'REAL',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: 'SOC_ANALYST',
    action: 'soar.approval_requested',
    targetType: 'ApprovalRequest',
    targetId: approvalId,
    decision: 'ALLOW',
    summary: `Submitted 4-eyes dual-control approval ticket for "${input.playbook.titleEn}" targeting ${input.targetAssetIdentifier}.`,
  });

  return { approvalId };
}

export async function decideApprovalRequest(input: {
  tenantId: string;
  approvalId: string;
  decision: 'APPROVED' | 'REJECTED';
  decisionNotes: string;
}): Promise<void> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified authentication session required.');

  const path = `tenants/${input.tenantId}/approvalRequests/${input.approvalId}`;
  try {
    await updateDoc(doc(db, 'tenants', input.tenantId, 'approvalRequests', input.approvalId), {
      status: input.decision,
      approverUid: uid,
      decisionNotes: input.decisionNotes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: 'ORG_ADMIN',
    action: input.decision === 'APPROVED' ? 'soar.approval_granted' : 'soar.approval_rejected',
    targetType: 'ApprovalRequest',
    targetId: input.approvalId,
    decision: input.decision === 'APPROVED' ? 'ALLOW' : 'DENY',
    summary: `Dual-control approval ticket ${input.approvalId} marked ${input.decision}: ${input.decisionNotes.trim().slice(0, 120)}`,
  });
}

export async function executeSoarPlaybookLive(input: {
  tenantId: string;
  playbook: SoarPlaybookRecord;
  triggerSource: TriggerSource;
  targetAssetId: string;
  targetAssetIdentifier: string;
  targetAssetCriticality: VulnAssetCriticality;
  targetAssetOtPassive: boolean;
  incidentId?: string;
  authorizationGrantId: string;
  dryRunDigestSha256: string;
  approvalRequest: ApprovalRequestRecord | null;
  existingExecutions: PlaybookExecutionRecord[];
}): Promise<{
  executionId: string;
  idempotencyKeySha256: string;
  connectorExecutionVerified: boolean;
  verificationNotice: string;
}> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified authentication session required.');
  if (input.playbook.status !== 'ACTIVE') {
    throw new Error(
      `Live SOAR execution requires an ACTIVE playbook (playbook "${input.playbook.titleEn}" is currently ${input.playbook.status}). Activate the playbook first.`,
    );
  }

  const res = await authFetch('/api/v1/soar/evaluate-execution', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tenantId: input.tenantId,
      playbookId: input.playbook.id,
      playbookTitle: input.playbook.titleEn,
      riskTier: input.playbook.riskTier,
      executionMode: 'LIVE_EXECUTE',
      triggerSource: input.triggerSource,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier,
      targetAssetCriticality: input.targetAssetCriticality,
      targetAssetOtPassive: input.targetAssetOtPassive,
      incidentId: input.incidentId || '',
      authorizationGrantId: input.authorizationGrantId,
      dryRunDigestSha256: input.dryRunDigestSha256,
      approvalRequest: input.approvalRequest
        ? {
            approvalId: input.approvalRequest.id,
            status: input.approvalRequest.status,
            requestedByUid: input.approvalRequest.requestedByUid,
            approverUid: input.approvalRequest.approverUid,
            expiresAtMs: input.approvalRequest.expiresAtMs,
          }
        : null,
      steps: input.playbook.steps,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }

  const evaluated = (await res.json()) as {
    approvalRequestId: string;
    authorizationGrantId: string;
    dryRunDigestSha256: string;
    executionPlanDigestSha256: string;
    idempotencyKeySha256: string;
    executionChannel?: 'DRY_RUN_SIMULATION' | 'GOVERNANCE_PLAN_RECORDED_NO_CONNECTOR';
    connectorExecutionVerified?: boolean;
    verificationNotice?: string;
    stepOutcomes: StepExecutionOutcomeRecord[];
  };

  // Client-side idempotency guard against re-executing identical approval + dry-run
  const duplicate = input.existingExecutions.find(
    (ex) =>
      ex.executionMode === 'LIVE_EXECUTE' &&
      ex.idempotencyKeySha256 === evaluated.idempotencyKeySha256 &&
      ex.status === 'EXECUTED',
  );
  if (duplicate) {
    throw new Error(
      `Idempotency Guard: Identical governance execution plan (${duplicate.id}) has already been recorded for this dry-run digest and approval ticket.`,
    );
  }

  const sanitizedOutcomes = evaluated.stepOutcomes.slice(0, 8).map((s) => ({
    stepOrder: Math.trunc(s.stepOrder),
    actionType: String(s.actionType).trim().slice(0, 32),
    title: String(s.title).trim().slice(0, 140),
    outcome:
      s.outcome === 'DRY_RUN_SIMULATED'
        ? 'DRY_RUN_SIMULATED'
        : s.outcome === 'EXECUTED_CONTROLLED'
          ? 'EXECUTED_CONTROLLED'
          : 'PLAN_APPROVED_NO_CONNECTOR',
    rollbackAction: String(s.rollbackAction).trim().slice(0, 160),
  }));

  const executionId = `exec_${Date.now()}_${makeShortHex()}`;
  const path = `tenants/${input.tenantId}/playbookExecutions/${executionId}`;

  try {
    await setDoc(doc(db, 'tenants', input.tenantId, 'playbookExecutions', executionId), {
      tenantId: input.tenantId,
      playbookId: input.playbook.id,
      playbookTitle: input.playbook.titleEn.trim().slice(0, 180),
      riskTier: input.playbook.riskTier,
      executionMode: 'LIVE_EXECUTE',
      triggerSource: input.triggerSource,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier.trim().slice(0, 255),
      incidentId: (input.incidentId || '').trim().slice(0, 128),
      authorizationGrantId: evaluated.authorizationGrantId.trim().slice(0, 128),
      approvalRequestId: evaluated.approvalRequestId.trim().slice(0, 128),
      dryRunDigestSha256: evaluated.dryRunDigestSha256,
      executionPlanDigestSha256: evaluated.executionPlanDigestSha256,
      idempotencyKeySha256: evaluated.idempotencyKeySha256,
      status: 'EXECUTED',
      stepOutcomes: sanitizedOutcomes,
      rollbackRecordId: '',
      executedByUid: uid,
      provenance: 'REAL',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: 'SOC_MANAGER',
    action: 'soar.playbook_executed_live',
    targetType: 'PlaybookExecution',
    targetId: executionId,
    decision: 'ALLOW',
    summary: `Recorded governance-approved SOAR execution plan "${input.playbook.titleEn}" (${input.playbook.riskTier}) for ${input.targetAssetIdentifier} under approval=${evaluated.approvalRequestId || 'LOW_PASSIVE'} (external connector actuation unverified).`,
  });

  return {
    executionId,
    idempotencyKeySha256: evaluated.idempotencyKeySha256,
    connectorExecutionVerified: Boolean(evaluated.connectorExecutionVerified),
    verificationNotice:
      evaluated.verificationNotice ||
      'Governance execution plan recorded. No external firewall, EDR, or IAM connector actuation was verified.',
  };
}

export async function executeSoarRollback(input: {
  tenantId: string;
  execution: PlaybookExecutionRecord;
  playbook: SoarPlaybookRecord;
  rollbackReason: string;
}): Promise<{ rollbackId: string; rollbackDigestSha256: string }> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified authentication session required.');

  const res = await authFetch('/api/v1/soar/rollback-plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tenantId: input.tenantId,
      executionId: input.execution.id,
      playbookId: input.execution.playbookId,
      executionStatus: input.execution.status,
      executionPlanDigestSha256: input.execution.executionPlanDigestSha256,
      targetAssetIdentifier: input.execution.targetAssetIdentifier,
      rollbackReason: input.rollbackReason,
      steps: input.playbook.steps,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }

  const plan = (await res.json()) as {
    reversedSteps: ReversedStepRecord[];
    rollbackDigestSha256: string;
  };

  const rollbackId = `rb_${Date.now()}_${makeShortHex()}`;
  const rollbackRef = doc(db, 'tenants', input.tenantId, 'rollbackRecords', rollbackId);
  const execRef = doc(db, 'tenants', input.tenantId, 'playbookExecutions', input.execution.id);

  try {
    const batch = writeBatch(db);
    batch.set(rollbackRef, {
      tenantId: input.tenantId,
      executionId: input.execution.id,
      playbookId: input.execution.playbookId,
      targetAssetIdentifier: input.execution.targetAssetIdentifier,
      rollbackReason: input.rollbackReason.trim().slice(0, 400),
      reversedSteps: plan.reversedSteps,
      rollbackDigestSha256: plan.rollbackDigestSha256,
      rolledBackByUid: uid,
      provenance: 'REAL',
      createdAt: serverTimestamp(),
    });
    batch.update(execRef, {
      status: 'ROLLED_BACK',
      rollbackRecordId: rollbackId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tenants/${input.tenantId}/rollbackRecords/${rollbackId}`);
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorRole: 'SOC_MANAGER',
    action: 'soar.playbook_rolled_back',
    targetType: 'RollbackRecord',
    targetId: rollbackId,
    decision: 'ALLOW',
    summary: `Reverted SOAR execution ${input.execution.id} on ${input.execution.targetAssetIdentifier} (${plan.reversedSteps.length} steps reversed).`,
  });

  return { rollbackId, rollbackDigestSha256: plan.rollbackDigestSha256 };
}
