import {
  PKCE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  buildSetCookieHeader,
  parseCookieHeader,
  resolveOidcRuntimeConfig,
  unsealJsonCookie,
  type OidcSessionPayload,
} from "@/lib/oidcSession";
import { jsonNoStore, verifyConsoleMutationOrigin } from "@/lib/upstream";

export async function POST(request: Request) {
  const csrfError = verifyConsoleMutationOrigin(request);
  if (csrfError) {
    return jsonNoStore({ detail: csrfError }, 403);
  }

  const cfg = resolveOidcRuntimeConfig(request);
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const existing = unsealJsonCookie<OidcSessionPayload>(cookies[SESSION_COOKIE_NAME]);

  // Best-effort RP-initiated back-channel refresh token revocation in Keycloak
  if (existing?.refreshToken) {
    try {
      const form = new URLSearchParams({
        client_id: cfg.clientId,
        refresh_token: existing.refreshToken,
      });
      await fetch(`${cfg.internalTokenIssuer}/protocol/openid-connect/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Proceed to clear browser session cookies even if IdP is unreachable
    }
  }

  const response = jsonNoStore({ signedOut: true }, 200);
  response.headers.append(
    "Set-Cookie",
    buildSetCookieHeader(SESSION_COOKIE_NAME, "", 0, cfg.secureCookie)
  );
  response.headers.append(
    "Set-Cookie",
    buildSetCookieHeader(PKCE_COOKIE_NAME, "", 0, cfg.secureCookie)
  );
  return response;
}
