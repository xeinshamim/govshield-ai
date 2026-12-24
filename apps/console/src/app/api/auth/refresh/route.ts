import {
  extractVerifiedPrincipalFromClaims,
  verifyOidcJwtWithJwks,
} from "@/lib/oidcCrypto";
import {
  ConsoleRevocationStoreUnavailableError,
  MAX_ABSOLUTE_SESSION_SECONDS,
  SESSION_COOKIE_NAME,
  appendClearAuthCookies,
  buildOidcClientAuthHeaders,
  buildSetCookieHeader,
  isConsoleSessionRevokedAsync,
  resolveCookieName,
  resolveOidcRuntimeConfig,
  sealJsonCookie,
  unsealSessionCookieFromHeader,
  type OidcSessionPayload,
} from "@/lib/oidcSession";
import { jsonNoStore, verifyConsoleMutationOrigin } from "@/lib/upstream";

function unauthorizedAndClear(detail: string, secureCookie: boolean, status = 401) {
  const res = jsonNoStore({ detail }, status);
  appendClearAuthCookies(res.headers, secureCookie);
  return res;
}

export async function POST(request: Request) {
  const csrfError = verifyConsoleMutationOrigin(request);
  if (csrfError) {
    return jsonNoStore({ detail: csrfError }, 403);
  }

  const cfg = resolveOidcRuntimeConfig(request);
  const existing = unsealSessionCookieFromHeader(request.headers.get("cookie"));
  if (!existing?.refreshToken) {
    return jsonNoStore({ detail: "No refreshable SSO session active." }, 401);
  }

  // AUTH-P0-04 / AUTH-P1-02: Check distributed multi-replica revocation BEFORE calling Keycloak refresh
  try {
    if (await isConsoleSessionRevokedAsync(existing)) {
      return unauthorizedAndClear("SSO session has been revoked. Please sign in again.", cfg.secureCookie);
    }
  } catch (err) {
    if (err instanceof ConsoleRevocationStoreUnavailableError) {
      return jsonNoStore(
        { detail: "Distributed session revocation store unavailable; refresh blocked." },
        503
      );
    }
    throw err;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const sessionStartedAt = existing.sessionStartedAtEpochSec ?? existing.issuedAtEpochSec ?? nowSec;
  const absoluteExpiresAt = sessionStartedAt + MAX_ABSOLUTE_SESSION_SECONDS;
  if (nowSec >= absoluteExpiresAt) {
    return unauthorizedAndClear(
      "Absolute SSO session lifetime exceeded (8 hours). Please sign in again.",
      cfg.secureCookie
    );
  }

  try {
    let authHeaders: Record<string, string>;
    try {
      authHeaders = buildOidcClientAuthHeaders(cfg);
    } catch {
      return jsonNoStore({ detail: "OIDC confidential client secret is not configured." }, 503);
    }

    const tokenEndpoint = `${cfg.internalTokenIssuer}/protocol/openid-connect/token`;
    const form = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: cfg.clientId,
      refresh_token: existing.refreshToken,
    });

    const tokenRes = await fetch(tokenEndpoint, {
      method: "POST",
      headers: authHeaders,
      body: form.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!tokenRes.ok) {
      return unauthorizedAndClear("SSO token refresh rejected by Keycloak.", cfg.secureCookie);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      id_token?: string;
      expires_in?: number;
    };
    if (!tokenData.access_token) {
      return jsonNoStore({ detail: "Keycloak refresh response omitted access_token." }, 502);
    }

    // AUTH-P0-04: Cryptographically verify refreshed access_token against Keycloak JWKS
    let verifiedAccess: Awaited<ReturnType<typeof verifyOidcJwtWithJwks>>;
    try {
      verifiedAccess = await verifyOidcJwtWithJwks(tokenData.access_token, {
        expectedIssuer: cfg.issuer,
        expectedAudience: cfg.apiAudience,
        expectedAzp: cfg.clientId,
        tokenUse: "access_token",
        jwksUrl: cfg.jwksUrl,
        nowEpochSec: nowSec,
      });
    } catch {
      return unauthorizedAndClear(
        "Refreshed access token failed cryptographic OIDC verification.",
        cfg.secureCookie
      );
    }

    // If Keycloak returned a refreshed id_token, verify it cryptographically as well
    if (tokenData.id_token) {
      try {
        const verifiedId = await verifyOidcJwtWithJwks(tokenData.id_token, {
          expectedIssuer: cfg.issuer,
          expectedAudience: cfg.clientId,
          expectedAzp: cfg.clientId,
          tokenUse: "id_token",
          jwksUrl: cfg.jwksUrl,
          nowEpochSec: nowSec,
        });
        if (verifiedId.claims.sub !== verifiedAccess.claims.sub) {
          return unauthorizedAndClear("Refreshed id_token subject mismatch.", cfg.secureCookie);
        }
      } catch {
        return unauthorizedAndClear(
          "Refreshed id_token failed cryptographic OIDC verification.",
          cfg.secureCookie
        );
      }
    }

    const principal = extractVerifiedPrincipalFromClaims(verifiedAccess.claims);

    // Enforce strict subject & session continuity across refresh
    if (principal.sub !== existing.sub) {
      return unauthorizedAndClear("Refreshed token subject does not match active session.", cfg.secureCookie);
    }
    if (existing.sid && principal.sid && principal.sid !== existing.sid) {
      return unauthorizedAndClear("Refreshed token session identifier mismatch.", cfg.secureCookie);
    }

    const remainingAbsoluteSec = Math.max(60, absoluteExpiresAt - nowSec);
    const requestedTtl = Math.max(
      60,
      Math.min(
        Number(tokenData.expires_in || principal.expiresAtEpochSec - nowSec || 900),
        MAX_ABSOLUTE_SESSION_SECONDS
      )
    );
    const ttlSeconds = Math.min(requestedTtl, remainingAbsoluteSec);

    const updated: OidcSessionPayload = {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || existing.refreshToken,
      idToken: tokenData.id_token || existing.idToken,
      expiresAtEpochSec: Math.min(principal.expiresAtEpochSec, nowSec + ttlSeconds, absoluteExpiresAt),
      issuedAtEpochSec: principal.issuedAtEpochSec,
      sessionStartedAtEpochSec: sessionStartedAt,
      sub: principal.sub,
      sid: principal.sid || existing.sid,
      jti: principal.jti,
      role: principal.role,
      tenantId: principal.tenantId,
      mfaVerified: principal.mfaVerified,
    };

    try {
      if (await isConsoleSessionRevokedAsync(updated)) {
        return unauthorizedAndClear("Refreshed SSO session is revoked.", cfg.secureCookie);
      }
    } catch (err) {
      if (err instanceof ConsoleRevocationStoreUnavailableError) {
        return jsonNoStore(
          { detail: "Distributed session revocation store unavailable; refresh blocked." },
          503
        );
      }
      throw err;
    }

    const response = jsonNoStore(
      {
        authenticated: true,
        principal: {
          sub: updated.sub,
          role: updated.role,
          tenantId: updated.tenantId,
          mfaVerified: updated.mfaVerified,
          expiresAtEpochSec: updated.expiresAtEpochSec,
        },
      },
      200
    );
    response.headers.append(
      "Set-Cookie",
      buildSetCookieHeader(
        resolveCookieName(SESSION_COOKIE_NAME, cfg.secureCookie),
        sealJsonCookie(updated, undefined, "session"),
        ttlSeconds,
        cfg.secureCookie
      )
    );
    return response;
  } catch {
    return jsonNoStore({ detail: "Unable to contact Keycloak token endpoint for refresh." }, 502);
  }
}
