import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  OidcJwtVerificationError,
  extractVerifiedPrincipalFromClaims,
  verifyAtHash,
  verifyOidcJwtWithJwks,
} from "@/lib/oidcCrypto";
import {
  ConsoleRevocationStoreUnavailableError,
  MAX_ABSOLUTE_SESSION_SECONDS,
  PKCE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  buildOidcClientAuthHeaders,
  buildSetCookieHeader,
  consumePkceStateOnceAsync,
  resolveCookieName,
  resolveOidcRuntimeConfig,
  sanitizeOidcErrorCode,
  sealJsonCookie,
  unsealPkceCookieFromHeader,
  type OidcSessionPayload,
} from "@/lib/oidcSession";

function clearPkceCookies(headers: Headers, secureCookie: boolean): void {
  headers.append("Set-Cookie", buildSetCookieHeader(PKCE_COOKIE_NAME, "", 0, secureCookie));
  if (secureCookie) {
    headers.append(
      "Set-Cookie",
      buildSetCookieHeader(resolveCookieName(PKCE_COOKIE_NAME, true), "", 0, true)
    );
  }
}

function redirectWithError(
  publicOrigin: string,
  code: string,
  secureCookie: boolean
): NextResponse {
  const url = new URL("/", publicOrigin);
  url.searchParams.set("auth_error", sanitizeOidcErrorCode(code));
  const res = NextResponse.redirect(url.toString(), { status: 302 });
  res.headers.set("Cache-Control", "no-store, max-age=0");
  // Always clear PKCE transaction cookies on error to prevent replay
  clearPkceCookies(res.headers, secureCookie);
  return res;
}

