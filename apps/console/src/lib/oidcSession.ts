import crypto from "node:crypto";

export const SESSION_COOKIE_NAME = "govshield_console_session";
export const PKCE_COOKIE_NAME = "govshield_oidc_pkce";

export interface OidcSessionPayload {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAtEpochSec: number;
  issuedAtEpochSec?: number;
  sub: string;
  sid?: string;
  jti?: string;
  role: string;
  tenantId: string | null;
  mfaVerified: boolean;
}

const revokedSids = new Map<string, number>();
const revokedSubCutoffs = new Map<string, number>();

function pruneRevokedMaps(nowSec: number): void {
  for (const [sid, exp] of revokedSids.entries()) {
    if (exp <= nowSec) revokedSids.delete(sid);
  }
}

export function revokeConsoleSessionSid(sid: string, ttlSeconds = 86400): void {
  const clean = sid.trim();
  if (!clean) return;
  const nowSec = Math.floor(Date.now() / 1000);
  pruneRevokedMaps(nowSec);
  revokedSids.set(clean, nowSec + Math.max(60, ttlSeconds));
}

export function revokeConsoleSessionSub(sub: string, revokedAfterEpochSec?: number): void {
  const clean = sub.trim();
  if (!clean) return;
  const cutoff =
    typeof revokedAfterEpochSec === "number" && Number.isFinite(revokedAfterEpochSec)
      ? Math.floor(revokedAfterEpochSec)
      : Math.floor(Date.now() / 1000);
  revokedSubCutoffs.set(clean, cutoff);
}

export function clearConsoleSessionRevocationsForTests(): void {
  revokedSids.clear();
  revokedSubCutoffs.clear();
}

export function decodeJwtPayloadUnsafe(jwt: string): Record<string, unknown> | null {
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  try {
    const json = Buffer.from(parts[1], "base64url").toString("utf8");
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function isConsoleSessionRevoked(session: OidcSessionPayload): boolean {
  const nowSec = Math.floor(Date.now() / 1000);
  pruneRevokedMaps(nowSec);

  const tokenClaims = decodeJwtPayloadUnsafe(session.accessToken);
  const sid =
    session.sid ||
    (typeof tokenClaims?.sid === "string" ? tokenClaims.sid : undefined);
  if (sid && revokedSids.has(sid)) {
    return true;
  }

  const subCutoff = revokedSubCutoffs.get(session.sub);
  if (typeof subCutoff === "number") {
    const issuedAt =
      typeof session.issuedAtEpochSec === "number"
        ? session.issuedAtEpochSec
        : typeof tokenClaims?.iat === "number"
          ? tokenClaims.iat
          : 0;
    if (issuedAt <= subCutoff) {
      return true;
    }
  }
  return false;
}

export interface PkceTransactionPayload {
  state: string;
  nonce: string;
  codeVerifier: string;
  redirectUri: string;
  createdAtEpochSec: number;
}

let ephemeralDevKey: Buffer | null = null;

function resolveSecretBytes(explicitSecret?: string): Buffer {
  const configured = (explicitSecret ?? process.env.GOVSHIELD_SESSION_SECRET ?? "").trim();
  if (configured.length >= 32) {
    return crypto.createHash("sha256").update(configured, "utf8").digest();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "GOVSHIELD_SESSION_SECRET (minimum 32 characters) is required in production to encrypt Console OIDC sessions."
    );
  }
  if (!ephemeralDevKey) {
    ephemeralDevKey = crypto.randomBytes(32);
  }
  return ephemeralDevKey;
}

export function generatePkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
  state: string;
  nonce: string;
} {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier, "ascii")
    .digest("base64url");
  const state = crypto.randomBytes(24).toString("base64url");
  const nonce = crypto.randomBytes(24).toString("base64url");
  return { codeVerifier, codeChallenge, state, nonce };
}

export function sealJsonCookie<T extends object>(payload: T, explicitSecret?: string): string {
  const key = resolveSecretBytes(explicitSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${authTag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function unsealJsonCookie<T>(rawCookie: string | undefined | null, explicitSecret?: string): T | null {
  if (!rawCookie || typeof rawCookie !== "string") {
    return null;
  }
  const parts = rawCookie.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") {
    return null;
  }
  try {
    const key = resolveSecretBytes(explicitSecret);
    const iv = Buffer.from(parts[1], "base64url");
    const authTag = Buffer.from(parts[2], "base64url");
    const ciphertext = Buffer.from(parts[3], "base64url");
    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      return null;
    }
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) {
    return out;
  }
  for (const segment of cookieHeader.split(";")) {
    const idx = segment.indexOf("=");
    if (idx <= 0) continue;
    const name = segment.slice(0, idx).trim();
    const val = segment.slice(idx + 1).trim();
    if (name) {
      out[name] = decodeURIComponent(val);
    }
  }
  return out;
}

export function extractSessionFromRequest(
  request: Request,
  explicitSecret?: string
): OidcSessionPayload | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const sealed = cookies[SESSION_COOKIE_NAME];
  const session = unsealJsonCookie<OidcSessionPayload>(sealed, explicitSecret);
  if (!session || typeof session.accessToken !== "string") {
    return null;
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof session.expiresAtEpochSec === "number" && nowSec >= session.expiresAtEpochSec) {
    return null;
  }
  if (isConsoleSessionRevoked(session)) {
    return null;
  }
  return session;
}

export function resolveOidcRuntimeConfig(request?: Request): {
  issuer: string;
  internalTokenIssuer: string;
  clientId: string;
  redirectUri: string;
  secureCookie: boolean;
} {
  const publicIssuer = (
    process.env.NEXT_PUBLIC_KEYCLOAK_ISSUER ||
    process.env.GOVSHIELD_OIDC_ISSUER ||
    "https://auth.govshield.local/realms/govshield"
  ).replace(/\/+$/, "");

  const internalTokenIssuer = (
    process.env.GOVSHIELD_OIDC_INTERNAL_ISSUER || publicIssuer
  ).replace(/\/+$/, "");

  const clientId = (
    process.env.GOVSHIELD_OIDC_CLIENT_ID ||
    process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ||
    "govshield-console"
  ).trim();

  const parsedIssuer = new URL(publicIssuer);
  if (parsedIssuer.protocol !== "https:" && parsedIssuer.protocol !== "http:") {
    throw new Error("OIDC issuer must use http or https.");
  }
  if (parsedIssuer.username || parsedIssuer.password) {
    throw new Error("OIDC issuer must not contain embedded credentials.");
  }

  let redirectUri = (process.env.GOVSHIELD_OIDC_REDIRECT_URI || "").trim();
  if (!redirectUri) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "GOVSHIELD_OIDC_REDIRECT_URI must be explicitly configured in production to prevent X-Forwarded-Host redirect poisoning."
      );
    }
    if (request) {
      const url = new URL(request.url);
      const proto = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
      const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
      redirectUri = `${proto}://${host}/api/auth/callback`;
    } else {
      redirectUri = "https://console.govshield.local/api/auth/callback";
    }
  }

  const secureCookie =
    process.env.NODE_ENV === "production" || redirectUri.startsWith("https://");

  return {
    issuer: publicIssuer,
    internalTokenIssuer,
    clientId,
    redirectUri,
    secureCookie,
  };
}

export function buildSetCookieHeader(
  name: string,
  value: string,
  maxAgeSeconds: number,
  secure: boolean
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}
