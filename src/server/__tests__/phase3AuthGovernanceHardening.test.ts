import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { attachCorrelationId, createRequireVerifiedAuth } from '../authMiddleware.ts';
import { criticalActionAuthService } from '../criticalActionAuthService.ts';
import { deviceRegistryService } from '../deviceRegistryService.ts';
import {
  type DistributedSessionRevocationBackend,
  identityGovernance,
  IdentityGovernanceService,
  IdentityServiceUnavailableError,
} from '../identityGovernanceService.ts';
import { v1Router } from '../v1Router.ts';

class SharedStepUpReplayStore implements DistributedSessionRevocationBackend {
  public readonly kind = 'shared-memory' as const;
  private readonly revocations = new Map<string, number>();
  private readonly claimed = new Set<string>();
  public failConsume = false;

  async setRevokedAfter(uid: string, epochSec: number): Promise<void> {
    this.revocations.set(uid, epochSec);
  }
  async getRevokedAfter(uid: string): Promise<number | null> {
    return this.revocations.get(uid) ?? null;
  }
  async consumeOnce(key: string): Promise<boolean> {
    if (this.failConsume) {
      throw new Error('redis cluster unreachable');
    }
    if (this.claimed.has(key)) return false;
    this.claimed.add(key);
    return true;
  }
}

