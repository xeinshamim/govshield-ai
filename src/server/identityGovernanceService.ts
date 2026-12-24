import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Redis from 'ioredis';
import {
  DomainStateRepository,
  PortalAssignmentRepository,
  WriteThroughPersistenceAdapter,
  portalAssignmentRepository as defaultPortalAssignmentRepository,
} from './db/repositories/index.ts';
import {
  ALL_PORTAL_IDS,
  filterModulesForPortal,
  isAssignmentCurrentlyActive,
  isValidPortalId,
  PORTAL_OWNED_MODULES,
  resolveBootstrapPortalModulesForRoles,
  resolveModuleGrantsForAssignment,
  type ModuleGrant,
  type PortalAssignment,
  type PortalAssignmentScope,
  type PortalId,
} from '../shared/portalAccess.ts';

export class IdentityServiceUnavailableError extends Error {
  public readonly code = 'identity/revocation-store-unavailable';
  constructor(message: string) {
    super(message);
    this.name = 'IdentityServiceUnavailableError';
  }
}

export interface DistributedSessionRevocationBackend {
  readonly kind: 'redis' | 'shared-memory';
  setRevokedAfter(uid: string, epochSec: number, ttlSec: number): Promise<void>;
  getRevokedAfter(uid: string): Promise<number | null>;
  /**
   * Atomically claim a single-use token identifier for ttlSec seconds.
   * Returns true if claimed for the first time, false if already consumed (replay).
   */
  consumeOnce?(key: string, ttlSec: number): Promise<boolean>;
  close?(): Promise<void>;
}

export class RedisSessionRevocationBackend implements DistributedSessionRevocationBackend {
  public readonly kind = 'redis' as const;
  private readonly client: Redis;

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 2000,
      lazyConnect: true,
    });
  }

  public async setRevokedAfter(uid: string, epochSec: number, ttlSec: number): Promise<void> {
    if (this.client.status === 'wait') {
      await this.client.connect();
    }
    await this.client.set(`gs:sess_revoked:${uid}`, String(epochSec), 'EX', Math.max(60, ttlSec));
  }

  public async getRevokedAfter(uid: string): Promise<number | null> {
    if (this.client.status === 'wait') {
      await this.client.connect();
    }
    const val = await this.client.get(`gs:sess_revoked:${uid}`);
    if (!val) return null;
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
  }

  public async consumeOnce(key: string, ttlSec: number): Promise<boolean> {
    if (this.client.status === 'wait') {
      await this.client.connect();
    }
    const result = await this.client.set(key, '1', 'EX', Math.max(60, Math.ceil(ttlSec)), 'NX');
    return result === 'OK';
  }

  public async close(): Promise<void> {
    if (this.client.status !== 'end') {
      await this.client.quit().catch(() => {
        this.client.disconnect();
      });
    }
  }
}

export type GovShieldRole =
  | 'PLATFORM_SUPER_ADMIN'
  | 'ORG_ADMIN'
  | 'SOC_MANAGER'
  | 'SOC_ANALYST'
  | 'DETECTION_ENGINEER'
  | 'FORENSIC_INVESTIGATOR'
  | 'AUDITOR'
  | 'CISO_VIEWER'
  | 'READ_ONLY'
  | 'AUTHENTICATED_OPERATOR';

export interface RoleBindingRecord {
  id: string;
  uid: string;
  tenantId: string; // '*' for platform-wide scope or explicit tenantId
  roles: GovShieldRole[];
  status: 'ACTIVE' | 'REVOKED';
  mfaRequired: boolean;
  grantedByUid: string;
  grantedAtIso: string;
  revokedByUid?: string;
  revokedAtIso?: string;
  reason: string;
}

export interface BreakGlassGrantRecord {
  id: string;
  uid: string;
  tenantId: string;
  roles: GovShieldRole[];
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

export interface RoleRequestRecord {
  id: string;
  targetUid: string;
  tenantId: string; // '*' for platform-wide scope or explicit tenantId
  roles: GovShieldRole[];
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

export type PortalAssignmentScopeType = PortalAssignmentScope;

export type PortalAssignmentRecord = PortalAssignment;

export interface PortalAccessResolution {
  assignedPortals: PortalId[];
  defaultPortal: PortalId | null;
  authorizedModules: Partial<Record<PortalId, string[]>>;
  moduleGrants: ModuleGrant[];
  activeAssignments: PortalAssignmentRecord[];
  assignmentSource: 'EXPLICIT' | 'ROLE_BOOTSTRAP' | 'NONE';
}

export interface IdentityAuditRecord {
  id: string;
  timestampIso: string;
  eventType:
    | 'ROLE_GRANTED'
    | 'ROLE_REVOKED'
    | 'ROLE_REQUEST_SUBMITTED'
    | 'ROLE_REQUEST_APPROVED'
    | 'ROLE_REQUEST_REJECTED'
    | 'BREAK_GLASS_ISSUED'
    | 'BREAK_GLASS_REVOKED'
    | 'BREAK_GLASS_EXPIRED'
    | 'BREAK_GLASS_REVIEWED'
    | 'MFA_STEP_UP_DENIED'
    | 'TENANT_ACCESS_DENIED'
    | 'SESSION_REVOKED'
    | 'PORTAL_ASSIGNED'
    | 'PORTAL_REVOKED'
    | 'PORTAL_EXPIRED'
    | 'PORTAL_EMERGENCY_ASSIGNED'
    | 'PORTAL_ACCESS_DENIED';
  actorUid: string;
  targetUid: string;
  tenantId: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

export interface SessionRevocationRecord {
  uid: string;
  revokedAfterEpochSec: number;
  revokedByUid: string;
  revokedAtIso: string;
  reason: string;
}

interface GovernanceStoreData {
  version: number;
  roleBindings: RoleBindingRecord[];
  roleRequests: RoleRequestRecord[];
  breakGlassGrants: BreakGlassGrantRecord[];
  portalAssignments: PortalAssignmentRecord[];
  auditLog: IdentityAuditRecord[];
  auditAnchorPrevHash?: string;
  sessionRevocations: Record<string, SessionRevocationRecord>;
}

export interface ResolvedIdentityGovernance {
  uid: string;
  roles: GovShieldRole[];
  isPlatformAdmin: boolean;
  tenantRoles: Record<string, GovShieldRole[]>;
  activeBreakGlassId?: string;
  roleSource: 'CUSTOM_CLAIMS' | 'SERVER_GOVERNANCE_STORE' | 'ENV_INITIAL_UID' | 'DEFAULT_OPERATOR';
  mfaVerified: boolean;
  tokenMfaVerified?: boolean;
  mfaMethod: string;
  assignedPortals?: PortalId[];
  defaultPortal?: PortalId | null;
  authorizedModules?: Partial<Record<PortalId, string[]>>;
  assignmentSource?: 'EXPLICIT' | 'ROLE_BOOTSTRAP' | 'NONE';
}

const VALID_ROLES = new Set<GovShieldRole>([
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
  'SOC_ANALYST',
  'DETECTION_ENGINEER',
  'FORENSIC_INVESTIGATOR',
  'AUDITOR',
  'CISO_VIEWER',
  'READ_ONLY',
  'AUTHENTICATED_OPERATOR',
]);

export function normalizeRoles(input: unknown): GovShieldRole[] {
  if (!Array.isArray(input)) return [];
  const out = new Set<GovShieldRole>();
  for (const r of input) {
    if (typeof r === 'string' && VALID_ROLES.has(r as GovShieldRole)) {
      out.add(r as GovShieldRole);
    }
  }
  return Array.from(out);
}

export class IdentityGovernanceService {
  private readonly storePath: string;
  private readonly persistence: WriteThroughPersistenceAdapter<GovernanceStoreData>;
  private readonly portalRepo: PortalAssignmentRepository;
  private readonly pendingPortalDbWrites: Set<Promise<void>> = new Set();
  private portalDbWriteChain: Promise<void> = Promise.resolve();
  private lastPortalDbWriteError: Error | null = null;
  private data: GovernanceStoreData;
  private readonly distributedRevocation: DistributedSessionRevocationBackend | null;
  private readonly requireDistributedRevocation: boolean;

