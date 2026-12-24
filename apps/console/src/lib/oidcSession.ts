import crypto from "node:crypto";
import {
  ConsoleRevocationStoreUnavailableError,
  clearConsoleLocalRevocationsForTests,
  consumePkceStateOnce,
  isRevokedDistributed,
  isRevokedLocal,
  revokeJtiDistributed,
  revokeJtiLocal,
  revokeSidDistributed,
  revokeSidLocal,
  revokeSubDistributed,
  revokeSubLocal,
} from "./consoleRevocationStore.ts";

export { ConsoleRevocationStoreUnavailableError };

export const SESSION_COOKIE_NAME = "govshield_console_session";
export const PKCE_COOKIE_NAME = "govshield_oidc_pkce";
export const MAX_ABSOLUTE_SESSION_SECONDS = 28800; // 8 hours (aligned with Keycloak ssoSessionMaxLifespan)

export type CookiePurpose = "session" | "pkce";

export interface OidcSessionPayload {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAtEpochSec: number;
  issuedAtEpochSec?: number;
  sessionStartedAtEpochSec?: number;
  sub: string;
  sid?: string;
  jti?: string;
  role: string;
  tenantId: string | null;
  mfaVerified: boolean;
}

export function revokeConsoleSessionSid(sid: string, ttlSeconds = 86400): void {
  revokeSidLocal(sid, ttlSeconds);
}

export function revokeConsoleSessionJti(jti: string, ttlSeconds = 86400): void {
  revokeJtiLocal(jti, ttlSeconds);
}

export function revokeConsoleSessionSub(sub: string, revokedAfterEpochSec?: number): void {
  revokeSubLocal(sub, revokedAfterEpochSec, 86400);
}

export async function revokeConsoleSessionSidAsync(sid: string, ttlSeconds = 86400): Promise<void> {
  await revokeSidDistributed(sid, ttlSeconds);
}

export async function revokeConsoleSessionJtiAsync(jti: string, ttlSeconds = 86400): Promise<void> {
  await revokeJtiDistributed(jti, ttlSeconds);
}

export async function revokeConsoleSessionSubAsync(
  sub: string,
  revokedAfterEpochSec?: number,
  ttlSeconds = 86400
): Promise<void> {
  await revokeSubDistributed(sub, revokedAfterEpochSec, ttlSeconds);
}

export async function consumePkceStateOnceAsync(state: string, ttlSeconds = 300): Promise<boolean> {
  return consumePkceStateOnce(state, ttlSeconds);
}

