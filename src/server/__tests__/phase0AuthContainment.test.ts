import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { attachCorrelationId, createRequireVerifiedAuth } from '../authMiddleware.ts';
import { identityGovernance } from '../identityGovernanceService.ts';
import { v1Router } from '../v1Router.ts';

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

test('AUTH-P0-01: /api/v1/auth/step-up/verify blocks static-phrase bypass, single-factor tokens, stale auth_time, and HMAC chaining', async () => {
  const prevSecret = process.env.GOVSHIELD_MFA_STEPUP_SECRET;
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.GOVSHIELD_MFA_STEPUP_SECRET = 'phase0-stepup-secret-at-least-32-bytes-long!!';
  process.env.NODE_ENV = 'test';

  const nowSec = Math.floor(Date.now() / 1000);
  const fakeToken = 'a'.repeat(48);

  type TokenScenario = {
    uid: string;
    email: string;
    auth_time?: number;
    iat: number;
    exp: number;
    firebase?: Record<string, unknown>;
    amr?: string[];
  };

  let activeScenario: TokenScenario = {
    uid: 'uid-phase0-single-factor',
    email: 'operator@govshield.gov.bd',
    auth_time: nowSec - 10,
    iat: nowSec - 10,
    exp: nowSec + 3600,
  };

  const mockAuth = createRequireVerifiedAuth({
    verifier: {
      verifyIdToken: async () => ({
        ...activeScenario,
        email_verified: true,
        name: 'SOC Operator',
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
        // 1. Single-factor session sending legacy static bypass phrase 'confirm-step-up' MUST be denied (403)
        const r1 = await fetch(`${baseUrl}/api/v1/auth/step-up/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${fakeToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            actionScope: 'GLOBAL_AI_SHUTDOWN',
            reauthConfirmationPhrase: 'confirm-step-up',
          }),
        });
        assert.equal(r1.status, 403);
        const b1 = (await r1.json()) as { type?: string };
        assert.ok(b1.type?.includes('mfa-factor-required'));

        // 2. Single-factor session echoing verified email MUST also be denied (403)
        const r2 = await fetch(`${baseUrl}/api/v1/auth/step-up/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${fakeToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            actionScope: 'GLOBAL_AI_SHUTDOWN',
            reauthConfirmationPhrase: 'operator@govshield.gov.bd',
          }),
        });
        assert.equal(r2.status, 403);

        // 3. Chaining an existing HMAC assertion without IdP token MFA MUST be denied (403)
        const preMintedAssertion = identityGovernance.createStepUpAssertion(
          activeScenario.uid,
          300,
          'PRIVILEGED',
        );
        const r3 = await fetch(`${baseUrl}/api/v1/auth/step-up/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${fakeToken}`,
            'X-GovShield-MFA-Assertion': preMintedAssertion,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            actionScope: 'GLOBAL_AI_SHUTDOWN',
            reauthConfirmationPhrase: 'operator@govshield.gov.bd',
          }),
        });
        assert.equal(r3.status, 403);
        const b3 = (await r3.json()) as { type?: string };
        assert.ok(b3.type?.includes('mfa-factor-required'));

        // 4. MFA-verified IdP token with stale auth_time (>300s) even when iat is fresh MUST be denied (403)
        activeScenario = {
          uid: 'uid-phase0-mfa-stale',
          email: 'lead@govshield.gov.bd',
          auth_time: nowSec - 900,
          iat: nowSec - 5,
          exp: nowSec + 3600,
          firebase: { sign_in_second_factor: 'totp' },
        };
        const r4 = await fetch(`${baseUrl}/api/v1/auth/step-up/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${fakeToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            actionScope: 'GLOBAL_AI_SHUTDOWN',
            reauthConfirmationPhrase: 'lead@govshield.gov.bd',
          }),
        });
        assert.equal(r4.status, 403);
        const b4 = (await r4.json()) as { type?: string };
        assert.ok(b4.type?.includes('fresh-reauthentication-required'));

        // 5. Fresh MFA-verified IdP token sending removed 'confirm-step-up' static phrase MUST be denied (403)
        activeScenario = {
          uid: 'uid-phase0-mfa-fresh',
          email: 'lead@govshield.gov.bd',
          auth_time: nowSec - 30,
          iat: nowSec - 30,
          exp: nowSec + 3600,
          amr: ['pwd', 'otp'],
        };
        const r5 = await fetch(`${baseUrl}/api/v1/auth/step-up/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${fakeToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            actionScope: 'GLOBAL_AI_SHUTDOWN',
            reauthConfirmationPhrase: 'confirm-step-up',
          }),
        });
        assert.equal(r5.status, 403);
        const b5 = (await r5.json()) as { type?: string };
        assert.ok(b5.type?.includes('step-up-verification-failed'));

        // 6. Fresh MFA-verified IdP token + exact email confirmation SUCCEEDS (200) and mints valid single-use assertion
        const r6 = await fetch(`${baseUrl}/api/v1/auth/step-up/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${fakeToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            actionScope: 'GLOBAL_AI_SHUTDOWN',
            reauthConfirmationPhrase: 'lead@govshield.gov.bd',
          }),
        });
        assert.equal(r6.status, 200);
        const b6 = (await r6.json()) as { assertion?: string; actionScope?: string };
        assert.ok(b6.assertion && b6.assertion.split('.').length === 4);
        assert.equal(b6.actionScope, 'GLOBAL_AI_SHUTDOWN');

        // 7. Production mode MUST fail closed (503) if GOVSHIELD_MFA_STEPUP_SECRET < 32 chars
        process.env.NODE_ENV = 'production';
        process.env.GOVSHIELD_MFA_STEPUP_SECRET = 'short-secret-20-char';
        const r7 = await fetch(`${baseUrl}/api/v1/auth/step-up/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${fakeToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            actionScope: 'GLOBAL_AI_SHUTDOWN',
            reauthConfirmationPhrase: 'lead@govshield.gov.bd',
          }),
        });
        assert.equal(r7.status, 503);
      },
    );
  } finally {
    if (prevSecret === undefined) delete process.env.GOVSHIELD_MFA_STEPUP_SECRET;
    else process.env.GOVSHIELD_MFA_STEPUP_SECRET = prevSecret;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});
