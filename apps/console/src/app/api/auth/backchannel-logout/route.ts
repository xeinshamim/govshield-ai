import {
  decodeJwtPayloadUnsafe,
  revokeConsoleSessionSid,
  revokeConsoleSessionSub,
} from "@/lib/oidcSession";
import { getUpstreamApiBaseUrl, jsonNoStore } from "@/lib/upstream";

/**
 * OpenID Connect Back-Channel Logout 1.0 receiver for Track A Console BFF.
 * Matches Keycloak realm configuration:
 *   backchannel.logout.url = https://console.govshield.local/api/auth/backchannel-logout
 *
 * Security flow (Fail-Closed):
 *   1. Validates application/x-www-form-urlencoded `logout_token=<jwt>`.
 *   2. Delegates cryptographic JWKS signature, issuer, audience, events, and nonce-absence
 *      verification + distributed Redis `sid`/`jti` revocation to upstream FastAPI
 *      `POST /api/v1/auth/backchannel-logout`.
 *   3. Only after upstream cryptographic verification succeeds, revokes `sid` and/or `sub`
 *      in the Console BFF session registry so existing encrypted HttpOnly cookies are
 *      rejected immediately.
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

  // Upstream cryptographically verified the logout_token; revoke matching BFF sessions now
  const claims = decodeJwtPayloadUnsafe(logoutToken);
  const sid = typeof claims?.sid === "string" ? claims.sid.trim() : "";
  const sub = typeof claims?.sub === "string" ? claims.sub.trim() : "";
  if (sid) {
    revokeConsoleSessionSid(sid, 86400);
  }
  if (!sid && sub) {
    revokeConsoleSessionSub(sub);
  }

  return jsonNoStore(
    {
      status: "revoked",
      sidRevoked: Boolean(sid),
      subRevoked: Boolean(!sid && sub),
    },
    200
  );
}
