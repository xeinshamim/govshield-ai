/**
 * GovShield AI — Centralized Critical Action Authorization & Dual-Control Service
 *
 * Enforces:
 *   1. Dual-control approval for GLOBAL_AI_SHUTDOWN, EXTERNAL_AI_EGRESS_SHUTDOWN,
 *      GLOBAL_AI_REACTIVATION, DETECTION_RULE_PUBLISH, and PRIVILEGED_POLICY_CHANGE.
 *   2. Fresh step-up authentication verification on both request/approval and execution.
 *   3. Strict separation of duties: requesterUid !== approverUid.
 *   4. Cryptographic payload binding (actionType + targetResource + scope + configVersion + canonical payload SHA-256).
 *   5. Automatic invalidation when payload/configVersion changes or TTL expires.
 *   6. Anti-replay single-use consumption on execution.
 *   7. Restricted emergency break-glass path for immediate global AI shutdown with mandatory
 *      independent retrospective review and immediate security notifications.
 *   8. Tamper-evident SHA-256 hash-chained audit ledger.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DomainStateRepository,
  WriteThroughPersistenceAdapter,
} from './db/repositories/index.ts';

export type CriticalActionType =
  | 'GLOBAL_AI_SHUTDOWN'
  | 'EXTERNAL_AI_EGRESS_SHUTDOWN'
  | 'GLOBAL_AI_REACTIVATION'
  | 'DETECTION_RULE_PUBLISH'
  | 'PRIVILEGED_POLICY_CHANGE';

export const CRITICAL_ACTION_TYPES: readonly CriticalActionType[] = [
  'GLOBAL_AI_SHUTDOWN',
  'EXTERNAL_AI_EGRESS_SHUTDOWN',
  'GLOBAL_AI_REACTIVATION',
  'DETECTION_RULE_PUBLISH',
  'PRIVILEGED_POLICY_CHANGE',
] as const;

export type CriticalActionStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXECUTED'
  | 'EXPIRED'
  | 'INVALIDATED';

export interface CriticalActionApprovalRecord {
  id: string;
  actionType: CriticalActionType;
  tenantId: string;
  targetResource: string;
  scope: string;
  configVersion: number;
  payload: Record<string, unknown>;
  bindingSha256: string;
  justification: string;
  status: CriticalActionStatus;
  requesterUid: string;
  requesterStepUpVerified: boolean;
  requestedAtIso: string;
  expiresAtIso: string;
  approverUid?: string;
  approverStepUpVerified?: boolean;
  decidedAtIso?: string;
  decisionNotes?: string;
  executedByUid?: string;
  executedAtIso?: string;
}

export interface CriticalActionAuditEntry {
  id: string;
  timestampIso: string;
  approvalId: string;
  eventType:
    | 'REQUEST_CREATED'
    | 'REQUEST_APPROVED'
    | 'REQUEST_REJECTED'
    | 'ACTION_EXECUTED'
    | 'EXECUTION_DENIED_TAMPERED'
    | 'EXECUTION_DENIED_EXPIRED'
    | 'EXECUTION_DENIED_REPLAY'
    | 'EXECUTION_DENIED_UNAUTHORIZED'
    | 'BREAK_GLASS_INVOKED';
  actorUid: string;
  actionType: CriticalActionType;
  detail: string;
  prevHash: string;
  entryHash: string;
}

interface CriticalActionStoreState {
  version: number;
  requests: CriticalActionApprovalRecord[];
  auditLog: CriticalActionAuditEntry[];
}

export class CriticalActionError extends Error {
  public readonly statusCode: number;
  public readonly typeSlug: string;

  constructor(statusCode: number, typeSlug: string, message: string) {
    super(message);
    this.name = 'CriticalActionError';
    this.statusCode = statusCode;
    this.typeSlug = typeSlug;
  }
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

export function computeCriticalActionBindingHash(params: {
  actionType: CriticalActionType;
  tenantId: string;
  targetResource: string;
  scope: string;
  configVersion: number;
  payload: Record<string, unknown>;
}): string {
  const canonical = stableStringify({
    actionType: params.actionType,
    tenantId: params.tenantId.trim(),
    targetResource: params.targetResource.trim(),
    scope: params.scope.trim(),
    configVersion: params.configVersion,
    payload: params.payload,
  });
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export class CriticalActionAuthService {
  private readonly storePath: string;
  private readonly persistence: WriteThroughPersistenceAdapter<CriticalActionStoreState>;
  private state: CriticalActionStoreState;

  constructor(
    baseDir?: string,
    opts?: {
      repository?: DomainStateRepository;
      isLocalFallbackAllowed?: () => boolean;
    },
  ) {
    const resolvedDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(resolvedDir, { recursive: true });
    this.storePath = path.join(resolvedDir, 'critical-actions.json');
    this.persistence = new WriteThroughPersistenceAdapter<CriticalActionStoreState>({
      domainName: 'ops_governance',
      tenantKey: 'platform_critical_actions',
      localFilePath: this.storePath,
      repository: opts?.repository,
      isLocalFallbackAllowed: opts?.isLocalFallbackAllowed,
    });
    this.state = this.loadState();
  }

  private loadState(): CriticalActionStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as Partial<CriticalActionStoreState>;
        return {
          version: 1,
          requests: Array.isArray(parsed.requests) ? parsed.requests : [],
          auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
        };
      }
    } catch {
      // Fall back to clean store
    }
    const clean: CriticalActionStoreState = { version: 1, requests: [], auditLog: [] };
    this.persistence.seedLocalIfAllowed(clean);
    return clean;
  }

  private persistState(
    nextState: CriticalActionStoreState = this.state,
    updatedByUid = 'critical-action-auth-service',
  ): void {
    this.persistence.persist(nextState, updatedByUid);
  }

  public async hydrateFromPostgres(): Promise<boolean> {
    const remote = await this.persistence.hydrateFromPostgres();
    if (!remote) return false;
    this.state = {
      version: 1,
      requests: Array.isArray(remote.requests) ? remote.requests : [],
      auditLog: Array.isArray(remote.auditLog) ? remote.auditLog : [],
    };
    return true;
  }

  public async flushPostgresWrites(): Promise<void> {
    await this.persistence.flushPendingWrites();
  }

  public getPersistenceStats() {
    return this.persistence.getStats();
  }

  private appendAudit(params: {
    approvalId: string;
    eventType: CriticalActionAuditEntry['eventType'];
    actorUid: string;
    actionType: CriticalActionType;
    detail: string;
  }): CriticalActionAuditEntry {
    const prev = this.state.auditLog[this.state.auditLog.length - 1];
    const prevHash = prev ? prev.entryHash : '0'.repeat(64);
    const id = `caa-${crypto.randomUUID().slice(0, 12)}`;
    const timestampIso = new Date().toISOString();
    const canonical = JSON.stringify({
      id,
      timestampIso,
      approvalId: params.approvalId,
      eventType: params.eventType,
      actorUid: params.actorUid,
      actionType: params.actionType,
      detail: params.detail,
      prevHash,
    });
    const entryHash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
    const entry: CriticalActionAuditEntry = {
      id,
      timestampIso,
      approvalId: params.approvalId,
      eventType: params.eventType,
      actorUid: params.actorUid,
      actionType: params.actionType,
      detail: params.detail,
      prevHash,
      entryHash,
    };
    this.state.auditLog.push(entry);
    if (this.state.auditLog.length > 2000) {
      this.state.auditLog = this.state.auditLog.slice(-1500);
    }
    return entry;
  }

  public verifyAuditChain(): { valid: boolean; totalEvents: number; brokenAtId?: string } {
    if (this.state.auditLog.length === 0) return { valid: true, totalEvents: 0 };
    let expectedPrev = this.state.auditLog[0].prevHash;
    for (const entry of this.state.auditLog) {
      if (entry.prevHash !== expectedPrev) {
        return { valid: false, totalEvents: this.state.auditLog.length, brokenAtId: entry.id };
      }
      const canonical = JSON.stringify({
        id: entry.id,
        timestampIso: entry.timestampIso,
        approvalId: entry.approvalId,
        eventType: entry.eventType,
        actorUid: entry.actorUid,
        actionType: entry.actionType,
        detail: entry.detail,
        prevHash: entry.prevHash,
      });
      const expectedHash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
      if (expectedHash !== entry.entryHash) {
        return { valid: false, totalEvents: this.state.auditLog.length, brokenAtId: entry.id };
      }
      expectedPrev = entry.entryHash;
    }
    return { valid: true, totalEvents: this.state.auditLog.length };
  }

  public createProposal(params: {
    actionType: CriticalActionType;
    tenantId: string;
    targetResource: string;
    scope: string;
    configVersion: number;
    payload: Record<string, unknown>;
    justification: string;
    requesterUid: string;
    stepUpVerified: boolean;
    ttlMinutes?: number;
    nowMs?: number;
  }): CriticalActionApprovalRecord {
    if (!CRITICAL_ACTION_TYPES.includes(params.actionType)) {
      throw new CriticalActionError(400, 'invalid-critical-action', `Unsupported critical action '${params.actionType}'.`);
    }
    if (!params.stepUpVerified) {
      throw new CriticalActionError(
        403,
        'step-up-auth-required',
        'Fresh step-up authentication is mandatory to propose a critical security action.',
      );
    }
    const justification = params.justification.trim();
    if (justification.length < 10) {
      throw new CriticalActionError(
        400,
        'justification-too-short',
        'Critical action justification must be at least 10 characters.',
      );
    }

    const nowMs = params.nowMs ?? Date.now();
    const clampedTtlMin = Math.min(Math.max(Math.round(params.ttlMinutes ?? 30), 5), 240);
    const bindingSha256 = computeCriticalActionBindingHash({
      actionType: params.actionType,
      tenantId: params.tenantId,
      targetResource: params.targetResource,
      scope: params.scope,
      configVersion: params.configVersion,
      payload: params.payload,
    });

    const record: CriticalActionApprovalRecord = {
      id: `cap-${crypto.randomUUID().slice(0, 12)}`,
      actionType: params.actionType,
      tenantId: params.tenantId.trim() || '*',
      targetResource: params.targetResource.trim(),
      scope: params.scope.trim(),
      configVersion: params.configVersion,
      payload: params.payload,
      bindingSha256,
      justification,
      status: 'PENDING_APPROVAL',
      requesterUid: params.requesterUid,
      requesterStepUpVerified: true,
      requestedAtIso: new Date(nowMs).toISOString(),
      expiresAtIso: new Date(nowMs + clampedTtlMin * 60_000).toISOString(),
    };

    this.state.requests.unshift(record);
    this.appendAudit({
      approvalId: record.id,
      eventType: 'REQUEST_CREATED',
      actorUid: params.requesterUid,
      actionType: record.actionType,
      detail: `Proposed ${record.actionType} on ${record.targetResource} (v${record.configVersion}, hash=${bindingSha256.slice(0, 12)})`,
    });
    this.persistState();
    return record;
  }

  public decideProposal(params: {
    approvalId: string;
    approverUid: string;
    decision: 'APPROVE' | 'REJECT';
    decisionNotes: string;
    stepUpVerified: boolean;
    nowMs?: number;
  }): CriticalActionApprovalRecord {
    const nowMs = params.nowMs ?? Date.now();
    const record = this.state.requests.find((r) => r.id === params.approvalId);
    if (!record) {
      throw new CriticalActionError(404, 'approval-not-found', `Critical action proposal '${params.approvalId}' not found.`);
    }
    if (!params.stepUpVerified) {
      throw new CriticalActionError(
        403,
        'step-up-auth-required',
        'Fresh step-up authentication is mandatory to approve or reject a critical action.',
      );
    }
    if (record.status !== 'PENDING_APPROVAL') {
      throw new CriticalActionError(
        409,
        'approval-not-pending',
        `Critical action proposal '${record.id}' is already in terminal/decided state (${record.status}).`,
      );
    }
    if (Date.parse(record.expiresAtIso) <= nowMs) {
      record.status = 'EXPIRED';
      this.persistState();
      throw new CriticalActionError(
        410,
        'approval-expired',
        `Critical action proposal '${record.id}' expired at ${record.expiresAtIso}.`,
      );
    }
    // Strict separation of duties: requester can NEVER approve their own action
    if (record.requesterUid === params.approverUid) {
      this.appendAudit({
        approvalId: record.id,
        eventType: 'EXECUTION_DENIED_UNAUTHORIZED',
        actorUid: params.approverUid,
        actionType: record.actionType,
        detail: 'Blocked self-approval attempt (separation-of-duties violation).',
      });
      this.persistState();
      throw new CriticalActionError(
        403,
        'separation-of-duties-violation',
        'Separation of duties violation: requester cannot approve or reject their own critical action.',
      );
    }

    const notes = params.decisionNotes.trim();
    if (notes.length < 8) {
      throw new CriticalActionError(400, 'decision-notes-required', 'Decision notes must be at least 8 characters.');
    }

    record.status = params.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    record.approverUid = params.approverUid;
    record.approverStepUpVerified = true;
    record.decidedAtIso = new Date(nowMs).toISOString();
    record.decisionNotes = notes;

    this.appendAudit({
      approvalId: record.id,
      eventType: params.decision === 'APPROVE' ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
      actorUid: params.approverUid,
      actionType: record.actionType,
      detail: `${params.decision} by ${params.approverUid}: ${notes}`,
    });
    this.persistState();
    return record;
  }

  /**
   * Atomically validates and consumes a dual-control approval bound to the exact
   * actionType, targetResource, scope, configVersion, and payload.
   * Rejects tampered proposals, stale config versions, expired approvals, and replays.
   */
  public verifyAndConsumeApproval(params: {
    approvalId: string;
    executorUid: string;
    expectedActionType: CriticalActionType;
    expectedTenantId: string;
    expectedTargetResource: string;
    expectedScope: string;
    currentConfigVersion: number;
    expectedPayload: Record<string, unknown>;
    stepUpVerified: boolean;
    nowMs?: number;
  }): CriticalActionApprovalRecord {
    const nowMs = params.nowMs ?? Date.now();
    const record = this.state.requests.find((r) => r.id === params.approvalId);
    if (!record) {
      throw new CriticalActionError(404, 'approval-not-found', `Approval '${params.approvalId}' does not exist.`);
    }
    if (!params.stepUpVerified) {
      throw new CriticalActionError(
        403,
        'step-up-auth-required',
        'Fresh step-up authentication is mandatory to execute an approved critical action.',
      );
    }

    if (record.status === 'EXECUTED') {
      this.appendAudit({
        approvalId: record.id,
        eventType: 'EXECUTION_DENIED_REPLAY',
        actorUid: params.executorUid,
        actionType: record.actionType,
        detail: 'Blocked replay attempt of an already-consumed critical action approval.',
      });
      this.persistState();
      throw new CriticalActionError(
        409,
        'approval-already-consumed',
        `Approval '${record.id}' has already been executed. Replay is prohibited.`,
      );
    }

    if (record.status !== 'APPROVED') {
      throw new CriticalActionError(
        403,
        'approval-not-granted',
        `Approval '${record.id}' is not in APPROVED state (current: ${record.status}).`,
      );
    }

    if (Date.parse(record.expiresAtIso) <= nowMs) {
      record.status = 'EXPIRED';
      this.appendAudit({
        approvalId: record.id,
        eventType: 'EXECUTION_DENIED_EXPIRED',
        actorUid: params.executorUid,
        actionType: record.actionType,
        detail: `Blocked execution of stale/expired approval (expired ${record.expiresAtIso}).`,
      });
      this.persistState();
      throw new CriticalActionError(
        410,
        'approval-expired',
        `Approval '${record.id}' has expired and can no longer be executed.`,
      );
    }

    // Recompute cryptographic binding hash against current execution target/payload/configVersion
    const expectedHash = computeCriticalActionBindingHash({
      actionType: params.expectedActionType,
      tenantId: params.expectedTenantId,
      targetResource: params.expectedTargetResource,
      scope: params.expectedScope,
      configVersion: params.currentConfigVersion,
      payload: params.expectedPayload,
    });

    const matchesHash =
      record.bindingSha256.length === expectedHash.length &&
      crypto.timingSafeEqual(
        Buffer.from(record.bindingSha256, 'utf8'),
        Buffer.from(expectedHash, 'utf8'),
      );

    if (!matchesHash) {
      record.status = 'INVALIDATED';
      this.appendAudit({
        approvalId: record.id,
        eventType: 'EXECUTION_DENIED_TAMPERED',
        actorUid: params.executorUid,
        actionType: record.actionType,
        detail: `Approval invalidated: target, scope, configVersion (expected v${record.configVersion}, current v${params.currentConfigVersion}), or payload changed after approval.`,
      });
      this.persistState();
      throw new CriticalActionError(
        409,
        'approval-binding-mismatch',
        'Approval was invalidated because the proposed action, target, scope, payload, or configuration version changed after approval.',
      );
    }

    if (!record.approverUid || record.approverUid === record.requesterUid) {
      throw new CriticalActionError(
        403,
        'separation-of-duties-violation',
        'Dual-control invariant violated: approval lacks a distinct independent approver.',
      );
    }

    record.status = 'EXECUTED';
    record.executedByUid = params.executorUid;
    record.executedAtIso = new Date(nowMs).toISOString();
    this.appendAudit({
      approvalId: record.id,
      eventType: 'ACTION_EXECUTED',
      actorUid: params.executorUid,
      actionType: record.actionType,
      detail: `Executed ${record.actionType} (requested by ${record.requesterUid}, approved by ${record.approverUid}).`,
    });
    this.persistState();
    return record;
  }

  public recordBreakGlassAudit(params: {
    actorUid: string;
    actionType: CriticalActionType;
    targetResource: string;
    reason: string;
  }): CriticalActionAuditEntry {
    const entry = this.appendAudit({
      approvalId: `bg-${crypto.randomUUID().slice(0, 8)}`,
      eventType: 'BREAK_GLASS_INVOKED',
      actorUid: params.actorUid,
      actionType: params.actionType,
      detail: `Emergency break-glass invoked on ${params.targetResource}: ${params.reason}`,
    });
    this.persistState();
    return entry;
  }

  public getProposal(approvalId: string): CriticalActionApprovalRecord | undefined {
    return this.state.requests.find((r) => r.id === approvalId);
  }

  public listProposals(tenantId?: string): CriticalActionApprovalRecord[] {
    const nowMs = Date.now();
    let changed = false;
    for (const r of this.state.requests) {
      if ((r.status === 'PENDING_APPROVAL' || r.status === 'APPROVED') && Date.parse(r.expiresAtIso) <= nowMs) {
        r.status = 'EXPIRED';
        changed = true;
      }
    }
    if (changed) this.persistState();
    if (!tenantId || tenantId === '*') return [...this.state.requests];
    return this.state.requests.filter((r) => r.tenantId === '*' || r.tenantId === tenantId);
  }

  public listAuditEntries(limit = 100): CriticalActionAuditEntry[] {
    return this.state.auditLog.slice(-limit).reverse();
  }
}

export const criticalActionAuthService = new CriticalActionAuthService();
