import {
  ConsoleRevocationStoreUnavailableError,
  appendClearAuthCookies,
  buildOidcClientAuthHeaders,
  resolveOidcRuntimeConfig,
  revokeConsoleSessionJtiAsync,
  revokeConsoleSessionSidAsync,
  revokeConsoleSessionSubAsync,
  unsealSessionCookieFromHeader,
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
  const existing = unsealSessionCookieFromHeader(request.headers.get("cookie"));
  let revocationStoreDegraded = false;

  if (existing) {
    const sid = existing.sid?.trim() || "";
    const jti = existing.jti?.trim() || "";

    // Immediately revoke BFF + FastAPI session across all replicas via shared Redis store
    try {
      if (sid) {
        await revokeConsoleSessionSidAsync(sid, 86400);
      }
      if (jti) {
        await revokeConsoleSessionJtiAsync(jti, 86400);
      }
      if (allDevices && existing.sub) {
        await revokeConsoleSessionSubAsync(existing.sub, Math.floor(Date.now() / 1000), 86400);
      }
    } catch (err) {
      if (err instanceof ConsoleRevocationStoreUnavailableError) {
        revocationStoreDegraded = true;
      }
    }

    // Best-effort upstream FastAPI JTI revocation + WORM audit logging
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

  // Best-effort RP-initiated back-channel refresh token & session revocation in Keycloak
  if (existing?.refreshToken) {
    try {
      const authHeaders = buildOidcClientAuthHeaders(cfg);
      const form = new URLSearchParams({
        client_id: cfg.clientId,
        refresh_token: existing.refreshToken,
      });
      if (existing.idToken) {
        form.set("id_token_hint", existing.idToken);
      }
      await fetch(`${cfg.internalTokenIssuer}/protocol/openid-connect/logout`, {
        method: "POST",
        headers: authHeaders,
        body: form.toString(),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Proceed to clear browser session cookies even if IdP is unreachable
    }
  }

  const response = jsonNoStore(
    {
      signedOut: true,
      scope: allDevices ? "all_devices" : "current_session",
      distributedRevocationSynced: !revocationStoreDegraded,
    },
    revocationStoreDegraded ? 503 : 200
  );
  response.headers.set("Clear-Site-Data", '"cookies"');
  appendClearAuthCookies(response.headers, cfg.secureCookie);
  return response;
}
