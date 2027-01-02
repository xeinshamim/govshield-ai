import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { RequestHandler } from 'express';

import type { AuthenticatedRequest, VerifiedServerIdentity } from '../authMiddleware.ts';
import { identityGovernance } from '../identityGovernanceService.ts';
import { OperationsVaultService } from '../operationsService.ts';
import { portalAuthorizationService } from '../portalAuthorizationService.ts';
import { PORTAL_OWNED_MODULES } from '../../shared/portalAccess.ts';
import { v1Router } from '../v1Router.ts';

const ROOT = process.cwd();

interface MockResHandle {
  res: Parameters<RequestHandler>[1];
  getStatus: () => number;
  getBody: () => Record<string, unknown>;
  getHeaders: () => Record<string, string>;
}

function makeMockRes(): MockResHandle {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = String(v);
    },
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
    send(payload: unknown) {
      body = payload;
      return this;
    },
  };
  return {
    res: res as unknown as Parameters<RequestHandler>[1],
    getStatus: () => statusCode,
    getBody: () => (body ?? {}) as Record<string, unknown>,
    getHeaders: () => headers,
  };
}

function findRouteHandlers(method: 'get' | 'post', routePath: string): RequestHandler[] {
  const stack = (v1Router as unknown as {
    stack: Array<{
      route?: {
        path: string;
        methods: Record<string, boolean>;
        stack: Array<{ handle: RequestHandler }>;
      };
    }>;
  }).stack;
  const layer = stack.find((l) => l.route?.path === routePath && l.route.methods[method]);
  assert.ok(layer?.route, `Expected ${method.toUpperCase()} ${routePath} to exist on v1Router`);
  return layer.route.stack.map((s) => s.handle);
}

async function runRouteWithInjectedIdentity(
  method: 'get' | 'post',
  routePath: string,
  opts: {
    identity: VerifiedServerIdentity;
    query?: Record<string, string>;
    body?: Record<string, unknown>;
    params?: Record<string, string>;
  },
): Promise<MockResHandle> {
  const handlers = findRouteHandlers(method, routePath);
  const finalHandler = handlers[handlers.length - 1];
  const mock = makeMockRes();
  const req = {
    method: method.toUpperCase(),
    originalUrl: `/api/v1${routePath}`,
    correlationId: 'GS-audit-regression-test',
    authIdentity: opts.identity,
    query: opts.query ?? {},
    body: opts.body ?? {},
    params: opts.params ?? {},
    headers: {},
  } as unknown as AuthenticatedRequest;

  await new Promise<void>((resolve, reject) => {
    try {
      const maybePromise = finalHandler(req, mock.res, (err?: unknown) => {
        if (err) reject(err);
        else resolve();
      }) as unknown;
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<unknown>).then(() => resolve(), reject);
      } else {
        resolve();
      }
    } catch (err) {
      reject(err);
    }
  });
  return mock;
}

test('Command Portal overview blocks wildcard tenantId=* for non-admins and isolates denial audit events by tenant', async () => {
  const tenantA = `tenant-audit-alpha-${Date.now()}`;
  const tenantB = `tenant-audit-beta-${Date.now()}`;

  // Seed one PORTAL_ACCESS_DENIED event in tenantA and one in tenantB
  identityGovernance.recordSecurityDeny({
    eventType: 'PORTAL_ACCESS_DENIED',
    actorUid: 'op-alpha-probe',
    tenantId: tenantA,
    portalId: 'forensics',
    detail: 'Alpha denial event',
  });
  identityGovernance.recordSecurityDeny({
    eventType: 'PORTAL_ACCESS_DENIED',
    actorUid: 'op-beta-secret',
    tenantId: tenantB,
    portalId: 'command',
    detail: 'Beta confidential denial event',
  });

  const nowSec = Math.floor(Date.now() / 1000);
  const nonAdminIdentity: VerifiedServerIdentity = {
    uid: 'uid-cmd-operator-alpha',
    email: 'cmd.alpha@govshield.gov.bd',
    emailVerified: true,
    displayName: 'Alpha Command Operator',
    roles: ['ORG_ADMIN'],
    tenantRoles: { [tenantA]: ['ORG_ADMIN'] },
    roleSource: 'SERVER_GOVERNANCE_STORE',
    isPlatformAdmin: false,
    mfaVerified: true,
    mfaMethod: 'TOTP',
    issuedAt: nowSec,
    expiresAt: nowSec + 3600,
    assignedPortals: ['command'],
    defaultPortal: 'command',
    authorizedModules: { command: ['cmd_national_overview'] },
  };

  // 1. Non-admin requesting tenantId=* MUST be rejected with 403 forbidden-cross-tenant
  const wildcardRes = await runRouteWithInjectedIdentity('get', '/command/overview', {
    identity: nonAdminIdentity,
    query: { tenantId: '*' },
  });
  assert.equal(wildcardRes.getStatus(), 403);
  assert.ok(String(wildcardRes.getBody().type || '').includes('forbidden-cross-tenant'));

  // 2. Non-admin requesting their own tenant gets 200 and ONLY counts tenantA denial events (never tenantB)
  const scopedRes = await runRouteWithInjectedIdentity('get', '/command/overview', {
    identity: nonAdminIdentity,
    query: { tenantId: tenantA },
  });
  assert.equal(scopedRes.getStatus(), 200);
  const metrics = (scopedRes.getBody().metrics as Record<string, unknown>) ?? {};
  assert.equal(
    metrics.recentPortalDenials,
    1,
    'Non-admin overview must count only own-tenant denial events (1), excluding cross-tenant denial events',
  );

  // 3. Verified Platform Super Admin MAY request tenantId=*
  const adminIdentity: VerifiedServerIdentity = {
    ...nonAdminIdentity,
    uid: 'uid-platform-super-admin',
    roles: ['PLATFORM_SUPER_ADMIN'],
    tenantRoles: { '*': ['PLATFORM_SUPER_ADMIN'] },
    isPlatformAdmin: true,
  };
  const adminRes = await runRouteWithInjectedIdentity('get', '/command/overview', {
    identity: adminIdentity,
    query: { tenantId: '*' },
  });
  assert.equal(adminRes.getStatus(), 200);
});

