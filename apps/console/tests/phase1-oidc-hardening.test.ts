import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  clearConsoleJwksCacheForTests,
  extractVerifiedPrincipalFromClaims,
  OidcJwtVerificationError,
  verifyAtHash,
  verifyOidcJwtWithJwks,
  type JwksDocument,
} from "../src/lib/oidcCrypto.ts";
import {
  buildOidcClientAuthHeaders,
  resolveOidcRuntimeConfig,
  sanitizeOidcErrorCode,
} from "../src/lib/oidcSession.ts";

const TEST_ISSUER = "https://auth.govshield.local/realms/govshield";
const TEST_CLIENT_ID = "govshield-console";
const TEST_API_AUD = "govshield-api";

const rsaPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const rsaJwk = {
  ...(rsaPair.publicKey.export({ format: "jwk" }) as Record<string, unknown>),
  kid: "rsa-key-1",
  use: "sig",
};

const ecPair = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const ecJwk = {
  ...(ecPair.publicKey.export({ format: "jwk" }) as Record<string, unknown>),
  kid: "ec-key-1",
  use: "sig",
};

const TEST_JWKS: JwksDocument = {
  keys: [rsaJwk, ecJwk],
};

function b64urlJson(obj: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
}

function signTestJwt(
  header: Record<string, unknown>,
  claims: Record<string, unknown>,
  alg: "RS256" | "PS256" | "ES256" | "HS256" | "none"
): string {
  const h = b64urlJson({ ...header, alg });
  const p = b64urlJson(claims);
  const signingInput = Buffer.from(`${h}.${p}`, "ascii");

  if (alg === "none") {
    return `${h}.${p}.`;
  }
  if (alg === "HS256") {
    const sig = crypto.createHmac("sha256", "test-symmetric-secret-32-chars-min!!").update(signingInput).digest();
    return `${h}.${p}.${sig.toString("base64url")}`;
  }
  if (alg === "RS256") {
    const sig = crypto.sign("RSA-SHA256", signingInput, rsaPair.privateKey);
    return `${h}.${p}.${sig.toString("base64url")}`;
  }
  if (alg === "PS256") {
    const sig = crypto.sign("RSA-SHA256", signingInput, {
      key: rsaPair.privateKey,
      padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
      saltLength: 32,
    });
    return `${h}.${p}.${sig.toString("base64url")}`;
  }
  const sig = crypto.sign("SHA256", signingInput, {
    key: ecPair.privateKey,
    dsaEncoding: "ieee-p1363",
  });
  return `${h}.${p}.${sig.toString("base64url")}`;
}

function computeAtHash(accessToken: string): string {
  return crypto
    .createHash("sha256")
    .update(accessToken, "ascii")
    .digest()
    .subarray(0, 16)
    .toString("base64url");
}

function withEnv(overrides: Record<string, string | undefined>, fn: () => void | Promise<void>): Promise<void> {
  const previous = new Map<string, string | undefined>();
  for (const [k, v] of Object.entries(overrides)) {
    previous.set(k, process.env[k]);
    if (v === undefined) {
      delete process.env[k];
    } else {
      process.env[k] = v;
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [k, v] of previous.entries()) {
        if (v === undefined) {
          delete process.env[k];
        } else {
          process.env[k] = v;
        }
      }
    });
}

