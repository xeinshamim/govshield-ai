import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  ConsoleRevocationStoreUnavailableError,
  REDIS_CONSUMED_PKCE_PREFIX,
  REDIS_REVOKED_JTI_PREFIX,
  REDIS_REVOKED_SID_PREFIX,
  REDIS_REVOKED_SUB_PREFIX,
  setConsoleRevocationBackendForTests,
  type ConsoleDistributedRevocationBackend,
} from "../src/lib/consoleRevocationStore.ts";
import {
  OidcJwtVerificationError,
  verifyOidcLogoutTokenWithJwks,
  type JwksDocument,
} from "../src/lib/oidcCrypto.ts";
import {
  MAX_ABSOLUTE_SESSION_SECONDS,
  PKCE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  clearConsoleSessionRevocationsForTests,
  consumePkceStateOnceAsync,
  extractSessionFromRequestAsync,
  resolveCookieName,
  revokeConsoleSessionJtiAsync,
  revokeConsoleSessionSidAsync,
  revokeConsoleSessionSubAsync,
  sealJsonCookie,
  unsealJsonCookie,
  unsealSessionCookieFromHeader,
  type OidcSessionPayload,
} from "../src/lib/oidcSession.ts";
import { verifyConsoleMutationOrigin } from "../src/lib/upstreamPolicy.ts";

