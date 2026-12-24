const DEFAULT_API_URL = "http://127.0.0.1:8000";
const DEFAULT_ALLOWED_HOSTS = ["127.0.0.1", "localhost", "govshield-api"];

export function resolveSafeUpstreamBaseUrl(
  rawUrl: string | undefined = process.env.GOVSHIELD_API_URL,
  allowedHostsCsv: string | undefined = process.env.GOVSHIELD_ALLOWED_UPSTREAM_HOSTS
): string {
  const candidate = (rawUrl || DEFAULT_API_URL).trim();
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("Invalid GOVSHIELD_API_URL configuration.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("GOVSHIELD_API_URL must use http or https protocol.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("GOVSHIELD_API_URL must not contain embedded credentials.");
  }

  const allowedHosts = (allowedHostsCsv || DEFAULT_ALLOWED_HOSTS.join(","))
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);

  if (!allowedHosts.includes(parsed.hostname.toLowerCase())) {
    throw new Error(
      `Upstream host '${parsed.hostname}' is not permitted by GOVSHIELD_ALLOWED_UPSTREAM_HOSTS.`
    );
  }

  return parsed.origin;
}

export function extractBearerHeader(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (!auth || !auth.startsWith("Bearer ")) {
    return null;
  }
  const token = auth.slice("Bearer ".length).trim();
  if (token.length < 16 || token.length > 8192 || /\s/.test(token)) {
    return null;
  }
  return `Bearer ${token}`;
}

function collectAllowedMutationHosts(request: Request): Set<string> {
  const allowed = new Set<string>();
  const host = request.headers.get("host")?.trim().toLowerCase();
  if (host) allowed.add(host);

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase();
  if (forwardedHost) allowed.add(forwardedHost);

  const configuredRedirect = process.env.GOVSHIELD_OIDC_REDIRECT_URI?.trim();
  if (configuredRedirect) {
    try {
      allowed.add(new URL(configuredRedirect).host.toLowerCase());
    } catch {
      // ignore malformed env
    }
  }
  return allowed;
}

/**
 * Multi-layered anti-CSRF origin verifier for Console BFF mutations (Phase 2 AUTH-P2-02):
 * 1. Requires custom `X-GovShield-Console: 1` header (triggers CORS preflight on cross-origin XHR/fetch).
 * 2. Unconditionally rejects `Sec-Fetch-Site: cross-site`.
 * 3. Validates `Origin` (or `Referer` fallback) against allowed request/proxy/configured host.
 * 4. In `NODE_ENV=production`, requires at least one of `Origin` or `Referer` to be present and match.
 */
export function verifyConsoleMutationOrigin(request: Request): string | null {
  const consoleHeader = request.headers.get("x-govshield-console");
  if (consoleHeader !== "1") {
    return "Missing required X-GovShield-Console anti-CSRF header.";
  }

  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite === "cross-site") {
    return "Cross-site mutation request rejected by Fetch Metadata policy.";
  }

  const origin = request.headers.get("origin")?.trim() || null;
  const referer = request.headers.get("referer")?.trim() || null;
  const allowedHosts = collectAllowedMutationHosts(request);

  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.protocol !== "https:" && originUrl.protocol !== "http:") {
        return "Malformed Origin protocol.";
      }
      if (allowedHosts.size > 0 && !allowedHosts.has(originUrl.host.toLowerCase())) {
        return "Cross-origin mutation request rejected.";
      }
      return null;
    } catch {
      return "Malformed Origin header.";
    }
  }

  if (referer) {
    try {
      const refererUrl = new URL(referer);
      if (refererUrl.protocol !== "https:" && refererUrl.protocol !== "http:") {
        return "Malformed Referer protocol.";
      }
      if (allowedHosts.size > 0 && !allowedHosts.has(refererUrl.host.toLowerCase())) {
        return "Cross-origin Referer mutation request rejected.";
      }
      return null;
    } catch {
      return "Malformed Referer header.";
    }
  }

  if (process.env.NODE_ENV === "production") {
    return "Origin or Referer header is required for Console mutations in production.";
  }

  return null;
}
