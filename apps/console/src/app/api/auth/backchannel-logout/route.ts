import {
  OidcJwtVerificationError,
  verifyOidcLogoutTokenWithJwks,
} from "@/lib/oidcCrypto";
import {
  ConsoleRevocationStoreUnavailableError,
  resolveOidcRuntimeConfig,
  revokeConsoleSessionJtiAsync,
  revokeConsoleSessionSidAsync,
  revokeConsoleSessionSubAsync,
} from "@/lib/oidcSession";
import { getUpstreamApiBaseUrl, jsonNoStore } from "@/lib/upstream";

/**
 * OpenID Connect Back-Channel Logout 1.0 receiver for Track A Console BFF (Phase 2 AUTH-P1-02 / AUTH-P1-03).
 * Matches Keycloak realm configuration:
 *   backchannel.logout.url = https://console.govshield.local/api/auth/backchannel-logout
 *
 * Security flow (Fail-Closed, Zero Unsafe Decode):
 *   1. Validates application/x-www-form-urlencoded `logout_token=<jwt>`.
 *   2. Cryptographically verifies `logout_token` locally against Keycloak JWKS (RS256/PS256/ES256,
 *      iss, aud, events, iat freshness, jti, no nonce) AND delegates to upstream FastAPI
 *      `POST /api/v1/auth/backchannel-logout` for API-tier anti-replay & revocation.
 *   3. Revokes verified `sid`, `sub` (when `sid` omitted), and `jti` across ALL Console + FastAPI
 *      replicas via the shared distributed Redis revocation store.
 */
export async function POST(request: Request) {
  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/x-www-form-urlencoded")) {
    return jsonNoStore(
      { detail: "Content-Type must be application/x-www-form-urlencoded." },
      400
    );
  }

  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 32 * 1024) {
    return jsonNoStore({ detail: "Invalid backchannel logout payload." }, 400);
  }

  const params = new URLSearchParams(rawBody);
  const tokens = params.getAll("logout_token").map((t) => t.trim()).filter(Boolean);
  if (tokens.length !== 1) {
    return jsonNoStore(
      { detail: "Exactly one non-empty logout_token field is required." },
      400
    );
  }
  const logoutToken = tokens[0];

  const cfg = resolveOidcRuntimeConfig(request);
  let verified: Awaited<ReturnType<typeof verifyOidcLogoutTokenWithJwks>>;
  try {
    verified = await verifyOidcLogoutTokenWithJwks(logoutToken, {
      expectedIssuer: cfg.issuer,
      expectedAudiences: [cfg.clientId, cfg.apiAudience],
      jwksUrl: cfg.jwksUrl,
    });
  } catch (err) {
    const detail =
      err instanceof OidcJwtVerificationError
        ? err.message
        : "logout_token cryptographic verification failed.";
    return jsonNoStore({ detail }, 400);
  }

  const upstreamBase = getUpstreamApiBaseUrl();
  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(`${upstreamBase}/api/v1/auth/backchannel-logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({ logout_token: logoutToken }).toString(),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return jsonNoStore(
      { detail: "Upstream OIDC logout verification service unavailable." },
      503
    );
  }

  if (!upstreamResponse.ok) {
    const errBody = await upstreamResponse.json().catch(() => ({ detail: "Invalid logout_token." }));
    return jsonNoStore(
      { detail: (errBody as { detail?: string }).detail || "logout_token verification failed." },
      upstreamResponse.status >= 400 && upstreamResponse.status < 500 ? 400 : 502
    );
  }

  // Persist verified revocations into shared distributed store across all Console replicas
  try {
    if (verified.sid) {
      await revokeConsoleSessionSidAsync(verified.sid, 86400);
    } else if (verified.sub) {
      await revokeConsoleSessionSubAsync(verified.sub, verified.iat, 86400);
    }
    await revokeConsoleSessionJtiAsync(verified.jti, 86400);
  } catch (err) {
    if (err instanceof ConsoleRevocationStoreUnavailableError) {
      return jsonNoStore(
        { detail: "Distributed session revocation store is unavailable." },
        503
      );
    }
    throw err;
  }

  return jsonNoStore(
    {
      status: "revoked",
      sidRevoked: Boolean(verified.sid),
      subRevoked: Boolean(!verified.sid && verified.sub),
      jtiRevoked: Boolean(verified.jti),
    },
    200
  );
}