class InMemorySharedRedisSim implements ConsoleDistributedRevocationBackend {
  public readonly kind = "custom" as const;
  public readonly store = new Map<string, { value: string; expiresAtMs: number }>();
  public failAll = false;

  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    if (this.failAll) throw new Error("simulated redis outage");
    this.store.set(key, { value, expiresAtMs: Date.now() + ttlSeconds * 1000 });
  }

  async setNxEx(key: string, ttlSeconds: number, value: string): Promise<boolean> {
    if (this.failAll) throw new Error("simulated redis outage");
    const existing = this.store.get(key);
    if (existing && existing.expiresAtMs > Date.now()) {
      return false;
    }
    this.store.set(key, { value, expiresAtMs: Date.now() + ttlSeconds * 1000 });
    return true;
  }

  async get(key: string): Promise<string | null> {
    if (this.failAll) throw new Error("simulated redis outage");
    const entry = this.store.get(key);
    if (!entry || entry.expiresAtMs <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async exists(key: string): Promise<boolean> {
    return (await this.get(key)) !== null;
  }
}

const TEST_SECRET = "govshield-phase2-session-test-secret-minimum-32-chars!";
const TEST_ISSUER = "https://auth.govshield.local/realms/govshield";

const rsaPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const rsaJwk = {
  ...(rsaPair.publicKey.export({ format: "jwk" }) as Record<string, unknown>),
  kid: "bcl-rsa-1",
  use: "sig",
};
const TEST_JWKS: JwksDocument = { keys: [rsaJwk] };

function signRs256(header: Record<string, unknown>, claims: Record<string, unknown>): string {
  const h = Buffer.from(JSON.stringify({ ...header, alg: "RS256" }), "utf8").toString("base64url");
  const p = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const sig = crypto.sign("RSA-SHA256", Buffer.from(`${h}.${p}`, "ascii"), rsaPair.privateKey);
  return `${h}.${p}.${sig.toString("base64url")}`;
}

function makeSessionReq(session: OidcSessionPayload, hostPrefixed = true): Request {
  const cookieName = resolveCookieName(SESSION_COOKIE_NAME, hostPrefixed);
  const sealed = sealJsonCookie(session, TEST_SECRET, "session");
  return new Request("https://console.govshield.local/api/auth/session", {
    headers: { Cookie: `${cookieName}=${encodeURIComponent(sealed)}` },
  });
}

test("AUTH-P1-02: distributed revocation propagates sid, jti, and sub revocations across simulated multi-replica pods and fails closed on outage", async () => {
  const sharedRedis = new InMemorySharedRedisSim();
  setConsoleRevocationBackendForTests(sharedRedis);
  clearConsoleSessionRevocationsForTests();

  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const sessionA: OidcSessionPayload = {
      accessToken: "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1c2VyLWEifQ.signature123456",
      expiresAtEpochSec: nowSec + 900,
      issuedAtEpochSec: nowSec - 10,
      sessionStartedAtEpochSec: nowSec - 10,
      sub: "user-a",
      sid: "sid-pod-a-1",
      jti: "jti-pod-a-1",
      role: "soc_lead",
      tenantId: "11111111-1111-4111-8111-111111111111",
      mfaVerified: true,
    };
    const sessionB: OidcSessionPayload = {
      ...sessionA,
      sid: "sid-pod-a-2",
      jti: "jti-pod-a-2",
    };

    // Valid initially on Pod B
    assert.equal((await extractSessionFromRequestAsync(makeSessionReq(sessionA), TEST_SECRET))?.sid, "sid-pod-a-1");

    // Pod A revokes sid-pod-a-1 -> writes FastAPI-compatible key to shared Redis
    await revokeConsoleSessionSidAsync("sid-pod-a-1", 3600);
    assert.equal(sharedRedis.store.has(`${REDIS_REVOKED_SID_PREFIX}sid-pod-a-1`), true);

    // Simulate Pod B with completely empty local in-memory cache
    clearConsoleSessionRevocationsForTests();
    assert.equal(await extractSessionFromRequestAsync(makeSessionReq(sessionA), TEST_SECRET), null);
    assert.equal((await extractSessionFromRequestAsync(makeSessionReq(sessionB), TEST_SECRET))?.sid, "sid-pod-a-2");

    // Pod A revokes jti-pod-a-2 -> Pod B rejects immediately
    await revokeConsoleSessionJtiAsync("jti-pod-a-2", 3600);
    assert.equal(sharedRedis.store.has(`${REDIS_REVOKED_JTI_PREFIX}jti-pod-a-2`), true);
    clearConsoleSessionRevocationsForTests();
    assert.equal(await extractSessionFromRequestAsync(makeSessionReq(sessionB), TEST_SECRET), null);

    // Pod A performs global sub cutoff -> Pod B rejects older session, allows newer re-login
    const sessionC: OidcSessionPayload = {
      ...sessionA,
      sid: "sid-pod-a-3",
      jti: "jti-pod-a-3",
      issuedAtEpochSec: nowSec - 5,
    };
    const sessionAfterLogout: OidcSessionPayload = {
      ...sessionA,
      sid: "sid-pod-a-4",
      jti: "jti-pod-a-4",
      issuedAtEpochSec: nowSec + 5,
    };
    await revokeConsoleSessionSubAsync("user-a", nowSec, 3600);
    assert.equal(sharedRedis.store.has(`${REDIS_REVOKED_SUB_PREFIX}user-a`), true);
    clearConsoleSessionRevocationsForTests();
    assert.equal(await extractSessionFromRequestAsync(makeSessionReq(sessionC), TEST_SECRET), null);
    assert.equal(
      (await extractSessionFromRequestAsync(makeSessionReq(sessionAfterLogout), TEST_SECRET))?.sid,
      "sid-pod-a-4"
    );

    // Fail closed when distributed Redis store suffers an outage
    sharedRedis.failAll = true;
    clearConsoleSessionRevocationsForTests();
    await assert.rejects(
      () => extractSessionFromRequestAsync(makeSessionReq(sessionAfterLogout), TEST_SECRET),
      (err: unknown) => err instanceof ConsoleRevocationStoreUnavailableError
    );
    await assert.rejects(
      () => revokeConsoleSessionSidAsync("sid-outage", 3600),
      (err: unknown) => err instanceof ConsoleRevocationStoreUnavailableError
    );
  } finally {
    setConsoleRevocationBackendForTests(undefined);
    clearConsoleSessionRevocationsForTests();
  }
});

test("AUTH-P1-01: PKCE state redemption is atomic and single-use across replicas", async () => {
  const sharedRedis = new InMemorySharedRedisSim();
  setConsoleRevocationBackendForTests(sharedRedis);
  clearConsoleSessionRevocationsForTests();

  try {
    const state = "pkce-state-token-entropy-xyz123456";
    // First redemption succeeds on Pod A
    assert.equal(await consumePkceStateOnceAsync(state, 300), true);

    // Key stored as SHA-256 hash (raw state never written in plaintext)
    const keys = Array.from(sharedRedis.store.keys());
    assert.equal(keys.length, 1);
    assert.ok(keys[0].startsWith(REDIS_CONSUMED_PKCE_PREFIX));
    assert.equal(keys[0].includes(state), false);

    // Replay on Pod A rejected
    assert.equal(await consumePkceStateOnceAsync(state, 300), false);

    // Replay on Pod B (fresh local memory) rejected via shared Redis NX
    clearConsoleSessionRevocationsForTests();
    assert.equal(await consumePkceStateOnceAsync(state, 300), false);
  } finally {
    setConsoleRevocationBackendForTests(undefined);
    clearConsoleSessionRevocationsForTests();
  }
});

