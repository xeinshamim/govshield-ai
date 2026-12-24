import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { attachCorrelationId, createRequireVerifiedAuth } from '../authMiddleware.ts';
import { identityGovernance } from '../identityGovernanceService.ts';

const REPO_ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

async function withServer(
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

test('Phase 6: authMiddleware rejects empty uid, uid/sub mismatch, anonymous provider, and future iat/nbf', async () => {
  const projectId = 'govshield-phase6-test';
  const nowSec = 1_800_000_000;
  let scenario: Record<string, unknown> = {};

  const middleware = createRequireVerifiedAuth({
    expectedProjectId: projectId,
    nowEpochSec: () => nowSec,
    requireIssuerAndAudience: true,
    governance: identityGovernance,
    verifier: {
      verifyIdToken: async () =>
        scenario as {
          uid: string;
          iat: number;
          exp: number;
          [key: string]: unknown;
        },
    },
  });

  await withServer(
    (app) => {
      app.get('/protected', middleware, (_req, res) => {
        res.json({ ok: true });
      });
    },
    async (baseUrl) => {
      const fakeToken = 'x'.repeat(48);
      const baseValid = {
        uid: 'uid-phase6-ok',
        sub: 'uid-phase6-ok',
        email: 'operator@govshield.gov.bd',
        email_verified: true,
        iss: `https://securetoken.google.com/${projectId}`,
        aud: projectId,
        iat: nowSec - 30,
        exp: nowSec + 600,
        firebase: { sign_in_provider: 'google.com' },
      };

      // 1. Valid baseline succeeds
      scenario = { ...baseValid };
      const okRes = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(okRes.status, 200);

      // 2. Empty UID fails closed (401)
      scenario = { ...baseValid, uid: '   ', sub: '   ' };
      const emptyUidRes = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(emptyUidRes.status, 401);

      // 3. sub/uid mismatch fails closed (401)
      scenario = { ...baseValid, sub: 'uid-other-victim' };
      const mismatchRes = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(mismatchRes.status, 401);

      // 4. Anonymous provider rejected (401)
      scenario = { ...baseValid, firebase: { sign_in_provider: 'anonymous' } };
      const anonRes = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(anonRes.status, 401);

      // 5. Future iat > now + 300 rejected (401)
      scenario = { ...baseValid, iat: nowSec + 900 };
      const futureIatRes = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(futureIatRes.status, 401);

      // 6. Future nbf > now + 300 rejected (401)
      scenario = { ...baseValid, nbf: nowSec + 900 };
      const futureNbfRes = await fetch(`${baseUrl}/protected`, {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });
      assert.equal(futureNbfRes.status, 401);
    },
  );
});

test('Phase 6: Firebase client purge, CommandPortal revocation sync, AuthGate sanitization, and /api/console/status minimization', () => {
  const firebaseClient = readRepoFile('src/lib/firebase.ts');
  assert.match(firebaseClient, /if \(wwwAuth\.includes\('token_revoked'\)\) \{\s*\n\s*await signOut\(auth\)\.catch\(\(\) => \{\}\);/);

  const commandPortal = readRepoFile('src/components/CommandPortal.tsx');
  assert.match(commandPortal, /addEventListener\('govshield:session-revoked'/);
  assert.match(commandPortal, /setVerifiedSession\(null\)/);

  const authGate = readRepoFile('apps/console/src/components/AuthGate.tsx');
  assert.match(authGate, /\^\[a-z0-9_\]\{1,64\}\$/);

  const consoleStatusRoute = readRepoFile('apps/console/src/app/api/console/status/route.ts');
  assert.doesNotMatch(consoleStatusRoute, /upstream:\s*result\.data/);
  assert.match(consoleStatusRoute, /deployment_profile:/);
  assert.match(consoleStatusRoute, /rules_loaded:/);
});

test('Phase 6-7: Helm API/Console distributed revocation parity, env templates, release preflight, and audit docs', () => {
  const deployments = readRepoFile('infrastructure/helm/govshield-platform/templates/deployments.yaml');
  const apiBlock = deployments.slice(
    deployments.indexOf('eq $item.envType "api"'),
    deployments.indexOf('else if eq $item.envType "ingest"'),
  );
  assert.match(apiBlock, /name:\s*REDIS_URL[\s\S]*?key:\s*redis-url\s*\n\s*optional:\s*false/);
  assert.match(apiBlock, /name:\s*GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION\s*\n\s*value:\s*"true"/);

  const compose = readRepoFile('infrastructure/docker/docker-compose.platform.yml');
  const composeApiBlock = compose.slice(
    compose.indexOf('  govshield-api:'),
    compose.indexOf('  govshield-console:'),
  );
  assert.match(composeApiBlock, /GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION:/);

  for (const envPath of [
    'config/environments/production.env.example',
    'config/environments/staging.env.example',
  ]) {
    const envContent = readRepoFile(envPath);
    assert.match(envContent, /GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION="true"/, `${envPath} missing distributed revocation flag`);
    assert.match(envContent, /GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC="false"/, `${envPath} missing insecure internal OIDC disablement`);
    assert.match(envContent, /GOVSHIELD_OIDC_CLIENT_SECRET="INJECT_VIA_VAULT"/, `${envPath} missing OIDC client secret placeholder`);
  }

  const preflight = readRepoFile('infrastructure/scripts/verify-production-release.sh');
  assert.match(preflight, /govshield-redis/);
  assert.match(preflight, /oidc-console-client-secret/);
  assert.match(preflight, /GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION/);

  const auditReport = readRepoFile('docs/audit/AUTH_SECURITY_AUDIT_REPORT.md');
  assert.match(auditReport, /Authentication, Identity & Access Control Security Audit Report/);
  assert.match(auditReport, /Phases 0–6/);
});