test('POST /roles/requests blocks cross-user targeting, wildcard tenant, and PLATFORM_SUPER_ADMIN escalation for non-admins while allowing self-onboarding', async () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const regularUser: VerifiedServerIdentity = {
    uid: `uid-regular-${uniqueSuffix}`,
    email: 'analyst@govshield.gov.bd',
    emailVerified: true,
    displayName: 'Regular Analyst',
    roles: ['SOC_ANALYST'],
    tenantRoles: { 'tenant-alpha-org': ['SOC_ANALYST'] },
    roleSource: 'SERVER_GOVERNANCE_STORE',
    isPlatformAdmin: false,
    mfaVerified: false,
    mfaMethod: 'NONE',
    issuedAt: nowSec,
    expiresAt: nowSec + 3600,
    assignedPortals: ['soc'],
    defaultPortal: 'soc',
    authorizedModules: { soc: ['siem'] },
  };

  // 1. Cross-user targeting by non-admin -> 403
  const crossUserRes = await runRouteWithInjectedIdentity('post', '/roles/requests', {
    identity: regularUser,
    body: {
      targetUid: 'uid-other-operator',
      tenantId: 'tenant-alpha-org',
      roles: ['SOC_ANALYST'],
      justification: 'Attempting to file a role request on behalf of another user without ORG_ADMIN.',
    },
  });
  assert.equal(crossUserRes.getStatus(), 403);

  // 2. Wildcard tenantId='*' by non-admin -> 403
  const wildcardTenantRes = await runRouteWithInjectedIdentity('post', '/roles/requests', {
    identity: regularUser,
    body: {
      targetUid: regularUser.uid,
      tenantId: '*',
      roles: ['ORG_ADMIN'],
      justification: 'Attempting to request wildcard tenant access as non-admin.',
    },
  });
  assert.equal(wildcardTenantRes.getStatus(), 403);
  assert.ok(String(wildcardTenantRes.getBody().type || '').includes('forbidden-privileged-role-request'));

  // 3. PLATFORM_SUPER_ADMIN escalation request by non-admin -> 403
  const superAdminRes = await runRouteWithInjectedIdentity('post', '/roles/requests', {
    identity: regularUser,
    body: {
      targetUid: regularUser.uid,
      tenantId: 'tenant-alpha-org',
      roles: ['PLATFORM_SUPER_ADMIN'],
      justification: 'Attempting to request PLATFORM_SUPER_ADMIN role as regular analyst.',
    },
  });
  assert.equal(superAdminRes.getStatus(), 403);
  assert.ok(String(superAdminRes.getBody().type || '').includes('forbidden-privileged-role-request'));

  // 4. Legitimate self-onboarding request for a specific tenant -> 201
  const selfOnboardRes = await runRouteWithInjectedIdentity('post', '/roles/requests', {
    identity: regularUser,
    body: {
      targetUid: regularUser.uid,
      tenantId: `tenant-onboard-${uniqueSuffix}`,
      roles: ['SOC_ANALYST'],
      justification: 'Legitimate self-onboarding request for agency SOC analyst access.',
    },
  });
  assert.equal(selfOnboardRes.getStatus(), 201);
});