test("AUTH-P1-04 & AUTH-P2-01: enforces AES-256-GCM AAD purpose isolation, __Host- cookie prefix, and 8h absolute session ceiling", async () => {
  clearConsoleSessionRevocationsForTests();
  const nowSec = Math.floor(Date.now() / 1000);
  const pkceSealed = sealJsonCookie({ state: "s1", nonce: "n1" }, TEST_SECRET, "pkce");

  // Cross-cookie substitution blocked by AES-GCM AAD mismatch
  assert.equal(unsealJsonCookie(pkceSealed, TEST_SECRET, "session"), null);
  assert.equal(unsealJsonCookie(pkceSealed, TEST_SECRET), null);
  assert.deepEqual(unsealJsonCookie(pkceSealed, TEST_SECRET, "pkce"), { state: "s1", nonce: "n1" });

  // __Host- prefix emitted when secure=true
  assert.equal(resolveCookieName(SESSION_COOKIE_NAME, true), `__Host-${SESSION_COOKIE_NAME}`);
  assert.equal(resolveCookieName(PKCE_COOKIE_NAME, true), `__Host-${PKCE_COOKIE_NAME}`);
  assert.equal(resolveCookieName(SESSION_COOKIE_NAME, false), SESSION_COOKIE_NAME);

  // In production, un-scoped legacy session cookies without AAD are rejected
  const prevNodeEnv = process.env.NODE_ENV;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    const legacySealed = sealJsonCookie({ sub: "u1", accessToken: "tok" }, TEST_SECRET);
    assert.equal(
      unsealSessionCookieFromHeader(`__Host-${SESSION_COOKIE_NAME}=${encodeURIComponent(legacySealed)}`, TEST_SECRET),
      null
    );
  } finally {
    if (prevNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
  }

  // 8-hour absolute session ceiling enforced even if access token exp is still in future
  const staleAbsoluteSession: OidcSessionPayload = {
    accessToken: "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1c2VyLTEifQ.sig123456",
    expiresAtEpochSec: nowSec + 900,
    issuedAtEpochSec: nowSec - 60,
    sessionStartedAtEpochSec: nowSec - MAX_ABSOLUTE_SESSION_SECONDS - 5,
    sub: "user-1",
    role: "soc_analyst",
    tenantId: "11111111-1111-4111-8111-111111111111",
    mfaVerified: true,
  };
  assert.equal(await extractSessionFromRequestAsync(makeSessionReq(staleAbsoluteSession), TEST_SECRET), null);
});

test("AUTH-P1-03: verifyOidcLogoutTokenWithJwks enforces RS256 signature, events claim, jti, freshness, and forbids nonce", async () => {
  const now = Math.floor(Date.now() / 1000);
  const validClaims = {
    iss: TEST_ISSUER,
    aud: "govshield-console",
    iat: now - 5,
    jti: "bcl-jti-001",
    sid: "sid-to-revoke-1",
    sub: "user-to-revoke-1",
    events: { "http://schemas.openid.net/event/backchannel-logout": {} },
  };

  const validToken = signRs256({ kid: "bcl-rsa-1", typ: "logout+jwt" }, validClaims);
  const verified = await verifyOidcLogoutTokenWithJwks(validToken, {
    expectedIssuer: TEST_ISSUER,
    expectedAudiences: ["govshield-console", "govshield-api"],
    jwksOverride: TEST_JWKS,
    nowEpochSec: now,
  });
  assert.equal(verified.sid, "sid-to-revoke-1");
  assert.equal(verified.jti, "bcl-jti-001");

  // Reject logout_token carrying nonce
  await assert.rejects(
    () =>
      verifyOidcLogoutTokenWithJwks(
        signRs256({ kid: "bcl-rsa-1", typ: "logout+jwt" }, { ...validClaims, nonce: "replay-id" }),
        {
          expectedIssuer: TEST_ISSUER,
          expectedAudiences: ["govshield-console"],
          jwksOverride: TEST_JWKS,
          nowEpochSec: now,
        }
      ),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "nonce_forbidden"
  );

  // Reject missing backchannel-logout event
  await assert.rejects(
    () =>
      verifyOidcLogoutTokenWithJwks(
        signRs256({ kid: "bcl-rsa-1", typ: "logout+jwt" }, { ...validClaims, events: {} }),
        {
          expectedIssuer: TEST_ISSUER,
          expectedAudiences: ["govshield-console"],
          jwksOverride: TEST_JWKS,
          nowEpochSec: now,
        }
      ),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "missing_logout_event"
  );

  // Reject stale iat (>600s old)
  await assert.rejects(
    () =>
      verifyOidcLogoutTokenWithJwks(
        signRs256({ kid: "bcl-rsa-1", typ: "logout+jwt" }, { ...validClaims, iat: now - 900 }),
        {
          expectedIssuer: TEST_ISSUER,
          expectedAudiences: ["govshield-console"],
          jwksOverride: TEST_JWKS,
          nowEpochSec: now,
        }
      ),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "stale_iat"
  );
});

