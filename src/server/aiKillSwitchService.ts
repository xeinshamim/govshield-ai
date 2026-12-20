/**
 * GovShield AI — Centralized Runtime AI Emergency Kill Switch & Deterministic Fallback Service
 *
 * Enforces multi-level, fail-closed AI shutdown across all AI execution entry points,
 * background workers, and multiple application instances (via Redis when configured,
 * backed by atomic persistent state).
 *
 * Hierarchy (lower-level admins can NEVER override a higher-level restriction):
 *   1. GLOBAL_EMERGENCY_STOP (Platform Super Admin; dual-control or audited break-glass)
 *   2. EXTERNAL_EGRESS_BLOCK (Platform Super Admin; dual-control)
 *   3. PER_MODEL_ISOLATION   (Platform Super Admin / AI Governance Officer / SOC Manager)
 *   4. PER_FEATURE_ISOLATION (Platform Super Admin / AI Governance Officer / SOC Manager)
 *   5. PER_AGENCY_ISOLATION  (Agency Admin for own tenant only, or Platform Admin)
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Redis from 'ioredis';
import {
  DomainStateRepository,
  WriteThroughPersistenceAdapter,
} from './db/repositories/index.ts';

export type AiFeatureKey =
  | 'forensic_summarization'
  | 'sigma_rule_drafting'
  | 'threat_triage_assist'
  | 'vuln_exploit_assess'
  | 'deepfake_triage'
  | 'rag_retrieval';

export const VALID_AI_FEATURES: readonly AiFeatureKey[] = [
  'forensic_summarization',
  'sigma_rule_drafting',
  'threat_triage_assist',
  'vuln_exploit_assess',
  'deepfake_triage',
  'rag_retrieval',
] as const;

export type KillSwitchScope =
  | 'GLOBAL'
  | 'EXTERNAL_EGRESS'
  | 'MODEL'
  | 'FEATURE'
  | 'AGENCY';

export interface KillSwitchControlEntry {
  disabled: boolean;
  reason: string;
  updatedByUid: string;
  updatedAtIso: string;
  approvalId?: string;
  breakGlassUsed?: boolean;
  retrospectiveReviewPending?: boolean;
  retrospectiveReviewedByUid?: string;
  retrospectiveReviewedAtIso?: string;
  approvedAlternativeModel?: string;
}

export interface KillSwitchAuditEvent {
  id: string;
  timestampIso: string;
  scope: KillSwitchScope;
  target: string;
  action: 'ACTIVATED' | 'DEACTIVATED' | 'BREAK_GLASS_ACTIVATED' | 'RETRO_REVIEW_COMPLETED' | 'EXECUTION_BLOCKED' | 'JOBS_CANCELLED';
  actorUid: string;
  approvalId?: string;
  reason: string;
  cancelledJobsCount?: number;
  prevHash: string;
  entryHash: string;
}

export interface SecurityAlertNotification {
  id: string;
  severity: 'CRITICAL' | 'HIGH';
  eventType: 'BREAK_GLASS_AI_SHUTDOWN' | 'GLOBAL_AI_SHUTDOWN' | 'GLOBAL_AI_REACTIVATION';
  actorUid: string;
  summary: string;
  createdAtIso: string;
  acknowledgedByUid?: string;
  acknowledgedAtIso?: string;
}

export interface AiKillSwitchState {
  version: number;
  configVersion: number;
  global: KillSwitchControlEntry;
  externalEgress: KillSwitchControlEntry;
  models: Record<string, KillSwitchControlEntry>;
  features: Record<string, KillSwitchControlEntry>;
  agencies: Record<string, KillSwitchControlEntry>;
  deterministicFallbackEnabled: boolean;
  notifications: SecurityAlertNotification[];
  auditLog: KillSwitchAuditEvent[];
}

export interface AiExecutionGateDecision {
  allowed: boolean;
  blockedByScope?: KillSwitchScope;
  blockedTarget?: string;
  reason?: string;
  approvedAlternativeModel?: string;
  deterministicFallback: {
    active: boolean;
    availableCapabilities: string[];
    unavailableCapabilities: string[];
    disclosure: string;
  };
  configVersion: number;
}

export interface DistributedKillSwitchBackend {
  getStateJson(): Promise<string | null>;
  setStateJson(payload: string): Promise<void>;
  close?(): Promise<void>;
}

class RedisKillSwitchBackend implements DistributedKillSwitchBackend {
  private readonly client: Redis;
  private readonly redisKey = 'gs:ai:kill_switch:state:v1';

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 2000,
      lazyConnect: true,
    });
  }

  public async getStateJson(): Promise<string | null> {
    if (this.client.status === 'wait') {
      await this.client.connect();
    }
    return this.client.get(this.redisKey);
  }

  public async setStateJson(payload: string): Promise<void> {
    if (this.client.status === 'wait') {
      await this.client.connect();
    }
    await this.client.set(this.redisKey, payload);
  }

  public async close(): Promise<void> {
    if (this.client.status !== 'end') {
      await this.client.quit().catch(() => {
        this.client.disconnect();
      });
    }
  }
}

export function mapAnalysisModeToFeature(mode: string): AiFeatureKey {
  switch (mode.trim().toLowerCase()) {
    case 'forensics':
    case 'forensic':
      return 'forensic_summarization';
    case 'sigma':
    case 'rule':
      return 'sigma_rule_drafting';
    case 'vuln':
    case 'vulnerability':
      return 'vuln_exploit_assess';
    case 'deepfake':
      return 'deepfake_triage';
    case 'rag':
      return 'rag_retrieval';
    default:
      return 'threat_triage_assist';
  }
}

const DETERMINISTIC_CAPABILITIES = [
  'Signature-based and Sigma deterministic rule matching',
  'OCSF security event ingestion and alert correlation',
  'Immutable WORM forensic evidence preservation and SHA-256 chain of custody',
  'Human-led SOC incident investigation and dual-control SOAR playbooks',
];

const AI_UNAVAILABLE_CAPABILITIES = [
  'LLM forensic narrative summarization and hypothesis synthesis',
  'AI-assisted Sigma rule drafting',
  'External AI model provider egress',
];

const FALLBACK_DISCLOSURE =
  'Deterministic rule matching and core SOC/forensic operations remain active. Deterministic fallback does NOT provide equivalent AI reasoning or probabilistic synthesis.';

interface ActiveAiJobHandle {
  jobId: string;
  tenantId: string;
  model: string;
  feature: AiFeatureKey;
  isExternalProvider: boolean;
  controller: AbortController;
  startedAtIso: string;
}

function defaultEntry(): KillSwitchControlEntry {
  return {
    disabled: false,
    reason: 'Nominal operation',
    updatedByUid: 'system-default',
    updatedAtIso: new Date(0).toISOString(),
  };
}

export class AiKillSwitchService {
  private readonly storePath: string;
  private readonly persistence: WriteThroughPersistenceAdapter<AiKillSwitchState>;
  private state: AiKillSwitchState;
  private readonly distributedBackend: DistributedKillSwitchBackend | null;
  private readonly activeJobs = new Map<string, ActiveAiJobHandle>();

  constructor(
    baseDir?: string,
    opts?: {
      distributedBackend?: DistributedKillSwitchBackend | null;
      repository?: DomainStateRepository;
      isLocalFallbackAllowed?: () => boolean;
    },
  ) {
    const resolvedDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(resolvedDir, { recursive: true });
    this.storePath = path.join(resolvedDir, 'ai-kill-switch.json');
    this.persistence = new WriteThroughPersistenceAdapter<AiKillSwitchState>({
      domainName: 'ops_governance',
      tenantKey: 'platform_ai_kill_switch',
      localFilePath: this.storePath,
      repository: opts?.repository,
      isLocalFallbackAllowed: opts?.isLocalFallbackAllowed,
    });
    this.state = this.loadState();

    if (opts && 'distributedBackend' in opts) {
      this.distributedBackend = opts.distributedBackend ?? null;
    } else {
      const redisUrl = process.env.REDIS_URL?.trim();
      this.distributedBackend = redisUrl ? new RedisKillSwitchBackend(redisUrl) : null;
    }
  }

  private createEmptyState(): AiKillSwitchState {
    return {
      version: 1,
      configVersion: 1,
      global: defaultEntry(),
      externalEgress: defaultEntry(),
      models: {},
      features: {},
      agencies: {},
      deterministicFallbackEnabled: true,
      notifications: [],
      auditLog: [],
    };
  }

  private loadState(): AiKillSwitchState {
    try {
      if (fs.existsSync(this.storePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as Partial<AiKillSwitchState>;
        return {
          version: 1,
          configVersion: typeof parsed.configVersion === 'number' ? parsed.configVersion : 1,
          global: parsed.global ?? defaultEntry(),
          externalEgress: parsed.externalEgress ?? defaultEntry(),
          models: parsed.models && typeof parsed.models === 'object' ? parsed.models : {},
          features: parsed.features && typeof parsed.features === 'object' ? parsed.features : {},
          agencies: parsed.agencies && typeof parsed.agencies === 'object' ? parsed.agencies : {},
          deterministicFallbackEnabled: parsed.deterministicFallbackEnabled !== false,
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
        };
      }
    } catch {
      // Fall back to clean state on corrupted local file
    }
    const clean = this.createEmptyState();
    this.persistence.seedLocalIfAllowed(clean);
    return clean;
  }

  private persistState(
    nextState: AiKillSwitchState = this.state,
    updatedByUid = 'ai-kill-switch-service',
  ): void {
    this.persistence.persist(nextState, updatedByUid);
  }

  public async hydrateFromPostgres(): Promise<boolean> {
    const remote = await this.persistence.hydrateFromPostgres();
    if (!remote) return false;
    this.state = {
      ...this.createEmptyState(),
      ...remote,
      global: remote.global ?? defaultEntry(),
      externalEgress: remote.externalEgress ?? defaultEntry(),
      models: remote.models && typeof remote.models === 'object' ? remote.models : {},
      features: remote.features && typeof remote.features === 'object' ? remote.features : {},
      agencies: remote.agencies && typeof remote.agencies === 'object' ? remote.agencies : {},
      notifications: Array.isArray(remote.notifications) ? remote.notifications : [],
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

  private async syncFromDistributed(): Promise<void> {
    if (!this.distributedBackend) return;
    try {
      const raw = await this.distributedBackend.getStateJson();
      if (!raw) return;
      const remote = JSON.parse(raw) as Partial<AiKillSwitchState>;
      if (typeof remote.configVersion === 'number' && remote.configVersion > this.state.configVersion) {
        this.state = {
          ...this.createEmptyState(),
          ...remote,
          global: remote.global ?? defaultEntry(),
          externalEgress: remote.externalEgress ?? defaultEntry(),
          models: remote.models ?? {},
          features: remote.features ?? {},
          agencies: remote.agencies ?? {},
          notifications: Array.isArray(remote.notifications) ? remote.notifications : [],
          auditLog: Array.isArray(remote.auditLog) ? remote.auditLog : [],
        };
        this.persistState();
      }
    } catch {
      // Local authoritative state remains enforced; env kill-switch overrides still apply
    }
  }

  private async pushToDistributed(): Promise<void> {
    if (!this.distributedBackend) return;
    try {
      await this.distributedBackend.setStateJson(JSON.stringify(this.state));
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'ai_kill_switch_distributed_sync_warning',
          message: err instanceof Error ? err.message : 'sync failed',
        }),
      );
    }
  }

  private appendAudit(params: {
    scope: KillSwitchScope;
    target: string;
    action: KillSwitchAuditEvent['action'];
    actorUid: string;
    approvalId?: string;
    reason: string;
    cancelledJobsCount?: number;
  }): KillSwitchAuditEvent {
    const prev = this.state.auditLog[this.state.auditLog.length - 1];
    const prevHash = prev ? prev.entryHash : '0'.repeat(64);
    const id = `ks-${crypto.randomUUID().slice(0, 12)}`;
    const timestampIso = new Date().toISOString();
    const canonical = JSON.stringify({
      id,
      timestampIso,
      scope: params.scope,
      target: params.target,
      action: params.action,
      actorUid: params.actorUid,
      approvalId: params.approvalId ?? '',
      reason: params.reason,
      cancelledJobsCount: params.cancelledJobsCount ?? 0,
      prevHash,
    });
    const entryHash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
    const event: KillSwitchAuditEvent = {
      id,
      timestampIso,
      scope: params.scope,
      target: params.target,
      action: params.action,
      actorUid: params.actorUid,
      approvalId: params.approvalId,
      reason: params.reason,
      cancelledJobsCount: params.cancelledJobsCount,
      prevHash,
      entryHash,
    };
    this.state.auditLog.push(event);
    if (this.state.auditLog.length > 2000) {
      this.state.auditLog = this.state.auditLog.slice(-1500);
    }
    return event;
  }

  public verifyAuditChain(): { valid: boolean; totalEvents: number; brokenAtId?: string } {
    if (this.state.auditLog.length === 0) {
      return { valid: true, totalEvents: 0 };
    }
    let expectedPrev = this.state.auditLog[0].prevHash;
    for (const entry of this.state.auditLog) {
      if (entry.prevHash !== expectedPrev) {
        return { valid: false, totalEvents: this.state.auditLog.length, brokenAtId: entry.id };
      }
      const canonical = JSON.stringify({
        id: entry.id,
        timestampIso: entry.timestampIso,
        scope: entry.scope,
        target: entry.target,
        action: entry.action,
        actorUid: entry.actorUid,
        approvalId: entry.approvalId ?? '',
        reason: entry.reason,
        cancelledJobsCount: entry.cancelledJobsCount ?? 0,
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

  /**
   * Register an in-flight AI execution job so emergency shutdowns can safely cancel it.
   */
  public registerActiveJob(params: {
    tenantId: string;
    model: string;
    feature: AiFeatureKey;
    isExternalProvider: boolean;
  }): { jobId: string; signal: AbortSignal; unregister: () => void } {
    const jobId = `aijob-${crypto.randomUUID().slice(0, 12)}`;
    const controller = new AbortController();
    this.activeJobs.set(jobId, {
      jobId,
      tenantId: params.tenantId,
      model: params.model,
      feature: params.feature,
      isExternalProvider: params.isExternalProvider,
      controller,
      startedAtIso: new Date().toISOString(),
    });
    return {
      jobId,
      signal: controller.signal,
      unregister: () => {
        this.activeJobs.delete(jobId);
      },
    };
  }

  public getActiveJobCount(): number {
    return this.activeJobs.size;
  }

  private cancelMatchingJobs(scope: KillSwitchScope, target: string, reason: string): number {
    let cancelled = 0;
    const normalizedTarget = target.trim().toLowerCase();
    for (const [jobId, handle] of this.activeJobs.entries()) {
      const shouldCancel =
        scope === 'GLOBAL' ||
        (scope === 'EXTERNAL_EGRESS' && handle.isExternalProvider) ||
        (scope === 'MODEL' && handle.model.toLowerCase() === normalizedTarget) ||
        (scope === 'FEATURE' && handle.feature.toLowerCase() === normalizedTarget) ||
        (scope === 'AGENCY' && handle.tenantId.toLowerCase() === normalizedTarget);
      if (shouldCancel) {
        try {
          handle.controller.abort(new Error(`AI job cancelled by ${scope} kill switch: ${reason}`));
        } catch {
          // Ignore abort listener errors
        }
        this.activeJobs.delete(jobId);
        cancelled += 1;
      }
    }
    return cancelled;
  }

  /**
   * Authoritative server-side enforcement check executed before EVERY AI invocation.
   * Respects both environment hard overrides (`GOVSHIELD_AI_KILL_SWITCH=true`) and
   * centralized multi-instance runtime state.
   */
  public async evaluateExecutionGate(params: {
    tenantId?: string;
    model: string;
    feature: AiFeatureKey;
    isExternalProvider: boolean;
    actorUid?: string;
    env?: NodeJS.ProcessEnv;
  }): Promise<AiExecutionGateDecision> {
    await this.syncFromDistributed();
    const env = params.env ?? process.env;
    const baseFallback = {
      active: false,
      availableCapabilities: DETERMINISTIC_CAPABILITIES,
      unavailableCapabilities: AI_UNAVAILABLE_CAPABILITIES,
      disclosure: FALLBACK_DISCLOSURE,
    };

    const deny = (
      scope: KillSwitchScope,
      target: string,
      reason: string,
      approvedAlternativeModel?: string,
    ): AiExecutionGateDecision => {
      this.appendAudit({
        scope,
        target,
        action: 'EXECUTION_BLOCKED',
        actorUid: params.actorUid ?? 'system',
        reason,
      });
      this.persistState();
      return {
        allowed: false,
        blockedByScope: scope,
        blockedTarget: target,
        reason,
        approvedAlternativeModel,
        deterministicFallback: {
          ...baseFallback,
          active: this.state.deterministicFallbackEnabled,
        },
        configVersion: this.state.configVersion,
      };
    };

    // Level 1: Global Emergency Shutdown (Env override OR Runtime state)
    if (env.GOVSHIELD_AI_KILL_SWITCH?.trim().toLowerCase() === 'true') {
      return deny(
        'GLOBAL',
        'all',
        'Global AI Emergency Kill Switch is enforced via server environment configuration (GOVSHIELD_AI_KILL_SWITCH=true).',
      );
    }
    if (this.state.global.disabled) {
      return deny(
        'GLOBAL',
        'all',
        `Global AI Emergency Kill Switch is active: ${this.state.global.reason}`,
      );
    }

    // Level 2: External AI Provider Egress Shutdown
    if (
      params.isExternalProvider &&
      (env.GOVSHIELD_AI_BLOCK_EXTERNAL_EGRESS?.trim().toLowerCase() === 'true' ||
        this.state.externalEgress.disabled)
    ) {
      return deny(
        'EXTERNAL_EGRESS',
        'external-providers',
        this.state.externalEgress.disabled
          ? `External AI provider egress is blocked: ${this.state.externalEgress.reason}`
          : 'External AI provider egress is blocked via server environment configuration.',
      );
    }

    // Level 3: Per-Model Isolation
    const modelKey = params.model.trim().toLowerCase();
    const modelControl = this.state.models[modelKey];
    if (modelControl?.disabled) {
      return deny(
        'MODEL',
        params.model,
        `AI model '${params.model}' is isolated by governance policy: ${modelControl.reason}`,
        modelControl.approvedAlternativeModel,
      );
    }

    // Level 4: Per-Feature Isolation
    const featureKey = params.feature.trim().toLowerCase();
    const featureControl = this.state.features[featureKey];
    if (featureControl?.disabled) {
      return deny(
        'FEATURE',
        params.feature,
        `AI capability '${params.feature}' is disabled by governance policy: ${featureControl.reason}`,
      );
    }

    // Level 5: Per-Agency Isolation
    const tenantKey = params.tenantId?.trim();
    if (tenantKey) {
      const agencyControl = this.state.agencies[tenantKey];
      if (agencyControl?.disabled) {
        return deny(
          'AGENCY',
          tenantKey,
          `AI execution is suspended for agency '${tenantKey}': ${agencyControl.reason}`,
        );
      }
    }

    return {
      allowed: true,
      deterministicFallback: baseFallback,
      configVersion: this.state.configVersion,
    };
  }

  public async setGlobalShutdown(params: {
    disabled: boolean;
    actorUid: string;
    reason: string;
    approvalId?: string;
    breakGlass?: boolean;
  }): Promise<{ state: AiKillSwitchState; cancelledJobs: number; notification?: SecurityAlertNotification }> {
    await this.syncFromDistributed();
    const nowIso = new Date().toISOString();
    const reason = params.reason.trim();
    if (reason.length < 8) {
      throw new Error('A documented operational justification (at least 8 characters) is required.');
    }

    // Safeguard: Re-enabling after a global shutdown ALWAYS requires a dual-control approvalId
    if (!params.disabled && this.state.global.disabled && !params.approvalId) {
      throw new Error(
        'Global AI reactivation requires a verified dual-control Critical Action approval ID.',
      );
    }

    let cancelledJobs = 0;
    if (params.disabled) {
      cancelledJobs = this.cancelMatchingJobs('GLOBAL', 'all', reason);
    }

    this.state.global = {
      disabled: params.disabled,
      reason,
      updatedByUid: params.actorUid,
      updatedAtIso: nowIso,
      approvalId: params.approvalId,
      breakGlassUsed: params.disabled ? Boolean(params.breakGlass) : false,
      retrospectiveReviewPending: params.disabled && Boolean(params.breakGlass),
    };
    this.state.configVersion += 1;

    this.appendAudit({
      scope: 'GLOBAL',
      target: 'all',
      action: params.disabled
        ? params.breakGlass
          ? 'BREAK_GLASS_ACTIVATED'
          : 'ACTIVATED'
        : 'DEACTIVATED',
      actorUid: params.actorUid,
      approvalId: params.approvalId,
      reason,
      cancelledJobsCount: cancelledJobs,
    });

    const notification: SecurityAlertNotification = {
      id: `ksn-${crypto.randomUUID().slice(0, 12)}`,
      severity: params.breakGlass ? 'CRITICAL' : 'HIGH',
      eventType: params.disabled
        ? params.breakGlass
          ? 'BREAK_GLASS_AI_SHUTDOWN'
          : 'GLOBAL_AI_SHUTDOWN'
        : 'GLOBAL_AI_REACTIVATION',
      actorUid: params.actorUid,
      summary: params.disabled
        ? `${params.breakGlass ? '[BREAK-GLASS] ' : ''}Global AI Emergency Kill Switch ACTIVATED by ${params.actorUid}. Cancelled ${cancelledJobs} active job(s). Reason: ${reason}`
        : `Global AI operations REACTIVATED under approval ${params.approvalId ?? 'N/A'} by ${params.actorUid}. Reason: ${reason}`,
      createdAtIso: nowIso,
    };
    this.state.notifications.unshift(notification);
    if (this.state.notifications.length > 100) {
      this.state.notifications = this.state.notifications.slice(0, 100);
    }

    this.persistState();
    await this.pushToDistributed();
    return { state: this.getPublicSnapshot(), cancelledJobs, notification };
  }

  public async setExternalEgressBlocked(params: {
    disabled: boolean;
    actorUid: string;
    reason: string;
    approvalId?: string;
  }): Promise<{ state: AiKillSwitchState; cancelledJobs: number }> {
    await this.syncFromDistributed();
    const reason = params.reason.trim();
    if (reason.length < 8) {
      throw new Error('Justification (minimum 8 characters) is required for external AI egress changes.');
    }
    const cancelledJobs = params.disabled
      ? this.cancelMatchingJobs('EXTERNAL_EGRESS', 'external-providers', reason)
      : 0;
    this.state.externalEgress = {
      disabled: params.disabled,
      reason,
      updatedByUid: params.actorUid,
      updatedAtIso: new Date().toISOString(),
      approvalId: params.approvalId,
    };
    this.state.configVersion += 1;
    this.appendAudit({
      scope: 'EXTERNAL_EGRESS',
      target: 'external-providers',
      action: params.disabled ? 'ACTIVATED' : 'DEACTIVATED',
      actorUid: params.actorUid,
      approvalId: params.approvalId,
      reason,
      cancelledJobsCount: cancelledJobs,
    });
    this.persistState();
    await this.pushToDistributed();
    return { state: this.getPublicSnapshot(), cancelledJobs };
  }

  public async setModelDisabled(params: {
    model: string;
    disabled: boolean;
    actorUid: string;
    reason: string;
    approvedAlternativeModel?: string;
  }): Promise<{ state: AiKillSwitchState; cancelledJobs: number }> {
    await this.syncFromDistributed();
    const normalized = params.model.trim().toLowerCase();
    if (!normalized || normalized.length > 120) {
      throw new Error('Valid model identifier is required.');
    }
    const reason = params.reason.trim();
    if (reason.length < 8) {
      throw new Error('Justification (minimum 8 characters) is required for model isolation.');
    }
    const cancelledJobs = params.disabled
      ? this.cancelMatchingJobs('MODEL', normalized, reason)
      : 0;
    this.state.models[normalized] = {
      disabled: params.disabled,
      reason,
      updatedByUid: params.actorUid,
      updatedAtIso: new Date().toISOString(),
      approvedAlternativeModel: params.approvedAlternativeModel?.trim() || undefined,
    };
    this.state.configVersion += 1;
    this.appendAudit({
      scope: 'MODEL',
      target: normalized,
      action: params.disabled ? 'ACTIVATED' : 'DEACTIVATED',
      actorUid: params.actorUid,
      reason,
      cancelledJobsCount: cancelledJobs,
    });
    this.persistState();
    await this.pushToDistributed();
    return { state: this.getPublicSnapshot(), cancelledJobs };
  }

  public async setFeatureDisabled(params: {
    feature: AiFeatureKey;
    disabled: boolean;
    actorUid: string;
    reason: string;
  }): Promise<{ state: AiKillSwitchState; cancelledJobs: number }> {
    await this.syncFromDistributed();
    if (!VALID_AI_FEATURES.includes(params.feature)) {
      throw new Error(`Unsupported AI feature '${params.feature}'.`);
    }
    const reason = params.reason.trim();
    if (reason.length < 8) {
      throw new Error('Justification (minimum 8 characters) is required for feature isolation.');
    }
    const cancelledJobs = params.disabled
      ? this.cancelMatchingJobs('FEATURE', params.feature, reason)
      : 0;
    this.state.features[params.feature] = {
      disabled: params.disabled,
      reason,
      updatedByUid: params.actorUid,
      updatedAtIso: new Date().toISOString(),
    };
    this.state.configVersion += 1;
    this.appendAudit({
      scope: 'FEATURE',
      target: params.feature,
      action: params.disabled ? 'ACTIVATED' : 'DEACTIVATED',
      actorUid: params.actorUid,
      reason,
      cancelledJobsCount: cancelledJobs,
    });
    this.persistState();
    await this.pushToDistributed();
    return { state: this.getPublicSnapshot(), cancelledJobs };
  }

  public async setAgencyDisabled(params: {
    tenantId: string;
    disabled: boolean;
    actorUid: string;
    reason: string;
    isNationalAdmin: boolean;
  }): Promise<{ state: AiKillSwitchState; cancelledJobs: number; effectiveNationalRestriction?: string }> {
    await this.syncFromDistributed();
    const tenantId = params.tenantId.trim();
    if (!tenantId || tenantId.length > 128) {
      throw new Error('Valid tenantId is required.');
    }
    const reason = params.reason.trim();
    if (reason.length < 8) {
      throw new Error('Justification (minimum 8 characters) is required for agency AI restriction.');
    }

    // Critical Safeguard: A lower-level agency admin can NEVER override a national global shutdown
    if (!params.disabled && !params.isNationalAdmin && this.state.global.disabled) {
      throw new Error(
        'Hierarchy safeguard: Agency administrators cannot override an active national Global AI Emergency Shutdown.',
      );
    }

    const cancelledJobs = params.disabled
      ? this.cancelMatchingJobs('AGENCY', tenantId, reason)
      : 0;
    this.state.agencies[tenantId] = {
      disabled: params.disabled,
      reason,
      updatedByUid: params.actorUid,
      updatedAtIso: new Date().toISOString(),
    };
    this.state.configVersion += 1;
    this.appendAudit({
      scope: 'AGENCY',
      target: tenantId,
      action: params.disabled ? 'ACTIVATED' : 'DEACTIVATED',
      actorUid: params.actorUid,
      reason,
      cancelledJobsCount: cancelledJobs,
    });
    this.persistState();
    await this.pushToDistributed();

    return {
      state: this.getPublicSnapshot(),
      cancelledJobs,
      effectiveNationalRestriction: this.state.global.disabled
        ? 'National Global AI Emergency Shutdown remains active.'
        : undefined,
    };
  }

  public async recordBreakGlassRetrospectiveReview(params: {
    reviewerUid: string;
    reviewNotes: string;
  }): Promise<AiKillSwitchState> {
    await this.syncFromDistributed();
    if (!this.state.global.breakGlassUsed) {
      throw new Error('No break-glass global shutdown is currently recorded.');
    }
    if (this.state.global.updatedByUid === params.reviewerUid) {
      throw new Error(
        'Separation-of-duties violation: break-glass initiator cannot perform the independent retrospective review.',
      );
    }
    const notes = params.reviewNotes.trim();
    if (notes.length < 10) {
      throw new Error('Retrospective review notes must be at least 10 characters.');
    }

    this.state.global.retrospectiveReviewPending = false;
    this.state.global.retrospectiveReviewedByUid = params.reviewerUid;
    this.state.global.retrospectiveReviewedAtIso = new Date().toISOString();
    this.state.configVersion += 1;

    this.appendAudit({
      scope: 'GLOBAL',
      target: 'all',
      action: 'RETRO_REVIEW_COMPLETED',
      actorUid: params.reviewerUid,
      reason: notes,
    });
    this.persistState();
    await this.pushToDistributed();
    return this.getPublicSnapshot();
  }

  public getPublicSnapshot(): AiKillSwitchState {
    return {
      ...this.state,
      models: { ...this.state.models },
      features: { ...this.state.features },
      agencies: { ...this.state.agencies },
      notifications: [...this.state.notifications],
      auditLog: this.state.auditLog.slice(-100),
    };
  }
}

export const aiKillSwitchService = new AiKillSwitchService();