  constructor(
    dataDir?: string,
    opts?: {
      distributedRevocation?: DistributedSessionRevocationBackend | null;
      requireDistributedRevocation?: boolean;
      repository?: DomainStateRepository;
      portalAssignmentRepository?: PortalAssignmentRepository;
      isLocalFallbackAllowed?: () => boolean;
    },
  ) {
    const resolvedDir =
      dataDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(resolvedDir, { recursive: true });
    this.storePath = path.join(resolvedDir, 'identity-governance.json');
    this.persistence = new WriteThroughPersistenceAdapter<GovernanceStoreData>({
      domainName: 'identity_governance',
      tenantKey: 'platform_global',
      localFilePath: this.storePath,
      repository: opts?.repository,
      isLocalFallbackAllowed: opts?.isLocalFallbackAllowed,
    });
    this.portalRepo = opts?.portalAssignmentRepository ?? defaultPortalAssignmentRepository;
    this.data = this.loadStore();

    if (opts && 'distributedRevocation' in opts) {
      this.distributedRevocation = opts.distributedRevocation ?? null;
    } else {
      const redisUrl = process.env.REDIS_URL?.trim();
      this.distributedRevocation = redisUrl ? new RedisSessionRevocationBackend(redisUrl) : null;
    }
    this.requireDistributedRevocation =
      opts?.requireDistributedRevocation ??
      process.env.GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION === 'true';
  }

  private trackPortalDbWrite(work: () => Promise<unknown>): void {
    if (!this.portalRepo.isPostgresActive()) {
      return;
    }
    const task = this.portalDbWriteChain
      .then(() => work())
      .then(() => {
        this.lastPortalDbWriteError = null;
      })
      .catch((err: unknown) => {
        const normalized = err instanceof Error ? err : new Error(String(err));
        this.lastPortalDbWriteError = normalized;
        console.error(
          JSON.stringify({
            event: 'portal_assignment_db_write_failed',
            message: normalized.message,
          }),
        );
      })
      .finally(() => {
        this.pendingPortalDbWrites.delete(task);
      });
    this.portalDbWriteChain = task;
    this.pendingPortalDbWrites.add(task);
  }

  private loadStore(): GovernanceStoreData {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<GovernanceStoreData>;
        return {
          version: 1,
          roleBindings: Array.isArray(parsed.roleBindings) ? parsed.roleBindings : [],
          roleRequests: Array.isArray(parsed.roleRequests) ? parsed.roleRequests : [],
          breakGlassGrants: Array.isArray(parsed.breakGlassGrants) ? parsed.breakGlassGrants : [],
          portalAssignments: Array.isArray(parsed.portalAssignments) ? parsed.portalAssignments : [],
          auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
          sessionRevocations:
            parsed.sessionRevocations && typeof parsed.sessionRevocations === 'object'
              ? parsed.sessionRevocations
              : {},
        };
      }
    } catch {
      // Re-initialize empty store cleanly if corrupted
    }
    const empty: GovernanceStoreData = {
      version: 1,
      roleBindings: [],
      roleRequests: [],
      breakGlassGrants: [],
      portalAssignments: [],
      auditLog: [],
      sessionRevocations: {},
    };
    this.persistence.seedLocalIfAllowed(empty);
    return empty;
  }

  private persistStore(
    nextData: GovernanceStoreData = this.data,
    updatedByUid = 'identity-governance-service',
  ): void {
    this.persistence.persist(nextData, updatedByUid);
  }

  public async hydrateFromPostgres(): Promise<boolean> {
    const [remote, normalizedAssignments] = await Promise.all([
      this.persistence.hydrateFromPostgres(),
      this.portalRepo.isPostgresActive()
        ? this.portalRepo.listAssignments({ roleContext: 'platform_superadmin' })
        : Promise.resolve([]),
    ]);
    if (!remote && normalizedAssignments.length === 0) return false;
    this.data = {
      version: 1,
      roleBindings: Array.isArray(remote?.roleBindings) ? remote.roleBindings : this.data.roleBindings,
      roleRequests: Array.isArray(remote?.roleRequests) ? remote.roleRequests : this.data.roleRequests,
      breakGlassGrants: Array.isArray(remote?.breakGlassGrants)
        ? remote.breakGlassGrants
        : this.data.breakGlassGrants,
      portalAssignments:
        normalizedAssignments.length > 0
          ? normalizedAssignments
          : Array.isArray(remote?.portalAssignments)
            ? remote.portalAssignments
            : this.data.portalAssignments,
      auditLog: Array.isArray(remote?.auditLog) ? remote.auditLog : this.data.auditLog,
      sessionRevocations:
        remote?.sessionRevocations && typeof remote.sessionRevocations === 'object'
          ? remote.sessionRevocations
          : this.data.sessionRevocations,
    };
    return true;
  }

  public async flushPostgresWrites(): Promise<void> {
    await this.persistence.flushPendingWrites();
    if (this.pendingPortalDbWrites.size > 0) {
      await Promise.all(Array.from(this.pendingPortalDbWrites));
    }
  }

  public getPersistenceStats() {
    return {
      ...this.persistence.getStats(),
      normalizedPortalRepoActive: this.portalRepo.isPostgresActive(),
      lastPortalDbWriteError: this.lastPortalDbWriteError
        ? this.lastPortalDbWriteError.message
        : null,
    };
  }

  private appendAudit(params: {
    eventType: IdentityAuditRecord['eventType'];
    actorUid: string;
    targetUid: string;
    tenantId: string;
    detail: string;
  }): IdentityAuditRecord {
    const last = this.data.auditLog[this.data.auditLog.length - 1];
    const prevHash = last ? last.entryHash : '0'.repeat(64);
    const id = `ida-${crypto.randomUUID().slice(0, 12)}`;
    const timestampIso = new Date().toISOString();
    const canonical = JSON.stringify({
      id,
      timestampIso,
      eventType: params.eventType,
      actorUid: params.actorUid,
      targetUid: params.targetUid,
      tenantId: params.tenantId,
      detail: params.detail,
      prevHash,
    });
    const entryHash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
    const record: IdentityAuditRecord = {
      id,
      timestampIso,
      eventType: params.eventType,
      actorUid: params.actorUid,
      targetUid: params.targetUid,
      tenantId: params.tenantId,
      detail: params.detail,
      prevHash,
      entryHash,
    };
    this.data.auditLog.push(record);
    if (this.data.auditLog.length > 5000) {
      const overflowCount = this.data.auditLog.length - 4000;
      const archived = this.data.auditLog.splice(0, overflowCount);
      const lastArchived = archived[archived.length - 1];
      if (lastArchived) {
        this.data.auditAnchorPrevHash = lastArchived.entryHash;
        try {
          const archivePath = path.join(path.dirname(this.storePath), 'identity-audit-archive.ndjson');
          const lines = `${archived.map((e) => JSON.stringify(e)).join('\n')}\n`;
          fs.appendFileSync(archivePath, lines, { encoding: 'utf8', mode: 0o600 });
        } catch {
          // Archive write failure must not corrupt active hash chain anchor
        }
      }
    }
    return record;
  }

