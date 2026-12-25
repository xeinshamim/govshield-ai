import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  type AuthVerifierLike,
  type AuthenticatedRequest,
  createRequireVerifiedAuth,
} from '../authMiddleware.ts';
import {
  type DistributedSessionRevocationBackend,
  IdentityGovernanceService,
} from '../identityGovernanceService.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = v;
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
  };
  return {
    res: res as unknown as Parameters<ReturnType<typeof createRequireVerifiedAuth>>[1],
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
    getHeaders: () => headers,
  };
}

class SharedMemoryRevocationStore implements DistributedSessionRevocationBackend {
  public readonly kind = 'shared-memory' as const;
  private readonly map = new Map<string, number>();

  public async setRevokedAfter(uid: string, epochSec: number): Promise<void> {
    this.map.set(uid, epochSec);
  }

  public async getRevokedAfter(uid: string): Promise<number | null> {
    return this.map.get(uid) ?? null;
  }
}

test('Phase 2 Auth Matrix: verifies valid token, invalid signature, expired, wrong iss/aud, missing token, revoked session, IAM 503, and zero token logging', async () => {
  const tmpDir = makeTempDir('gs-phase2-auth-');
  const projectId = 'govshield-pilot-proj';
  const nowSec = 1_800_000_000;
  const fakeSecretBearer = 'eyJhbGciOiJSUzI1NiJ9.SENSITIVE_PAYLOAD_MARKER_DO_NOT_LOG.SIGNATURE_PART_XYZ';

  const originalConsoleError = console.error;
  const capturedErrorLogs: string[] = [];
  console.error = (...args: unknown[]) => {
    capturedErrorLogs.push(args.map(String).join(' '));
  };

  try {
    const governance = new IdentityGovernanceService(tmpDir, {
      distributedRevocation: null,
      requireDistributedRevocation: false,
    });

    const invoke = async (
      verifier: AuthVerifierLike,
      authHeader?: string,
      gov: IdentityGovernanceService = governance,
      env: NodeJS.ProcessEnv = {},
    ) => {
      const mw = createRequireVerifiedAuth({
        verifier,
        governance: gov,
        expectedProjectId: projectId,
        nowEpochSec: () => nowSec,
        env,
      });
      const req = {
        originalUrl: '/api/v1/me',
        correlationId: 'GS-phase2-test',
        headers: authHeader ? { authorization: authHeader } : {},
      } as unknown as AuthenticatedRequest;
      const mockRes = makeMockRes();
      let nextCalled = false;
      await mw(req, mockRes.res, () => {
        nextCalled = true;
      });
      return { req, nextCalled, ...mockRes };
    };

    const validDecoded = {
      uid: 'uid-soc-op-1',
      email: 'analyst@govshield.gov.bd',
      email_verified: true,
      name: 'SOC Operator',
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      iat: nowSec - 60,
      exp: nowSec + 3600,
    };

    // 1. Valid Firebase ID token -> passes and attaches verified identity
    const validRun = await invoke(
      { verifyIdToken: async () => validDecoded },
      `Bearer ${fakeSecretBearer}`,
    );
    assert.equal(validRun.nextCalled, true);
    assert.equal(validRun.req.authIdentity?.uid, 'uid-soc-op-1');
    assert.equal(validRun.req.authIdentity?.email, 'analyst@govshield.gov.bd');

    // 2. Missing Bearer token -> 401 unauthorized (fail-closed)
    const missingRun = await invoke({ verifyIdToken: async () => validDecoded });
    assert.equal(missingRun.nextCalled, false);
    assert.equal(missingRun.getStatus(), 401);
    assert.match(String(missingRun.getBody().type), /unauthorized$/);

    // 3. Invalid signature -> 401 token-verification-failed
    const badSigRun = await invoke(
      {
        verifyIdToken: async () => {
          throw Object.assign(new Error('Invalid signature'), { code: 'auth/argument-error' });
        },
      },
      `Bearer ${fakeSecretBearer}`,
    );
    assert.equal(badSigRun.nextCalled, false);
    assert.equal(badSigRun.getStatus(), 401);
    assert.match(String(badSigRun.getBody().type), /token-verification-failed$/);

    // 4. Expired token (SDK error) -> 401 token-expired
    const expiredSdkRun = await invoke(
      {
        verifyIdToken: async () => {
          throw Object.assign(new Error('Expired'), { code: 'auth/id-token-expired' });
        },
      },
      `Bearer ${fakeSecretBearer}`,
    );
    assert.equal(expiredSdkRun.nextCalled, false);
    assert.equal(expiredSdkRun.getStatus(), 401);
    assert.match(String(expiredSdkRun.getBody().type), /token-expired$/);
    assert.match(expiredSdkRun.getHeaders()['www-authenticate'] ?? '', /token_expired/);

    // 5. Expired server-authoritative exp claim -> 401 token-expired (defense-in-depth)
    const expiredClaimRun = await invoke(
      { verifyIdToken: async () => ({ ...validDecoded, exp: nowSec - 1 }) },
      `Bearer ${fakeSecretBearer}`,
    );
    assert.equal(expiredClaimRun.nextCalled, false);
    assert.equal(expiredClaimRun.getStatus(), 401);
    assert.match(String(expiredClaimRun.getBody().type), /token-expired$/);

    // 6. Wrong issuer -> 401 token-verification-failed
    const wrongIssRun = await invoke(
      {
        verifyIdToken: async () => ({
          ...validDecoded,
          iss: 'https://securetoken.google.com/attacker-project',
        }),
      },
      `Bearer ${fakeSecretBearer}`,
    );
    assert.equal(wrongIssRun.nextCalled, false);
    assert.equal(wrongIssRun.getStatus(), 401);

    // 7. Wrong audience -> 401 token-verification-failed
    const wrongAudRun = await invoke(
      { verifyIdToken: async () => ({ ...validDecoded, aud: 'other-project' }) },
      `Bearer ${fakeSecretBearer}`,
    );
    assert.equal(wrongAudRun.nextCalled, false);
    assert.equal(wrongAudRun.getStatus(), 401);

    // 8. IAM credential unavailable -> 503 identity-revocation-service-unavailable (fail-closed, never false 401)
    const iamFailRun = await invoke(
      {
        verifyIdToken: async () => {
          throw Object.assign(new Error('Identity Toolkit IAM disabled'), {
            code: 'auth/internal-error',
          });
        },
      },
      `Bearer ${fakeSecretBearer}`,
      governance,
      { GOVSHIELD_CHECK_TOKEN_REVOKED: 'true' },
    );
    assert.equal(iamFailRun.nextCalled, false);
    assert.equal(iamFailRun.getStatus(), 503);
    assert.match(String(iamFailRun.getBody().type), /identity-revocation-service-unavailable$/);

    // 9. Distributed revocation store outage in strict mode -> 503 (never fail-open!)
    const failingBackend: DistributedSessionRevocationBackend = {
      kind: 'redis',
      setRevokedAfter: async () => {
        throw new Error('ECONNREFUSED redis:6379');
      },
      getRevokedAfter: async () => {
        throw new Error('ECONNREFUSED redis:6379');
      },
    };
    const strictGov = new IdentityGovernanceService(tmpDir, {
      distributedRevocation: failingBackend,
      requireDistributedRevocation: true,
    });
    const redisDownRun = await invoke(
      { verifyIdToken: async () => validDecoded },
      `Bearer ${fakeSecretBearer}`,
      strictGov,
    );
    assert.equal(redisDownRun.nextCalled, false);
    assert.equal(redisDownRun.getStatus(), 503);
    assert.match(String(redisDownRun.getBody().type), /identity-revocation-service-unavailable$/);

    // 10. Multi-instance session revocation: Replica A revokes -> Replica B immediately blocks token with 401 token-revoked
    const dirA = makeTempDir('gs-replica-a-');
    const dirB = makeTempDir('gs-replica-b-');
    try {
      const sharedStore = new SharedMemoryRevocationStore();
      const replicaA = new IdentityGovernanceService(dirA, {
        distributedRevocation: sharedStore,
        requireDistributedRevocation: true,
      });
      const replicaB = new IdentityGovernanceService(dirB, {
        distributedRevocation: sharedStore,
        requireDistributedRevocation: true,
      });

      // Before revocation, Replica B accepts valid token
      const beforeRevoke = await invoke(
        { verifyIdToken: async () => validDecoded },
        `Bearer ${fakeSecretBearer}`,
        replicaB,
      );
      assert.equal(beforeRevoke.nextCalled, true);

      // Replica A revokes uid-soc-op-1 sessions
      await replicaA.revokeUserSessionsAsync({
        targetUid: 'uid-soc-op-1',
        revokedByUid: 'uid-platform-admin',
        reason: 'Multi-instance incident containment',
        revokedAfterEpochSec: nowSec,
      });

      // Replica B immediately rejects prior token (iat = nowSec - 60) with 401 token-revoked
      const afterRevoke = await invoke(
        { verifyIdToken: async () => validDecoded },
        `Bearer ${fakeSecretBearer}`,
        replicaB,
      );
      assert.equal(afterRevoke.nextCalled, false);
      assert.equal(afterRevoke.getStatus(), 401);
      assert.match(String(afterRevoke.getBody().type), /token-revoked$/);

      // Freshly re-authenticated token (iat = nowSec + 5) succeeds on Replica B
      const freshTokenRun = await invoke(
        { verifyIdToken: async () => ({ ...validDecoded, iat: nowSec + 5 }) },
        `Bearer ${fakeSecretBearer}`,
        replicaB,
      );
      assert.equal(freshTokenRun.nextCalled, true);

      // Verify tamper-evident WORM audit log recorded SESSION_REVOKED on Replica A
      const snapA = replicaA.getGovernanceSnapshot();
      assert.ok(snapA.recentAuditEvents.some((e) => e.eventType === 'SESSION_REVOKED'));
    } finally {
      fs.rmSync(dirA, { recursive: true, force: true });
      fs.rmSync(dirB, { recursive: true, force: true });
    }

    // 11. Zero raw token / sensitive Bearer string leaked in error logs
    for (const line of capturedErrorLogs) {
      assert.equal(
        line.includes('SENSITIVE_PAYLOAD_MARKER_DO_NOT_LOG'),
        false,
        'Auth error logs MUST NEVER leak raw Bearer tokens',
      );
      assert.equal(line.includes('eyJhbGciOiJSUzI1NiJ9'), false);
    }
  } finally {
    console.error = originalConsoleError;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 8 Defensive Security: admin revocation route enforces Auth+PlatformAdmin+MFA, security headers configured, and zero token logging in server code', async () => {
  const { shouldAuthenticateBeforeV1RateLimit, v1Router } = await import('../v1Router.ts');
  const stack = (v1Router as unknown as { stack: Array<{ route?: { path: string; methods: Record<string, boolean>; stack: Array<{ name: string }> } }> }).stack;

  assert.equal(
    shouldAuthenticateBeforeV1RateLimit('GET', '/ai/kill-switch/status', undefined),
    true,
  );
  assert.equal(
    shouldAuthenticateBeforeV1RateLimit('GET', '/ai/kill-switch/status', 'Bearer '),
    true,
  );
  assert.equal(
    shouldAuthenticateBeforeV1RateLimit(
      'GET',
      '/ai/kill-switch/status',
      'Bearer a-valid-length-placeholder-token',
    ),
    false,
  );
  assert.equal(
    shouldAuthenticateBeforeV1RateLimit('GET', '/api/health', undefined),
    false,
  );

  const revokeLayer = stack.find(
    (layer) => layer.route?.path === '/admin/sessions/revoke' && layer.route.methods.post,
  );
  assert.ok(revokeLayer?.route, 'POST /api/v1/admin/sessions/revoke must be mounted on v1Router');
  const mwNames = revokeLayer.route.stack.map((s) => s.name);
  assert.equal(mwNames[0], 'requireVerifiedAuth');
  assert.equal(mwNames[1], 'requirePlatformAdmin');
  assert.equal(mwNames[2], 'requirePrivilegedMfa');

  const repoRoot = path.resolve(process.cwd());
  const serverSrc = fs.readFileSync(path.join(repoRoot, 'server.ts'), 'utf8');
  assert.match(serverSrc, /Strict-Transport-Security/);
  assert.match(serverSrc, /Content-Security-Policy/);
  assert.match(serverSrc, /X-Content-Type-Options/);
  assert.match(serverSrc, /X-Frame-Options/);
  assert.equal(serverSrc.includes('console.log(req.headers.authorization'), false);

  const authMwSrc = fs.readFileSync(path.join(repoRoot, 'src/server/authMiddleware.ts'), 'utf8');
  assert.equal(authMwSrc.includes('console.log(token'), false);
  assert.equal(authMwSrc.includes('console.error(token'), false);
});

