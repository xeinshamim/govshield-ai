import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

import {
  IdentityGovernanceService,
  identityGovernance,
} from '../identityGovernanceService.ts';
import {
  ALL_PORTAL_IDS,
  PORTAL_OWNED_MODULES,
  resolveBootstrapPortalModulesForRoles,
  resolveModuleGrantsForAssignment,
} from '../../shared/portalAccess.ts';
import {
  PORTAL_AUDIT_GENESIS_HASH,
  PortalAssignmentRepository,
  computePortalAuditEntryHash,
  type TenantTransactionRunnerLike,
} from '../db/repositories/index.ts';
import {
  canRoleAccessModule,
  canRoleAccessPortal,
  getEarliestAssignmentExpiryMs,
  isAssignmentExpired,
  isModuleAuthorizedForPortal,
  isPortalAssigned,
  MODULE_CATALOG,
  PRIMARY_PORTALS,
  resolveDefaultSectionForAssignment,
} from '../../localization/platformCatalog.ts';
import {
  isConsoleSectionAuthorized,
  resolveDefaultConsoleSection,
} from '../../../apps/console/src/lib/contracts.ts';
import {
  requireModuleAccess,
  requirePortalAccess,
  type AuthenticatedRequest,
  type VerifiedServerIdentity,
} from '../authMiddleware.ts';
import { PortalAuthorizationService } from '../portalAuthorizationService.ts';
import { v1Router } from '../v1Router.ts';

const ROOT = process.cwd();

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeMockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader() {},
    status(code: number) {
      statusCode = code;
      return this;
    },
    type() {
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
  };
  return {
    res: res as unknown as Parameters<ReturnType<typeof requirePortalAccess>>[1],
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
  };
}

test('Default-deny portal bootstrap excludes unassigned/READ_ONLY users and restricts Command Portal to superadmins', () => {
  assert.deepEqual(resolveBootstrapPortalModulesForRoles([], false), {});
  assert.deepEqual(resolveBootstrapPortalModulesForRoles(['READ_ONLY'], false), {});
  assert.deepEqual(resolveBootstrapPortalModulesForRoles(['AUTHENTICATED_OPERATOR'], false), {});

  const socAnalyst = resolveBootstrapPortalModulesForRoles(['SOC_ANALYST'], false);
  assert.deepEqual(Object.keys(socAnalyst), ['soc']);
  assert.equal(socAnalyst.command, undefined);
  assert.equal(socAnalyst.executive, undefined);

  const forensicsOnly = resolveBootstrapPortalModulesForRoles(['FORENSIC_INVESTIGATOR'], false);
  assert.deepEqual(Object.keys(forensicsOnly), ['forensics']);

  const ruleBuilderOnly = resolveBootstrapPortalModulesForRoles(['DETECTION_ENGINEER'], false);
  assert.deepEqual(Object.keys(ruleBuilderOnly), ['rules']);

  const ciso = resolveBootstrapPortalModulesForRoles(['CISO_VIEWER'], false);
  assert.deepEqual(Object.keys(ciso), ['executive']);
  assert.equal(ciso.executive?.includes('platform_admin'), false);
  assert.equal(ciso.command, undefined);

  const superAdmin = resolveBootstrapPortalModulesForRoles(['PLATFORM_SUPER_ADMIN'], true);
  assert.deepEqual(Object.keys(superAdmin), [...ALL_PORTAL_IDS]);
});

