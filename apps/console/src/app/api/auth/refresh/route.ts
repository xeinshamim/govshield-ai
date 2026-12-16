import { parseJwtDisplayClaims } from "@/lib/contracts";
import {
  SESSION_COOKIE_NAME,
  buildSetCookieHeader,
  parseCookieHeader,
  resolveOidcRuntimeConfig,
  sealJsonCookie,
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
  if (!existing?.refreshToken) {
    return jsonNoStore({ detail: "No refreshable SSO session active." }, 401);
  }

  try {
    const tokenEndpoint = `${cfg.internalTokenIssuer}/protocol/openid-connect/token`;
    const form = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: cfg.clientId,
      refresh_token: existing.refreshToken,
    });

    const tokenRes = await fetch(tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: form.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!tokenRes.ok) {
      return jsonNoStore({ detail: "SSO token refresh rejected by Keycloak." }, 401);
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

    const parsed = parseJwtDisplayClaims(tokenData.access_token);
    if (!parsed.ok) {
      return jsonNoStore({ detail: parsed.error }, 401);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const ttlSeconds = Math.max(60, Math.min(Number(tokenData.expires_in || 900), 28800));
    const updated: OidcSessionPayload = {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || existing.refreshToken,
      idToken: tokenData.id_token || existing.idToken,
      expiresAtEpochSec: nowSec + ttlSeconds,
      sub: parsed.claims.sub,
      role: parsed.claims.role,
      tenantId: parsed.claims.tenantId,
      mfaVerified: parsed.claims.mfaVerified,
    };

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
      buildSetCookieHeader(SESSION_COOKIE_NAME, sealJsonCookie(updated), ttlSeconds, cfg.secureCookie)
    );
    return response;
  } catch {
    return jsonNoStore({ detail: "Unable to contact Keycloak token endpoint for refresh." }, 502);
  }
}
