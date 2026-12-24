import crypto from "node:crypto";
import type { ConsoleRole } from "./contracts";

const ALLOWED_ASYMMETRIC_ALGS = new Set(["RS256", "PS256", "ES256"]);
const SUPPORTED_ROLES: readonly ConsoleRole[] = [
  "platform_superadmin",
  "tenant_admin",
  "soc_lead",
  "soc_analyst",
  "auditor_readonly",
  "agent_ingestor",
];

export interface JsonWebKeyLike {
  kty?: string;
  kid?: string;
  use?: string;
  alg?: string;
  [key: string]: unknown;
}

export interface JwksDocument {
  keys: JsonWebKeyLike[];
}

export interface VerifiedJwtResult {
  header: Record<string, unknown>;
  claims: Record<string, unknown>;
  alg: string;
}

export interface VerifiedConsolePrincipal {
  sub: string;
  sid?: string;
  jti?: string;
  issuedAtEpochSec: number;
  expiresAtEpochSec: number;
  role: ConsoleRole;
  tenantId: string | null;
  mfaVerified: boolean;
}

export class OidcJwtVerificationError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "OidcJwtVerificationError";
    this.code = code;
  }
}

interface CachedJwks {
  keys: JsonWebKeyLike[];
  expiresAtMs: number;
}

const jwksCache = new Map<string, CachedJwks>();
const JWKS_CACHE_TTL_MS = 5 * 60 * 1000;

export function clearConsoleJwksCacheForTests(): void {
  jwksCache.clear();
}

function decodeBase64UrlJson(segment: string, label: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new OidcJwtVerificationError(`malformed_${label}`, `Malformed JWT ${label}.`);
  }
}

async function fetchJwksKeys(jwksUrl: string, forceRefresh = false): Promise<JsonWebKeyLike[]> {
  const nowMs = Date.now();
  if (!forceRefresh) {
    const cached = jwksCache.get(jwksUrl);
    if (cached && cached.expiresAtMs > nowMs) {
      return cached.keys;
    }
  }

  const parsedUrl = new URL(jwksUrl);
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new OidcJwtVerificationError("invalid_jwks_url", "JWKS URL must use http or https.");
  }

  const res = await fetch(jwksUrl, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    throw new OidcJwtVerificationError(
      "jwks_fetch_failed",
      `Unable to fetch OIDC JWKS (${res.status}).`
    );
  }
  const doc = (await res.json()) as Partial<JwksDocument>;
  if (!Array.isArray(doc.keys) || doc.keys.length === 0) {
    throw new OidcJwtVerificationError("jwks_empty", "OIDC JWKS response contained no signing keys.");
  }

  jwksCache.set(jwksUrl, {
    keys: doc.keys,
    expiresAtMs: nowMs + JWKS_CACHE_TTL_MS,
  });
  return doc.keys;
}

function selectSigningJwk(
  keys: JsonWebKeyLike[],
  kid: string | undefined,
  alg: string
): JsonWebKeyLike | null {
  const expectedKty = alg === "ES256" ? "EC" : "RSA";
  const candidates = keys.filter((k) => {
    if (k.use && k.use !== "sig") return false;
    if (k.kty && k.kty !== expectedKty) return false;
    if (k.alg && k.alg.toUpperCase() !== alg) return false;
    return true;
  });
  if (kid) {
    return candidates.find((k) => k.kid === kid) ?? null;
  }
  return candidates.length === 1 ? candidates[0] : null;
}