test("AUTH-P2-02: verifyConsoleMutationOrigin rejects cross-site Fetch Metadata, mismatched Referer, and missing Origin/Referer in production", () => {
  // Reject Sec-Fetch-Site: cross-site even with matching Origin and custom header
  const crossSiteFetch = new Request("https://console.govshield.local/api/auth/logout", {
    method: "POST",
    headers: {
      "X-GovShield-Console": "1",
      "Sec-Fetch-Site": "cross-site",
      Origin: "https://console.govshield.local",
      Host: "console.govshield.local",
    },
  });
  assert.ok(verifyConsoleMutationOrigin(crossSiteFetch)?.includes("Fetch Metadata"));

  // Reject cross-origin Referer when Origin is absent
  const badReferer = new Request("https://console.govshield.local/api/auth/logout", {
    method: "POST",
    headers: {
      "X-GovShield-Console": "1",
      Referer: "https://attacker.invalid/phish",
      Host: "console.govshield.local",
    },
  });
  assert.ok(verifyConsoleMutationOrigin(badReferer)?.includes("Referer"));

  // Accept same-origin Referer via X-Forwarded-Host behind reverse proxy
  const proxyReferer = new Request("http://127.0.0.1:3001/api/auth/logout", {
    method: "POST",
    headers: {
      "X-GovShield-Console": "1",
      "Sec-Fetch-Site": "same-origin",
      Referer: "https://console.govshield.local/dashboard",
      "X-Forwarded-Host": "console.govshield.local",
    },
  });
  assert.equal(verifyConsoleMutationOrigin(proxyReferer), null);

  // Reject missing Origin AND Referer in production
  const prevNodeEnv = process.env.NODE_ENV;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    const missingBoth = new Request("https://console.govshield.local/api/auth/logout", {
      method: "POST",
      headers: {
        "X-GovShield-Console": "1",
        Host: "console.govshield.local",
      },
    });
    assert.ok(verifyConsoleMutationOrigin(missingBoth)?.includes("Origin or Referer"));
  } finally {
    if (prevNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
  }
});

test("Phase 2 route invariants: auth routes eliminate unsafe JWT decode and all BFF proxy routes enforce distributed revocation", () => {
  const authRoutes = [
    "login/route.ts",
    "callback/route.ts",
    "session/route.ts",
    "refresh/route.ts",
    "logout/route.ts",
    "backchannel-logout/route.ts",
  ];
  for (const rel of authRoutes) {
    const src = fs.readFileSync(path.resolve(import.meta.dirname, "../src/app/api/auth", rel), "utf8");
    assert.equal(src.includes("decodeJwtPayloadUnsafe"), false, `${rel} must not use decodeJwtPayloadUnsafe`);
  }

  const bclSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../src/app/api/auth/backchannel-logout/route.ts"),
    "utf8"
  );
  assert.ok(bclSrc.includes("verifyOidcLogoutTokenWithJwks"));
  assert.ok(bclSrc.includes("revokeConsoleSessionSidAsync"));
  assert.ok(bclSrc.includes("revokeConsoleSessionSubAsync"));
  assert.ok(bclSrc.includes("revokeConsoleSessionJtiAsync"));

  const cbSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../src/app/api/auth/callback/route.ts"),
    "utf8"
  );
  assert.ok(cbSrc.includes("consumePkceStateOnceAsync"));
  assert.ok(cbSrc.includes("resolveCookieName"));

  const proxyRoutes = [
    "alerts/route.ts",
    "alerts/[alertId]/triage/route.ts",
    "alerts/[alertId]/analyze/route.ts",
    "rules/route.ts",
    "ai-kill-switch/route.ts",
    "audit/route.ts",
    "audit/merkle/verify/route.ts",
    "compliance/iso27001/route.ts",
    "pilots/report/route.ts",
    "licensing/verify/route.ts",
  ];
  for (const rel of proxyRoutes) {
    const src = fs.readFileSync(
      path.resolve(import.meta.dirname, "../src/app/api/console", rel),
      "utf8"
    );
    assert.ok(src.includes("requireConsoleBearer"), `${rel} must use distributed requireConsoleBearer`);
  }
});