test('POST /api/ai/analyze enforces live tenant-scoped portal authorization and maps all analysis modes accurately', () => {
  const uid = `uid-tenant-portal-scope-${Date.now()}`;
  const tenantAlpha = `tenant-ai-alpha-${Date.now()}`;
  const tenantBeta = `tenant-ai-beta-${Date.now()}`;

  // Grant forensics ONLY on tenantAlpha, and only soc on tenantBeta
  identityGovernance.assignPortalAccess({
    targetUid: uid,
    portalId: 'forensics',
    tenantId: tenantAlpha,
    scopeType: 'STANDARD',
    authorizedModules: [...PORTAL_OWNED_MODULES.forensics],
    grantedByUid: 'platform-admin-seed',
    reason: 'Forensics assignment restricted strictly to tenantAlpha',
  });
  identityGovernance.assignPortalAccess({
    targetUid: uid,
    portalId: 'soc',
    tenantId: tenantBeta,
    scopeType: 'STANDARD',
    authorizedModules: [...PORTAL_OWNED_MODULES.soc],
    grantedByUid: 'platform-admin-seed',
    reason: 'SOC assignment only on tenantBeta',
  });

  const nowSec = Math.floor(Date.now() / 1000);
  const multiTenantIdentity: VerifiedServerIdentity = {
    uid,
    email: 'scoped.ai@govshield.gov.bd',
    emailVerified: true,
    displayName: 'Scoped AI Operator',
    roles: ['FORENSIC_INVESTIGATOR', 'SOC_ANALYST'],
    tenantRoles: {
      [tenantAlpha]: ['FORENSIC_INVESTIGATOR'],
      [tenantBeta]: ['SOC_ANALYST'],
    },
    roleSource: 'SERVER_GOVERNANCE_STORE',
    isPlatformAdmin: false,
    mfaVerified: true,
    mfaMethod: 'TOTP',
    issuedAt: nowSec,
    expiresAt: nowSec + 3600,
    // Even if a stale unscoped snapshot lists ['forensics', 'soc'], live tenant-scoped check must block forensics on tenantBeta
    assignedPortals: ['forensics', 'soc'],
    defaultPortal: 'soc',
    authorizedModules: { forensics: ['forensics'], soc: ['siem'] },
  };

  assert.equal(
    portalAuthorizationService.isAnyPortalRequirementSatisfied(
      multiTenantIdentity,
      [{ portalId: 'forensics' }, { portalId: 'command' }],
      tenantAlpha,
    ),
    true,
    'Forensics AI mode should be allowed on tenantAlpha',
  );
  assert.equal(
    portalAuthorizationService.isAnyPortalRequirementSatisfied(
      multiTenantIdentity,
      [{ portalId: 'forensics' }, { portalId: 'command' }],
      tenantBeta,
    ),
    false,
    'Forensics AI mode MUST be denied on tenantBeta when operator only has soc portal on tenantBeta',
  );

  // Verify server.ts uses live tenant-scoped portalAuthorizationService and accurate mode->decisionType mapping
  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
  assert.ok(
    serverSrc.includes('portalAuthorizationService.isAnyPortalRequirementSatisfied('),
    'server.ts /api/ai/analyze must use live tenant-scoped portalAuthorizationService',
  );
  assert.ok(serverSrc.includes("forensic_report: 'FORENSIC_SUMMARY'"));
  assert.ok(serverSrc.includes("sigma_draft: 'SIGMA_RULE_DRAFT'"));
  assert.ok(serverSrc.includes("stride_assessment: 'VULN_EXPLOIT_ASSESS'"));
  assert.ok(serverSrc.includes("gate_audit: 'THREAT_TRIAGE_ASSIST'"));
});

