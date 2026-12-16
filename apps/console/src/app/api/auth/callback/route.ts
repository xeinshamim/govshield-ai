import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { parseJwtDisplayClaims } from "@/lib/contracts";
import {
  PKCE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  buildSetCookieHeader,
  parseCookieHeader,
  resolveOidcRuntimeConfig,
  sealJsonCookie,
  unsealJsonCookie,
  type OidcSessionPayload,
  type PkceTransactionPayload,
} from "@/lib/oidcSession";
import { fetchControlPlane } from "@/lib/upstream";

function redirectWithError(request: Request, code: string): NextResponse {
  const url = new URL("/", request.url);
  url.searchParams.set("auth_error", code);
  const res = NextResponse.redirect(url.toString(), { status: 302 });
  res.headers.set("Cache-Control", "no-store, max-age=0");
  return res;
}

export async function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const errorParam = reqUrl.searchParams.get("error");
  if (errorParam) {
    return redirectWithError(request, errorParam);
  }

  const code = reqUrl.searchParams.get("code");
  const state = reqUrl.searchParams.get("state");
  if (!code || !state) {
    return redirectWithError(request, "missing_authorization_code");
  }

  const cfg = resolveOidcRuntimeConfig(request);
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const tx = unsealJsonCookie<PkceTransactionPayload>(cookies[PKCE_COOKIE_NAME]);
  if (!tx) {
    return redirectWithError(request, "invalid_or_expired_pkce_state");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec - tx.createdAtEpochSec > 300) {
    return redirectWithError(request, "pkce_transaction_expired");
  }

  const stateA = Buffer.from(state, "utf8");
  const stateB = Buffer.from(tx.state, "utf8");
  if (stateA.length !== stateB.length || !crypto.timingSafeEqual(stateA, stateB)) {
    return redirectWithError(request, "csrf_state_mismatch");
  }

  try {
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
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: form.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!tokenRes.ok) {
      return redirectWithError(request, "token_exchange_failed");
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      id_token?: string;
      expires_in?: number;
    };

    if (!tokenData.access_token) {
      return redirectWithError(request, "missing_access_token");
    }

    // Authoritatively verify signature, audience, role, and MFA claims against Control Plane API
    const verifyRes = await fetchControlPlane("/api/v1/rules", {
      method: "GET",
      authorization: `Bearer ${tokenData.access_token}`,
    });
    if (!verifyRes.ok) {
      return redirectWithError(request, `control_plane_rejected_${verifyRes.status}`);
    }

    const parsed = parseJwtDisplayClaims(tokenData.access_token);
    if (!parsed.ok) {
      return redirectWithError(request, "invalid_access_token_claims");
    }

    const ttlSeconds = Math.max(60, Math.min(Number(tokenData.expires_in || 900), 28800));
    const session: OidcSessionPayload = {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      idToken: tokenData.id_token,
      expiresAtEpochSec: nowSec + ttlSeconds,
      sub: parsed.claims.sub,
      role: parsed.claims.role,
      tenantId: parsed.claims.tenantId,
      mfaVerified: parsed.claims.mfaVerified,
    };

    const dest = new URL("/", request.url);
    const response = NextResponse.redirect(dest.toString(), { status: 302 });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.append(
      "Set-Cookie",
      buildSetCookieHeader(PKCE_COOKIE_NAME, "", 0, cfg.secureCookie)
    );
    response.headers.append(
      "Set-Cookie",
      buildSetCookieHeader(SESSION_COOKIE_NAME, sealJsonCookie(session), ttlSeconds, cfg.secureCookie)
    );
    return response;
  } catch {
    return redirectWithError(request, "oidc_callback_error");
  }
}