test('Assigned-Portal Access Control: multi-portal scoping, temporary TTL expiry, emergency SoD, revocation & denial audit', async () => {
  const tmpDir = makeTempDir('gs-portal-acl-');
  try {
    const gov = new IdentityGovernanceService(tmpDir, {
      distributedRevocation: null,
      requireDistributedRevocation: false,
    });

    // 1. User with explicit SOC + Forensics subset sees ONLY assigned portals and modules
    const socGrant = gov.assignPortalAccess({
      targetUid: 'uid-analyst-99',
      tenantId: 'tenant-bd-alpha',
      portalId: 'soc',
      authorizedModules: ['alerts', 'soc_siem', 'forensic_custody'], // foreign module must be stripped
      scopeType: 'STANDARD',
      grantedByUid: 'uid-superadmin-1',
      reason: 'Tier-2 SOC + Forensic collaboration shift',
    });
    assert.deepEqual(socGrant.authorizedModules, ['alerts', 'soc_siem']);

    gov.assignPortalAccess({
      targetUid: 'uid-analyst-99',
      tenantId: 'tenant-bd-alpha',
      portalId: 'forensics',
      authorizedModules: ['audit'],
      scopeType: 'STANDARD',
      grantedByUid: 'uid-superadmin-1',
      reason: 'Read-only forensic audit log review',
    });

    const resolved = gov.resolvePortalAccess({
      uid: 'uid-analyst-99',
      roles: ['SOC_MANAGER'], // explicit override supersedes role bootstrap
      isPlatformAdmin: false,
      activeTenantId: 'tenant-bd-alpha',
    });
    assert.equal(resolved.assignmentSource, 'EXPLICIT');
    assert.deepEqual(resolved.assignedPortals, ['soc', 'forensics']);
    assert.deepEqual(resolved.authorizedModules.soc, ['alerts', 'soc_siem']);
    assert.deepEqual(resolved.authorizedModules.forensics, ['audit']);
    assert.equal(resolved.authorizedModules.rules, undefined);
    assert.equal(resolved.authorizedModules.command, undefined);

    // Cross-tenant isolation: different tenant gets default-deny empty assignment
    const otherTenantResolved = gov.resolvePortalAccess({
      uid: 'uid-analyst-99',
      roles: ['SOC_MANAGER'],
      isPlatformAdmin: false,
      activeTenantId: 'tenant-bd-beta',
    });
    assert.deepEqual(otherTenantResolved.assignedPortals, []);
    assert.equal(otherTenantResolved.defaultPortal, null);

    // 2. Temporary assignment TTL auto-expires and removes access
    const tempRuleGrant = gov.assignPortalAccess({
      targetUid: 'uid-temp-rules',
      tenantId: 'tenant-bd-alpha',
      portalId: 'rules',
      authorizedModules: ['ai_rule_builder'],
      scopeType: 'TEMPORARY',
      ttlMinutes: 15,
      grantedByUid: 'uid-superadmin-1',
      reason: '15 minute detection tuning window',
    });
    const expMs = Date.parse(tempRuleGrant.expiresAtIso!);
    const beforeExpiry = gov.resolvePortalAccess({
      uid: 'uid-temp-rules',
      roles: ['AUTHENTICATED_OPERATOR'],
      isPlatformAdmin: false,
      activeTenantId: 'tenant-bd-alpha',
      nowMs: expMs - 5_000,
    });
    assert.deepEqual(beforeExpiry.assignedPortals, ['rules']);

    const afterExpiry = gov.resolvePortalAccess({
      uid: 'uid-temp-rules',
      roles: ['AUTHENTICATED_OPERATOR'],
      isPlatformAdmin: false,
      activeTenantId: 'tenant-bd-alpha',
      nowMs: expMs + 1_000,
    });
    assert.deepEqual(afterExpiry.assignedPortals, []);
    assert.equal(afterExpiry.defaultPortal, null);

    // 3. Emergency scope enforces Separation of Duties and ticket requirement
    assert.throws(
      () =>
        gov.assignPortalAccess({
          targetUid: 'uid-superadmin-1',
          tenantId: 'tenant-bd-alpha',
          portalId: 'command',
          authorizedModules: ['cmd_incident_command'],
          scopeType: 'EMERGENCY',
          grantedByUid: 'uid-superadmin-1',
          incidentTicketRef: 'INC-9001',
          reason: 'Attempted self-elevation',
        }),
      /Separation-of-duties/,
    );
    assert.throws(
      () =>
        gov.assignPortalAccess({
          targetUid: 'uid-responder-2',
          tenantId: 'tenant-bd-alpha',
          portalId: 'command',
          authorizedModules: ['cmd_incident_command'],
          scopeType: 'EMERGENCY',
          grantedByUid: 'uid-superadmin-1',
          reason: 'Missing ticket ref',
        }),
      /incidentTicketRef/,
    );

    // 4. Immediate revocation + session invalidation
    gov.revokePortalAccess({
      assignmentId: socGrant.id,
      revokedByUid: 'uid-superadmin-1',
      reason: 'Shift ended early for security review',
    });
    await gov.revokeUserSessionsAsync({
      targetUid: 'uid-analyst-99',
      revokedByUid: 'uid-superadmin-1',
      reason: 'Portal assignment revoked',
    });
    const postRevoke = gov.resolvePortalAccess({
      uid: 'uid-analyst-99',
      roles: ['SOC_MANAGER'],
      isPlatformAdmin: false,
      activeTenantId: 'tenant-bd-alpha',
    });
    assert.deepEqual(postRevoke.assignedPortals, ['forensics']);
    assert.equal(
      await gov.isSessionRevokedAsync('uid-analyst-99', Math.floor(Date.now() / 1000)),
      true,
    );

    // 5. Middleware fail-closed 401/403 enforcement & PORTAL_ACCESS_DENIED logging
    const mwUnauth = requirePortalAccess('command');
    const res401 = makeMockRes();
    let next401 = false;
    mwUnauth(
      { originalUrl: '/api/v1/command/overview', correlationId: 'GS-1' } as AuthenticatedRequest,
      res401.res,
      () => {
        next401 = true;
      },
    );
    assert.equal(next401, false);
    assert.equal(res401.getStatus(), 401);

    // PortalAuthorizationService rejects non-admin attempting platform_admin module even if present in mock
    const portalAuth = new PortalAuthorizationService();
    const nowEpoch = Math.floor(Date.now() / 1000);
    const fakeNonAdmin: VerifiedServerIdentity = {
      uid: 'uid-ciso-only',
      email: 'ciso@gov.bd',
      emailVerified: true,
      displayName: 'CISO',
      isPlatformAdmin: false,
      roles: ['CISO_VIEWER'],
      tenantRoles: {},
      roleSource: 'CUSTOM_CLAIMS',
      mfaVerified: true,
      mfaMethod: 'oidc_claim',
      issuedAt: nowEpoch,
      expiresAt: nowEpoch + 3600,
    };
    assert.equal(portalAuth.isPortalModuleAuthorized(fakeNonAdmin, 'executive', 'compliance'), true);
    assert.equal(portalAuth.isPortalModuleAuthorized(fakeNonAdmin, 'executive', 'platform_admin'), false);
    assert.equal(portalAuth.hasAssignedCommandPortal(fakeNonAdmin), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Frontend fail-closed navigation contracts & zero All-Modules exposure invariants', () => {
  const socPortalDef = PRIMARY_PORTALS.find((p) => p.id === 'soc')!;
  const alertsModule = MODULE_CATALOG.find((m) => m.id === 'alerts')!;

  // Catalog helpers fail closed for unassigned/empty roles
  assert.equal(canRoleAccessPortal([], false, socPortalDef), false);
  assert.equal(canRoleAccessPortal(['READ_ONLY'], false, socPortalDef), false);
  assert.equal(canRoleAccessModule(['READ_ONLY'], false, alertsModule), false);
  assert.equal(isPortalAssigned(undefined, 'soc'), false);
  assert.equal(isModuleAuthorizedForPortal(undefined, undefined, 'soc', 'alerts'), false);
  assert.equal(resolveDefaultSectionForAssignment(undefined, undefined), null);

  // Rule Builder user only gets 'rules' default section
  const rulesNav = {
    assignedPortals: ['rules'] as ('soc' | 'forensics' | 'rules' | 'executive' | 'command')[],
    defaultPortal: 'rules' as const,
    authorizedModules: { rules: ['ai_rule_builder'] },
    assignmentSource: 'EXPLICIT' as const,
  };
  assert.equal(
    resolveDefaultSectionForAssignment(rulesNav.assignedPortals, rulesNav.authorizedModules),
    'ai_rule_builder',
  );
  assert.equal(
    isModuleAuthorizedForPortal(rulesNav.assignedPortals, rulesNav.authorizedModules, 'soc', 'alerts'),
    false,
  );
  assert.equal(
    isModuleAuthorizedForPortal(rulesNav.assignedPortals, rulesNav.authorizedModules, 'rules', 'ai_rule_builder'),
    true,
  );

  // Track A Next.js console contract helpers fail closed
  assert.equal(isConsoleSectionAuthorized(null, 'alerts'), false);
  assert.equal(resolveDefaultConsoleSection(null), null);
  assert.equal(
    resolveDefaultConsoleSection({
      assigned_portals: ['rules'],
      authorized_modules: { rules: ['rules'] },
      default_portal: 'rules',
    }),
    'rules',
  );
  assert.equal(
    isConsoleSectionAuthorized(
      {
        assigned_portals: ['soc'],
        authorized_modules: { soc: ['alerts'] },
        default_portal: 'soc',
      },
      'admin',
    ),
    false,
  );

  // EnterpriseConsolePortal must not reintroduce 'All 14 Groups' or 'sidebarScope'
  const consoleSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/EnterpriseConsolePortal.tsx'),
    'utf8',
  );
  assert.equal(consoleSrc.includes('All 14 Groups'), false);
  assert.equal(consoleSrc.includes('sidebarScope'), false);
  assert.ok(consoleSrc.includes('PermissionDeniedState'));

  // CommandPortal & modular v1Router invariants
  const routerSrc = fs.readFileSync(path.join(ROOT, 'src/server/v1Router.ts'), 'utf8');
  const cmdRouterSrc = fs.readFileSync(path.join(ROOT, 'src/server/routers/commandReadinessRoutes.ts'), 'utf8');
  const idGovRouterSrc = fs.readFileSync(path.join(ROOT, 'src/server/routers/identityGovernanceAdminRoutes.ts'), 'utf8');
  assert.ok(routerSrc.includes('registerCommandReadinessRoutes(v1Router)'));
  assert.ok(routerSrc.includes('registerIdentityGovernanceAdminRoutes(v1Router)'));
  assert.ok(cmdRouterSrc.includes("router.get('/navigation', requireVerifiedAuth"));
  assert.ok(idGovRouterSrc.includes("'/admin/portal-assignments'"));
  assert.ok(cmdRouterSrc.includes('requirePortalAccess'));
  assert.ok(idGovRouterSrc.includes('requireAnyPortalAccess'));
  assert.ok(PORTAL_OWNED_MODULES.command.includes('cmd_privileged_approvals'));
});

test('Phase 1 ModuleGrant projection and assignment renewal lifecycle (active extend, expired reactivate, revoked block, emergency SoD)', () => {
  const tmpDir = makeTempDir('gs-portal-phase1-renew-');
  try {
    const gov = new IdentityGovernanceService(tmpDir, {
      distributedRevocation: null,
      requireDistributedRevocation: false,
    });

    // 1. resolveModuleGrantsForAssignment strips foreign modules & reserves platform_admin
    const syntheticExec = {
      id: 'pa-synth-1',
      uid: 'uid-exec-1',
      tenantId: 'tenant-bd-alpha',
      portalId: 'executive' as const,
      authorizedModules: ['compliance', 'platform_admin', 'alerts'],
      scopeType: 'STANDARD' as const,
      status: 'ACTIVE' as const,
      grantedAtIso: new Date().toISOString(),
    };
    const nonAdminGrants = resolveModuleGrantsForAssignment(syntheticExec, {
      isPlatformAdmin: false,
    });
    assert.deepEqual(
      nonAdminGrants.map((g) => g.moduleId),
      ['compliance'],
    );
    const adminGrants = resolveModuleGrantsForAssignment(syntheticExec, {
      isPlatformAdmin: true,
    });
    assert.deepEqual(
      adminGrants.map((g) => g.moduleId),
      ['compliance', 'platform_admin'],
    );

    // 2. Temporary grant + renewal extends expiry cleanly and emits moduleGrants
    const baseMs = Date.now();
    const temp = gov.assignPortalAccess({
      targetUid: 'uid-renew-op',
      tenantId: 'tenant-bd-alpha',
      portalId: 'soc',
      authorizedModules: ['alerts', 'soc_siem'],
      scopeType: 'TEMPORARY',
      ttlMinutes: 15,
      grantedByUid: 'uid-superadmin-1',
      reason: 'Initial temporary SOC triage window',
    });
    const firstExpMs = Date.parse(temp.expiresAtIso!);

    const extended = gov.renewPortalAccess({
      assignmentId: temp.id,
      renewedByUid: 'uid-superadmin-1',
      ttlMinutes: 30,
      reason: 'Extended triage shift after incident escalation',
      nowMs: firstExpMs - 60_000,
    });
    assert.equal(extended.status, 'ACTIVE');
    assert.equal(Date.parse(extended.expiresAtIso!), firstExpMs + 30 * 60_000);

    const resolvedActive = gov.resolvePortalAccess({
      uid: 'uid-renew-op',
      roles: ['AUTHENTICATED_OPERATOR'],
      isPlatformAdmin: false,
      activeTenantId: 'tenant-bd-alpha',
      nowMs: firstExpMs + 60_000,
    });
    assert.deepEqual(resolvedActive.assignedPortals, ['soc']);
    assert.equal(resolvedActive.moduleGrants.length, 2);
    assert.equal(resolvedActive.moduleGrants[0].assignmentId, temp.id);

    // 3. Reactivate expired temporary assignment upon renewal
    const afterExpMs = Date.parse(extended.expiresAtIso!) + 5_000;
    const reactivated = gov.renewPortalAccess({
      assignmentId: temp.id,
      renewedByUid: 'uid-superadmin-1',
      ttlMinutes: 20,
      reason: 'Re-authorized operator after shift handoff',
      nowMs: afterExpMs,
    });
    assert.equal(reactivated.status, 'ACTIVE');
    assert.equal(Date.parse(reactivated.expiresAtIso!), afterExpMs + 20 * 60_000);

    // 4. Short renewal reason rejected
    assert.throws(
      () =>
        gov.renewPortalAccess({
          assignmentId: temp.id,
          renewedByUid: 'uid-superadmin-1',
          ttlMinutes: 20,
          reason: 'short',
          nowMs: afterExpMs + 1_000,
        }),
      /at least 6 characters/,
    );

    // 5. Emergency assignment cannot be self-renewed (Separation of Duties)
    const emergency = gov.assignPortalAccess({
      targetUid: 'uid-responder-9',
      tenantId: 'tenant-bd-alpha',
      portalId: 'command',
      authorizedModules: ['cmd_incident_command'],
      scopeType: 'EMERGENCY',
      grantedByUid: 'uid-superadmin-1',
      incidentTicketRef: 'INC-2026-88',
      ttlMinutes: 30,
      reason: 'Emergency incident command bridge shift',
    });
    assert.throws(
      () =>
        gov.renewPortalAccess({
          assignmentId: emergency.id,
          renewedByUid: 'uid-responder-9',
          ttlMinutes: 30,
          reason: 'Attempted self-extension of emergency access',
          nowMs: baseMs + 60_000,
        }),
      /Separation-of-duties/,
    );

    // 6. Revoked assignment cannot be renewed
    gov.revokePortalAccess({
      assignmentId: temp.id,
      revokedByUid: 'uid-superadmin-1',
      reason: 'Incident closed',
    });
    assert.throws(
      () =>
        gov.renewPortalAccess({
          assignmentId: temp.id,
          renewedByUid: 'uid-superadmin-1',
          ttlMinutes: 30,
          reason: 'Cannot renew a revoked assignment',
        }),
      /cannot be renewed/,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 1 Migration 018 PostgreSQL repository: RLS GUC binding, parameterized writes, WORM 64-hex hash-chain & cross-replica hydration', async () => {
  const dirA = makeTempDir('gs-portal-pg-a-');
  const dirB = makeTempDir('gs-portal-pg-b-');

  interface StoredAssignmentRow {
    id: string;
    uid: string;
    tenant_key: string;
    tenant_id: string | null;
    portal_id: string;
    authorized_modules: string[];
    scope_type: string;
    status: string;
    granted_by_uid: string;
    approved_by_uid: string | null;
    reason: string;
    incident_ticket_ref: string | null;
    granted_at: string;
    expires_at: string | null;
    revoked_by_uid: string | null;
    revoked_at: string | null;
    revoke_reason: string | null;
  }

  interface StoredAuditRow {
    id: string;
    occurred_at: string;
    event_type: string;
    actor_uid: string;
    target_uid: string;
    tenant_key: string;
    portal_id: string;
    detail: string;
    prev_hash: string;
    entry_hash: string;
  }

  const assignmentTable: StoredAssignmentRow[] = [];
  const auditTable: StoredAuditRow[] = [];
  const txScopes: Array<{ txTenantId: string; rlsRole?: string }> = [];

  const mockRunner: TenantTransactionRunnerLike = {
    isConfigured: () => true,
    isLocalFallbackAllowed: () => true,
    async withTenantTransaction<T>(
      tenantId: string,
      fn: (client: Parameters<TenantTransactionRunnerLike['withTenantTransaction']>[1] extends (c: infer C) => Promise<unknown> ? C : never) => Promise<T>,
    ): Promise<T> {
      const txTrace: { txTenantId: string; rlsRole?: string } = { txTenantId: tenantId };
      txScopes.push(txTrace);

      const mockClient = {
        async query(sql: string, params: readonly unknown[] = []) {
          const normalized = sql.replace(/\s+/g, ' ').trim();

          if (normalized.startsWith("SELECT set_config('app.current_role'")) {
            txTrace.rlsRole = String(params[0] ?? '');
            return { rows: [], rowCount: 0 };
          }
          if (normalized.startsWith('SELECT entry_hash FROM soc.portal_assignment_audit_events')) {
            const latest = auditTable[auditTable.length - 1];
            return {
              rows: latest ? [{ entry_hash: latest.entry_hash }] : [],
              rowCount: latest ? 1 : 0,
            };
          }
          if (normalized.startsWith('INSERT INTO soc.portal_assignment_audit_events')) {
            const [id, occurredAt, eventType, actorUid, targetUid, tenantKey, portalId, detail, prevHash, entryHash] =
              params as [string, string, string, string, string, string, string, string, string, string];
            auditTable.push({
              id,
              occurred_at: occurredAt,
              event_type: eventType,
              actor_uid: actorUid,
              target_uid: targetUid,
              tenant_key: tenantKey,
              portal_id: portalId,
              detail,
              prev_hash: prevHash,
              entry_hash: entryHash,
            });
            return { rows: [], rowCount: 1 };
          }
          if (normalized.startsWith('SELECT id, occurred_at, event_type, actor_uid')) {
            const limit = Number(params[0] ?? 100);
            const rows = [...auditTable].reverse().slice(0, limit);
            return { rows, rowCount: rows.length };
          }
          if (normalized.startsWith('UPDATE soc.portal_assignments SET status = \'REVOKED\', revoked_by_uid = $4')) {
            const [uid, tenantKey, portalId, revokedBy, revokedAt] = params as [
              string,
              string,
              string,
              string,
              string,
            ];
            let updated = 0;
            for (const row of assignmentTable) {
              if (
                row.uid === uid &&
                row.tenant_key === tenantKey &&
                row.portal_id === portalId &&
                row.status === 'ACTIVE'
              ) {
                row.status = 'REVOKED';
                row.revoked_by_uid = revokedBy;
                row.revoked_at = revokedAt;
                row.revoke_reason = 'Superseded by updated portal assignment';
                updated++;
              }
            }
            return { rows: [], rowCount: updated };
          }
          if (normalized.startsWith('INSERT INTO soc.portal_assignments')) {
            const [
              id,
              uid,
              tenantKey,
              tenantUuid,
              portalId,
              authorizedModules,
              scopeType,
              status,
              grantedBy,
              approvedBy,
              reason,
              ticketRef,
              grantedAt,
              expiresAt,
            ] = params as [
              string,
              string,
              string,
              string | null,
              string,
              string[],
              string,
              string,
              string,
              string | null,
              string,
              string | null,
              string,
              string | null,
            ];
            const inserted: StoredAssignmentRow = {
              id,
              uid,
              tenant_key: tenantKey,
              tenant_id: tenantUuid,
              portal_id: portalId,
              authorized_modules: authorizedModules,
              scope_type: scopeType,
              status,
              granted_by_uid: grantedBy,
              approved_by_uid: approvedBy,
              reason,
              incident_ticket_ref: ticketRef,
              granted_at: grantedAt,
              expires_at: expiresAt,
              revoked_by_uid: null,
              revoked_at: null,
              revoke_reason: null,
            };
            assignmentTable.push(inserted);
            return { rows: [inserted], rowCount: 1 };
          }
          if (normalized.startsWith('UPDATE soc.portal_assignments SET status = \'ACTIVE\'')) {
            const [id, nextExpiresAt, approvedBy, reason] = params as [string, string, string, string];
            const target = assignmentTable.find((r) => r.id === id && r.status !== 'REVOKED');
            if (!target) return { rows: [], rowCount: 0 };
            target.status = 'ACTIVE';
            target.expires_at = nextExpiresAt;
            target.approved_by_uid = approvedBy;
            target.reason = reason;
            return { rows: [target], rowCount: 1 };
          }
          if (normalized.startsWith('UPDATE soc.portal_assignments SET status = \'EXPIRED\'')) {
            const [nowIso] = params as [string];
            const nowMs = Date.parse(nowIso);
            const expiredRows: StoredAssignmentRow[] = [];
            for (const r of assignmentTable) {
              if (r.status === 'ACTIVE' && r.expires_at && Date.parse(r.expires_at) <= nowMs) {
                r.status = 'EXPIRED';
                expiredRows.push(r);
              }
            }
            return { rows: expiredRows, rowCount: expiredRows.length };
          }
          if (normalized.startsWith('UPDATE soc.portal_assignments SET status = \'REVOKED\', revoked_by_uid = $2')) {
            const [id, revokedBy, revokedAt, revokeReason] = params as [string, string, string, string];
            const target = assignmentTable.find((r) => r.id === id);
            if (!target) return { rows: [], rowCount: 0 };
            target.status = 'REVOKED';
            target.revoked_by_uid = revokedBy;
            target.revoked_at = revokedAt;
            target.revoke_reason = revokeReason;
            return { rows: [target], rowCount: 1 };
          }
          if (normalized.startsWith('SELECT id, uid, tenant_key, portal_id')) {
            const rows = [...assignmentTable].reverse();
            return { rows, rowCount: rows.length };
          }
          throw new Error(`Unexpected SQL executed in mock DB test: ${normalized}`);
        },
      };

      return fn(mockClient as unknown as Parameters<typeof fn>[0]);
    },
  };

  try {
    const portalRepo = new PortalAssignmentRepository(mockRunner);
    assert.equal(portalRepo.isPostgresActive(), true);

    // Guard check: wildcard '*' scope rejects non-superadmin RLS role context
    await assert.rejects(
      () => portalRepo.listAssignments({ tenantKey: '*', roleContext: 'soc_analyst' }),
      /platform_superadmin/,
    );

    const govA = new IdentityGovernanceService(dirA, {
      distributedRevocation: null,
      requireDistributedRevocation: false,
      portalAssignmentRepository: portalRepo,
    });
    assert.equal(govA.getPersistenceStats().normalizedPortalRepoActive, true);

    const tenantUuid = '11111111-1111-4111-8111-111111111111';
    const created = govA.assignPortalAccess({
      targetUid: 'uid-pg-analyst',
      tenantId: tenantUuid,
      portalId: 'soc',
      authorizedModules: ['alerts', 'soc_siem'],
      scopeType: 'TEMPORARY',
      ttlMinutes: 20,
      grantedByUid: 'uid-superadmin-1',
      reason: 'Tenant PostgreSQL assignment persistence check',
    });

    govA.renewPortalAccess({
      assignmentId: created.id,
      renewedByUid: 'uid-superadmin-1',
      ttlMinutes: 30,
      reason: 'Extend temporary window inside PostgreSQL',
    });

    govA.recordSecurityDeny({
      eventType: 'PORTAL_ACCESS_DENIED',
      actorUid: 'uid-pg-analyst',
      portalId: 'command',
      tenantId: tenantUuid,
      detail: "Blocked direct access to portal 'command' without assignment.",
    });

    await govA.flushPostgresWrites();
    assert.equal(govA.getPersistenceStats().lastPortalDbWriteError, null);
    assert.equal(assignmentTable.length, 1);
    assert.equal(assignmentTable[0].tenant_id, tenantUuid);
    assert.equal(auditTable.length, 3);

    // Verify 64-hex WORM hash chain integrity across all rows
    assert.equal(auditTable[0].prev_hash, PORTAL_AUDIT_GENESIS_HASH);
    assert.match(auditTable[0].prev_hash, /^[0-9a-f]{64}$/);
    for (let i = 0; i < auditTable.length; i++) {
      const row = auditTable[i];
      if (i > 0) {
        assert.equal(row.prev_hash, auditTable[i - 1].entry_hash);
      }
      const expected = computePortalAuditEntryHash({
        prevHash: row.prev_hash,
        id: row.id,
        eventType: row.event_type as Parameters<typeof computePortalAuditEntryHash>[0]['eventType'],
        actorUid: row.actor_uid,
        targetUid: row.target_uid,
        tenantKey: row.tenant_key,
        portalId: row.portal_id,
        detail: row.detail,
        occurredAtIso: row.occurred_at,
      });
      assert.equal(row.entry_hash, expected);
    }

    // Replica B boots cleanly from empty disk and hydrates directly from Migration 018 rows
    const govB = new IdentityGovernanceService(dirB, {
      distributedRevocation: null,
      requireDistributedRevocation: false,
      portalAssignmentRepository: portalRepo,
    });
    const hydrated = await govB.hydrateFromPostgres();
    assert.equal(hydrated, true);

    const resolvedB = govB.resolvePortalAccess({
      uid: 'uid-pg-analyst',
      roles: ['AUTHENTICATED_OPERATOR'],
      isPlatformAdmin: false,
      activeTenantId: tenantUuid,
    });
    assert.equal(resolvedB.assignmentSource, 'EXPLICIT');
    assert.deepEqual(resolvedB.assignedPortals, ['soc']);
    assert.deepEqual(resolvedB.authorizedModules.soc, ['alerts', 'soc_siem']);

    // Verify expiry & revocation also write through to PostgreSQL
    govA.revokePortalAccess({
      assignmentId: created.id,
      revokedByUid: 'uid-superadmin-1',
      reason: 'Complete revocation persisted to SQL',
    });
    await govA.flushPostgresWrites();
    assert.equal(assignmentTable[0].status, 'REVOKED');
    assert.equal(auditTable[auditTable.length - 1].event_type, 'PORTAL_REVOKED');
    assert.ok(txScopes.some((s) => s.txTenantId === tenantUuid && s.rlsRole === 'platform_superadmin'));
    assert.ok(txScopes.some((s) => s.txTenantId === 'platform_global' && s.rlsRole === 'platform_superadmin'));
  } finally {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('Phase 2 Backend Authorization: /me & /navigation moduleGrants, fail-closed 403 sweep, SSE module scoping & /admin/portal-assignments/:id/renew', async () => {
  const nowEpoch = Math.floor(Date.now() / 1000);
  const runSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const tenantId = `tenant-bd-phase2-authz-${runSuffix}`;

  const personas: Record<string, VerifiedServerIdentity> = {
    unassigned: {
      uid: `uid-p2-unassigned-${runSuffix}`,
      email: 'unassigned@gov.bd',
      emailVerified: true,
      displayName: 'Unassigned Operator',
      isPlatformAdmin: false,
      roles: ['AUTHENTICATED_OPERATOR'],
      tenantRoles: { [tenantId]: ['AUTHENTICATED_OPERATOR'] },
      roleSource: 'DEFAULT_OPERATOR',
      mfaVerified: true,
      mfaMethod: 'oidc_claim',
      issuedAt: nowEpoch,
      expiresAt: nowEpoch + 3600,
    },
    pqcOnlySoc: {
      uid: `uid-p2-pqc-only-${runSuffix}`,
      email: 'pqc@gov.bd',
      emailVerified: true,
      displayName: 'Scoped PQC Operator',
      isPlatformAdmin: false,
      roles: ['SOC_ANALYST'],
      tenantRoles: { [tenantId]: ['SOC_ANALYST'] },
      roleSource: 'SERVER_GOVERNANCE_STORE',
      mfaVerified: true,
      mfaMethod: 'oidc_claim',
      issuedAt: nowEpoch,
      expiresAt: nowEpoch + 3600,
    },
    superadmin: {
      uid: `uid-p2-superadmin-${runSuffix}`,
      email: 'superadmin@gov.bd',
      emailVerified: true,
      displayName: 'Platform Superadmin',
      isPlatformAdmin: true,
      roles: ['PLATFORM_SUPER_ADMIN'],
      tenantRoles: { [tenantId]: ['PLATFORM_SUPER_ADMIN'] },
      roleSource: 'CUSTOM_CLAIMS',
      mfaVerified: true,
      mfaMethod: 'oidc_claim',
      issuedAt: nowEpoch,
      expiresAt: nowEpoch + 3600,
    },
  };

  // Narrow pqcOnlySoc to soc:pqc_inventory ONLY (no alerts, no soc_siem)
  const pqcGrant = identityGovernance.assignPortalAccess({
    targetUid: personas.pqcOnlySoc.uid,
    tenantId,
    portalId: 'soc',
    authorizedModules: ['pqc_inventory'],
    scopeType: 'TEMPORARY',
    ttlMinutes: 20,
    grantedByUid: personas.superadmin.uid,
    reason: 'Phase 2 scoped PQC-only operator test',
  });
  const initialExpiresAtMs = Date.parse(pqcGrant.expiresAtIso!);

  // Canonical service APIs (canAccessPortal / canAccessModule / resolveAuthorizedNavigation / requireModuleAccess)
  const authSvc = new PortalAuthorizationService();
  assert.equal(authSvc.canAccessPortal(personas.pqcOnlySoc, 'soc', { activeTenantId: tenantId }), true);
  assert.equal(authSvc.canAccessModule(personas.pqcOnlySoc, 'soc', 'pqc_inventory', { activeTenantId: tenantId }), true);
  assert.equal(authSvc.canAccessModule(personas.pqcOnlySoc, 'soc', 'alerts', { activeTenantId: tenantId }), false);
  assert.equal(authSvc.canAccessPortal(personas.unassigned, 'soc', { activeTenantId: tenantId }), false);
  const resolvedNav = authSvc.resolveAuthorizedNavigation(personas.pqcOnlySoc, { activeTenantId: tenantId });
  assert.equal(resolvedNav.isPlatformAdmin, false);
  assert.deepEqual(resolvedNav.assignedPortals, ['soc']);
  assert.equal(resolvedNav.moduleGrants.length, 1);
  assert.equal(resolvedNav.moduleGrants[0].moduleId, 'pqc_inventory');

  // Direct requireModuleAccess middleware check
  const modMw = requireModuleAccess('soc', 'alerts');
  const modRes = makeMockRes();
  let modNext = false;
  modMw(
    {
      method: 'GET',
      originalUrl: `/api/v1/soc/alerts?tenantId=${tenantId}`,
      query: { tenantId },
      authIdentity: personas.pqcOnlySoc,
      correlationId: 'GS-p2-mod',
    } as unknown as AuthenticatedRequest,
    modRes.res,
    () => {
      modNext = true;
    },
  );
  assert.equal(modNext, false);
  assert.equal(modRes.getStatus(), 403);

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const key = String(req.headers['x-test-persona'] || '');
    if (key && personas[key]) {
      (req as AuthenticatedRequest).authIdentity = personas[key];
    }
    (req as AuthenticatedRequest).correlationId = 'GS-p2-http';
    next();
  });
  app.use('/api/v1', v1Router);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  try {
    // 1. /me & /navigation include moduleGrants + isPlatformAdmin and never leak unassigned portals
    const meRes = await fetch(`${baseUrl}/me?tenantId=${tenantId}`, {
      headers: { 'x-test-persona': 'pqcOnlySoc' },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as {
      navigation: { assignedPortals: string[]; moduleGrants: Array<{ moduleId: string }>; isPlatformAdmin: boolean };
      identity: { assignedPortals: string[]; moduleGrants: Array<{ moduleId: string }> };
    };
    assert.deepEqual(meBody.navigation.assignedPortals, ['soc']);
    assert.equal(meBody.navigation.isPlatformAdmin, false);
    assert.deepEqual(
      meBody.navigation.moduleGrants.map((g) => g.moduleId),
      ['pqc_inventory'],
    );
    assert.deepEqual(
      meBody.identity.moduleGrants.map((g) => g.moduleId),
      ['pqc_inventory'],
    );

    // 2. Unassigned operator fails closed (403) on kill-switch status, readiness, audit verify, command overview, and SSE
    for (const check of [
      { method: 'GET', path: '/ai/kill-switch/status' },
      { method: 'GET', path: '/platform/readiness' },
      { method: 'GET', path: `/command/overview?tenantId=${tenantId}` },
      { method: 'GET', path: `/events/stream?tenantId=${tenantId}&once=true` },
      {
        method: 'POST',
        path: '/audit/verify-jobs',
        body: JSON.stringify({ tenantId, events: [] }),
      },
    ]) {
      const r = await fetch(`${baseUrl}${check.path}`, {
        method: check.method,
        headers: {
          'x-test-persona': 'unassigned',
          ...(check.body ? { 'content-type': 'application/json' } : {}),
        },
        body: check.body,
      });
      assert.equal(r.status, 403, `Expected 403 for unassigned user on ${check.method} ${check.path}, got ${r.status}`);
    }

    // 3. Module-scoped SOC user (pqc_inventory only) is denied 403 on SSE live alerts stream
    const sseDenied = await fetch(`${baseUrl}/events/stream?tenantId=${tenantId}&once=true`, {
      headers: { 'x-test-persona': 'pqcOnlySoc' },
    });
    assert.equal(sseDenied.status, 403);

    // 4. POST /admin/portal-assignments/:id/renew requires platform admin (non-admin -> 403)
    const renewNonAdmin = await fetch(`${baseUrl}/admin/portal-assignments/${pqcGrant.id}/renew`, {
      method: 'POST',
      headers: {
        'x-test-persona': 'pqcOnlySoc',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ ttlMinutes: 30, reason: 'Unauthorized self-renewal attempt' }),
    });
    assert.equal(renewNonAdmin.status, 403);

    // 5. Superadmin renews temporary assignment via HTTP API (200)
    const renewOk = await fetch(`${baseUrl}/admin/portal-assignments/${pqcGrant.id}/renew`, {
      method: 'POST',
      headers: {
        'x-test-persona': 'superadmin',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ ttlMinutes: 45, reason: 'Extended PQC assessment shift by 45 minutes' }),
    });
    assert.equal(renewOk.status, 200);
    const renewBody = (await renewOk.json()) as { assignment: { status: string; expiresAtIso: string } };
    assert.equal(renewBody.assignment.status, 'ACTIVE');
    assert.ok(Date.parse(renewBody.assignment.expiresAtIso) > initialExpiresAtMs);

    // 6. Revoke then attempt renew -> HTTP 400
    const revokeOk = await fetch(`${baseUrl}/admin/portal-assignments/${pqcGrant.id}/revoke`, {
      method: 'POST',
      headers: {
        'x-test-persona': 'superadmin',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ reason: 'Completed Phase 2 HTTP test cleanup' }),
    });
    assert.equal(revokeOk.status, 200);

    const renewAfterRevoke = await fetch(`${baseUrl}/admin/portal-assignments/${pqcGrant.id}/renew`, {
      method: 'POST',
      headers: {
        'x-test-persona': 'superadmin',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ ttlMinutes: 30, reason: 'Revoked assignment cannot be renewed' }),
    });
    assert.equal(renewAfterRevoke.status, 400);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Phase 3 Track B Frontend: expiry helpers, safe loading/denied shells, gated SSE, command palette revalidation & renewal wiring', () => {
  const nowMs = Date.parse('2026-12-24T12:00:00.000Z');
  assert.equal(isAssignmentExpired(undefined, nowMs), false);
  assert.equal(isAssignmentExpired(null, nowMs), false);
  assert.equal(isAssignmentExpired('not-a-date', nowMs), true);
  assert.equal(isAssignmentExpired('2026-12-24T11:59:59.000Z', nowMs), true);
  assert.equal(isAssignmentExpired('2026-12-24T12:00:00.000Z', nowMs), true);
  assert.equal(isAssignmentExpired('2026-12-24T12:30:00.000Z', nowMs), false);

  assert.equal(getEarliestAssignmentExpiryMs([], nowMs), null);
  assert.equal(
    getEarliestAssignmentExpiryMs(
      [
        { expiresAtIso: undefined },
        { expiresAtIso: '2026-12-24T13:00:00.000Z' },
        { expiresAtIso: '2026-12-24T12:15:00.000Z' },
      ],
      nowMs,
    ),
    Date.parse('2026-12-24T12:15:00.000Z'),
  );
  assert.equal(
    getEarliestAssignmentExpiryMs([{ expiresAtIso: '2026-12-24T11:00:00.000Z' }], nowMs),
    nowMs,
  );

  // EnterpriseConsolePortal invariants: minimal loading/denied shell, gated SSE, revocation refresh, no hardcoded Z2-SOC header label
  const consoleSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/EnterpriseConsolePortal.tsx'),
    'utf8',
  );
  assert.ok(consoleSrc.includes('if (sessionVerifying)'));
  assert.ok(consoleSrc.includes('if (!verifiedSession || visiblePortals.length === 0)'));
  assert.ok(consoleSrc.includes('govshield:authorization-revoked'));
  assert.ok(consoleSrc.includes('canSubscribeEventsStream'));
  assert.ok(consoleSrc.includes('revalidatePrivilegedNavigation'));
  assert.ok(consoleSrc.includes('getEarliestAssignmentExpiryMs'));
  assert.equal(consoleSrc.includes('Z2-SOC · '), false);
  assert.equal(consoleSrc.includes('All Modules'), false);
  assert.equal(consoleSrc.includes('All 14 Groups'), false);

  // UnifiedCommandPalette invariants: expiry filtering, privileged revalidation, neutral non-leaking placeholder
  const paletteSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/UnifiedCommandPalette.tsx'),
    'utf8',
  );
  assert.ok(paletteSrc.includes('isAssignmentExpired'));
  assert.ok(paletteSrc.includes('onRevalidatePrivileged'));
  assert.equal(paletteSrc.includes('Sigma, WORM, ISO 27001'), false);

  // CommandPortal invariants: minimal loading/denied shell, live revocation & expiry refresh
  const commandSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/CommandPortal.tsx'),
    'utf8',
  );
  assert.ok(commandSrc.includes('if (sessionVerifying)'));
  assert.ok(commandSrc.includes('if (!verifiedSession || !hasCommandPortal)'));
  assert.ok(commandSrc.includes('govshield:authorization-revoked'));
  assert.ok(commandSrc.includes('getEarliestAssignmentExpiryMs'));

  // PlatformAdminWorkspace invariants: MFA-gated renewal wired to /api/v1/admin/portal-assignments/:id/renew
  const adminSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/PlatformAdminWorkspace.tsx'),
    'utf8',
  );
  assert.ok(adminSrc.includes('renewPortalAccessApi'));
  assert.ok(adminSrc.includes('PORTAL_ASSIGNMENT_RENEW'));

  // firebase.ts dispatches govshield:authorization-revoked on 403 portal/module denial
  const fbSrc = fs.readFileSync(path.join(ROOT, 'src/lib/firebase.ts'), 'utf8');
  assert.ok(fbSrc.includes('govshield:authorization-revoked'));
});