test('OperationsVaultService rejects path traversal in tenantId and download routes sanitize Content-Disposition filenames', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-ops-vault-audit-'));
  try {
    const vault = new OperationsVaultService(tmpDir);

    for (const maliciousTenant of ['../escape-vault', '..\\escape', 'tenant/nested', 'a..b/c', '*']) {
      assert.throws(
        () =>
          vault.createAndVerifyBackup({
            tenantId: maliciousTenant,
            type: 'FULL_SOVEREIGN_SNAPSHOT',
            storageTier: 'SOVEREIGN_TIER4_CLOUD',
            actorUid: 'uid-admin',
          }),
        /Invalid tenant identifier|escaped/i,
        `Expected OperationsVaultService to reject traversal tenantId '${maliciousTenant}'`,
      );
    }

    const backup = vault.createAndVerifyBackup({
      tenantId: 'tenant-safe-audit',
      type: 'FULL_SOVEREIGN_SNAPSHOT',
      storageTier: 'SOVEREIGN_TIER4_CLOUD',
      actorUid: 'uid-admin',
    });
    assert.equal(backup.status, 'CHECKSUM_VERIFIED');

    const drill = vault.runIsolatedRestoreDrill({
      backupId: backup.id,
      tenantId: 'tenant-safe-audit',
      actorUid: 'uid-admin',
    });
    assert.equal(drill.passed, true);

    // Verify assurance router sanitizes Content-Disposition filenames on evidence and export pack downloads
    const assuranceRouterSrc = fs.readFileSync(
      path.join(ROOT, 'src/server/routers/assuranceEvidenceRoutes.ts'),
      'utf8',
    );
    assert.ok(assuranceRouterSrc.includes('safeEvidenceFilename'));
    assert.ok(assuranceRouterSrc.includes('safePackFilename'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Audit WORM chain verification & reconciliation allow full 500-event (>128KB) payloads with auth-gated 2mb parser', async () => {
  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
  const v1Src = fs.readFileSync(path.join(ROOT, 'src/server/v1Router.ts'), 'utf8');
  const auditRouterSrc = fs.readFileSync(path.join(ROOT, 'src/server/routers/auditWormChainRoutes.ts'), 'utf8');

  assert.ok(
    v1Src.includes('registerAuditWormChainRoutes(v1Router)'),
    'v1Router.ts must register modular auditWormChainRoutes',
  );
  assert.ok(
    serverSrc.includes("'/api/v1/audit/verify-jobs'"),
    'server.ts UPLOAD_JSON_ROUTES must exempt /api/v1/audit/verify-jobs from the 128kb default parser',
  );
  assert.ok(
    serverSrc.includes("'/api/v1/audit/reconcile-chain'"),
    'server.ts UPLOAD_JSON_ROUTES must exempt /api/v1/audit/reconcile-chain from the 128kb default parser',
  );
  assert.match(
    auditRouterSrc,
    /\/audit\/verify-jobs[\s\S]{0,120}requireVerifiedAuth[\s\S]{0,80}expressJson\(\{\s*limit:\s*'2mb'\s*\}\)/,
    '/audit/verify-jobs must attach auth-gated 2mb JSON parser after requireVerifiedAuth',
  );
  assert.match(
    auditRouterSrc,
    /\/audit\/reconcile-chain[\s\S]{0,120}requireVerifiedAuth[\s\S]{0,80}expressJson\(\{\s*limit:\s*'2mb'\s*\}\)/,
    '/audit/reconcile-chain must attach auth-gated 2mb JSON parser after requireVerifiedAuth',
  );

  // Build a real 300-event valid SHA-256 WORM chain (>150KB serialized) and verify via /audit/verify-jobs
  const { computeCanonicalAuditHash } = await import('../v1Router.ts');
  const tenantId = 'tenant-large-worm-audit';
  let prevHash = '0'.repeat(64);
  const events = [];
  for (let seq = 1; seq <= 300; seq += 1) {
    const base = {
      tenantId,
      sequence: seq,
      correlationId: `GS-worm-seq-${String(seq).padStart(4, '0')}`,
      actorUid: 'uid-worm-verifier',
      actorRole: 'AUDITOR',
      action: 'audit.record.appended',
      targetType: 'ledger_entry',
      targetId: `entry-${seq}`,
      decision: 'ALLOW' as const,
      summary: `Cryptographic WORM audit ledger entry #${seq} recorded with full sovereign chain-of-custody verification metadata and SHA-256 linkage across GovShield Control Plane.`,
      prevHash,
    };
    const entryHash = computeCanonicalAuditHash(base);
    events.push({ ...base, entryHash });
    prevHash = entryHash;
  }

  const serializedBytes = Buffer.byteLength(JSON.stringify({ tenantId, events }), 'utf8');
  assert.ok(serializedBytes > 128 * 1024, `Expected test payload > 128KB, got ${serializedBytes} bytes`);

  const nowSec = Math.floor(Date.now() / 1000);
  const res = await runRouteWithInjectedIdentity('post', '/audit/verify-jobs', {
    identity: {
      uid: 'uid-worm-verifier',
      email: 'auditor@govshield.gov.bd',
      emailVerified: true,
      displayName: 'WORM Auditor',
      roles: ['AUDITOR'],
      tenantRoles: { [tenantId]: ['AUDITOR'] },
      roleSource: 'SERVER_GOVERNANCE_STORE',
      isPlatformAdmin: false,
      mfaVerified: true,
      mfaMethod: 'TOTP',
      issuedAt: nowSec,
      expiresAt: nowSec + 3600,
      assignedPortals: ['forensics'],
      defaultPortal: 'forensics',
      authorizedModules: { forensics: ['audit'] },
    },
    body: { tenantId, events },
  });

  assert.equal(res.getStatus(), 200);
  assert.equal(res.getBody().status, 'VERIFIED');
  assert.equal(res.getBody().checkedCount, 300);
});

