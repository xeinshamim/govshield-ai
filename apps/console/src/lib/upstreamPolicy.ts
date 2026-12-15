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

export function verifyConsoleMutationOrigin(request: Request): string | null {
  const consoleHeader = request.headers.get("x-govshield-console");
  if (consoleHeader !== "1") {
    return "Missing required X-GovShield-Console anti-CSRF header.";
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host.toLowerCase() !== host.toLowerCase()) {
        return "Cross-origin mutation request rejected.";
      }
    } catch {
      return "Malformed Origin header.";
    }
  }
  return null;
}
