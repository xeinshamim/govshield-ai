import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  IdentityGovernanceService,
} from '../identityGovernanceService.ts';
import {
  createBackupRequestSchema,
  OperationsVaultService,
} from '../operationsService.ts';
import {
  type DistributedCounterBackend,
  InMemoryRateBackend,
  RateLimiterService,
} from '../rateLimiter.ts';
import {
  getRestrictedRunbooksForRoles,
  listMasterDocsCatalog,
  loadAllowlistedDocument,
} from '../docsService.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('F-01: removes hardcoded email privilege and resolves roles via governance store + revocation + break-glass TTL', () => {
  const tmpDir = makeTempDir('gs-idgov-');
  const prevInitial = process.env.GOVSHIELD_INITIAL_ADMIN_UIDS;
  const prevMfaSecret = process.env.GOVSHIELD_MFA_STEPUP_SECRET;
  delete process.env.GOVSHIELD_INITIAL_ADMIN_UIDS;
  process.env.GOVSHIELD_MFA_STEPUP_SECRET = 'test-stepup-secret-at-least-32-chars';

  try {
    const svc = new IdentityGovernanceService(tmpDir);

    // 1. Former bootstrap email receives ZERO admin privilege without explicit server binding/claim
    const unprivileged = svc.resolveIdentity({
      uid: 'uid-regular-user',
      tokenClaims: { email: 'xein@nullsto.edu.pl', email_verified: true },
    });
    assert.equal(unprivileged.isPlatformAdmin, false);
    assert.deepEqual(unprivileged.roles, ['AUTHENTICATED_OPERATOR']);

    // 2. Grant role in server governance store -> immediately effective
    const binding = svc.grantRole({
      targetUid: 'uid-soc-admin',
      tenantId: 'tenant-bd-alpha',
      roles: ['ORG_ADMIN', 'SOC_MANAGER'],
      grantedByUid: 'uid-bootstrap-root',
      reason: 'Authorized Sector SOC admin onboarding',
    });
    const granted = svc.resolveIdentity({ uid: 'uid-soc-admin', tokenClaims: {} });
    assert.equal(svc.isTenantAuthorized(granted, 'tenant-bd-alpha', ['ORG_ADMIN']), true);
    assert.equal(svc.isTenantAuthorized(granted, 'tenant-bd-beta', ['ORG_ADMIN']), false);

    // 3. Revocation immediately drops authority on next resolution
    svc.revokeRole({
      bindingId: binding.id,
      revokedByUid: 'uid-bootstrap-root',
      reason: 'Role rotated after shift handover',
    });
    const afterRevoke = svc.resolveIdentity({ uid: 'uid-soc-admin', tokenClaims: {} });
    assert.equal(svc.isTenantAuthorized(afterRevoke, 'tenant-bd-alpha'), false);

    // 4. Break-glass cannot be self-issued, enforces TTL expiry, and blocks self-review
    assert.throws(() => {
      svc.issueBreakGlassGrant({
        targetUid: 'uid-issuer',
        tenantId: '*',
        roles: ['PLATFORM_SUPER_ADMIN'],
        reason: 'Attempted self-escalation',
        incidentTicketRef: 'INC-999',
        issuedByUid: 'uid-issuer',
        ttlMinutes: 30,
      });
    }, /Separation-of-duties/);

    const bg = svc.issueBreakGlassGrant({
      targetUid: 'uid-responder',
      tenantId: 'tenant-bd-alpha',
      roles: ['ORG_ADMIN'],
      reason: 'P1 outage break-glass restoration',
      incidentTicketRef: 'INC-2026-001',
      issuedByUid: 'uid-commander',
      ttlMinutes: 15,
    });
    const duringBg = svc.resolveIdentity({
      uid: 'uid-responder',
      tokenClaims: {},
      nowMs: Date.now() + 60_000,
    });
    assert.equal(duringBg.activeBreakGlassId, bg.id);
    assert.equal(svc.isTenantAuthorized(duringBg, 'tenant-bd-alpha', ['ORG_ADMIN']), true);

    // Advance clock past 15-minute TTL -> automatically expired
    const afterExpiry = svc.resolveIdentity({
      uid: 'uid-responder',
      tokenClaims: {},
      nowMs: Date.now() + 20 * 60_000,
    });
    assert.equal(afterExpiry.activeBreakGlassId, undefined);
    assert.equal(svc.isTenantAuthorized(afterExpiry, 'tenant-bd-alpha'), false);

    // Self-review blocked; independent review succeeds
    assert.throws(() => {
      svc.reviewBreakGlassGrant({
        grantId: bg.id,
        reviewedByUid: 'uid-responder',
        reviewNotes: 'Self-approving my own emergency access',
      });
    }, /Separation-of-duties/);

    const reviewed = svc.reviewBreakGlassGrant({
      grantId: bg.id,
      reviewedByUid: 'uid-auditor-2',
      reviewNotes: 'Confirmed justified emergency scope and timely termination.',
    });
    assert.equal(reviewed.reviewedByUid, 'uid-auditor-2');

    // 5. MFA step-up assertion verification
    const assertion = svc.createStepUpAssertion('uid-soc-admin', 300);
    const withMfa = svc.resolveIdentity({
      uid: 'uid-soc-admin',
      tokenClaims: {},
      mfaAssertionHeader: assertion,
    });
    assert.equal(withMfa.mfaVerified, true);
    assert.equal(svc.verifyStepUpAssertion('uid-other-user', assertion), false);
  } finally {
    if (prevInitial !== undefined) process.env.GOVSHIELD_INITIAL_ADMIN_UIDS = prevInitial;
    else delete process.env.GOVSHIELD_INITIAL_ADMIN_UIDS;
    if (prevMfaSecret !== undefined) process.env.GOVSHIELD_MFA_STEPUP_SECRET = prevMfaSecret;
    else delete process.env.GOVSHIELD_MFA_STEPUP_SECRET;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('F-02 & F-03 & F-10: backup lifecycle prevents client-forged VERIFIED, verifies real SHA-256 disk bytes, and detects tampering on restore drill', () => {
  const tmpDir = makeTempDir('gs-vault-');
  try {
    // Reject client-asserted status or checksum
    const forgedPayload = createBackupRequestSchema.safeParse({
      tenantId: 'tenant-bd-alpha',
      type: 'FULL_SOVEREIGN_SNAPSHOT',
      storageTier: 'SOVEREIGN_TIER4_CLOUD',
      status: 'VERIFIED',
    });
    assert.equal(forgedPayload.success, false);

    const vault = new OperationsVaultService(tmpDir);
    const backup = vault.createAndVerifyBackup({
      tenantId: 'tenant-bd-alpha',
      type: 'WORM_AUDIT_ARCHIVE',
      storageTier: 'ONPREM_AIRGAP_VAULT',
      actorUid: 'uid-admin-1',
    });

    assert.equal(backup.status, 'CHECKSUM_VERIFIED');
    assert.equal(backup.provenance, 'REAL');
    assert.match(backup.sha256Checksum, /^[0-9a-f]{64}$/);
    assert.ok(backup.verificationEvidenceRef?.startsWith('evd-sha256-'));
    assert.ok(backup.byteCount > 100);

    // Isolated restore drill verifies archive and transitions to RESTORE_TESTED
    const drillOk = vault.runIsolatedRestoreDrill({
      backupId: backup.id,
      tenantId: 'tenant-bd-alpha',
      actorUid: 'uid-admin-1',
    });
    assert.equal(drillOk.passed, true);
    assert.equal(drillOk.drillMode, 'ISOLATED_ARCHIVE_RESTORE');
    assert.ok(drillOk.invariantChecks.every((c) => c.passed));

    // Tamper the encrypted backup file on disk -> drill MUST FAIL (never fabricate success)
    const objectFileName = path.basename(backup.objectLocation);
    const objectFile = path.join(tmpDir, 'backup-vault', 'tenant-bd-alpha', objectFileName);
    fs.writeFileSync(objectFile, '{"tampered":true}', 'utf8');

    const drillTampered = vault.runIsolatedRestoreDrill({
      backupId: backup.id,
      tenantId: 'tenant-bd-alpha',
      actorUid: 'uid-admin-1',
    });
    assert.equal(drillTampered.passed, false);
    const shaCheck = drillTampered.invariantChecks.find((c) => c.check === 'sha256_and_byte_integrity');
    assert.equal(shaCheck?.passed, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('F-04: shared distributed rate limiter coordinates counts across replicas and enforces fail-closed mode on outage', async () => {
  // Two separate RateLimiterService instances sharing one simulated Redis backend
  const sharedBackend = new InMemoryRateBackend();
  const sharedRedisProxy: DistributedCounterBackend = {
    kind: 'redis',
    incrementWindow: (k, w) => sharedBackend.incrementWindow(k, w),
    ping: () => sharedBackend.ping(),
  };

  const replicaA = new RateLimiterService(sharedRedisProxy, true);
  const replicaB = new RateLimiterService(sharedRedisProxy, true);
  const policy = { routeClass: 'ai-analysis', windowMs: 60_000, maxRequests: 3, failMode: 'fail-closed' as const };
  const actor = { tenantId: 'tenant-a', uid: 'uid-1' };

  assert.equal((await replicaA.consume(policy, actor)).allowed, true);
  assert.equal((await replicaB.consume(policy, actor)).allowed, true);
  assert.equal((await replicaA.consume(policy, actor)).allowed, true);
  // 4th call on Replica B must be blocked because counters are shared
  const blocked = await replicaB.consume(policy, actor);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.backend, 'REDIS_DISTRIBUTED');

  // Outage backend -> fail-closed denies request instead of bypassing limits
  const failingBackend: DistributedCounterBackend = {
    kind: 'redis',
    incrementWindow: async () => {
      throw new Error('ECONNREFUSED redis:6379');
    },
    ping: async () => false,
  };
  const strictLimiter = new RateLimiterService(failingBackend, true);
  const outageRes = await strictLimiter.consume(policy, actor);
  assert.equal(outageRes.allowed, false);
  assert.equal(outageRes.backend, 'FAIL_CLOSED_DENIED');
  assert.equal((await strictLimiter.getHealthStatus()).healthy, false);
});

test('F-05: tactical bulletins are tenant-scoped and deduplicate acknowledgments per operator', () => {
  const tmpDir = makeTempDir('gs-comms-');
  try {
    const vault = new OperationsVaultService(tmpDir);
    const bul = vault.createBulletin({
      tenantId: 'tenant-bd-alpha',
      priority: 'P1_CRITICAL',
      title: 'BGP Route Leak Advisory',
      message: 'Validate upstream ASN filters immediately.',
      authorUid: 'uid-cmd-1',
      authorDisplayName: 'Duty Commander',
    });
    assert.equal(bul.provenance, 'REAL');
    assert.equal(bul.acknowledgedCount, 1);

    // Same actor acking twice stays idempotent; second actor increments to 2
    const ackSame = vault.acknowledgeBulletin({
      bulletinId: bul.id,
      tenantId: 'tenant-bd-alpha',
      actorUid: 'uid-cmd-1',
    });
    assert.equal(ackSame.acknowledgedCount, 1);

    const ackSecond = vault.acknowledgeBulletin({
      bulletinId: bul.id,
      tenantId: 'tenant-bd-alpha',
      actorUid: 'uid-soc-2',
    });
    assert.equal(ackSecond.acknowledgedCount, 2);

    // Tenant isolation check
    assert.equal(vault.listBulletins('tenant-bd-beta').length, 0);
    assert.throws(() => {
      vault.acknowledgeBulletin({
        bulletinId: bul.id,
        tenantId: 'tenant-bd-beta',
        actorUid: 'uid-soc-2',
      });
    }, /not found/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('DP-01 & DP-06: docs catalog enforces strict allowlist and role-gated restricted runbooks', () => {
  const catalog = listMasterDocsCatalog();
  assert.ok(catalog.length >= 20);

  const readmeDoc = loadAllowlistedDocument('readme');
  assert.ok(readmeDoc);
  assert.ok(readmeDoc.content.includes('Top-Level Application Matrix'));
  assert.ok(readmeDoc.lineCount > 20);

  // Path traversal or arbitrary doc IDs must return null
  assert.equal(loadAllowlistedDocument('../.env'), null);
  assert.equal(loadAllowlistedDocument('../../etc/passwd'), null);
  assert.equal(loadAllowlistedDocument('non-existent-doc'), null);

  // Role-gated runbooks require explicit roles
  assert.equal(getRestrictedRunbooksForRoles([]).length, 0);
  const analystRunbooks = getRestrictedRunbooksForRoles(['SOC_ANALYST']);
  assert.ok(analystRunbooks.length >= 3);
});

test('HIGH-01: Express mutation routes enforce role-level RBAC and MFA step-up against AUDITOR/VIEWER and non-approvers', async () => {
  const { v1Router } = await import('../v1Router.ts');

  type RouteLayer = {
    route?: {
      path: string;
      methods: Record<string, boolean>;
      stack: Array<{ name: string; handle: (...args: unknown[]) => unknown }>;
    };
  };

  const stack = (v1Router as unknown as { stack: RouteLayer[] }).stack;
  const findPostLayer = (routePath: string) =>
    stack.find((l) => l.route?.path === routePath && l.route.methods.post)?.route;

  const invokeMiddleware = (
    fn: (...args: unknown[]) => unknown,
    identity: Record<string, unknown>,
    headers: Record<string, string> = {},
  ): { nextCalled: boolean; status: number | null; body: unknown } => {
    let nextCalled = false;
    let status: number | null = null;
    let body: unknown = null;
    const req = {
      originalUrl: '/api/v1/test',
      correlationId: 'GS-test-rbac-001',
      headers,
      authIdentity: identity,
    };
    const res = {
      status(code: number) {
        status = code;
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
    fn(req, res, () => {
      nextCalled = true;
    });
    return { nextCalled, status, body };
  };

  const analystRoutes = [
    '/cases/create',
    '/cases/transition',
    '/asm/scan-surface',
    '/ai/governance/audit-inference',
  ];
  const approverMfaRoutes = ['/operations/bulletins', '/cases/seal'];

  const auditorIdentity = {
    uid: 'uid-auditor-readonly',
    email: 'auditor@gov.bd',
    emailVerified: true,
    displayName: 'Auditor',
    isPlatformAdmin: false,
    roles: ['AUDITOR'],
    tenantRoles: { 'tenant-bd-alpha': ['AUDITOR'] },
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: true,
    mfaMethod: 'webauthn',
    issuedAt: 1,
    expiresAt: 9999999999,
  };

  const analystIdentity = {
    ...auditorIdentity,
    uid: 'uid-soc-analyst',
    roles: ['SOC_ANALYST'],
    tenantRoles: { 'tenant-bd-alpha': ['SOC_ANALYST'] },
  };

  const unMfaManagerIdentity = {
    ...auditorIdentity,
    uid: 'uid-soc-manager-nomfa',
    roles: ['SOC_MANAGER'],
    tenantRoles: { 'tenant-bd-alpha': ['SOC_MANAGER'] },
    mfaVerified: false,
  };

  // 1. All 4 SOC analyst mutation routes MUST have requireVerifiedAuth + requireAnyRole and reject AUDITOR with 403
  for (const routePath of analystRoutes) {
    const route = findPostLayer(routePath);
    assert.ok(route, `Expected POST ${routePath} to exist on v1Router`);
    assert.equal(route.stack[0].name, 'requireVerifiedAuth', `${routePath} must verify auth first`);
    assert.ok(route.stack.length >= 3, `${routePath} must include requireAnyRole middleware before handler`);

    const roleGate = route.stack[1].handle;
    const auditorRes = invokeMiddleware(roleGate, auditorIdentity);
    assert.equal(auditorRes.nextCalled, false, `AUDITOR must be blocked on ${routePath}`);
    assert.equal(auditorRes.status, 403, `AUDITOR must receive 403 on ${routePath}`);

    const analystRes = invokeMiddleware(roleGate, analystIdentity);
    assert.equal(analystRes.nextCalled, true, `SOC_ANALYST should pass role gate on ${routePath}`);
  }

  // 2. High-impact routes (/operations/bulletins, /cases/seal) MUST require SOC_APPROVER_ROLES + requirePrivilegedMfa
  for (const routePath of approverMfaRoutes) {
    const route = findPostLayer(routePath);
    assert.ok(route, `Expected POST ${routePath} to exist on v1Router`);
    assert.equal(route.stack[0].name, 'requireVerifiedAuth');
    assert.ok(route.stack.length >= 4, `${routePath} must include requireAnyRole + requirePrivilegedMfa`);

    const roleGate = route.stack[1].handle;
    const mfaGate = route.stack[2].handle;
    assert.equal(route.stack[2].name, 'requirePrivilegedMfa');

    // Both AUDITOR and SOC_ANALYST must be denied 403
    assert.equal(invokeMiddleware(roleGate, auditorIdentity).status, 403);
    assert.equal(invokeMiddleware(roleGate, analystIdentity).status, 403);

    // SOC_MANAGER passes role gate, but fails MFA gate when strict MFA header/mode active
    assert.equal(invokeMiddleware(roleGate, unMfaManagerIdentity).nextCalled, true);
    const mfaRes = invokeMiddleware(mfaGate, unMfaManagerIdentity, { 'x-govshield-enforce-mfa': 'true' });
    assert.equal(mfaRes.nextCalled, false);
    assert.equal(mfaRes.status, 403);
  }
});

test('HIGH-03: additive Migration 013 restores WITH CHECK on all 7 Migration 010 RLS policies and safe UUID GUC helper', () => {
  const migPath = path.resolve(process.cwd(), 'database/migrations/013_fix_migration_010_rls_and_guc.sql');
  assert.ok(fs.existsSync(migPath), 'Migration 013 file must exist');
  const sql = fs.readFileSync(migPath, 'utf8');

  const expectedPolicies = [
    'tenant_isolation_soc_connectors',
    'tenant_isolation_soc_incidents',
    'tenant_isolation_soc_triage',
    'tenant_isolation_detection_runs',
    'tenant_isolation_forensic_timelines',
    'tenant_isolation_forensic_dossiers',
    'tenant_isolation_gov_attestations',
  ];

  for (const policyName of expectedPolicies) {
    assert.ok(sql.includes(`CREATE POLICY ${policyName}`), `Missing policy recreation for ${policyName}`);
  }

  const nonCommentSql = sql
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n');
  const withCheckMatches = nonCommentSql.match(/WITH CHECK\s*\(/g) ?? [];
  assert.equal(withCheckMatches.length, 7, 'All 7 Migration 010 policies must define explicit WITH CHECK clauses');
  assert.ok(sql.includes('soc.set_request_tenant_context_v2'), 'Must define v2 atomic UUID+tenant_key GUC helper');
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION govshield_active_tenant_uuid()'), 'Must harden govshield_active_tenant_uuid()');
  assert.equal(
    sql.includes("NULLIF(current_setting('app.current_tenant_id', true), '')::uuid"),
    false,
    'Must not use unsafe raw ::uuid cast in RLS policies',
  );
});

test('PHASE 3/10: Express Idempotency-Key caches replays, blocks 409 conflicts, and SSE stream enforces tenant isolation', async () => {
  const { expressIdempotencyMiddleware, handleEventsStream } = await import('../v1Router.ts');

  const runIdemRequest = (opts: {
    uid: string;
    tenantId: string;
    key: string;
    body: Record<string, unknown>;
    responseBody?: Record<string, unknown>;
  }) => {
    const headersOut: Record<string, string> = {};
    let statusCode = 200;
    let jsonPayload: unknown = null;
    let nextCalled = false;

    const req = {
      method: 'POST',
      path: '/siem/alerts/triage',
      originalUrl: '/api/v1/siem/alerts/triage',
      correlationId: 'GS-idem-test',
      headers: { 'idempotency-key': opts.key },
      query: {},
      body: { tenantId: opts.tenantId, ...opts.body },
      authIdentity: { uid: opts.uid },
    } as unknown as Parameters<typeof expressIdempotencyMiddleware>[0];

    const resObj = {
      statusCode: 200,
      setHeader(name: string, val: string) {
        headersOut[name.toLowerCase()] = val;
      },
      status(code: number) {
        statusCode = code;
        resObj.statusCode = code;
        return resObj;
      },
      type() {
        return resObj;
      },
      json(payload: unknown) {
        jsonPayload = payload;
        return resObj;
      },
    };
    const res = resObj as unknown as Parameters<typeof expressIdempotencyMiddleware>[1];

    expressIdempotencyMiddleware(req, res, () => {
      nextCalled = true;
      res.status(201).json(opts.responseBody ?? { ok: true, nonce: Math.random() });
    });

    return { nextCalled, statusCode, jsonPayload, headersOut };
  };

  const first = runIdemRequest({
    uid: 'uid-analyst-1',
    tenantId: 'tenant-bd-alpha',
    key: 'phase10-idem-key-1',
    body: { alertId: 'al-1', status: 'TRIAGED' },
    responseBody: { ok: true, seq: 1 },
  });
  assert.equal(first.nextCalled, true);
  assert.equal(first.statusCode, 201);
  assert.deepEqual(first.jsonPayload, { ok: true, seq: 1 });

  // Exact replay skips handler execution and sets X-Idempotency-Replay: true
  const replay = runIdemRequest({
    uid: 'uid-analyst-1',
    tenantId: 'tenant-bd-alpha',
    key: 'phase10-idem-key-1',
    body: { alertId: 'al-1', status: 'TRIAGED' },
    responseBody: { ok: true, seq: 999 },
  });
  assert.equal(replay.nextCalled, false);
  assert.equal(replay.statusCode, 201);
  assert.equal(replay.headersOut['x-idempotency-replay'], 'true');
  assert.deepEqual(replay.jsonPayload, { ok: true, seq: 1 });

  // Altered payload with same key returns HTTP 409 Conflict
  const conflict = runIdemRequest({
    uid: 'uid-analyst-1',
    tenantId: 'tenant-bd-alpha',
    key: 'phase10-idem-key-1',
    body: { alertId: 'al-1', status: 'RESOLVED' },
  });
  assert.equal(conflict.nextCalled, false);
  assert.equal(conflict.statusCode, 409);

  // Different tenant is cleanly isolated from tenant-bd-alpha's cached key
  const otherTenant = runIdemRequest({
    uid: 'uid-analyst-1',
    tenantId: 'tenant-bd-beta',
    key: 'phase10-idem-key-1',
    body: { alertId: 'al-1', status: 'TRIAGED' },
    responseBody: { ok: true, seq: 2 },
  });
  assert.equal(otherTenant.nextCalled, true);
  assert.deepEqual(otherTenant.jsonPayload, { ok: true, seq: 2 });

  // SSE stream enforces tenant boundary (403) and emits snapshot for authorized tenant
  const makeSseRes = () => {
    const hdrs: Record<string, string> = {};
    const chunks: string[] = [];
    let statusCode = 200;
    let ended = false;
    let jsonBody: unknown = null;
    const resObj = {
      setHeader(name: string, val: string) {
        hdrs[name.toLowerCase()] = val;
      },
      flushHeaders() {},
      write(chunk: string) {
        chunks.push(chunk);
        return true;
      },
      end() {
        ended = true;
      },
      status(code: number) {
        statusCode = code;
        return this;
      },
      type() {
        return this;
      },
      json(body: unknown) {
        jsonBody = body;
        return this;
      },
    };
    return { resObj, hdrs, chunks, getStatus: () => statusCode, getEnded: () => ended, getJson: () => jsonBody };
  };

  const scopedIdentity = {
    uid: 'uid-analyst-sse',
    email: 'analyst@gov.bd',
    emailVerified: true,
    displayName: 'SSE Analyst',
    isPlatformAdmin: false,
    roles: ['SOC_ANALYST'],
    tenantRoles: { 'tenant-bd-alpha': ['SOC_ANALYST'] },
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: true,
    issuedAt: 1,
    expiresAt: 9999999999,
  };

  const denied = makeSseRes();
  handleEventsStream(
    {
      originalUrl: '/api/v1/events/stream?tenantId=tenant-bd-beta',
      correlationId: 'GS-sse-deny',
      query: { tenantId: 'tenant-bd-beta', once: 'true' },
      authIdentity: scopedIdentity,
      on() {},
    } as unknown as Parameters<typeof handleEventsStream>[0],
    denied.resObj as unknown as Parameters<typeof handleEventsStream>[1],
  );
  assert.equal(denied.getStatus(), 403);

  const allowed = makeSseRes();
  handleEventsStream(
    {
      originalUrl: '/api/v1/events/stream?tenantId=tenant-bd-alpha&once=true',
      correlationId: 'GS-sse-ok',
      query: { tenantId: 'tenant-bd-alpha', once: 'true' },
      authIdentity: scopedIdentity,
      on() {},
    } as unknown as Parameters<typeof handleEventsStream>[0],
    allowed.resObj as unknown as Parameters<typeof handleEventsStream>[1],
  );
  assert.equal(allowed.hdrs['content-type'], 'text/event-stream; charset=utf-8');
  assert.equal(allowed.getEnded(), true);
  assert.ok(allowed.chunks.join('').includes('event: snapshot'));
});

test('PHASE 5/10: authMiddleware discriminates token-expired vs token-revoked with RFC 6750 WWW-Authenticate and client auto-refresh exists', () => {
  const authMwSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/server/authMiddleware.ts'), 'utf8');
  assert.ok(authMwSrc.includes("errCode === 'auth/id-token-expired'"));
  assert.ok(authMwSrc.includes("typeSlug: 'token-expired'"));
  assert.ok(authMwSrc.includes('error_description="token_expired"'));
  assert.ok(authMwSrc.includes("errCode === 'auth/id-token-revoked'"));
  assert.ok(authMwSrc.includes("typeSlug: 'token-revoked'"));

  const fbSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/firebase.ts'), 'utf8');
  assert.ok(fbSrc.includes('getIdToken(forceRefresh)'));
  assert.ok(fbSrc.includes('performRequest(true)'));
  assert.ok(fbSrc.includes("wwwAuth.includes('token_revoked')"));
});

test('F-AUD-001: zero-IAM checkRevoked defaults safely, maps IAM errors to 503, and enforces local session revocation ledger', async () => {
  const { shouldCheckFirebaseRevocation, classifyAuthVerifyError } = await import('../authMiddleware.ts');

  // 1. Default zero-IAM environment MUST NOT invoke Identity Toolkit Admin REST API (prevents false 401 auth/internal-error)
  assert.equal(shouldCheckFirebaseRevocation({}), false);
  assert.equal(shouldCheckFirebaseRevocation({ GOVSHIELD_CHECK_TOKEN_REVOKED: 'false' }), false);
  assert.equal(shouldCheckFirebaseRevocation({ GOVSHIELD_CHECK_TOKEN_REVOKED: 'true' }), true);
  assert.equal(
    shouldCheckFirebaseRevocation({ GOOGLE_APPLICATION_CREDENTIALS: '/run/secrets/sa.json' }),
    true,
  );
  assert.equal(
    shouldCheckFirebaseRevocation({
      GOOGLE_APPLICATION_CREDENTIALS: '/run/secrets/sa.json',
      GOVSHIELD_CHECK_TOKEN_REVOKED: 'false',
    }),
    false,
  );

  // 2. Upstream Firebase Admin IAM errors MUST classify as 503 (never masked as 401 signature failure)
  const iamErr = classifyAuthVerifyError({ code: 'auth/internal-error', message: 'IAM disabled' });
  assert.equal(iamErr.status, 503);
  assert.equal(iamErr.typeSlug, 'identity-revocation-service-unavailable');
  assert.equal(iamErr.isUpstreamIamError, true);

  const expiredErr = classifyAuthVerifyError({ code: 'auth/id-token-expired' });
  assert.equal(expiredErr.status, 401);
  assert.equal(expiredErr.typeSlug, 'token-expired');

  const revokedErr = classifyAuthVerifyError({ code: 'auth/id-token-revoked' });
  assert.equal(revokedErr.status, 401);
  assert.equal(revokedErr.typeSlug, 'token-revoked');

  const badSigErr = classifyAuthVerifyError({ code: 'auth/argument-error' });
  assert.equal(badSigErr.status, 401);
  assert.equal(badSigErr.typeSlug, 'token-verification-failed');

  // 3. Server-authoritative local session revocation ledger blocks prior tokens & records WORM audit event
  const tmpDir = makeTempDir('gs-sess-revoke-');
  try {
    const svc = new IdentityGovernanceService(tmpDir);
    assert.equal(svc.isSessionRevoked('uid-operator-7', 1700000000), false);

    const rec = svc.revokeUserSessions({
      targetUid: 'uid-operator-7',
      revokedByUid: 'uid-admin-1',
      reason: 'Compromised laptop reported by SOC',
      revokedAfterEpochSec: 1700000500,
    });
    assert.equal(rec.uid, 'uid-operator-7');
    assert.equal(svc.isSessionRevoked('uid-operator-7', 1700000499), true);
    assert.equal(svc.isSessionRevoked('uid-operator-7', 1700000500), true);
    assert.equal(svc.isSessionRevoked('uid-operator-7', 1700000501), false);

    const snapshot = svc.getGovernanceSnapshot();
    assert.ok(snapshot.recentAuditEvents.some((e) => e.eventType === 'SESSION_REVOKED'));
    assert.equal(snapshot.sessionRevocations.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('F-AUD-002 / F-AUD-003 / F-AUD-004: root Dockerfile runtime assets, contact fail-closed guard, and Harbor/CD digest enforcement', () => {
  const dockerfile = fs.readFileSync(path.resolve(process.cwd(), 'Dockerfile'), 'utf8');
  assert.ok(dockerfile.includes('firebase-applet-config.json'));
  assert.ok(dockerfile.includes('/app/docs'));
  assert.ok(!dockerfile.includes('/app/walkthrough.md'), 'walkthrough.md must not be shipped into production runtime image');
  assert.ok(dockerfile.includes('rm -rf /app/src/server/__tests__'), 'server test suite must be stripped from production runtime image');

  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes('contact_smtp_unconfigured_fail_closed'));
  assert.ok(serverSrc.includes("GOVSHIELD_ALLOW_CONTACT_DEV_FALLBACK !== 'true'"));

  const harborScript = fs.readFileSync(
    path.resolve(process.cwd(), 'infrastructure/harbor/harbor-build-sign-push.sh'),
    'utf8',
  );
  assert.ok(harborScript.includes('--password-stdin'));
  assert.ok(harborScript.includes('docker buildx build'));
  assert.ok(harborScript.includes('trivy image'));
  assert.ok(harborScript.includes('syft'));
  assert.ok(harborScript.includes('cosign sign'));
  assert.ok(harborScript.includes('DRY_RUN'));

  const cdWorkflow = fs.readFileSync(
    path.resolve(process.cwd(), '.github/workflows/cd-release-rollback.yml'),
    'utf8',
  );
  assert.ok(cdWorkflow.includes('--require-digests'));
  assert.ok(cdWorkflow.includes('requires immutable sha256 digest'));
});

test('Role Request Four-Eyes Workflow: enforces submit, duplicate prevention, non-self/non-target approval, activation, rejection, and audit chain', () => {
  const tmpDir = makeTempDir('gs-role-req-');
  try {
    const svc = new IdentityGovernanceService(tmpDir);

    // 1. Submit request by operator for self
    const req1 = svc.submitRoleRequest({
      targetUid: 'uid-analyst-1',
      tenantId: 'tenant-bd-sovereign-pilot',
      roles: ['SOC_ANALYST', 'FORENSIC_INVESTIGATOR'],
      justification: 'Assigned to Bangladesh National SOC shift alpha',
      requestedByUid: 'uid-analyst-1',
      requestedByDisplayLabel: 'Shift Alpha Operator',
    });
    assert.equal(req1.status, 'PENDING_APPROVAL');

    // Before approval, caller remains AUTHENTICATED_OPERATOR
    const preApproval = svc.resolveIdentity({ uid: 'uid-analyst-1', tokenClaims: {} });
    assert.equal(svc.isTenantAuthorized(preApproval, 'tenant-bd-sovereign-pilot'), false);

    // 2. Duplicate identical pending request is rejected
    assert.throws(() => {
      svc.submitRoleRequest({
        targetUid: 'uid-analyst-1',
        tenantId: 'tenant-bd-sovereign-pilot',
        roles: ['FORENSIC_INVESTIGATOR', 'SOC_ANALYST'],
        justification: 'Duplicate attempt while first is still pending',
        requestedByUid: 'uid-manager-1',
      });
    }, /already exists/);

    // 3. Separation of duties: requester/target cannot approve own request
    assert.throws(() => {
      svc.decideRoleRequest({
        requestId: req1.id,
        decidedByUid: 'uid-analyst-1',
        decision: 'APPROVE',
        reviewNotes: 'Attempting self approval',
      });
    }, /Separation-of-duties/);

    // Non-self target still blocked if requester != target and requester tries to approve
    const req2 = svc.submitRoleRequest({
      targetUid: 'uid-responder-2',
      tenantId: 'tenant-bd-sovereign-pilot',
      roles: ['DETECTION_ENGINEER'],
      justification: 'Onboard detection rule engineer per change ticket CHG-22',
      requestedByUid: 'uid-manager-1',
    });

    assert.throws(() => {
      svc.decideRoleRequest({
        requestId: req2.id,
        decidedByUid: 'uid-manager-1',
        decision: 'APPROVE',
        reviewNotes: 'Requester attempting self-approval for teammate request',
      });
    }, /Separation-of-duties/);

    assert.throws(() => {
      svc.decideRoleRequest({
        requestId: req2.id,
        decidedByUid: 'uid-responder-2',
        decision: 'APPROVE',
        reviewNotes: 'Target beneficiary attempting self-approval',
      });
    }, /Separation-of-duties/);

    // 4. Independent 2nd Platform Admin approves req1 -> activates role binding immediately
    const approved = svc.decideRoleRequest({
      requestId: req1.id,
      decidedByUid: 'uid-platform-admin-2',
      decision: 'APPROVE',
      reviewNotes: 'Verified SOC shift roster and background clearance',
    });
    assert.equal(approved.request.status, 'APPROVED');
    assert.ok(approved.binding?.id);
    assert.equal(approved.request.resultingBindingId, approved.binding?.id);

    const postApproval = svc.resolveIdentity({ uid: 'uid-analyst-1', tokenClaims: {} });
    assert.equal(svc.isTenantAuthorized(postApproval, 'tenant-bd-sovereign-pilot', ['SOC_ANALYST']), true);
    assert.equal(
      svc.isTenantAuthorized(postApproval, 'tenant-bd-sovereign-pilot', ['FORENSIC_INVESTIGATOR']),
      true,
    );

    // 5. Re-deciding an already-approved request fails
    assert.throws(() => {
      svc.decideRoleRequest({
        requestId: req1.id,
        decidedByUid: 'uid-platform-admin-3',
        decision: 'REJECT',
        reviewNotes: 'Attempting replay decision',
      });
    }, /already been decided/);

    // 6. Independent rejection keeps target least-privileged
    const rejected = svc.decideRoleRequest({
      requestId: req2.id,
      decidedByUid: 'uid-platform-admin-2',
      decision: 'REJECT',
      reviewNotes: 'Missing signed CISO ticket reference',
    });
    assert.equal(rejected.request.status, 'REJECTED');
    assert.equal(rejected.binding, undefined);
    const responderAfterReject = svc.resolveIdentity({ uid: 'uid-responder-2', tokenClaims: {} });
    assert.equal(svc.isTenantAuthorized(responderAfterReject, 'tenant-bd-sovereign-pilot'), false);

    // 7. Scoped listing hides unrelated requests from regular users and shows all to admins
    const analystVisible = svc.listRoleRequests({ callerUid: 'uid-analyst-1', isPlatformAdmin: false });
    assert.equal(analystVisible.length, 1);
    assert.equal(analystVisible[0]?.id, req1.id);

    const adminVisible = svc.listRoleRequests({ callerUid: 'uid-platform-admin-2', isPlatformAdmin: true });
    assert.equal(adminVisible.length, 2);

    // 8. Audit trail contains tamper-chained events for submit/approve/reject
    const snapshot = svc.getGovernanceSnapshot();
    const types = new Set(snapshot.recentAuditEvents.map((e) => e.eventType));
    assert.ok(types.has('ROLE_REQUEST_SUBMITTED'));
    assert.ok(types.has('ROLE_REQUEST_APPROVED'));
    assert.ok(types.has('ROLE_REQUEST_REJECTED'));
    assert.ok(types.has('ROLE_GRANTED'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});