test("AUTH-P0-03: verifyOidcJwtWithJwks verifies RS256, PS256, and ES256 tokens and binds at_hash + nonce", async () => {
  const now = Math.floor(Date.now() / 1000);
  const accessClaims = {
    iss: TEST_ISSUER,
    sub: "analyst-01",
    aud: [TEST_API_AUD, TEST_CLIENT_ID],
    azp: TEST_CLIENT_ID,
    typ: "Bearer",
    sid: "sid-abc-123",
    jti: "jti-001",
    iat: now - 5,
    exp: now + 900,
    realm_access: { roles: ["soc_lead"] },
    tenant_id: "11111111-1111-4111-8111-111111111111",
    amr: ["pwd", "totp"],
  };

  for (const [alg, kid] of [
    ["RS256", "rsa-key-1"],
    ["PS256", "rsa-key-1"],
    ["ES256", "ec-key-1"],
  ] as const) {
    const accessToken = signTestJwt({ kid, typ: "JWT" }, accessClaims, alg);
    const verifiedAccess = await verifyOidcJwtWithJwks(accessToken, {
      expectedIssuer: TEST_ISSUER,
      expectedAudience: TEST_API_AUD,
      expectedAzp: TEST_CLIENT_ID,
      tokenUse: "access_token",
      jwksOverride: TEST_JWKS,
      nowEpochSec: now,
    });
    assert.equal(verifiedAccess.alg, alg);
    const principal = extractVerifiedPrincipalFromClaims(verifiedAccess.claims);
    assert.equal(principal.sub, "analyst-01");
    assert.equal(principal.sid, "sid-abc-123");
    assert.equal(principal.jti, "jti-001");
    assert.equal(principal.role, "soc_lead");
    assert.equal(principal.mfaVerified, true);

    const idToken = signTestJwt(
      { kid, typ: "JWT" },
      {
        iss: TEST_ISSUER,
        sub: "analyst-01",
        aud: TEST_CLIENT_ID,
        azp: TEST_CLIENT_ID,
        typ: "ID",
        nonce: "pkce-nonce-xyz-999",
        at_hash: computeAtHash(accessToken),
        iat: now - 5,
        exp: now + 900,
      },
      alg
    );

    const verifiedId = await verifyOidcJwtWithJwks(idToken, {
      expectedIssuer: TEST_ISSUER,
      expectedAudience: TEST_CLIENT_ID,
      expectedAzp: TEST_CLIENT_ID,
      expectedNonce: "pkce-nonce-xyz-999",
      tokenUse: "id_token",
      jwksOverride: TEST_JWKS,
      nowEpochSec: now,
    });
    assert.equal(verifyAtHash(accessToken, String(verifiedId.claims.at_hash), verifiedId.alg), true);
    assert.equal(verifyAtHash(`${accessToken}tampered`, String(verifiedId.claims.at_hash), verifiedId.alg), false);
  }
});