export function clearConsoleSessionRevocationsForTests(): void {
  clearConsoleLocalRevocationsForTests();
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

function extractRevocationIdentifiers(session: OidcSessionPayload): {
  sid?: string;
  jti?: string;
  sub: string;
  issuedAtEpochSec: number;
} {
  let sid = session.sid;
  let jti = session.jti;
  let issuedAtEpochSec = session.issuedAtEpochSec;
  if (!sid || !jti || typeof issuedAtEpochSec !== "number") {
    const tokenClaims = decodeJwtPayloadUnsafe(session.accessToken);
    if (!sid && typeof tokenClaims?.sid === "string") sid = tokenClaims.sid;
    if (!jti && typeof tokenClaims?.jti === "string") jti = tokenClaims.jti;
    if (typeof issuedAtEpochSec !== "number" && typeof tokenClaims?.iat === "number") {
      issuedAtEpochSec = tokenClaims.iat;
    }
  }
  return {
    sid,
    jti,
    sub: session.sub,
    issuedAtEpochSec: typeof issuedAtEpochSec === "number" ? issuedAtEpochSec : 0,
  };
}

export function isConsoleSessionRevoked(session: OidcSessionPayload): boolean {
  return isRevokedLocal(extractRevocationIdentifiers(session));
}

export async function isConsoleSessionRevokedAsync(session: OidcSessionPayload): Promise<boolean> {
  return isRevokedDistributed(extractRevocationIdentifiers(session));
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

function resolveCookieAad(purpose?: CookiePurpose): Buffer | null {
  if (!purpose) return null;
  return Buffer.from(`govshield-console-cookie:v1:${purpose}`, "utf8");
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

export function sealJsonCookie<T extends object>(
  payload: T,
  explicitSecret?: string,
  purpose?: CookiePurpose
): string {
  const key = resolveSecretBytes(explicitSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const aad = resolveCookieAad(purpose);
  if (aad) {
    cipher.setAAD(aad);
  }
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${authTag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function unsealJsonCookie<T>(
  rawCookie: string | undefined | null,
  explicitSecret?: string,
  purpose?: CookiePurpose
): T | null {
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
    const aad = resolveCookieAad(purpose);
    if (aad) {
      decipher.setAAD(aad);
    }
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
      try {
        out[name] = decodeURIComponent(val);
      } catch {
        out[name] = val;
      }
    }
  }
  return out;
}

/**
 * Emits RFC 6265bis `__Host-` cookie prefix on HTTPS (enforcing `Secure; Path=/` with no `Domain`,
 * mitigating sibling-subdomain cookie tossing).
 */
export function resolveCookieName(baseName: string, secure: boolean): string {
  return secure ? `__Host-${baseName}` : baseName;
}

export function readCookieWithHostPrefix(
  cookies: Record<string, string>,
  baseName: string
): string | undefined {
  return cookies[`__Host-${baseName}`] ?? cookies[baseName];
}

export function unsealSessionCookieFromHeader(
  cookieHeader: string | null,
  explicitSecret?: string
): OidcSessionPayload | null {
  const cookies = parseCookieHeader(cookieHeader);
  const sealed = readCookieWithHostPrefix(cookies, SESSION_COOKIE_NAME);
  if (!sealed) return null;

  // Prefer purpose-bound AAD ("session"); allow legacy un-scoped AAD only outside production
  const bound = unsealJsonCookie<OidcSessionPayload>(sealed, explicitSecret, "session");
  if (bound) return bound;
  if (process.env.NODE_ENV !== "production") {
    return unsealJsonCookie<OidcSessionPayload>(sealed, explicitSecret);
  }
  return null;
}

export function unsealPkceCookieFromHeader(
  cookieHeader: string | null,
  explicitSecret?: string
): PkceTransactionPayload | null {
  const cookies = parseCookieHeader(cookieHeader);
  const sealed = readCookieWithHostPrefix(cookies, PKCE_COOKIE_NAME);
  if (!sealed) return null;
  return unsealJsonCookie<PkceTransactionPayload>(sealed, explicitSecret, "pkce");
}

function isSessionTemporallyValid(session: OidcSessionPayload): boolean {
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof session.expiresAtEpochSec === "number" && nowSec >= session.expiresAtEpochSec) {
    return false;
  }
  const startedAt = session.sessionStartedAtEpochSec ?? session.issuedAtEpochSec;
  if (
    typeof startedAt === "number" &&
    Number.isFinite(startedAt) &&
    nowSec >= startedAt + MAX_ABSOLUTE_SESSION_SECONDS
  ) {
    return false;
  }
  return true;
}

export function extractSessionFromRequest(
  request: Request,
  explicitSecret?: string
): OidcSessionPayload | null {
  const session = unsealSessionCookieFromHeader(request.headers.get("cookie"), explicitSecret);
  if (!session || typeof session.accessToken !== "string") {
    return null;
  }
  if (!isSessionTemporallyValid(session)) {
    return null;
  }
  if (isConsoleSessionRevoked(session)) {
    return null;
  }
  return session;
}

export async function extractSessionFromRequestAsync(
  request: Request,
  explicitSecret?: string
): Promise<OidcSessionPayload | null> {
  const session = unsealSessionCookieFromHeader(request.headers.get("cookie"), explicitSecret);
  if (!session || typeof session.accessToken !== "string") {
    return null;
  }
  if (!isSessionTemporallyValid(session)) {
    return null;
  }
  if (await isConsoleSessionRevokedAsync(session)) {
    return null;
  }
  return session;
}

const ALLOWED_OIDC_ERROR_CODES = new Set([
  "access_denied",
  "invalid_request",
  "unauthorized_client",
  "unsupported_response_type",
  "invalid_scope",
  "server_error",
  "temporarily_unavailable",
  "login_required",
  "interaction_required",
  "missing_authorization_code",
  "invalid_or_expired_pkce_state",
  "pkce_transaction_expired",
  "pkce_state_replayed",
  "csrf_state_mismatch",
  "token_exchange_failed",
  "missing_access_token",
  "missing_id_token",
  "id_token_verification_failed",
  "access_token_verification_failed",
  "token_subject_mismatch",
  "at_hash_mismatch",
  "invalid_access_token_claims",
  "oidc_client_secret_unconfigured",
  "revocation_store_unavailable",
  "oidc_callback_error",
]);

export function sanitizeOidcErrorCode(raw: string | null | undefined): string {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (ALLOWED_OIDC_ERROR_CODES.has(normalized)) {
    return normalized;
  }
  return "oidc_callback_error";
}

export interface OidcRuntimeConfig {
  issuer: string;
  internalTokenIssuer: string;
  jwksUrl: string;
  clientId: string;
  clientSecret?: string;
  apiAudience: string;
  redirectUri: string;
  publicOrigin: string;
  secureCookie: boolean;
}

export function resolveOidcRuntimeConfig(request?: Request): OidcRuntimeConfig {
  const isProd = process.env.NODE_ENV === "production";
  const allowInsecureInternal =
    process.env.GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC?.trim().toLowerCase() === "true";

  const publicIssuer = (
    process.env.NEXT_PUBLIC_KEYCLOAK_ISSUER ||
    process.env.GOVSHIELD_OIDC_ISSUER ||
    "https://auth.govshield.local/realms/govshield"
  ).replace(/\/+$/, "");

  const internalTokenIssuer = (
    process.env.GOVSHIELD_OIDC_INTERNAL_ISSUER || publicIssuer
  ).replace(/\/+$/, "");

  const jwksUrl = (
    process.env.GOVSHIELD_OIDC_JWKS_URL ||
    `${internalTokenIssuer}/protocol/openid-connect/certs`
  ).trim();

  const clientId = (
    process.env.GOVSHIELD_OIDC_CLIENT_ID ||
    process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ||
    "govshield-console"
  ).trim();

  const clientSecret = (process.env.GOVSHIELD_OIDC_CLIENT_SECRET || "").trim() || undefined;
  const apiAudience = (process.env.GOVSHIELD_OIDC_API_AUDIENCE || "govshield-api").trim();

  const parsedIssuer = new URL(publicIssuer);
  if (parsedIssuer.protocol !== "https:" && parsedIssuer.protocol !== "http:") {
    throw new Error("OIDC issuer must use http or https.");
  }
  if (parsedIssuer.username || parsedIssuer.password) {
    throw new Error("OIDC issuer must not contain embedded credentials.");
  }
  if (isProd && parsedIssuer.protocol !== "https:") {
    throw new Error("OIDC public issuer MUST use https:// in production.");
  }

  const parsedInternal = new URL(internalTokenIssuer);
  if (parsedInternal.protocol !== "https:" && parsedInternal.protocol !== "http:") {
    throw new Error("OIDC internal issuer must use http or https.");
  }
  if (parsedInternal.username || parsedInternal.password) {
    throw new Error("OIDC internal issuer must not contain embedded credentials.");
  }
  if (isProd && !allowInsecureInternal && parsedInternal.protocol !== "https:") {
    throw new Error(
      "GOVSHIELD_OIDC_INTERNAL_ISSUER MUST use https:// in production (TLS required for token exchange)."
    );
  }

  const parsedJwks = new URL(jwksUrl);
  if (isProd && !allowInsecureInternal && parsedJwks.protocol !== "https:") {
    throw new Error(
      "GOVSHIELD_OIDC_JWKS_URL MUST use https:// in production (TLS required for JWKS fetch)."
    );
  }

  let redirectUri = (process.env.GOVSHIELD_OIDC_REDIRECT_URI || "").trim();
  if (!redirectUri) {
    if (isProd) {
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

  const parsedRedirect = new URL(redirectUri);
  if (isProd && parsedRedirect.protocol !== "https:") {
    throw new Error("GOVSHIELD_OIDC_REDIRECT_URI MUST use https:// in production.");
  }

  const secureCookie = isProd || redirectUri.startsWith("https://");

  return {
    issuer: publicIssuer,
    internalTokenIssuer,
    jwksUrl,
    clientId,
    clientSecret,
    apiAudience,
    redirectUri,
    publicOrigin: parsedRedirect.origin,
    secureCookie,
  };
}

/**
 * Applies OIDC confidential client authentication (RFC 6749 §2.3.1 client_secret_basic)
 * matching Keycloak's `publicClient: false` configuration on `govshield-console` (AUTH-P0-06).
 * Fails closed in production if GOVSHIELD_OIDC_CLIENT_SECRET is omitted unless explicitly opted into public client mode.
 */
export function buildOidcClientAuthHeaders(
  cfg: Pick<OidcRuntimeConfig, "clientId" | "clientSecret">
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };
  if (cfg.clientSecret) {
    const basicCreds = Buffer.from(
      `${encodeURIComponent(cfg.clientId)}:${encodeURIComponent(cfg.clientSecret)}`,
      "utf8"
    ).toString("base64");
    headers.Authorization = `Basic ${basicCreds}`;
    return headers;
  }
  const allowPublicClient =
    process.env.GOVSHIELD_OIDC_ALLOW_PUBLIC_CLIENT?.trim().toLowerCase() === "true";
  if (process.env.NODE_ENV === "production" && !allowPublicClient) {
    throw new Error(
      "GOVSHIELD_OIDC_CLIENT_SECRET is required for confidential OIDC client 'govshield-console' in production."
    );
  }
  return headers;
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

export function appendClearAuthCookies(headers: Headers, secure: boolean): void {
  headers.append("Set-Cookie", buildSetCookieHeader(SESSION_COOKIE_NAME, "", 0, secure));
  headers.append("Set-Cookie", buildSetCookieHeader(PKCE_COOKIE_NAME, "", 0, secure));
  if (secure) {
    headers.append(
      "Set-Cookie",
      buildSetCookieHeader(resolveCookieName(SESSION_COOKIE_NAME, true), "", 0, true)
    );
    headers.append(
      "Set-Cookie",
      buildSetCookieHeader(resolveCookieName(PKCE_COOKIE_NAME, true), "", 0, true)
    );
  }
}