function verifySignatureWithJwk(
  alg: string,
  signingInput: Buffer,
  signature: Buffer,
  jwk: JsonWebKeyLike
): boolean {
  const publicKey = crypto.createPublicKey({
    key: jwk as unknown as crypto.JsonWebKey,
    format: "jwk",
  });
  if (alg === "RS256") {
    return crypto.verify("RSA-SHA256", signingInput, publicKey, signature);
  }
  if (alg === "PS256") {
    return crypto.verify(
      "RSA-SHA256",
      signingInput,
      {
        key: publicKey,
        padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
        saltLength: 32,
      },
      signature
    );
  }
  if (alg === "ES256") {
    return crypto.verify(
      "SHA256",
      signingInput,
      {
        key: publicKey,
        dsaEncoding: "ieee-p1363",
      },
      signature
    );
  }
  return false;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies OIDC Core 1.0 §3.1.3.6 `at_hash` binding between `id_token` and `access_token`.
 */
export function verifyAtHash(accessToken: string, expectedAtHash: string, alg: string): boolean {
  if (!ALLOWED_ASYMMETRIC_ALGS.has(alg.toUpperCase())) return false;
  const digest = crypto.createHash("sha256").update(accessToken, "ascii").digest();
  const leftHalf = digest.subarray(0, 16).toString("base64url");
  return timingSafeStringEqual(leftHalf, expectedAtHash.trim());
}

export interface VerifyOidcJwtOptions {
  expectedIssuer: string;
  expectedAudience: string;
  expectedAzp?: string;
  expectedNonce?: string;
  tokenUse: "id_token" | "access_token";
  jwksUrl?: string;
  jwksOverride?: JwksDocument;
  nowEpochSec?: number;
  clockSkewSec?: number;
}

/**
 * Cryptographically verifies an OIDC JWT (id_token or access_token) against Keycloak JWKS
 * using Node.js native WebCrypto/node:crypto (zero external dependencies).
 * Strictly enforces RS256/PS256/ES256, iss, aud/azp, exp, nbf, token type separation, and nonce.
 */
export async function verifyOidcJwtWithJwks(
  token: string,
  options: VerifyOidcJwtOptions
): Promise<VerifiedJwtResult> {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    throw new OidcJwtVerificationError("malformed_jwt", "JWT must contain 3 compact JWS segments.");
  }

  const header = decodeBase64UrlJson(parts[0], "header");
  const claims = decodeBase64UrlJson(parts[1], "payload");
  const alg = typeof header.alg === "string" ? header.alg.toUpperCase() : "";
  if (!ALLOWED_ASYMMETRIC_ALGS.has(alg)) {
    throw new OidcJwtVerificationError(
      "disallowed_jwt_alg",
      `JWT algorithm '${alg || "none"}' is forbidden; only RS256, PS256, and ES256 are accepted.`
    );
  }
  if (!parts[2]) {
    throw new OidcJwtVerificationError("empty_signature", "JWT signature segment is empty.");
  }

  const kid = typeof header.kid === "string" && header.kid.trim() ? header.kid.trim() : undefined;
  let jwk: JsonWebKeyLike | null = null;

  if (options.jwksOverride) {
    jwk = selectSigningJwk(options.jwksOverride.keys, kid, alg);
  } else {
    if (!options.jwksUrl) {
      throw new OidcJwtVerificationError("missing_jwks_url", "JWKS endpoint URL is required.");
    }
    let keys = await fetchJwksKeys(options.jwksUrl, false);
    jwk = selectSigningJwk(keys, kid, alg);
    if (!jwk) {
      // Single forced refresh to support seamless Keycloak signing-key rotation
      keys = await fetchJwksKeys(options.jwksUrl, true);
      jwk = selectSigningJwk(keys, kid, alg);
    }
  }

  if (!jwk) {
    throw new OidcJwtVerificationError(
      "unknown_signing_key",
      "No matching active JWK signing key found for token."
    );
  }

  const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, "ascii");
  const signature = Buffer.from(parts[2], "base64url");
  if (signature.length === 0) {
    throw new OidcJwtVerificationError("empty_signature", "JWT signature segment is empty.");
  }

  let signatureValid = false;
  try {
    signatureValid = verifySignatureWithJwk(alg, signingInput, signature, jwk);
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) {
    throw new OidcJwtVerificationError("invalid_signature", "JWT cryptographic signature is invalid.");
  }

  // Validate issuer
  if (claims.iss !== options.expectedIssuer) {
    throw new OidcJwtVerificationError("issuer_mismatch", "JWT issuer does not match expected IdP.");
  }

  // Validate audience & azp (OIDC Core §3.1.3.7)
  const aud = claims.aud;
  const audList = typeof aud === "string" ? [aud] : Array.isArray(aud) ? aud.map(String) : [];
  if (!audList.includes(options.expectedAudience)) {
    throw new OidcJwtVerificationError("audience_mismatch", "JWT audience does not match expected client/API.");
  }
  if (options.expectedAzp) {
    const azp = typeof claims.azp === "string" ? claims.azp : undefined;
    if ((audList.length > 1 && azp !== options.expectedAzp) || (azp && azp !== options.expectedAzp)) {
      throw new OidcJwtVerificationError("azp_mismatch", "JWT authorized party (azp) mismatch.");
    }
  }

  // Validate temporal bounds (exp mandatory, nbf optional)
  const nowSec = options.nowEpochSec ?? Math.floor(Date.now() / 1000);
  const skew = Math.max(0, Math.min(options.clockSkewSec ?? 30, 60));
  if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp) || nowSec >= claims.exp + skew) {
    throw new OidcJwtVerificationError("token_expired", "JWT has expired.");
  }
  if (typeof claims.nbf === "number" && Number.isFinite(claims.nbf) && nowSec + skew < claims.nbf) {
    throw new OidcJwtVerificationError("token_not_yet_valid", "JWT is not yet valid.");
  }

  // Subject required
  if (typeof claims.sub !== "string" || !claims.sub.trim()) {
    throw new OidcJwtVerificationError("missing_sub", "JWT is missing subject (sub) claim.");
  }

  // Token-type separation (prevent ID token / Refresh token / Logout token confusion)
  const payloadTyp = typeof claims.typ === "string" ? claims.typ.trim().toLowerCase() : "";
  const headerTyp = typeof header.typ === "string" ? header.typ.trim().toLowerCase() : "";
  if (headerTyp === "logout+jwt" || payloadTyp === "logout" || payloadTyp === "refresh") {
    throw new OidcJwtVerificationError("wrong_token_type", `Rejected disallowed token type '${payloadTyp || headerTyp}'.`);
  }
  if (options.tokenUse === "access_token") {
    if (payloadTyp === "id") {
      throw new OidcJwtVerificationError("id_token_as_access_token", "OIDC ID token cannot be used as an API access token.");
    }
    if (payloadTyp && payloadTyp !== "bearer") {
      throw new OidcJwtVerificationError("wrong_access_token_typ", `Unexpected access token typ '${payloadTyp}'.`);
    }
    if ("nonce" in claims) {
      throw new OidcJwtVerificationError("nonce_in_access_token", "Access token must not carry OIDC ID token nonce claim.");
    }
    if ("events" in claims) {
      throw new OidcJwtVerificationError("events_in_access_token", "Security event or logout token cannot be used as an API access token.");
    }
  } else if (options.tokenUse === "id_token") {
    if (payloadTyp && payloadTyp !== "id") {
      throw new OidcJwtVerificationError("wrong_id_token_typ", `Unexpected ID token typ '${payloadTyp}'.`);
    }
    if (options.expectedNonce) {
      if (typeof claims.nonce !== "string" || !timingSafeStringEqual(claims.nonce, options.expectedNonce)) {
        throw new OidcJwtVerificationError("nonce_mismatch", "OIDC id_token nonce does not match PKCE transaction.");
      }
    }
  }

  return { header, claims, alg };
}