async function withExpressServer(
  setup: (app: express.Express) => void,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(attachCorrelationId);
  setup(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Phase 3: Distributed single-use step-up MFA blocks cross-replica replay and fails closed on store outage', async () => {
  const prevSecret = process.env.GOVSHIELD_MFA_STEPUP_SECRET;
  process.env.GOVSHIELD_MFA_STEPUP_SECRET = 'phase3-stepup-secret-at-least-32-bytes-long!!';
  const dirA = makeTempDir('gs-p3-a-');
  const dirB = makeTempDir('gs-p3-b-');

  try {
    const sharedStore = new SharedStepUpReplayStore();
    const replicaA = new IdentityGovernanceService(dirA, {
      distributedRevocation: sharedStore,
      requireDistributedRevocation: true,
    });
    const replicaB = new IdentityGovernanceService(dirB, {
      distributedRevocation: sharedStore,
      requireDistributedRevocation: true,
    });

    const assertion = replicaA.createStepUpAssertion('uid-exec-1', 300, 'GLOBAL_AI_SHUTDOWN');

    // Non-consuming validation (middleware path) must NOT burn the jti
    assert.equal(
      await replicaA.verifyStepUpAssertionAsync('uid-exec-1', assertion, Date.now(), {
        consumeSingleUse: false,
      }),
      true,
    );

    // First consuming validation on Replica A succeeds
    assert.equal(
      await replicaA.verifyStepUpAssertionAsync('uid-exec-1', assertion, Date.now(), {
        requiredAction: 'GLOBAL_AI_SHUTDOWN',
        consumeSingleUse: true,
      }),
      true,
    );

    // Cross-replica replay on Replica B MUST be blocked
    assert.equal(
      await replicaB.verifyStepUpAssertionAsync('uid-exec-1', assertion, Date.now(), {
        requiredAction: 'GLOBAL_AI_SHUTDOWN',
        consumeSingleUse: true,
      }),
      false,
    );

    // Store outage in strict mode MUST fail closed with IdentityServiceUnavailableError
    const freshAssertion = replicaA.createStepUpAssertion('uid-exec-1', 300, 'GLOBAL_AI_SHUTDOWN');
    sharedStore.failConsume = true;
    await assert.rejects(
      () =>
        replicaB.verifyStepUpAssertionAsync('uid-exec-1', freshAssertion, Date.now(), {
          requiredAction: 'GLOBAL_AI_SHUTDOWN',
          consumeSingleUse: true,
        }),
      (err: unknown) => err instanceof IdentityServiceUnavailableError,
    );

    // Missing consumeOnce backend in strict mode MUST also fail closed
    const noConsumeBackend: DistributedSessionRevocationBackend = {
      kind: 'shared-memory',
      async setRevokedAfter() {},
      async getRevokedAfter() {
        return null;
      },
    };
    const strictNoConsume = new IdentityGovernanceService(makeTempDir('gs-p3-nc-'), {
      distributedRevocation: noConsumeBackend,
      requireDistributedRevocation: true,
    });
    const another = strictNoConsume.createStepUpAssertion('uid-exec-2', 300, 'PRIVILEGED');
    await assert.rejects(
      () => strictNoConsume.verifyStepUpAssertionAsync('uid-exec-2', another),
      (err: unknown) => err instanceof IdentityServiceUnavailableError,
    );
  } finally {
    if (prevSecret === undefined) delete process.env.GOVSHIELD_MFA_STEPUP_SECRET;
    else process.env.GOVSHIELD_MFA_STEPUP_SECRET = prevSecret;
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('Phase 3: Multi-grant break-glass merges roles across concurrent active grants', () => {
  const dir = makeTempDir('gs-p3-bg-');
  try {
    const svc = new IdentityGovernanceService(dir);
    svc.issueBreakGlassGrant({
      targetUid: 'uid-responder-1',
      tenantId: 'tenant-alpha',
      roles: ['SOC_ANALYST'],
      reason: 'Emergency triage for tenant-alpha incident',
      incidentTicketRef: 'INC-P3-101',
      issuedByUid: 'admin-1',
      ttlMinutes: 30,
    });
    svc.issueBreakGlassGrant({
      targetUid: 'uid-responder-1',
      tenantId: 'tenant-beta',
      roles: ['SOC_MANAGER'],
      reason: 'Concurrent escalation for tenant-beta incident',
      incidentTicketRef: 'INC-P3-102',
      issuedByUid: 'admin-1',
      ttlMinutes: 30,
    });

    const resolved = svc.resolveIdentity({
      uid: 'uid-responder-1',
      tokenClaims: {},
    });

    assert.ok(resolved.roles.includes('SOC_ANALYST'));
    assert.ok(resolved.roles.includes('SOC_MANAGER'));
    assert.deepEqual(resolved.tenantRoles['tenant-alpha'], ['SOC_ANALYST']);
    assert.deepEqual(resolved.tenantRoles['tenant-beta'], ['SOC_MANAGER']);
    assert.ok(resolved.activeBreakGlassId);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 3: requireVerifiedAuth strictly enforces iss and aud when enabled (production mode)', async () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const projectId = 'govshield-prod-test';
  const fakeToken = 'x'.repeat(48);

  let decodedClaims: Record<string, unknown> = {};
  const strictAuth = createRequireVerifiedAuth({
    expectedProjectId: projectId,
    requireIssuerAndAudience: true,
    verifier: {
      verifyIdToken: async () => ({
        uid: 'uid-iss-aud-check',
        email: 'auditor@govshield.gov.bd',
        email_verified: true,
        iat: nowSec - 10,
        exp: nowSec + 3600,
        ...decodedClaims,
      }),
    },
    governance: new IdentityGovernanceService(makeTempDir('gs-p3-iss-')),
  });

  await withExpressServer(
    (app) => {
      app.get('/protected', strictAuth, (_req, res) => {
        res.status(200).json({ ok: true });
      });
    },
    async (baseUrl) => {
      // Missing iss and aud -> 401
      decodedClaims = {};
      const rMissing = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(rMissing.status, 401);

      // Mismatched iss -> 401
      decodedClaims = {
        iss: 'https://securetoken.google.com/wrong-project',
        aud: projectId,
      };
      const rWrongIss = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(rWrongIss.status, 401);

      // Mismatched aud -> 401
      decodedClaims = {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: 'wrong-project',
      };
      const rWrongAud = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(rWrongAud.status, 401);

      // Exact iss & aud -> 200
      decodedClaims = {
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
      };
      const rOk = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(rOk.status, 200);
    },
  );
});

test('Phase 3: Critical-actions, devices, and middleware step-up non-consumption enforce strict tenant isolation', async () => {
  const prevSecret = process.env.GOVSHIELD_MFA_STEPUP_SECRET;
  process.env.GOVSHIELD_MFA_STEPUP_SECRET = 'phase3-router-stepup-secret-at-least-32-bytes!';
  const nowSec = Math.floor(Date.now() / 1000);
  const fakeToken = 'z'.repeat(48);

  const uniqueSuffix = Date.now().toString(36);
  const tenantA = `tenant-p3-a-${uniqueSuffix}`;
  const tenantB = `tenant-p3-b-${uniqueSuffix}`;
  const uidUnpriv = `uid-p3-unpriv-${uniqueSuffix}`;
  const uidMgrA = `uid-p3-mgr-a-${uniqueSuffix}`;
  const uidReqB = `uid-p3-req-b-${uniqueSuffix}`;
  const uidAppB = `uid-p3-app-b-${uniqueSuffix}`;

  // Seed role bindings in shared identityGovernance singleton used by v1Router
  identityGovernance.grantRole({
    targetUid: uidMgrA,
    tenantId: tenantA,
    roles: ['SOC_MANAGER'],
    grantedByUid: 'uid-bootstrap-p3',
    reason: 'Phase 3 test SOC manager for tenant A',
    mfaRequired: true,
  });
  identityGovernance.grantRole({
    targetUid: uidReqB,
    tenantId: tenantB,
    roles: ['SOC_MANAGER'],
    grantedByUid: 'uid-bootstrap-p3',
    reason: 'Phase 3 test requester for tenant B',
    mfaRequired: true,
  });
  identityGovernance.grantRole({
    targetUid: uidAppB,
    tenantId: tenantB,
    roles: ['SOC_MANAGER'],
    grantedByUid: 'uid-bootstrap-p3',
    reason: 'Phase 3 test approver for tenant B',
    mfaRequired: true,
  });

  // Seed a proposal directly for tenantA and one for global '*'
  const propA = criticalActionAuthService.createProposal({
    actionType: 'DETECTION_RULE_PUBLISH',
    tenantId: tenantA,
    targetResource: `rule:${tenantA}`,
    scope: 'TENANT',
    configVersion: 1,
    payload: { ruleId: 'r-a' },
    justification: 'Phase 3 test tenant A proposal for isolation check',
    requesterUid: uidMgrA,
    stepUpVerified: true,
  });
  const propGlobal = criticalActionAuthService.createProposal({
    actionType: 'GLOBAL_AI_SHUTDOWN',
    tenantId: '*',
    targetResource: 'ai:global',
    scope: 'GLOBAL',
    configVersion: 1,
    payload: { disabled: true },
    justification: 'Phase 3 test global proposal must remain hidden from tenants',
    requesterUid: 'uid-platform-admin-p3',
    stepUpVerified: true,
  });

  let activeUid = uidUnpriv;
  const mockAuth = createRequireVerifiedAuth({
    verifier: {
      verifyIdToken: async () => ({
        uid: activeUid,
        email: `${activeUid}@govshield.gov.bd`,
        email_verified: true,
        iat: nowSec - 10,
        exp: nowSec + 3600,
        auth_time: nowSec - 600, // Stale auth_time so step-up relies strictly on the HMAC assertion!
        firebase: { sign_in_second_factor: 'totp' },
      }),
    },
    governance: identityGovernance,
  });

  try {
    await withExpressServer(
      (app) => {
        app.use('/api/v1', mockAuth, v1Router);
      },
      async (baseUrl) => {
        const headers = (extra?: Record<string, string>) => ({
          Authorization: `Bearer ${fakeToken}`,
          'Content-Type': 'application/json',
          ...extra,
        });

        // 1. Unprivileged operator cannot read critical actions (403)
        activeUid = uidUnpriv;
        const rUnpriv = await fetch(`${baseUrl}/api/v1/critical-actions`, { headers: headers() });
        assert.equal(rUnpriv.status, 403);

        // 2. Non-admin cannot list devices across all tenants with tenantId=*
        const rDevicesStar = await fetch(`${baseUrl}/api/v1/devices?tenantId=*`, { headers: headers() });
        assert.equal(rDevicesStar.status, 403);

        // 3. Tenant A manager cannot query Tenant B or '*' critical actions
        activeUid = uidMgrA;
        const rCrossRead = await fetch(`${baseUrl}/api/v1/critical-actions?tenantId=${tenantB}`, {
          headers: headers(),
        });
        assert.equal(rCrossRead.status, 403);

        const rStarRead = await fetch(`${baseUrl}/api/v1/critical-actions?tenantId=*`, {
          headers: headers(),
        });
        assert.equal(rStarRead.status, 403);

        // 4. Tenant A manager default list only contains Tenant A proposals (never '*' or Tenant B)
        const rListA = await fetch(`${baseUrl}/api/v1/critical-actions`, { headers: headers() });
        assert.equal(rListA.status, 200);
        const bodyA = (await rListA.json()) as {
          proposals: Array<{ id: string; tenantId: string }>;
          recentAudit: Array<{ approvalId: string }>;
        };
        assert.ok(bodyA.proposals.some((p) => p.id === propA.id));
        assert.ok(!bodyA.proposals.some((p) => p.id === propGlobal.id));
        assert.ok(bodyA.proposals.every((p) => p.tenantId === tenantA));
        assert.ok(bodyA.recentAudit.every((a) => bodyA.proposals.some((p) => p.id === a.approvalId)));

        // 5. Tenant A manager cannot propose actions for Tenant B or '*'
        const assertionA = identityGovernance.createStepUpAssertion(uidMgrA, 300, 'DETECTION_RULE_PUBLISH');
        const rCrossProp = await fetch(`${baseUrl}/api/v1/critical-actions/proposals`, {
          method: 'POST',
          headers: headers({ 'X-GovShield-MFA-Assertion': assertionA }),
          body: JSON.stringify({
            actionType: 'DETECTION_RULE_PUBLISH',
            tenantId: tenantB,
            targetResource: `rule:${tenantB}`,
            scope: 'TENANT',
            justification: 'Cross-tenant proposal attempt must be rejected by server',
          }),
        });
        assert.equal(rCrossProp.status, 403);

        const rStarProp = await fetch(`${baseUrl}/api/v1/critical-actions/proposals`, {
          method: 'POST',
          headers: headers({ 'X-GovShield-MFA-Assertion': assertionA }),
          body: JSON.stringify({
            actionType: 'GLOBAL_AI_SHUTDOWN',
            tenantId: '*',
            targetResource: 'ai:global',
            scope: 'GLOBAL',
            justification: 'Platform-wide proposal by tenant manager must be rejected',
          }),
        });
        assert.equal(rStarProp.status, 403);

        // 6. Tenant B requester creates a proposal using a single-use assertion;
        // middleware MUST NOT burn the assertion before the route handler consumes it!
        activeUid = uidReqB;
        const assertionCreateB = identityGovernance.createStepUpAssertion(
          uidReqB,
          300,
          'DETECTION_RULE_PUBLISH',
        );
        const rCreateB = await fetch(`${baseUrl}/api/v1/critical-actions/proposals`, {
          method: 'POST',
          headers: headers({ 'X-GovShield-MFA-Assertion': assertionCreateB }),
          body: JSON.stringify({
            actionType: 'DETECTION_RULE_PUBLISH',
            tenantId: tenantB,
            targetResource: `rule:${tenantB}`,
            scope: 'TENANT',
            justification: 'Valid same-tenant proposal with single-use step-up assertion',
          }),
        });
        assert.equal(rCreateB.status, 201);
        const createdB = ((await rCreateB.json()) as { proposal: { id: string } }).proposal;

        // Replaying that exact consumed assertion MUST now be denied (403 step-up-auth-required)
        const rReplayB = await fetch(`${baseUrl}/api/v1/critical-actions/proposals`, {
          method: 'POST',
          headers: headers({ 'X-GovShield-MFA-Assertion': assertionCreateB }),
          body: JSON.stringify({
            actionType: 'DETECTION_RULE_PUBLISH',
            tenantId: tenantB,
            targetResource: `rule:${tenantB}`,
            scope: 'TENANT',
            justification: 'Replay of single-use step-up assertion must fail closed',
          }),
        });
        assert.equal(rReplayB.status, 403);

        // 7. Tenant A manager cannot decide Tenant B's proposal or global '*' proposal
        activeUid = uidMgrA;
        const rCrossDecide = await fetch(
          `${baseUrl}/api/v1/critical-actions/proposals/${createdB.id}/decide`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              decision: 'APPROVE',
              decisionNotes: 'Cross-tenant approval attempt must be blocked',
            }),
          },
        );
        assert.equal(rCrossDecide.status, 403);

        const rGlobalDecide = await fetch(
          `${baseUrl}/api/v1/critical-actions/proposals/${propGlobal.id}/decide`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              decision: 'APPROVE',
              decisionNotes: 'Global approval by tenant manager must be blocked',
            }),
          },
        );
        assert.equal(rGlobalDecide.status, 403);

        // 8. Independent Tenant B approver with single-use CRITICAL_ACTION_DECIDE assertion succeeds (200)
        activeUid = uidAppB;
        const assertionDecideB = identityGovernance.createStepUpAssertion(
          uidAppB,
          300,
          'CRITICAL_ACTION_DECIDE',
        );
        const rDecideB = await fetch(
          `${baseUrl}/api/v1/critical-actions/proposals/${createdB.id}/decide`,
          {
            method: 'POST',
            headers: headers({ 'X-GovShield-MFA-Assertion': assertionDecideB }),
            body: JSON.stringify({
              decision: 'APPROVE',
              decisionNotes: 'Verified by independent tenant B SOC manager',
            }),
          },
        );
        assert.equal(rDecideB.status, 200);

        // 9. Multi-tenant ORG_ADMIN device revocation is scoped strictly to the target device's tenant
        const devA = deviceRegistryService.registerDevice({
          uid: `user-a-${uniqueSuffix}`,
          tenantId: tenantA,
          deviceName: 'Alpha Workstation',
          platform: 'WINDOWS',
          osVersion: '11',
          appVersion: '2.0.0',
        });
        const devB = deviceRegistryService.registerDevice({
          uid: `user-b-${uniqueSuffix}`,
          tenantId: tenantB,
          deviceName: 'Beta Workstation',
          platform: 'LINUX',
          osVersion: 'Ubuntu 24.04',
          appVersion: '2.0.0',
        });
        const multiTenantAdmin = {
          [tenantB]: ['SOC_ANALYST'],
          [tenantA]: ['ORG_ADMIN'],
        };
        assert.throws(
          () =>
            deviceRegistryService.revokeDevice({
              deviceId: devB.id,
              actorUid: `multi-admin-${uniqueSuffix}`,
              actorTenantId: tenantB,
              actorTenantRoles: multiTenantAdmin,
              isPlatformAdmin: false,
              isTenantAdmin: true,
              reason: 'Should fail because caller is only analyst in tenant B',
            }),
          /Access denied/,
        );
        const revokedA = deviceRegistryService.revokeDevice({
          deviceId: devA.id,
          actorUid: `multi-admin-${uniqueSuffix}`,
          actorTenantId: tenantB,
          actorTenantRoles: multiTenantAdmin,
          isPlatformAdmin: false,
          isTenantAdmin: true,
          reason: 'Authorized revocation by tenant A ORG_ADMIN',
        });
        assert.equal(revokedA.trustStatus, 'REVOKED');
      },
    );
  } finally {
    if (prevSecret === undefined) delete process.env.GOVSHIELD_MFA_STEPUP_SECRET;
    else process.env.GOVSHIELD_MFA_STEPUP_SECRET = prevSecret;
  }
});
