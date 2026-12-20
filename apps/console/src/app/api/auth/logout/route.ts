import {
  PKCE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  buildSetCookieHeader,
  decodeJwtPayloadUnsafe,
  parseCookieHeader,
  resolveOidcRuntimeConfig,
  revokeConsoleSessionSid,
  revokeConsoleSessionSub,
  unsealJsonCookie,
  type OidcSessionPayload,
} from "@/lib/oidcSession";
import { getUpstreamApiBaseUrl, jsonNoStore, verifyConsoleMutationOrigin } from "@/lib/upstream";

export async function POST(request: Request) {
  const csrfError = verifyConsoleMutationOrigin(request);
  if (csrfError) {
    return jsonNoStore({ detail: csrfError }, 403);
  }

  let allDevices = false;
  try {
    const body = (await request.json().catch(() => ({}))) as { allDevices?: boolean };
    allDevices = Boolean(body?.allDevices);
  } catch {
    allDevices = false;
  }

  const cfg = resolveOidcRuntimeConfig(request);
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const existing = unsealJsonCookie<OidcSessionPayload>(cookies[SESSION_COOKIE_NAME]);

  if (existing) {
    const tokenClaims = decodeJwtPayloadUnsafe(existing.accessToken);
    const sid = existing.sid || (typeof tokenClaims?.sid === "string" ? tokenClaims.sid : "");
    const jti = existing.jti || (typeof tokenClaims?.jti === "string" ? tokenClaims.jti : "");

    // Immediately revoke BFF session in server memory
    if (sid) {
      revokeConsoleSessionSid(sid, 86400);
    }
    if (allDevices && existing.sub) {
      revokeConsoleSessionSub(existing.sub);
    }

    // Best-effort upstream FastAPI JTI revocation across replicas via Redis
    if (jti && existing.accessToken) {
      try {
        const upstreamBase = getUpstreamApiBaseUrl();
        await fetch(`${upstreamBase}/api/v1/auth/revoke`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${existing.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ jti, ttl_seconds: 86400 }),
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        // Proceed with IdP logout and cookie clearing
      }
    }
  }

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

  const response = jsonNoStore(
    { signedOut: true, scope: allDevices ? "all_devices" : "current_session" },
    200
  );
  response.headers.set("Clear-Site-Data", '"cookies"');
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