/**
 * Extracts a typed Console principal strictly from cryptographically verified access_token claims.
 */
export function extractVerifiedPrincipalFromClaims(
  claims: Record<string, unknown>
): VerifiedConsolePrincipal {
  const sub = typeof claims.sub === "string" ? claims.sub.trim() : "";
  if (!sub) {
    throw new OidcJwtVerificationError("missing_sub", "Verified JWT missing sub claim.");
  }

  const realmRoles =
    claims.realm_access &&
    typeof claims.realm_access === "object" &&
    Array.isArray((claims.realm_access as { roles?: unknown }).roles)
      ? ((claims.realm_access as { roles: unknown[] }).roles.map(String))
      : [];

  let role: ConsoleRole | null = null;
  for (const candidate of SUPPORTED_ROLES) {
    if (realmRoles.includes(candidate)) {
      role = candidate;
      break;
    }
  }
  if (!role && typeof claims.role === "string" && SUPPORTED_ROLES.includes(claims.role as ConsoleRole)) {
    role = claims.role as ConsoleRole;
  }
  if (!role) {
    throw new OidcJwtVerificationError("missing_role", "Verified JWT contains no recognized GovShield role.");
  }

  const amr = Array.isArray(claims.amr) ? claims.amr.map((v) => String(v).toLowerCase()) : [];
  const acr = typeof claims.acr === "string" ? claims.acr.trim().toLowerCase() : "";
  const mfaVerified =
    amr.some((m) => m === "mfa" || m === "otp" || m === "totp" || m === "hwk" || m === "webauthn") ||
    acr === "aal2" ||
    acr === "aal3" ||
    claims.mfa_verified === true;

  const sid = typeof claims.sid === "string" && claims.sid.trim() ? claims.sid.trim() : undefined;
  const jti = typeof claims.jti === "string" && claims.jti.trim() ? claims.jti.trim() : undefined;
  const tenantId =
    typeof claims.tenant_id === "string" && claims.tenant_id.trim() ? claims.tenant_id.trim() : null;
  const nowSec = Math.floor(Date.now() / 1000);
  const issuedAtEpochSec =
    typeof claims.iat === "number" && Number.isFinite(claims.iat) ? Math.floor(claims.iat) : nowSec;
  const expiresAtEpochSec =
    typeof claims.exp === "number" && Number.isFinite(claims.exp)
      ? Math.floor(claims.exp)
      : nowSec + 900;

  return {
    sub,
    sid,
    jti,
    issuedAtEpochSec,
    expiresAtEpochSec,
    role,
    tenantId,
    mfaVerified,
  };
}

