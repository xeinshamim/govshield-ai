import { NextResponse } from "next/server";
import {
  PKCE_COOKIE_NAME,
  buildSetCookieHeader,
  generatePkcePair,
  resolveCookieName,
  resolveOidcRuntimeConfig,
  sealJsonCookie,
  type PkceTransactionPayload,
} from "@/lib/oidcSession";

export async function GET(request: Request) {
  try {
    const cfg = resolveOidcRuntimeConfig(request);
    const pkce = generatePkcePair();

    const tx: PkceTransactionPayload = {
      state: pkce.state,
      nonce: pkce.nonce,
      codeVerifier: pkce.codeVerifier,
      redirectUri: cfg.redirectUri,
      createdAtEpochSec: Math.floor(Date.now() / 1000),
    };

    const authorizeUrl = new URL(`${cfg.issuer}/protocol/openid-connect/auth`);
    authorizeUrl.searchParams.set("client_id", cfg.clientId);
    authorizeUrl.searchParams.set("response_type", "code");
    authorizeUrl.searchParams.set("scope", "openid profile email");
    authorizeUrl.searchParams.set("redirect_uri", cfg.redirectUri);
    authorizeUrl.searchParams.set("state", pkce.state);
    authorizeUrl.searchParams.set("nonce", pkce.nonce);
    authorizeUrl.searchParams.set("code_challenge", pkce.codeChallenge);
    authorizeUrl.searchParams.set("code_challenge_method", "S256");

    const response = NextResponse.redirect(authorizeUrl.toString(), { status: 302 });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.append(
      "Set-Cookie",
      buildSetCookieHeader(
        resolveCookieName(PKCE_COOKIE_NAME, cfg.secureCookie),
        sealJsonCookie(tx, undefined, "pkce"),
        300,
        cfg.secureCookie
      )
    );
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "OIDC login configuration error.";
    return NextResponse.json(
      { detail: message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