export async function GET(request: Request) {
  const cfg = resolveOidcRuntimeConfig(request);
  const reqUrl = new URL(request.url);
  const errorParam = reqUrl.searchParams.get("error");
  if (errorParam) {
    return redirectWithError(cfg.publicOrigin, errorParam, cfg.secureCookie);
  }

  const code = reqUrl.searchParams.get("code");
  const state = reqUrl.searchParams.get("state");
  if (!code || !state) {
    return redirectWithError(cfg.publicOrigin, "missing_authorization_code", cfg.secureCookie);
  }

  const tx = unsealPkceCookieFromHeader(request.headers.get("cookie"));
  if (!tx) {
    return redirectWithError(cfg.publicOrigin, "invalid_or_expired_pkce_state", cfg.secureCookie);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec - tx.createdAtEpochSec > 300) {
    return redirectWithError(cfg.publicOrigin, "pkce_transaction_expired", cfg.secureCookie);
  }

  const stateA = Buffer.from(state, "utf8");
  const stateB = Buffer.from(tx.state, "utf8");
  if (stateA.length !== stateB.length || !crypto.timingSafeEqual(stateA, stateB)) {
    return redirectWithError(cfg.publicOrigin, "csrf_state_mismatch", cfg.secureCookie);
  }

  // AUTH-P1-01: Enforce atomic server-side one-time PKCE state redemption across all replicas
  try {
    const firstUse = await consumePkceStateOnceAsync(tx.state, 300);
    if (!firstUse) {
      return redirectWithError(cfg.publicOrigin, "pkce_state_replayed", cfg.secureCookie);
    }
  } catch (err) {
    const codeName =
      err instanceof ConsoleRevocationStoreUnavailableError
        ? "revocation_store_unavailable"
        : "oidc_callback_error";
    return redirectWithError(cfg.publicOrigin, codeName, cfg.secureCookie);
  }

  try {
    let authHeaders: Record<string, string>;
    try {
      authHeaders = buildOidcClientAuthHeaders(cfg);
    } catch {
      return redirectWithError(cfg.publicOrigin, "oidc_client_secret_unconfigured", cfg.secureCookie);
    }

    const tokenEndpoint = `${cfg.internalTokenIssuer}/protocol/openid-connect/token`;
    const form = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: cfg.clientId,
      code,
      redirect_uri: tx.redirectUri,
      code_verifier: tx.codeVerifier,
    });

    const tokenRes = await fetch(tokenEndpoint, {
      method: "POST",
      headers: authHeaders,
      body: form.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!tokenRes.ok) {
      return redirectWithError(cfg.publicOrigin, "token_exchange_failed", cfg.secureCookie);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      id_token?: string;
      expires_in?: number;
    };

    if (!tokenData.access_token) {
      return redirectWithError(cfg.publicOrigin, "missing_access_token", cfg.secureCookie);
    }
    if (!tokenData.id_token) {
      return redirectWithError(cfg.publicOrigin, "missing_id_token", cfg.secureCookie);
    }

    // AUTH-P0-03: Cryptographically verify id_token (RS256/PS256/ES256, iss, aud, azp, exp, nonce)
    let verifiedId: Awaited<ReturnType<typeof verifyOidcJwtWithJwks>>;
    try {
      verifiedId = await verifyOidcJwtWithJwks(tokenData.id_token, {
        expectedIssuer: cfg.issuer,
        expectedAudience: cfg.clientId,
        expectedAzp: cfg.clientId,
        expectedNonce: tx.nonce,
        tokenUse: "id_token",
        jwksUrl: cfg.jwksUrl,
        nowEpochSec: nowSec,
      });
    } catch {
      return redirectWithError(cfg.publicOrigin, "id_token_verification_failed", cfg.secureCookie);
    }

    // Verify OIDC Core §3.1.3.6 at_hash binding when provided in id_token
    if (typeof verifiedId.claims.at_hash === "string" && verifiedId.claims.at_hash.trim()) {
      if (!verifyAtHash(tokenData.access_token, verifiedId.claims.at_hash, verifiedId.alg)) {
        return redirectWithError(cfg.publicOrigin, "at_hash_mismatch", cfg.secureCookie);
      }
    }

    // AUTH-P0-03: Cryptographically verify access_token against Keycloak JWKS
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
      return redirectWithError(cfg.publicOrigin, "access_token_verification_failed", cfg.secureCookie);
    }

    if (verifiedAccess.claims.sub !== verifiedId.claims.sub) {
      return redirectWithError(cfg.publicOrigin, "token_subject_mismatch", cfg.secureCookie);
    }

    let principal: ReturnType<typeof extractVerifiedPrincipalFromClaims>;
    try {
      principal = extractVerifiedPrincipalFromClaims(verifiedAccess.claims);
    } catch (err) {
      const codeName =
        err instanceof OidcJwtVerificationError ? "invalid_access_token_claims" : "oidc_callback_error";
      return redirectWithError(cfg.publicOrigin, codeName, cfg.secureCookie);
    }

    const idSid =
      typeof verifiedId.claims.sid === "string" && verifiedId.claims.sid.trim()
        ? verifiedId.claims.sid.trim()
        : undefined;
    const ttlSeconds = Math.max(
      60,
      Math.min(
        Number(tokenData.expires_in || principal.expiresAtEpochSec - nowSec || 900),
        MAX_ABSOLUTE_SESSION_SECONDS
      )
    );

    const session: OidcSessionPayload = {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      idToken: tokenData.id_token,
      expiresAtEpochSec: Math.min(principal.expiresAtEpochSec, nowSec + ttlSeconds),
      issuedAtEpochSec: principal.issuedAtEpochSec,
      sessionStartedAtEpochSec: nowSec,
      sub: principal.sub,
      sid: principal.sid || idSid,
      jti: principal.jti,
      role: principal.role,
      tenantId: principal.tenantId,
      mfaVerified: principal.mfaVerified,
    };

    const dest = new URL("/", cfg.publicOrigin);
    const response = NextResponse.redirect(dest.toString(), { status: 302 });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    clearPkceCookies(response.headers, cfg.secureCookie);
    response.headers.append(
      "Set-Cookie",
      buildSetCookieHeader(
        resolveCookieName(SESSION_COOKIE_NAME, cfg.secureCookie),
        sealJsonCookie(session, undefined, "session"),
        ttlSeconds,
        cfg.secureCookie
      )
    );
    return response;
  } catch {
    return redirectWithError(cfg.publicOrigin, "oidc_callback_error", cfg.secureCookie);
  }
}