const BACKCHANNEL_LOGOUT_EVENT = "http://schemas.openid.net/event/backchannel-logout";

export interface VerifiedLogoutToken {
  jti: string;
  sid?: string;
  sub?: string;
  iat: number;
}

/**
 * Cryptographically verifies an OpenID Connect Back-Channel Logout 1.0 `logout_token` JWT
 * against Keycloak JWKS (RS256/PS256/ES256). Enforces iss, aud, events claim, iat freshness,
 * mandatory jti, absence of nonce, and presence of sid or sub.
 */
export async function verifyOidcLogoutTokenWithJwks(
  logoutToken: string,
  options: {
    expectedIssuer: string;
    expectedAudiences: readonly string[];
    jwksUrl?: string;
    jwksOverride?: JwksDocument;
    nowEpochSec?: number;
  }
): Promise<VerifiedLogoutToken> {
  const parts = logoutToken.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    throw new OidcJwtVerificationError("malformed_jwt", "logout_token must contain 3 compact JWS segments.");
  }

  const header = decodeBase64UrlJson(parts[0], "header");
  const claims = decodeBase64UrlJson(parts[1], "payload");
  const alg = typeof header.alg === "string" ? header.alg.toUpperCase() : "";
  if (!ALLOWED_ASYMMETRIC_ALGS.has(alg)) {
    throw new OidcJwtVerificationError(
      "disallowed_jwt_alg",
      `logout_token algorithm '${alg || "none"}' is forbidden.`
    );
  }
  if (!parts[2]) {
    throw new OidcJwtVerificationError("empty_signature", "logout_token signature segment is empty.");
  }

  const kid = typeof header.kid === "string" && header.kid.trim() ? header.kid.trim() : undefined;
  let jwk: JsonWebKeyLike | null = null;
  if (options.jwksOverride) {
    jwk = selectSigningJwk(options.jwksOverride.keys, kid, alg);
  } else {
    if (!options.jwksUrl) {
      throw new OidcJwtVerificationError("missing_jwks_url", "JWKS URL is required for logout_token verification.");
    }
    let keys = await fetchJwksKeys(options.jwksUrl, false);
    jwk = selectSigningJwk(keys, kid, alg);
    if (!jwk) {
      keys = await fetchJwksKeys(options.jwksUrl, true);
      jwk = selectSigningJwk(keys, kid, alg);
    }
  }

  if (!jwk) {
    throw new OidcJwtVerificationError("unknown_signing_key", "No matching JWK found for logout_token.");
  }

  const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, "ascii");
  const signature = Buffer.from(parts[2], "base64url");
  let validSig = false;
  try {
    validSig = verifySignatureWithJwk(alg, signingInput, signature, jwk);
  } catch {
    validSig = false;
  }
  if (!validSig) {
    throw new OidcJwtVerificationError("invalid_signature", "logout_token signature verification failed.");
  }

  if (claims.iss !== options.expectedIssuer) {
    throw new OidcJwtVerificationError("issuer_mismatch", "logout_token issuer mismatch.");
  }

  const allowedAudiences = new Set(options.expectedAudiences.map((a) => a.trim()).filter(Boolean));
  const audList =
    typeof claims.aud === "string"
      ? [claims.aud]
      : Array.isArray(claims.aud)
        ? claims.aud.map(String)
        : [];
  if (!audList.some((a) => allowedAudiences.has(a))) {
    throw new OidcJwtVerificationError("audience_mismatch", "logout_token audience mismatch.");
  }

  if ("nonce" in claims) {
    throw new OidcJwtVerificationError("nonce_forbidden", "logout_token MUST NOT contain a nonce claim.");
  }

  const events = claims.events;
  if (
    !events ||
    typeof events !== "object" ||
    Array.isArray(events) ||
    typeof (events as Record<string, unknown>)[BACKCHANNEL_LOGOUT_EVENT] !== "object" ||
    (events as Record<string, unknown>)[BACKCHANNEL_LOGOUT_EVENT] === null
  ) {
    throw new OidcJwtVerificationError(
      "missing_logout_event",
      "logout_token missing required backchannel-logout event claim."
    );
  }

  const nowSec = options.nowEpochSec ?? Math.floor(Date.now() / 1000);
  if (typeof claims.iat !== "number" || !Number.isFinite(claims.iat)) {
    throw new OidcJwtVerificationError("missing_iat", "logout_token missing numeric iat claim.");
  }
  if (claims.iat > nowSec + 120 || nowSec - claims.iat > 600) {
    throw new OidcJwtVerificationError("stale_iat", "logout_token iat is outside freshness window.");
  }
  if (typeof claims.exp === "number" && Number.isFinite(claims.exp) && nowSec >= claims.exp) {
    throw new OidcJwtVerificationError("token_expired", "logout_token has expired.");
  }

  const jti = typeof claims.jti === "string" ? claims.jti.trim() : "";
  if (!jti) {
    throw new OidcJwtVerificationError("missing_jti", "logout_token missing required jti claim.");
  }

  const sid = typeof claims.sid === "string" && claims.sid.trim() ? claims.sid.trim() : undefined;
  const sub = typeof claims.sub === "string" && claims.sub.trim() ? claims.sub.trim() : undefined;
  if (!sid && !sub) {
    throw new OidcJwtVerificationError(
      "missing_sid_and_sub",
      "logout_token must contain at least one of sid or sub."
    );
  }

  return { jti, sid, sub, iat: Math.floor(claims.iat) };
}