  public verifyAuditChain(): { valid: boolean; totalEvents: number; brokenAtId?: string } {
    let expectedPrev = this.data.auditAnchorPrevHash || '0'.repeat(64);
    for (const entry of this.data.auditLog) {
      if (entry.prevHash !== expectedPrev) {
        return { valid: false, totalEvents: this.data.auditLog.length, brokenAtId: entry.id };
      }
      const canonical = JSON.stringify({
        id: entry.id,
        timestampIso: entry.timestampIso,
        eventType: entry.eventType,
        actorUid: entry.actorUid,
        targetUid: entry.targetUid,
        tenantId: entry.tenantId,
        detail: entry.detail,
        prevHash: entry.prevHash,
      });
      const computed = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
      if (computed !== entry.entryHash) {
        return { valid: false, totalEvents: this.data.auditLog.length, brokenAtId: entry.id };
      }
      expectedPrev = entry.entryHash;
    }
    return { valid: true, totalEvents: this.data.auditLog.length };
  }

  private expireStaleBreakGlass(nowMs: number = Date.now()): void {
    let changed = false;
    for (const grant of this.data.breakGlassGrants) {
      if (grant.status === 'ACTIVE' && Date.parse(grant.expiresAtIso) <= nowMs) {
        grant.status = 'EXPIRED';
        this.appendAudit({
          eventType: 'BREAK_GLASS_EXPIRED',
          actorUid: 'system-ttl-enforcer',
          targetUid: grant.uid,
          tenantId: grant.tenantId,
          detail: `Break-glass grant ${grant.id} expired at ${grant.expiresAtIso}`,
        });
        changed = true;
      }
    }
    if (changed) {
      this.persistStore();
    }
  }

  private getInitialAdminUidsFromEnv(): Set<string> {
    const raw = process.env.GOVSHIELD_INITIAL_ADMIN_UIDS?.trim() || '';
    return new Set(
      raw
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^[a-zA-Z0-9_\-]{3,128}$/.test(s)),
    );
  }

  public resolveIdentity(params: {
    uid: string;
    tokenClaims: Record<string, unknown>;
    mfaAssertionHeader?: string;
    nowMs?: number;
  }): ResolvedIdentityGovernance {
    const nowMs = params.nowMs ?? Date.now();
    this.expireStaleBreakGlass(nowMs);

    const roleSet = new Set<GovShieldRole>();
    const tenantRoles: Record<string, GovShieldRole[]> = {};
    let roleSource: ResolvedIdentityGovernance['roleSource'] = 'DEFAULT_OPERATOR';
    let activeBreakGlassId: string | undefined;

    // 1. Server-signed Firebase custom claims (provisioned externally via IAM/IdP)
    const claimRoles = normalizeRoles(params.tokenClaims.roles);
    if (typeof params.tokenClaims.role === 'string' && VALID_ROLES.has(params.tokenClaims.role as GovShieldRole)) {
      claimRoles.push(params.tokenClaims.role as GovShieldRole);
    }
    if (params.tokenClaims.isPlatformAdmin === true) {
      claimRoles.push('PLATFORM_SUPER_ADMIN');
    }
    if (claimRoles.length > 0) {
      roleSource = 'CUSTOM_CLAIMS';
      for (const r of claimRoles) {
        roleSet.add(r);
      }
    }

    // 2. Server-controlled role bindings (explicit grant/revoke lifecycle)
    const activeBindings = this.data.roleBindings.filter(
      (b) => b.uid === params.uid && b.status === 'ACTIVE',
    );
    if (activeBindings.length > 0) {
      roleSource = 'SERVER_GOVERNANCE_STORE';
      for (const binding of activeBindings) {
        for (const r of binding.roles) {
          roleSet.add(r);
        }
        if (binding.tenantId !== '*') {
          const existing = new Set(tenantRoles[binding.tenantId] ?? []);
          for (const r of binding.roles) {
            existing.add(r);
          }
          tenantRoles[binding.tenantId] = Array.from(existing);
        }
      }
    }

    // 3. Active TTL-bounded break-glass grants (merge all active non-expired grants)
    const activeBreakGlassGrants = this.data.breakGlassGrants.filter(
      (g) =>
        g.uid === params.uid &&
        g.status === 'ACTIVE' &&
        Date.parse(g.expiresAtIso) > nowMs,
    );
    if (activeBreakGlassGrants.length > 0) {
      roleSource = 'SERVER_GOVERNANCE_STORE';
      activeBreakGlassId = activeBreakGlassGrants[0].id;
      for (const grant of activeBreakGlassGrants) {
        for (const r of grant.roles) {
          roleSet.add(r);
        }
        if (grant.tenantId !== '*') {
          const existing = new Set(tenantRoles[grant.tenantId] ?? []);
          for (const r of grant.roles) {
            existing.add(r);
          }
          tenantRoles[grant.tenantId] = Array.from(existing);
        }
      }
    }

    // 4. Optional explicit initial admin UID env allowlist (UID-based, never email-based)
    if (this.getInitialAdminUidsFromEnv().has(params.uid)) {
      if (roleSource === 'DEFAULT_OPERATOR') {
        roleSource = 'ENV_INITIAL_UID';
      }
      roleSet.add('PLATFORM_SUPER_ADMIN');
      roleSet.add('AUDITOR');
    }

    if (roleSet.size === 0) {
      roleSet.add('AUTHENTICATED_OPERATOR');
    }

    const roles = Array.from(roleSet);
    const isPlatformAdmin = roles.includes('PLATFORM_SUPER_ADMIN');

    // MFA evaluation: check Firebase second factor claim, OIDC amr/acr, or signed/verified step-up header
    const firebaseClaim = params.tokenClaims.firebase as Record<string, unknown> | undefined;
    const secondFactor = typeof firebaseClaim?.sign_in_second_factor === 'string'
      ? firebaseClaim.sign_in_second_factor
      : '';
    const amr = Array.isArray(params.tokenClaims.amr)
      ? params.tokenClaims.amr.map((v) => String(v).trim().toLowerCase())
      : [];
    const acr = typeof params.tokenClaims.acr === 'string'
      ? params.tokenClaims.acr.trim().toLowerCase()
      : '';
    const hasAmrMfa = amr.some((m) => m === 'mfa' || m === 'otp' || m === 'totp' || m === 'hwk' || m === 'webauthn');
    const hasAcrMfa = acr === 'aal2' || acr === 'aal3';
    const hasTokenMfa = Boolean(secondFactor) || hasAmrMfa || hasAcrMfa || params.tokenClaims.mfa_verified === true;
    // Validate step-up assertion syntax/signature during middleware resolution without consuming
    // the single-use jti; privileged action routes validate actionScope and consume atomically.
    const hasStepUpAssertion = this.verifyStepUpAssertion(params.uid, params.mfaAssertionHeader, nowMs, {
      consumeSingleUse: false,
    });

    const portalAccess = this.resolvePortalAccess({
      uid: params.uid,
      roles,
      isPlatformAdmin,
      tenantRoles,
      nowMs,
    });

    return {
      uid: params.uid,
      roles,
      isPlatformAdmin,
      tenantRoles,
      activeBreakGlassId,
      roleSource,
      mfaVerified: hasTokenMfa || hasStepUpAssertion,
      tokenMfaVerified: hasTokenMfa,
      mfaMethod: secondFactor || (hasStepUpAssertion ? 'STEP_UP_HMAC_ASSERTION' : hasTokenMfa ? 'IDP_AMR_MFA' : 'NONE'),
      assignedPortals: portalAccess.assignedPortals,
      defaultPortal: portalAccess.defaultPortal,
      authorizedModules: portalAccess.authorizedModules,
      assignmentSource: portalAccess.assignmentSource,
    };
  }