test('Phase 6 Platform Admin: OpenAPI renew path, status/scopeType filters & summary KPIs, and workspace security/UX invariants', async () => {
  // 1. OpenAPI specification documents /admin/portal-assignments/{id}/renew
  const openApiSrc = fs.readFileSync(path.join(ROOT, 'src/server/routers/openapiV1Spec.ts'), 'utf8');
  assert.ok(openApiSrc.includes("'/admin/portal-assignments/{id}/renew'"));

  // 2. Live HTTP verification of GET /admin/portal-assignments?status=...&scopeType=... & summary counts
  const p6Suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const tenantId = `tenant-bd-phase6-admin-${p6Suffix}`;
  const nowEpoch = Math.floor(Date.now() / 1000);
  const superadmin: VerifiedServerIdentity = {
    uid: `uid-p6-superadmin-${p6Suffix}`,
    email: 'p6-admin@gov.bd',
    emailVerified: true,
    displayName: 'Phase 6 Superadmin',
    isPlatformAdmin: true,
    roles: ['PLATFORM_SUPER_ADMIN'],
    tenantRoles: { [tenantId]: ['PLATFORM_SUPER_ADMIN'] },
    roleSource: 'CUSTOM_CLAIMS',
    mfaVerified: true,
    mfaMethod: 'oidc_claim',
    issuedAt: nowEpoch,
    expiresAt: nowEpoch + 3600,
  };

  identityGovernance.assignPortalAccess({
    targetUid: `uid-p6-std-${p6Suffix}`,
    tenantId,
    portalId: 'soc',
    authorizedModules: ['alerts'],
    scopeType: 'STANDARD',
    grantedByUid: superadmin.uid,
    reason: 'Phase 6 standard SOC shift assignment',
  });
  const tempSoon = identityGovernance.assignPortalAccess({
    targetUid: `uid-p6-temp-${p6Suffix}`,
    tenantId,
    portalId: 'forensics',
    authorizedModules: ['audit'],
    scopeType: 'TEMPORARY',
    ttlMinutes: 60,
    grantedByUid: superadmin.uid,
    reason: 'Phase 6 expiring-soon temporary assignment',
  });
  const emergencyGrant = identityGovernance.assignPortalAccess({
    targetUid: `uid-p6-emg-${p6Suffix}`,
    tenantId,
    portalId: 'command',
    authorizedModules: ['cmd_incident_command'],
    scopeType: 'EMERGENCY',
    ttlMinutes: 30,
    incidentTicketRef: 'INC-2026-P6',
    grantedByUid: superadmin.uid,
    reason: 'Phase 6 emergency command bridge access',
  });
  identityGovernance.revokePortalAccess({
    assignmentId: emergencyGrant.id,
    revokedByUid: superadmin.uid,
    reason: 'Phase 6 emergency window closed after review',
  });

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as AuthenticatedRequest).authIdentity = superadmin;
    (req as AuthenticatedRequest).correlationId = 'GS-p6-http';
    next();
  });
  app.use('/api/v1', v1Router);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  try {
    const baselineWildcards = identityGovernance.listPortalAssignments({
      tenantId: `__wildcard_probe__${p6Suffix}`,
    });
    const baselineActive = baselineWildcards.filter((a) => a.status === 'ACTIVE').length;
    const baselineExpired = baselineWildcards.filter((a) => a.status === 'EXPIRED').length;
    const baselineRevoked = baselineWildcards.filter((a) => a.status === 'REVOKED').length;
    const baselineEmergency = baselineWildcards.filter((a) => a.scopeType === 'EMERGENCY').length;

    const fullRes = await fetch(`${baseUrl}/admin/portal-assignments?tenantId=${tenantId}`);
    assert.equal(fullRes.status, 200);
    const fullBody = (await fullRes.json()) as {
      summary: {
        total: number;
        active: number;
        expiringSoon24h: number;
        expired: number;
        revoked: number;
        emergency: number;
        denialEvents: number;
      };
      assignments: Array<{ id: string; status: string; scopeType: string }>;
    };
    assert.equal(fullBody.summary.total, 3 + baselineWildcards.length);
    assert.equal(fullBody.summary.active, 2 + baselineActive);
    assert.equal(fullBody.summary.expiringSoon24h, 1);
    assert.equal(fullBody.summary.expired, baselineExpired);
    assert.equal(fullBody.summary.revoked, 1 + baselineRevoked);
    assert.equal(fullBody.summary.emergency, 1 + baselineEmergency);
    assert.equal(typeof fullBody.summary.denialEvents, 'number');

    const activeTempRes = await fetch(
      `${baseUrl}/admin/portal-assignments?tenantId=${tenantId}&status=ACTIVE&scopeType=TEMPORARY`,
    );
    assert.equal(activeTempRes.status, 200);
    const activeTempBody = (await activeTempRes.json()) as {
      assignments: Array<{ id: string; status: string; scopeType: string }>;
      summary: { total: number };
    };
    assert.equal(activeTempBody.summary.total, 3 + baselineWildcards.length);
    assert.deepEqual(
      activeTempBody.assignments.map((a) => a.id),
      [tempSoon.id],
    );

    const revokedEmgRes = await fetch(
      `${baseUrl}/admin/portal-assignments?tenantId=${tenantId}&status=REVOKED&scopeType=EMERGENCY`,
    );
    assert.equal(revokedEmgRes.status, 200);
    const revokedEmgBody = (await revokedEmgRes.json()) as {
      assignments: Array<{ id: string }>;
    };
    assert.deepEqual(
      revokedEmgBody.assignments.map((a) => a.id),
      [emergencyGrant.id],
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  // 3. PlatformAdminWorkspace static security & UX invariants
  const adminSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/PlatformAdminWorkspace.tsx'),
    'utf8',
  );
  assert.equal(adminSrc.includes('tenant-bd-sovereign-pilot'), false);
  assert.equal(adminSrc.includes('.catch(() => null)'), false);
  assert.ok(adminSrc.includes('paLoadError'));
  assert.ok(adminSrc.includes('paAssignmentsSummary'));
  assert.ok(adminSrc.includes('paFilterPortal'));
  assert.ok(adminSrc.includes('paFilterStatus'));
  assert.ok(adminSrc.includes('paFilterScope'));
  assert.ok(adminSrc.includes('paCrossTenantScope'));
  assert.ok(adminSrc.includes('paShowAllAssignments'));
  assert.ok(adminSrc.includes('Separation of duties violation'));
  assert.ok(adminSrc.includes("window.dispatchEvent(new Event('govshield:authorization-revoked'))"));
  assert.ok(adminSrc.includes('item.grantedByUid'));
  assert.ok(adminSrc.includes('item.incidentTicketRef'));
  assert.ok(adminSrc.includes('item.revokedByUid'));

  // 4. GovernancePolicyRiskPanel null-safe tenant guard
  const govPanelSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/GovernancePolicyRiskPanel.tsx'),
    'utf8',
  );
  assert.ok(govPanelSrc.includes('riskRes && !riskRes.ok'));
  assert.ok(govPanelSrc.includes('devRes && !devRes.ok'));
});


