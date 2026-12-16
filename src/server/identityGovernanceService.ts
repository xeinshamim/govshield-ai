import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Redis from 'ioredis';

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

export interface IdentityAuditRecord {
  id: string;
  timestampIso: string;
  eventType:
    | 'ROLE_GRANTED'
    | 'ROLE_REVOKED'
    | 'BREAK_GLASS_ISSUED'
    | 'BREAK_GLASS_REVOKED'
    | 'BREAK_GLASS_EXPIRED'
    | 'BREAK_GLASS_REVIEWED'
    | 'MFA_STEP_UP_DENIED'
    | 'TENANT_ACCESS_DENIED'
    | 'SESSION_REVOKED';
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
  breakGlassGrants: BreakGlassGrantRecord[];
  auditLog: IdentityAuditRecord[];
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
  mfaMethod: string;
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
  private data: GovernanceStoreData;
  private readonly distributedRevocation: DistributedSessionRevocationBackend | null;
  private readonly requireDistributedRevocation: boolean;

  constructor(
    dataDir?: string,
    opts?: {
      distributedRevocation?: DistributedSessionRevocationBackend | null;
      requireDistributedRevocation?: boolean;
    },
  ) {
    const resolvedDir =
      dataDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(resolvedDir, { recursive: true });
    this.storePath = path.join(resolvedDir, 'identity-governance.json');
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

  private loadStore(): GovernanceStoreData {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<GovernanceStoreData>;
        return {
          version: 1,
          roleBindings: Array.isArray(parsed.roleBindings) ? parsed.roleBindings : [],
          breakGlassGrants: Array.isArray(parsed.breakGlassGrants) ? parsed.breakGlassGrants : [],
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
      breakGlassGrants: [],
      auditLog: [],
      sessionRevocations: {},
    };
    this.persistStore(empty);
    return empty;
  }

  private persistStore(nextData: GovernanceStoreData = this.data): void {
    const tmpPath = `${this.storePath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextData, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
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
    if (this.data.auditLog.length > 2000) {
      this.data.auditLog = this.data.auditLog.slice(-2000);
    }
    return record;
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

    // 3. Active TTL-bounded break-glass grant
    const activeBreakGlass = this.data.breakGlassGrants.find(
      (g) =>
        g.uid === params.uid &&
        g.status === 'ACTIVE' &&
        Date.parse(g.expiresAtIso) > nowMs,
    );
    if (activeBreakGlass) {
      roleSource = 'SERVER_GOVERNANCE_STORE';
      activeBreakGlassId = activeBreakGlass.id;
      for (const r of activeBreakGlass.roles) {
        roleSet.add(r);
      }
      if (activeBreakGlass.tenantId !== '*') {
        const existing = new Set(tenantRoles[activeBreakGlass.tenantId] ?? []);
        for (const r of activeBreakGlass.roles) {
          existing.add(r);
        }
        tenantRoles[activeBreakGlass.tenantId] = Array.from(existing);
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

    // MFA evaluation: check Firebase second factor claim or signed/verified step-up header
    const firebaseClaim = params.tokenClaims.firebase as Record<string, unknown> | undefined;
    const secondFactor = typeof firebaseClaim?.sign_in_second_factor === 'string'
      ? firebaseClaim.sign_in_second_factor
      : '';
    const amr = Array.isArray(params.tokenClaims.amr) ? params.tokenClaims.amr : [];
    const hasTokenMfa = Boolean(secondFactor) || amr.includes('mfa') || params.tokenClaims.mfa_verified === true;
    const hasStepUpAssertion = this.verifyStepUpAssertion(params.uid, params.mfaAssertionHeader, nowMs);

    return {
      uid: params.uid,
      roles,
      isPlatformAdmin,
      tenantRoles,
      activeBreakGlassId,
      roleSource,
      mfaVerified: hasTokenMfa || hasStepUpAssertion,
      mfaMethod: secondFactor || (hasStepUpAssertion ? 'STEP_UP_HMAC_ASSERTION' : hasTokenMfa ? 'IDP_AMR_MFA' : 'NONE'),
    };
  }

  public verifyStepUpAssertion(uid: string, headerValue?: string, nowMs: number = Date.now()): boolean {
    if (!headerValue || typeof headerValue !== 'string') return false;
    const secret = process.env.GOVSHIELD_MFA_STEPUP_SECRET?.trim();
    if (!secret || secret.length < 16) return false;
    // Expected format: "<expMs>.<hmacHex>"
    const parts = headerValue.trim().split('.');
    if (parts.length !== 2) return false;
    const expMs = Number(parts[0]);
    const sigHex = parts[1];
    if (!Number.isFinite(expMs) || expMs <= nowMs || expMs > nowMs + 60 * 60 * 1000) return false;
    if (!/^[0-9a-f]{64}$/i.test(sigHex)) return false;

    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${uid}:${expMs}`, 'utf8')
      .digest('hex');

    return crypto.timingSafeEqual(Buffer.from(sigHex.toLowerCase(), 'utf8'), Buffer.from(expected, 'utf8'));
  }

  public createStepUpAssertion(uid: string, ttlSec = 900): string {
    const secret = process.env.GOVSHIELD_MFA_STEPUP_SECRET?.trim();
    if (!secret || secret.length < 16) {
      throw new Error('GOVSHIELD_MFA_STEPUP_SECRET (16+ chars) must be configured to mint step-up assertions.');
    }
    const expMs = Date.now() + Math.min(Math.max(ttlSec, 60), 3600) * 1000;
    const sig = crypto.createHmac('sha256', secret).update(`${uid}:${expMs}`, 'utf8').digest('hex');
    return `${expMs}.${sig}`;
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
    eventType: 'MFA_STEP_UP_DENIED' | 'TENANT_ACCESS_DENIED';
    actorUid: string;
    tenantId: string;
    detail: string;
  }): void {
    this.appendAudit({
      eventType: params.eventType,
      actorUid: params.actorUid,
      targetUid: params.actorUid,
      tenantId: params.tenantId,
      detail: params.detail,
    });
    this.persistStore();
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
    breakGlassGrants: BreakGlassGrantRecord[];
    recentAuditEvents: IdentityAuditRecord[];
    sessionRevocations: SessionRevocationRecord[];
  } {
    this.expireStaleBreakGlass();
    return {
      roleBindings: [...this.data.roleBindings].reverse(),
      breakGlassGrants: [...this.data.breakGlassGrants].reverse(),
      recentAuditEvents: this.data.auditLog.slice(-50).reverse(),
      sessionRevocations: Object.values(this.data.sessionRevocations),
    };
  }
}

export const identityGovernance = new IdentityGovernanceService();