  private readonly consumedStepUpJtis = new Map<string, number>();

  private pruneConsumedStepUpJtis(nowMs: number): void {
    for (const [jti, exp] of this.consumedStepUpJtis.entries()) {
      if (exp <= nowMs) {
        this.consumedStepUpJtis.delete(jti);
      }
    }
  }

  private parseAndVerifyStepUpAssertion(
    uid: string,
    headerValue?: string,
    nowMs: number = Date.now(),
    requiredAction?: string,
  ): { expMs: number; jti: string; actionScope: string } | null {
    if (!headerValue || typeof headerValue !== 'string') return null;
    const secret = process.env.GOVSHIELD_MFA_STEPUP_SECRET?.trim();
    const minSecretLen = process.env.NODE_ENV === 'production' ? 32 : 16;
    if (!secret || secret.length < minSecretLen) return null;

    this.pruneConsumedStepUpJtis(nowMs);
    const parts = headerValue.trim().split('.');

    // Hardened 4-part format: "<expMs>.<jti>.<actionScope>.<hmacHex>"
    if (parts.length !== 4) return null;
    const [expRaw, jti, actionScope, sigHex] = parts;
    const expMs = Number(expRaw);
    if (!Number.isFinite(expMs) || expMs <= nowMs || expMs > nowMs + 60 * 60 * 1000) return null;
    if (!/^[a-zA-Z0-9_\-]{12,64}$/.test(jti)) return null;
    if (!/^[A-Z0-9_:\-]{2,64}$/.test(actionScope)) return null;
    if (!/^[0-9a-f]{64}$/i.test(sigHex)) return null;

    if (
      requiredAction &&
      actionScope !== 'PRIVILEGED' &&
      actionScope !== requiredAction
    ) {
      return null;
    }

    if (this.consumedStepUpJtis.has(jti)) {
      return null; // Replay blocked locally
    }

    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${uid}:${expMs}:${jti}:${actionScope}`, 'utf8')
      .digest('hex');

    const valid = crypto.timingSafeEqual(
      Buffer.from(sigHex.toLowerCase(), 'utf8'),
      Buffer.from(expected, 'utf8'),
    );
    return valid ? { expMs, jti, actionScope } : null;
  }

  public verifyStepUpAssertion(
    uid: string,
    headerValue?: string,
    nowMs: number = Date.now(),
    options?: { requiredAction?: string; consumeSingleUse?: boolean },
  ): boolean {
    const verified = this.parseAndVerifyStepUpAssertion(
      uid,
      headerValue,
      nowMs,
      options?.requiredAction,
    );
    if (!verified) return false;
    if (options?.consumeSingleUse !== false) {
      this.consumedStepUpJtis.set(verified.jti, verified.expMs);
    }
    return true;
  }

  public async verifyStepUpAssertionAsync(
    uid: string,
    headerValue?: string,
    nowMs: number = Date.now(),
    options?: { requiredAction?: string; consumeSingleUse?: boolean },
  ): Promise<boolean> {
    const verified = this.parseAndVerifyStepUpAssertion(
      uid,
      headerValue,
      nowMs,
      options?.requiredAction,
    );
    if (!verified) return false;

    if (options?.consumeSingleUse === false) {
      return true;
    }

    const ttlSec = Math.max(60, Math.ceil((verified.expMs - nowMs) / 1000) + 5);
    const key = `gs:stepup_jti:${verified.jti}`;

    if (this.distributedRevocation && typeof this.distributedRevocation.consumeOnce === 'function') {
      let claimed = false;
      try {
        claimed = await this.distributedRevocation.consumeOnce(key, ttlSec);
      } catch (err) {
        if (this.requireDistributedRevocation) {
          throw new IdentityServiceUnavailableError(
            `Distributed step-up replay protection unavailable: ${err instanceof Error ? err.message : 'store error'}`,
          );
        }
        // In non-strict local mode fall back to process-local anti-replay map
        claimed = !this.consumedStepUpJtis.has(verified.jti);
      }
      if (!claimed) {
        this.consumedStepUpJtis.set(verified.jti, verified.expMs);
        return false; // Cross-replica replay blocked
      }
    } else if (this.requireDistributedRevocation) {
      throw new IdentityServiceUnavailableError(
        'Distributed step-up replay protection store (REDIS_URL with atomic consumeOnce) is required when GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION=true.',
      );
    }

    this.consumedStepUpJtis.set(verified.jti, verified.expMs);
    return true;
  }

  public createStepUpAssertion(uid: string, ttlSec = 900, actionScope = 'PRIVILEGED'): string {
    const secret = process.env.GOVSHIELD_MFA_STEPUP_SECRET?.trim();
    const minSecretLen = process.env.NODE_ENV === 'production' ? 32 : 16;
    if (!secret || secret.length < minSecretLen) {
      throw new Error(`GOVSHIELD_MFA_STEPUP_SECRET (${minSecretLen}+ chars) must be configured to mint step-up assertions.`);
    }
    const safeScope = actionScope.trim().toUpperCase().replace(/[^A-Z0-9_:\-]/g, '_').slice(0, 64) || 'PRIVILEGED';
    const expMs = Date.now() + Math.min(Math.max(ttlSec, 60), 3600) * 1000;
    const jti = crypto.randomBytes(16).toString('hex');
    const sig = crypto
      .createHmac('sha256', secret)
      .update(`${uid}:${expMs}:${jti}:${safeScope}`, 'utf8')
      .digest('hex');
    return `${expMs}.${jti}.${safeScope}.${sig}`;
  }

  public isTenantAuthorized(
    identity: ResolvedIdentityGovernance,
    tenantId: string,
    allowedRoles?: GovShieldRole[],
  ): boolean {
    if (!tenantId) return false;
    if (identity.isPlatformAdmin) return true;
    const rolesForTenant = identity.tenantRoles[tenantId] ?? [];
    if (rolesForTenant.length === 0) return false;
    if (!allowedRoles || allowedRoles.length === 0) return true;
    return rolesForTenant.some((r) => allowedRoles.includes(r));
  }

  public grantRole(params: {
    targetUid: string;
    tenantId: string;
    roles: GovShieldRole[];
    grantedByUid: string;
    reason: string;
    mfaRequired?: boolean;
  }): RoleBindingRecord {
    const roles = normalizeRoles(params.roles);
    if (roles.length === 0) {
      throw new Error('At least one valid GovShield role is required.');
    }
    if (
      roles.includes('PLATFORM_SUPER_ADMIN') &&
      params.targetUid === params.grantedByUid &&
      this.data.roleBindings.some((b) => b.status === 'ACTIVE' && b.roles.includes('PLATFORM_SUPER_ADMIN'))
    ) {
      throw new Error('Separation-of-duties violation: existing administrator cannot self-grant PLATFORM_SUPER_ADMIN.');
    }

    const record: RoleBindingRecord = {
      id: `rb-${crypto.randomUUID().slice(0, 12)}`,
      uid: params.targetUid,
      tenantId: params.tenantId,
      roles,
      status: 'ACTIVE',
      mfaRequired: params.mfaRequired !== false,
      grantedByUid: params.grantedByUid,
      grantedAtIso: new Date().toISOString(),
      reason: params.reason.trim(),
    };

    this.data.roleBindings.push(record);
    this.appendAudit({
      eventType: 'ROLE_GRANTED',
      actorUid: params.grantedByUid,
      targetUid: params.targetUid,
      tenantId: params.tenantId,
      detail: `Granted [${roles.join(', ')}]: ${record.reason}`,
    });
    this.persistStore();
    return record;
  }

  public revokeRole(params: {
    bindingId: string;
    revokedByUid: string;
    reason: string;
  }): RoleBindingRecord {
    const binding = this.data.roleBindings.find((b) => b.id === params.bindingId);
    if (!binding) {
      throw new Error(`Role binding '${params.bindingId}' not found.`);
    }
    if (binding.status === 'REVOKED') {
      return binding;
    }
    binding.status = 'REVOKED';
    binding.revokedByUid = params.revokedByUid;
    binding.revokedAtIso = new Date().toISOString();

    this.appendAudit({
      eventType: 'ROLE_REVOKED',
      actorUid: params.revokedByUid,
      targetUid: binding.uid,
      tenantId: binding.tenantId,
      detail: `Revoked binding ${binding.id} ([${binding.roles.join(', ')}]): ${params.reason.trim()}`,
    });
    this.persistStore();
    return binding;
  }

  public submitRoleRequest(params: {
    targetUid: string;
    tenantId: string;
    roles: GovShieldRole[];
    justification: string;
    requestedByUid: string;
    requestedByDisplayLabel?: string;
    mfaRequired?: boolean;
  }): RoleRequestRecord {
    const roles = normalizeRoles(params.roles).filter((r) => r !== 'AUTHENTICATED_OPERATOR');
    if (roles.length === 0) {
      throw new Error('At least one elevated GovShield role is required in a role request.');
    }
    const justification = params.justification.trim();
    if (justification.length < 6) {
      throw new Error('Role request justification must be at least 6 characters.');
    }

    const roleSignature = [...roles].sort().join(',');
    const duplicatePending = this.data.roleRequests.find(
      (req) =>
        req.status === 'PENDING_APPROVAL' &&
        req.targetUid === params.targetUid &&
        req.tenantId === params.tenantId &&
        [...req.roles].sort().join(',') === roleSignature,
    );
    if (duplicatePending) {
      throw new Error(
        `A pending role request (${duplicatePending.id}) already exists for this operator and role scope.`,
      );
    }

    const record: RoleRequestRecord = {
      id: `rr-${crypto.randomUUID().slice(0, 12)}`,
      targetUid: params.targetUid,
      tenantId: params.tenantId,
      roles,
      justification,
      mfaRequired: params.mfaRequired !== false,
      requestedByUid: params.requestedByUid,
      requestedByDisplayLabel: params.requestedByDisplayLabel?.trim().slice(0, 120) || undefined,
      requestedAtIso: new Date().toISOString(),
      status: 'PENDING_APPROVAL',
    };

    this.data.roleRequests.push(record);
    this.appendAudit({
      eventType: 'ROLE_REQUEST_SUBMITTED',
      actorUid: params.requestedByUid,
      targetUid: params.targetUid,
      tenantId: params.tenantId,
      detail: `Submitted role request ${record.id} for [${roles.join(', ')}]: ${justification}`,
    });
    this.persistStore();
    return record;
  }

  public listRoleRequests(params: {
    callerUid: string;
    isPlatformAdmin: boolean;
  }): RoleRequestRecord[] {
    const ordered = [...this.data.roleRequests].reverse();
    if (params.isPlatformAdmin) {
      return ordered;
    }
    return ordered.filter(
      (req) => req.requestedByUid === params.callerUid || req.targetUid === params.callerUid,
    );
  }

  public decideRoleRequest(params: {
    requestId: string;
    decidedByUid: string;
    decision: 'APPROVE' | 'REJECT';
    reviewNotes: string;
  }): { request: RoleRequestRecord; binding?: RoleBindingRecord } {
    const request = this.data.roleRequests.find((r) => r.id === params.requestId);
    if (!request) {
      throw new Error(`Role request '${params.requestId}' not found.`);
    }
    if (request.status !== 'PENDING_APPROVAL') {
      throw new Error(
        `Role request '${params.requestId}' has already been decided (${request.status}).`,
      );
    }
    if (params.decidedByUid === request.requestedByUid) {
      throw new Error(
        'Separation-of-duties violation: requester cannot approve or reject their own role request.',
      );
    }
    if (params.decidedByUid === request.targetUid) {
      throw new Error(
        'Separation-of-duties violation: target beneficiary cannot approve or reject their own role request.',
      );
    }

    const reviewNotes = params.reviewNotes.trim();
    if (reviewNotes.length < 6) {
      throw new Error('Review notes must be at least 6 characters.');
    }

    const decidedAtIso = new Date().toISOString();
    if (params.decision === 'REJECT') {
      request.status = 'REJECTED';
      request.decidedByUid = params.decidedByUid;
      request.decidedAtIso = decidedAtIso;
      request.reviewNotes = reviewNotes;
      this.appendAudit({
        eventType: 'ROLE_REQUEST_REJECTED',
        actorUid: params.decidedByUid,
        targetUid: request.targetUid,
        tenantId: request.tenantId,
        detail: `Rejected role request ${request.id} ([${request.roles.join(', ')}]): ${reviewNotes}`,
      });
      this.persistStore();
      return { request };
    }

    const binding = this.grantRole({
      targetUid: request.targetUid,
      tenantId: request.tenantId,
      roles: request.roles,
      grantedByUid: params.decidedByUid,
      reason: `Approved role request ${request.id}: ${reviewNotes}`,
      mfaRequired: request.mfaRequired,
    });

    request.status = 'APPROVED';
    request.decidedByUid = params.decidedByUid;
    request.decidedAtIso = decidedAtIso;
    request.reviewNotes = reviewNotes;
    request.resultingBindingId = binding.id;
    this.appendAudit({
      eventType: 'ROLE_REQUEST_APPROVED',
      actorUid: params.decidedByUid,
      targetUid: request.targetUid,
      tenantId: request.tenantId,
      detail: `Approved role request ${request.id} -> binding ${binding.id}: ${reviewNotes}`,
    });
    this.persistStore();
    return { request, binding };
  }

  public issueBreakGlassGrant(params: {
    targetUid: string;
    tenantId: string;
    roles: GovShieldRole[];
    reason: string;
    incidentTicketRef: string;
    issuedByUid: string;
    ttlMinutes: number;
  }): BreakGlassGrantRecord {
    const roles = normalizeRoles(params.roles);
    if (roles.length === 0) {
      throw new Error('At least one valid role is required for break-glass issuance.');
    }
    if (params.targetUid === params.issuedByUid) {
      throw new Error('Separation-of-duties violation: issuer cannot issue emergency break-glass access to self.');
    }
    const clampedTtl = Math.min(Math.max(Math.round(params.ttlMinutes), 15), 240);
    const nowMs = Date.now();
    const record: BreakGlassGrantRecord = {
      id: `bg-${crypto.randomUUID().slice(0, 12)}`,
      uid: params.targetUid,
      tenantId: params.tenantId,
      roles,
      reason: params.reason.trim(),
      incidentTicketRef: params.incidentTicketRef.trim(),
      issuedByUid: params.issuedByUid,
      issuedAtIso: new Date(nowMs).toISOString(),
      expiresAtIso: new Date(nowMs + clampedTtl * 60_000).toISOString(),
      status: 'ACTIVE',
    };

    this.data.breakGlassGrants.push(record);
    this.appendAudit({
      eventType: 'BREAK_GLASS_ISSUED',
      actorUid: params.issuedByUid,
      targetUid: params.targetUid,
      tenantId: params.tenantId,
      detail: `Issued ${clampedTtl}m break-glass (${record.incidentTicketRef}): ${record.reason}`,
    });
    this.persistStore();
    return record;
  }

  public revokeBreakGlassGrant(params: {
    grantId: string;
    revokedByUid: string;
    reason: string;
  }): BreakGlassGrantRecord {
    const grant = this.data.breakGlassGrants.find((g) => g.id === params.grantId);
    if (!grant) {
      throw new Error(`Break-glass grant '${params.grantId}' not found.`);
    }
    grant.status = 'REVOKED';
    grant.revokedByUid = params.revokedByUid;
    grant.revokedAtIso = new Date().toISOString();
    this.appendAudit({
      eventType: 'BREAK_GLASS_REVOKED',
      actorUid: params.revokedByUid,
      targetUid: grant.uid,
      tenantId: grant.tenantId,
      detail: `Revoked break-glass ${grant.id}: ${params.reason.trim()}`,
    });
    this.persistStore();
    return grant;
  }

  public reviewBreakGlassGrant(params: {
    grantId: string;
    reviewedByUid: string;
    reviewNotes: string;
  }): BreakGlassGrantRecord {
    const grant = this.data.breakGlassGrants.find((g) => g.id === params.grantId);
    if (!grant) {
      throw new Error(`Break-glass grant '${params.grantId}' not found.`);
    }
    if (grant.uid === params.reviewedByUid) {
      throw new Error('Separation-of-duties violation: break-glass beneficiary cannot review their own grant.');
    }
    grant.reviewedByUid = params.reviewedByUid;
    grant.reviewedAtIso = new Date().toISOString();
    grant.reviewNotes = params.reviewNotes.trim();
    this.appendAudit({
      eventType: 'BREAK_GLASS_REVIEWED',
      actorUid: params.reviewedByUid,
      targetUid: grant.uid,
      tenantId: grant.tenantId,
      detail: `Post-use review recorded for ${grant.id}: ${grant.reviewNotes}`,
    });
    this.persistStore();
    return grant;
  }

  public recordSecurityDeny(params: {
    eventType: 'MFA_STEP_UP_DENIED' | 'TENANT_ACCESS_DENIED' | 'PORTAL_ACCESS_DENIED';
    actorUid: string;
    tenantId: string;
    detail: string;
    portalId?: string;
  }): void {
    const audit = this.appendAudit({
      eventType: params.eventType,
      actorUid: params.actorUid,
      targetUid: params.actorUid,
      tenantId: params.tenantId,
      detail: params.detail,
    });
    if (params.eventType === 'PORTAL_ACCESS_DENIED') {
      this.trackPortalDbWrite(() =>
        this.portalRepo.recordAuditEvent({
          id: audit.id,
          eventType: 'PORTAL_ACCESS_DENIED',
          actorUid: params.actorUid,
          targetUid: params.actorUid,
          tenantKey: params.tenantId || '*',
          portalId: params.portalId || 'unassigned',
          detail: params.detail,
          occurredAtIso: audit.timestampIso,
        }),
      );
    }
    this.persistStore();
  }

  private expireStalePortalAssignments(nowMs: number = Date.now()): void {
    let changed = false;
    for (const assignment of this.data.portalAssignments) {
      if (
        assignment.status === 'ACTIVE' &&
        assignment.expiresAtIso &&
        Date.parse(assignment.expiresAtIso) <= nowMs
      ) {
        assignment.status = 'EXPIRED';
        this.appendAudit({
          eventType: 'PORTAL_EXPIRED',
          actorUid: 'system-ttl-enforcer',
          targetUid: assignment.uid,
          tenantId: assignment.tenantId,
          detail: `Portal assignment ${assignment.id} (${assignment.portalId}) expired at ${assignment.expiresAtIso}`,
        });
        changed = true;
      }
    }
    if (changed) {
      this.trackPortalDbWrite(() =>
        this.portalRepo.expireStaleAssignments(new Date(nowMs).toISOString()),
      );
      this.persistStore();
    }
  }

  public assignPortalAccess(params: {
    targetUid: string;
    tenantId: string;
    portalId: PortalId;
    authorizedModules: string[];
    scopeType?: PortalAssignmentScopeType;
    grantedByUid: string;
    approvedByUid?: string;
    reason: string;
    incidentTicketRef?: string;
    ttlMinutes?: number;
  }): PortalAssignmentRecord {
    const uid = params.targetUid.trim();
    const tenantId = params.tenantId.trim() || '*';
    if (!uid || uid.length < 2) {
      throw new Error('targetUid is required for portal assignment.');
    }
    if (!isValidPortalId(params.portalId)) {
      throw new Error(`Invalid portal identifier '${String(params.portalId)}'.`);
    }
    const reason = params.reason.trim();
    if (reason.length < 6) {
      throw new Error('Portal assignment reason must be at least 6 characters.');
    }

    const scopeType: PortalAssignmentScopeType = params.scopeType ?? 'STANDARD';
    if (scopeType === 'EMERGENCY') {
      if (uid === params.grantedByUid) {
        throw new Error(
          'Separation-of-duties violation: administrator cannot issue emergency portal access to self.',
        );
      }
      if (!params.incidentTicketRef || params.incidentTicketRef.trim().length < 3) {
        throw new Error('Emergency portal access requires a valid incidentTicketRef.');
      }
    }

    const filteredModules = filterModulesForPortal(params.portalId, params.authorizedModules);
    if (filteredModules.length === 0) {
      throw new Error(
        `At least one valid module belonging to portal '${params.portalId}' must be authorized.`,
      );
    }

    let expiresAtIso: string | undefined;
    if (scopeType !== 'STANDARD' || (typeof params.ttlMinutes === 'number' && params.ttlMinutes > 0)) {
      const clampedTtl = Math.min(Math.max(Math.round(params.ttlMinutes ?? 240), 15), 43200);
      expiresAtIso = new Date(Date.now() + clampedTtl * 60_000).toISOString();
    }

    const nowIso = new Date().toISOString();
    // Supersede any existing active assignment for the exact same (uid, tenantId, portalId)
    for (const existing of this.data.portalAssignments) {
      if (
        existing.uid === uid &&
        existing.tenantId === tenantId &&
        existing.portalId === params.portalId &&
        existing.status === 'ACTIVE'
      ) {
        existing.status = 'REVOKED';
        existing.revokedByUid = params.grantedByUid;
        existing.revokedAtIso = nowIso;
        existing.revokeReason = 'Superseded by updated portal assignment';
      }
    }

    const record: PortalAssignmentRecord = {
      id: `pa-${crypto.randomUUID().slice(0, 12)}`,
      uid,
      tenantId,
      portalId: params.portalId,
      authorizedModules: filteredModules,
      scopeType,
      status: 'ACTIVE',
      grantedByUid: params.grantedByUid,
      approvedByUid: params.approvedByUid?.trim() || params.grantedByUid,
      reason,
      incidentTicketRef: params.incidentTicketRef?.trim() || undefined,
      grantedAtIso: nowIso,
      expiresAtIso,
    };

    this.data.portalAssignments.push(record);
    const audit = this.appendAudit({
      eventType: scopeType === 'EMERGENCY' ? 'PORTAL_EMERGENCY_ASSIGNED' : 'PORTAL_ASSIGNED',
      actorUid: params.grantedByUid,
      targetUid: uid,
      tenantId,
      detail: `Assigned portal '${params.portalId}' (${scopeType}, modules=[${filteredModules.join(', ')}]): ${reason}`,
    });
    this.persistStore(this.data, params.grantedByUid);
    this.trackPortalDbWrite(() =>
      this.portalRepo.createAndSupersedeAssignment(record, audit.id, 'platform_superadmin'),
    );
    return record;
  }

  public renewPortalAccess(params: {
    assignmentId: string;
    renewedByUid: string;
    ttlMinutes: number;
    reason: string;
    nowMs?: number;
  }): PortalAssignmentRecord {
    const nowMs = params.nowMs ?? Date.now();
    this.expireStalePortalAssignments(nowMs);
    const assignment = this.data.portalAssignments.find((a) => a.id === params.assignmentId);
    if (!assignment) {
      throw new Error(`Portal assignment '${params.assignmentId}' not found.`);
    }
    if (assignment.status === 'REVOKED') {
      throw new Error(
        `Revoked portal assignment '${params.assignmentId}' cannot be renewed; issue a new assignment instead.`,
      );
    }
    const cleanReason = params.reason.trim();
    if (cleanReason.length < 6) {
      throw new Error('Portal assignment renewal reason must be at least 6 characters.');
    }
    if (assignment.scopeType === 'EMERGENCY' && assignment.uid === params.renewedByUid) {
      throw new Error(
        'Separation-of-duties violation: administrator cannot renew emergency portal access for self.',
      );
    }
    const clampedTtl = Math.min(Math.max(Math.round(params.ttlMinutes), 15), 43200);
    const baseMs =
      assignment.expiresAtIso && Date.parse(assignment.expiresAtIso) > nowMs
        ? Date.parse(assignment.expiresAtIso)
        : nowMs;
    const nextExpiresAtIso = new Date(baseMs + clampedTtl * 60_000).toISOString();
    const renewedAtIso = new Date(nowMs).toISOString();

    assignment.status = 'ACTIVE';
    assignment.expiresAtIso = nextExpiresAtIso;
    assignment.approvedByUid = params.renewedByUid;
    assignment.reason = cleanReason;

    const audit = this.appendAudit({
      eventType: 'PORTAL_ASSIGNED',
      actorUid: params.renewedByUid,
      targetUid: assignment.uid,
      tenantId: assignment.tenantId,
      detail: `Renewed portal '${assignment.portalId}' assignment ${assignment.id} until ${nextExpiresAtIso}: ${cleanReason}`,
    });
    this.persistStore(this.data, params.renewedByUid);
    this.trackPortalDbWrite(() =>
      this.portalRepo.renewAssignment({
        assignmentId: assignment.id,
        tenantKey: assignment.tenantId,
        renewedByUid: params.renewedByUid,
        renewedAtIso,
        nextExpiresAtIso,
        reason: cleanReason,
        auditId: audit.id,
        roleContext: 'platform_superadmin',
      }),
    );
    return assignment;
  }

  public revokePortalAccess(params: {
    assignmentId: string;
    revokedByUid: string;
    reason: string;
  }): PortalAssignmentRecord {
    const assignment = this.data.portalAssignments.find((a) => a.id === params.assignmentId);
    if (!assignment) {
      throw new Error(`Portal assignment '${params.assignmentId}' not found.`);
    }
    if (assignment.status === 'REVOKED') {
      return assignment;
    }
    const revokedAtIso = new Date().toISOString();
    const revokeReason = params.reason.trim() || 'Administrative revocation';
    assignment.status = 'REVOKED';
    assignment.revokedByUid = params.revokedByUid;
    assignment.revokedAtIso = revokedAtIso;
    assignment.revokeReason = revokeReason;

    const audit = this.appendAudit({
      eventType: 'PORTAL_REVOKED',
      actorUid: params.revokedByUid,
      targetUid: assignment.uid,
      tenantId: assignment.tenantId,
      detail: `Revoked portal '${assignment.portalId}' assignment ${assignment.id}: ${revokeReason}`,
    });
    this.persistStore(this.data, params.revokedByUid);
    this.trackPortalDbWrite(() =>
      this.portalRepo.revokeAssignment({
        assignmentId: assignment.id,
        tenantKey: assignment.tenantId,
        revokedByUid: params.revokedByUid,
        revokedAtIso,
        revokeReason,
        auditId: audit.id,
        roleContext: 'platform_superadmin',
      }),
    );
    return assignment;
  }

  public listPortalAssignments(filters?: {
    uid?: string;
    tenantId?: string;
    portalId?: PortalId;
  }): PortalAssignmentRecord[] {
    this.expireStalePortalAssignments();
    return [...this.data.portalAssignments]
      .reverse()
      .filter((item) => {
        if (filters?.uid && item.uid !== filters.uid) return false;
        if (filters?.tenantId && item.tenantId !== filters.tenantId && item.tenantId !== '*') return false;
        if (filters?.portalId && item.portalId !== filters.portalId) return false;
        return true;
      });
  }

  public resolvePortalAccess(params: {
    uid: string;
    roles: readonly GovShieldRole[];
    isPlatformAdmin: boolean;
    tenantRoles?: Record<string, GovShieldRole[]>;
    activeTenantId?: string;
    nowMs?: number;
  }): PortalAccessResolution {
    const nowMs = params.nowMs ?? Date.now();
    this.expireStalePortalAssignments(nowMs);

    const userHistory = this.data.portalAssignments.filter((a) => a.uid === params.uid);
    const activeExplicit = userHistory.filter((a) => {
      if (!isAssignmentCurrentlyActive(a, nowMs)) return false;
      if (params.activeTenantId && a.tenantId !== '*' && a.tenantId !== params.activeTenantId) {
        return false;
      }
      return true;
    });

    const strictExplicitOnly = process.env.GOVSHIELD_STRICT_EXPLICIT_PORTAL_ASSIGNMENTS === 'true';
    const hasExplicitPolicyForUser = userHistory.length > 0 || strictExplicitOnly;

    if (hasExplicitPolicyForUser) {
      const moduleSets: Partial<Record<PortalId, Set<string>>> = {};
      const moduleGrants: ModuleGrant[] = [];
      for (const assignment of activeExplicit) {
        const grants = resolveModuleGrantsForAssignment(assignment, {
          isPlatformAdmin: params.isPlatformAdmin,
        });
        if (grants.length === 0) continue;
        if (!moduleSets[assignment.portalId]) {
          moduleSets[assignment.portalId] = new Set<string>();
        }
        for (const grant of grants) {
          moduleSets[assignment.portalId]!.add(grant.moduleId);
          moduleGrants.push(grant);
        }
      }

      const authorizedModules: Partial<Record<PortalId, string[]>> = {};
      const assignedPortals: PortalId[] = [];
      for (const portal of ALL_PORTAL_IDS) {
        const mods = moduleSets[portal];
        if (mods && mods.size > 0) {
          assignedPortals.push(portal);
          authorizedModules[portal] = Array.from(mods);
        }
      }

      return {
        assignedPortals,
        defaultPortal: assignedPortals[0] ?? null,
        authorizedModules,
        moduleGrants,
        activeAssignments: activeExplicit,
        assignmentSource: assignedPortals.length > 0 ? 'EXPLICIT' : 'NONE',
      };
    }

    // Deterministic role-bootstrap for verified operators with active role bindings/claims
    // when no explicit portal assignment records have overridden the user yet.
    const bootstrapMap = resolveBootstrapPortalModulesForRoles(params.roles, params.isPlatformAdmin);
    const assignedPortals = ALL_PORTAL_IDS.filter(
      (portal) => Array.isArray(bootstrapMap[portal]) && bootstrapMap[portal]!.length > 0,
    );
    const nowIso = new Date(nowMs).toISOString();
    const bootstrapGrants: ModuleGrant[] = [];
    for (const portal of assignedPortals) {
      for (const mod of bootstrapMap[portal] ?? []) {
        bootstrapGrants.push({
          assignmentId: `bootstrap-${portal}`,
          uid: params.uid,
          tenantId: params.activeTenantId || '*',
          portalId: portal,
          moduleId: mod,
          scopeType: 'STANDARD',
          status: 'ACTIVE',
          grantedAtIso: nowIso,
        });
      }
    }

    return {
      assignedPortals,
      defaultPortal: assignedPortals[0] ?? null,
      authorizedModules: bootstrapMap,
      moduleGrants: bootstrapGrants,
      activeAssignments: [],
      assignmentSource: assignedPortals.length > 0 ? 'ROLE_BOOTSTRAP' : 'NONE',
    };
  }

  public revokeUserSessions(params: {
    targetUid: string;
    revokedByUid: string;
    reason: string;
    revokedAfterEpochSec?: number;
  }): SessionRevocationRecord {
    const uid = params.targetUid.trim();
    if (!uid) {
      throw new Error('targetUid is required to revoke operator sessions.');
    }
    const revokedAfterEpochSec =
      typeof params.revokedAfterEpochSec === 'number' && Number.isFinite(params.revokedAfterEpochSec)
        ? Math.floor(params.revokedAfterEpochSec)
        : Math.floor(Date.now() / 1000);
    const record: SessionRevocationRecord = {
      uid,
      revokedAfterEpochSec,
      revokedByUid: params.revokedByUid,
      revokedAtIso: new Date().toISOString(),
      reason: params.reason.trim() || 'Administrative session revocation',
    };
    this.data.sessionRevocations[uid] = record;
    this.appendAudit({
      eventType: 'SESSION_REVOKED',
      actorUid: params.revokedByUid,
      targetUid: uid,
      tenantId: '*',
      detail: `Revoked tokens issued at or before ${revokedAfterEpochSec}: ${record.reason}`,
    });
    this.persistStore();
    return record;
  }

  public async revokeUserSessionsAsync(params: {
    targetUid: string;
    revokedByUid: string;
    reason: string;
    revokedAfterEpochSec?: number;
    ttlSec?: number;
  }): Promise<SessionRevocationRecord> {
    const record = this.revokeUserSessions(params);
    if (this.distributedRevocation) {
      try {
        await this.distributedRevocation.setRevokedAfter(
          record.uid,
          record.revokedAfterEpochSec,
          params.ttlSec ?? 7 * 24 * 3600,
        );
      } catch (err) {
        if (this.requireDistributedRevocation) {
          throw new IdentityServiceUnavailableError(
            `Distributed session revocation propagation failed: ${err instanceof Error ? err.message : 'store error'}`,
          );
        }
      }
    } else if (this.requireDistributedRevocation) {
      throw new IdentityServiceUnavailableError(
        'Distributed session revocation backend (REDIS_URL) is required when GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION=true.',
      );
    }
    return record;
  }

  public isSessionRevoked(uid: string, tokenIssuedAtSec: number): boolean {
    const record = this.data.sessionRevocations[uid];
    if (!record) {
      return false;
    }
    return tokenIssuedAtSec <= record.revokedAfterEpochSec;
  }

  public async isSessionRevokedAsync(uid: string, tokenIssuedAtSec: number): Promise<boolean> {
    if (this.isSessionRevoked(uid, tokenIssuedAtSec)) {
      return true;
    }
    if (this.distributedRevocation) {
      try {
        const remoteCutoff = await this.distributedRevocation.getRevokedAfter(uid);
        if (remoteCutoff !== null && tokenIssuedAtSec <= remoteCutoff) {
          return true;
        }
      } catch (err) {
        if (this.requireDistributedRevocation) {
          throw new IdentityServiceUnavailableError(
            `Distributed session revocation check unavailable: ${err instanceof Error ? err.message : 'store error'}`,
          );
        }
      }
    } else if (this.requireDistributedRevocation) {
      throw new IdentityServiceUnavailableError(
        'Distributed session revocation store is unconfigured in strict mode.',
      );
    }
    return false;
  }

  public getGovernanceSnapshot(): {
    roleBindings: RoleBindingRecord[];
    roleRequests: RoleRequestRecord[];
    breakGlassGrants: BreakGlassGrantRecord[];
    portalAssignments: PortalAssignmentRecord[];
    recentAuditEvents: IdentityAuditRecord[];
    sessionRevocations: SessionRevocationRecord[];
  } {
    this.expireStaleBreakGlass();
    this.expireStalePortalAssignments();
    return {
      roleBindings: [...this.data.roleBindings].reverse(),
      roleRequests: [...this.data.roleRequests].reverse(),
      breakGlassGrants: [...this.data.breakGlassGrants].reverse(),
      portalAssignments: [...this.data.portalAssignments].reverse(),
      recentAuditEvents: this.data.auditLog.slice(-50).reverse(),
      sessionRevocations: Object.values(this.data.sessionRevocations),
    };
  }
}

export const identityGovernance = new IdentityGovernanceService();