test("AUTH-P0-03 & AUTH-P0-04: rejects alg=none, HS256, tampered signatures, expired tokens, wrong iss/aud/azp/nonce, and token-type confusion", async () => {
  const now = Math.floor(Date.now() / 1000);
  const baseAccess = {
    iss: TEST_ISSUER,
    sub: "analyst-02",
    aud: TEST_API_AUD,
    azp: TEST_CLIENT_ID,
    typ: "Bearer",
    iat: now - 10,
    exp: now + 600,
    realm_access: { roles: ["soc_analyst"] },
  };

  // alg=none rejected
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(signTestJwt({ kid: "rsa-key-1" }, baseAccess, "none"), {
        expectedIssuer: TEST_ISSUER,
        expectedAudience: TEST_API_AUD,
        tokenUse: "access_token",
        jwksOverride: TEST_JWKS,
        nowEpochSec: now,
      }),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "disallowed_jwt_alg"
  );

  // HS256 rejected
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(signTestJwt({ kid: "rsa-key-1" }, baseAccess, "HS256"), {
        expectedIssuer: TEST_ISSUER,
        expectedAudience: TEST_API_AUD,
        tokenUse: "access_token",
        jwksOverride: TEST_JWKS,
        nowEpochSec: now,
      }),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "disallowed_jwt_alg"
  );

  // Tampered payload rejected
  const validRs = signTestJwt({ kid: "rsa-key-1" }, baseAccess, "RS256");
  const [h, , s] = validRs.split(".");
  const forgedPayload = b64urlJson({ ...baseAccess, realm_access: { roles: ["platform_superadmin"] } });
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(`${h}.${forgedPayload}.${s}`, {
        expectedIssuer: TEST_ISSUER,
        expectedAudience: TEST_API_AUD,
        tokenUse: "access_token",
        jwksOverride: TEST_JWKS,
        nowEpochSec: now,
      }),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "invalid_signature"
  );

  // Expired token rejected
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(signTestJwt({ kid: "rsa-key-1" }, { ...baseAccess, exp: now - 120 }, "RS256"), {
        expectedIssuer: TEST_ISSUER,
        expectedAudience: TEST_API_AUD,
        tokenUse: "access_token",
        jwksOverride: TEST_JWKS,
        nowEpochSec: now,
      }),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "token_expired"
  );

  // Wrong issuer rejected
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(
        signTestJwt({ kid: "rsa-key-1" }, { ...baseAccess, iss: "https://evil.idp.invalid/realms/gov" }, "RS256"),
        {
          expectedIssuer: TEST_ISSUER,
          expectedAudience: TEST_API_AUD,
          tokenUse: "access_token",
          jwksOverride: TEST_JWKS,
          nowEpochSec: now,
        }
      ),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "issuer_mismatch"
  );

  // Wrong audience rejected
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(signTestJwt({ kid: "rsa-key-1" }, { ...baseAccess, aud: "other-api" }, "RS256"), {
        expectedIssuer: TEST_ISSUER,
        expectedAudience: TEST_API_AUD,
        tokenUse: "access_token",
        jwksOverride: TEST_JWKS,
        nowEpochSec: now,
      }),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "audience_mismatch"
  );

  // ID token presented as access token rejected (both by typ: ID and by nonce presence)
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(signTestJwt({ kid: "rsa-key-1" }, { ...baseAccess, typ: "ID" }, "RS256"), {
        expectedIssuer: TEST_ISSUER,
        expectedAudience: TEST_API_AUD,
        tokenUse: "access_token",
        jwksOverride: TEST_JWKS,
        nowEpochSec: now,
      }),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "id_token_as_access_token"
  );

  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(
        signTestJwt({ kid: "rsa-key-1" }, { ...baseAccess, nonce: "unexpected-nonce" }, "RS256"),
        {
          expectedIssuer: TEST_ISSUER,
          expectedAudience: TEST_API_AUD,
          tokenUse: "access_token",
          jwksOverride: TEST_JWKS,
          nowEpochSec: now,
        }
      ),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "nonce_in_access_token"
  );

  // Logout token presented as access token rejected
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(
        signTestJwt({ kid: "rsa-key-1", typ: "logout+jwt" }, baseAccess, "RS256"),
        {
          expectedIssuer: TEST_ISSUER,
          expectedAudience: TEST_API_AUD,
          tokenUse: "access_token",
          jwksOverride: TEST_JWKS,
          nowEpochSec: now,
        }
      ),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "wrong_token_type"
  );

  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(
        signTestJwt(
          { kid: "rsa-key-1" },
          { ...baseAccess, events: { "http://schemas.openid.net/event/backchannel-logout": {} } },
          "RS256"
        ),
        {
          expectedIssuer: TEST_ISSUER,
          expectedAudience: TEST_API_AUD,
          tokenUse: "access_token",
          jwksOverride: TEST_JWKS,
          nowEpochSec: now,
        }
      ),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "events_in_access_token"
  );

  // Mismatched nonce in ID token rejected
  await assert.rejects(
    () =>
      verifyOidcJwtWithJwks(
        signTestJwt(
          { kid: "rsa-key-1" },
          {
            iss: TEST_ISSUER,
            sub: "analyst-02",
            aud: TEST_CLIENT_ID,
            typ: "ID",
            nonce: "wrong-nonce",
            exp: now + 600,
          },
          "RS256"
        ),
        {
          expectedIssuer: TEST_ISSUER,
          expectedAudience: TEST_CLIENT_ID,
          expectedNonce: "expected-nonce",
          tokenUse: "id_token",
          jwksOverride: TEST_JWKS,
          nowEpochSec: now,
        }
      ),
    (err: unknown) => err instanceof OidcJwtVerificationError && err.code === "nonce_mismatch"
  );
});

