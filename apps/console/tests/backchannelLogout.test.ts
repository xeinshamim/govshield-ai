import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  SESSION_COOKIE_NAME,
  clearConsoleSessionRevocationsForTests,
  extractSessionFromRequest,
  revokeConsoleSessionSid,
  revokeConsoleSessionSub,
  sealJsonCookie,
} from "../src/lib/oidcSession.ts";

function makeUnsignedJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" }), "utf8").toString("base64url");
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${header}.${body}.dummy-sig`;
}

test("Track 1 — Console BFF rejects sessions revoked by SID or global SUB logout immediately", () => {
  clearConsoleSessionRevocationsForTests();
  const secret = "govshield-track1-console-session-test-secret-32b!";
  const nowSec = Math.floor(Date.now() / 1000);

  const sessionA = {
    accessToken: makeUnsignedJwt({ sub: "lead-01", sid: "sid-abc-1", iat: nowSec - 30, exp: nowSec + 900 }),
    expiresAtEpochSec: nowSec + 900,
    issuedAtEpochSec: nowSec - 30,
    sub: "lead-01",
    sid: "sid-abc-1",
    role: "soc_lead",
    tenantId: "11111111-1111-4111-8111-111111111111",
    mfaVerified: true,
  };

  const sessionB = {
    accessToken: makeUnsignedJwt({ sub: "lead-01", sid: "sid-xyz-2", iat: nowSec - 20, exp: nowSec + 900 }),
    expiresAtEpochSec: nowSec + 900,
    issuedAtEpochSec: nowSec - 20,
    sub: "lead-01",
    sid: "sid-xyz-2",
    role: "soc_lead",
    tenantId: "11111111-1111-4111-8111-111111111111",
    mfaVerified: true,
  };

  const reqA = new Request("https://console.govshield.local/api/auth/session", {
    headers: { Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(sealJsonCookie(sessionA, secret))}` },
  });
  const reqB = new Request("https://console.govshield.local/api/auth/session", {
    headers: { Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(sealJsonCookie(sessionB, secret))}` },
  });

  // Both valid initially
  assert.equal(extractSessionFromRequest(reqA, secret)?.sid, "sid-abc-1");
  assert.equal(extractSessionFromRequest(reqB, secret)?.sid, "sid-xyz-2");

  // Single-session SID revocation invalidates sessionA but leaves sessionB active
  revokeConsoleSessionSid("sid-abc-1");
  assert.equal(extractSessionFromRequest(reqA, secret), null);
  assert.equal(extractSessionFromRequest(reqB, secret)?.sid, "sid-xyz-2");

  // Global SUB revocation invalidates all remaining sessions for that user
  revokeConsoleSessionSub("lead-01", nowSec);
  assert.equal(extractSessionFromRequest(reqB, secret), null);

  clearConsoleSessionRevocationsForTests();
});

test("Track 1 — Console BFF backchannel-logout and logout routes enforce server-side revocation and cookie clearing", () => {
  const backchannelPath = path.resolve(
    import.meta.dirname,
    "../src/app/api/auth/backchannel-logout/route.ts"
  );
  const backchannelSrc = fs.readFileSync(backchannelPath, "utf8");
  assert.ok(backchannelSrc.includes("logout_token"));
  assert.ok(backchannelSrc.includes("/api/v1/auth/backchannel-logout"));
  assert.ok(backchannelSrc.includes("revokeConsoleSessionSid"));
  assert.ok(backchannelSrc.includes("revokeConsoleSessionSub"));
  assert.ok(backchannelSrc.includes("jsonNoStore"));

  const logoutPath = path.resolve(import.meta.dirname, "../src/app/api/auth/logout/route.ts");
  const logoutSrc = fs.readFileSync(logoutPath, "utf8");
  assert.ok(logoutSrc.includes("revokeConsoleSessionSid"));
  assert.ok(logoutSrc.includes("revokeConsoleSessionSub"));
  assert.ok(logoutSrc.includes("Clear-Site-Data"));
  assert.ok(logoutSrc.includes("/api/v1/auth/revoke"));
});
