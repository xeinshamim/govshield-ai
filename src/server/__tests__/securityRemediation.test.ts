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
  DistributedCounterBackend,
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

    // Tamper the backup file on disk -> drill MUST FAIL (never fabricate success)
    const objectFile = path.join(tmpDir, 'backup-vault', 'tenant-bd-alpha', `${backup.id}.snapshot.json`);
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