test("AUTH-P0-03: JWKS cache performs single forced refresh on key rotation (unknown kid)", async () => {
  clearConsoleJwksCacheForTests();
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  const rotatedPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const rotatedJwk = {
    ...(rotatedPair.publicKey.export({ format: "jwk" }) as Record<string, unknown>),
    kid: "rsa-key-rotated-2",
    use: "sig",
  };

  globalThis.fetch = (async () => {
    fetchCalls += 1;
    const keys = fetchCalls === 1 ? [rsaJwk] : [rsaJwk, rotatedJwk];
    return new Response(JSON.stringify({ keys }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const now = Math.floor(Date.now() / 1000);
    const jwksUrl = "https://auth.govshield.local/realms/govshield/protocol/openid-connect/certs";

    // Prime cache with rsa-key-1
    const firstToken = signTestJwt(
      { kid: "rsa-key-1" },
      { iss: TEST_ISSUER, sub: "u1", aud: TEST_API_AUD, typ: "Bearer", exp: now + 600 },
      "RS256"
    );
    await verifyOidcJwtWithJwks(firstToken, {
      expectedIssuer: TEST_ISSUER,
      expectedAudience: TEST_API_AUD,
      tokenUse: "access_token",
      jwksUrl,
      nowEpochSec: now,
    });
    assert.equal(fetchCalls, 1);

    // Token signed with rotated key triggers exactly one forced JWKS refresh
    const h = b64urlJson({ kid: "rsa-key-rotated-2", alg: "RS256", typ: "JWT" });
    const p = b64urlJson({ iss: TEST_ISSUER, sub: "u1", aud: TEST_API_AUD, typ: "Bearer", exp: now + 600 });
    const sig = crypto.sign("RSA-SHA256", Buffer.from(`${h}.${p}`, "ascii"), rotatedPair.privateKey);
    const rotatedToken = `${h}.${p}.${sig.toString("base64url")}`;

    const verified = await verifyOidcJwtWithJwks(rotatedToken, {
      expectedIssuer: TEST_ISSUER,
      expectedAudience: TEST_API_AUD,
      tokenUse: "access_token",
      jwksUrl,
      nowEpochSec: now,
    });
    assert.equal(verified.claims.sub, "u1");
    assert.equal(fetchCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
    clearConsoleJwksCacheForTests();
  }
});

test("AUTH-P0-06 & AUTH-P2-03: enforces confidential OIDC client auth, production HTTPS endpoints, and error allowlist", async () => {
  await withEnv(
    {
      NODE_ENV: "production",
      NEXT_PUBLIC_KEYCLOAK_ISSUER: "https://auth.govshield.local/realms/govshield",
      GOVSHIELD_OIDC_INTERNAL_ISSUER: "http://keycloak:8080/realms/govshield",
      GOVSHIELD_OIDC_REDIRECT_URI: "https://console.govshield.local/api/auth/callback",
      GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC: undefined,
      GOVSHIELD_OIDC_CLIENT_SECRET: undefined,
      GOVSHIELD_OIDC_ALLOW_PUBLIC_CLIENT: undefined,
    },
    () => {
      // Plaintext internal OIDC issuer rejected in production by default
      assert.throws(() => resolveOidcRuntimeConfig(), /GOVSHIELD_OIDC_INTERNAL_ISSUER MUST use https:\/\//);

      // Plaintext public issuer rejected even if internal opt-in is true
      process.env.GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC = "true";
      process.env.NEXT_PUBLIC_KEYCLOAK_ISSUER = "http://auth.govshield.local/realms/govshield";
      assert.throws(() => resolveOidcRuntimeConfig(), /OIDC public issuer MUST use https:\/\//);

      // Plaintext redirect URI rejected in production
      process.env.NEXT_PUBLIC_KEYCLOAK_ISSUER = "https://auth.govshield.local/realms/govshield";
      process.env.GOVSHIELD_OIDC_REDIRECT_URI = "http://console.govshield.local/api/auth/callback";
      assert.throws(() => resolveOidcRuntimeConfig(), /GOVSHIELD_OIDC_REDIRECT_URI MUST use https:\/\//);

      // Valid production TLS config resolves publicOrigin cleanly
      process.env.GOVSHIELD_OIDC_REDIRECT_URI = "https://console.govshield.local/api/auth/callback";
      process.env.GOVSHIELD_OIDC_INTERNAL_ISSUER = "https://keycloak.internal:8443/realms/govshield";
      delete process.env.GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC;
      const cfg = resolveOidcRuntimeConfig();
      assert.equal(cfg.publicOrigin, "https://console.govshield.local");
      assert.equal(cfg.jwksUrl, "https://keycloak.internal:8443/realms/govshield/protocol/openid-connect/certs");

      // Confidential client auth fails closed when GOVSHIELD_OIDC_CLIENT_SECRET omitted in production
      assert.throws(
        () => buildOidcClientAuthHeaders(cfg),
        /GOVSHIELD_OIDC_CLIENT_SECRET is required/
      );

      // Confidential client auth emits RFC 6749 Basic header when secret configured
      const authHeaders = buildOidcClientAuthHeaders({
        clientId: "govshield-console",
        clientSecret: "super-secret-console-cred",
      });
      const expectedBasic = Buffer.from("govshield-console:super-secret-console-cred", "utf8").toString("base64");
      assert.equal(authHeaders.Authorization, `Basic ${expectedBasic}`);
    }
  );

  // Error sanitization allowlist prevents arbitrary query-param reflection
  assert.equal(sanitizeOidcErrorCode("access_denied"), "access_denied");
  assert.equal(sanitizeOidcErrorCode("login_required"), "login_required");
  assert.equal(sanitizeOidcErrorCode("<script>alert(1)</script>"), "oidc_callback_error");
  assert.equal(sanitizeOidcErrorCode("arbitrary_attacker_message"), "oidc_callback_error");
  assert.equal(sanitizeOidcErrorCode(null), "oidc_callback_error");
});

test("AUTH-P0-03/04/06 route invariants: callback, refresh, and logout enforce cryptographic verification and confidential client auth", () => {
  const callbackSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../src/app/api/auth/callback/route.ts"),
    "utf8"
  );
  const refreshSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../src/app/api/auth/refresh/route.ts"),
    "utf8"
  );
  const logoutSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../src/app/api/auth/logout/route.ts"),
    "utf8"
  );

  // Callback must NEVER rely on unsafe JWT decoding; must verify both id_token and access_token cryptographically
  assert.equal(callbackSrc.includes("decodeJwtPayloadUnsafe"), false);
  assert.ok(callbackSrc.includes("verifyOidcJwtWithJwks"));
  assert.ok(callbackSrc.includes("verifyAtHash"));
  assert.ok(callbackSrc.includes("buildOidcClientAuthHeaders"));
  assert.ok(callbackSrc.includes("sanitizeOidcErrorCode"));
  assert.ok(callbackSrc.includes("cfg.publicOrigin"));
  assert.ok(callbackSrc.includes("sessionStartedAtEpochSec"));

  // Refresh must check revocation before refresh, enforce 8h ceiling, and verify refreshed tokens cryptographically
  assert.equal(refreshSrc.includes("decodeJwtPayloadUnsafe"), false);
  assert.ok(refreshSrc.includes("isConsoleSessionRevoked"));
  assert.ok(refreshSrc.includes("MAX_ABSOLUTE_SESSION_SECONDS"));
  assert.ok(refreshSrc.includes("verifyOidcJwtWithJwks"));
  assert.ok(refreshSrc.includes("buildOidcClientAuthHeaders"));
  assert.ok(refreshSrc.includes("principal.sub !== existing.sub"));
  assert.ok(refreshSrc.includes("principal.sid !== existing.sid"));

  // Logout must authenticate confidential client when calling IdP logout endpoint
  assert.ok(logoutSrc.includes("buildOidcClientAuthHeaders"));
});
