import { NextResponse } from "next/server";
import {
  ConsoleRevocationStoreUnavailableError,
  extractSessionFromRequest,
  extractSessionFromRequestAsync,
} from "./oidcSession.ts";
import {
  extractBearerHeader as extractExplicitBearerHeader,
  resolveSafeUpstreamBaseUrl,
  verifyConsoleMutationOrigin,
} from "./upstreamPolicy.ts";

export {
  ConsoleRevocationStoreUnavailableError,
  resolveSafeUpstreamBaseUrl,
  resolveSafeUpstreamBaseUrl as getUpstreamApiBaseUrl,
  verifyConsoleMutationOrigin,
};

export function extractBearerHeader(request: Request): string | null {
  const explicit = extractExplicitBearerHeader(request);
  if (explicit) {
    return explicit;
  }
  const session = extractSessionFromRequest(request);
  if (session?.accessToken) {
    return `Bearer ${session.accessToken}`;
  }
  return null;
}

export async function extractBearerHeaderAsync(request: Request): Promise<string | null> {
  const explicit = extractExplicitBearerHeader(request);
  if (explicit) {
    return explicit;
  }
  const session = await extractSessionFromRequestAsync(request);
  if (session?.accessToken) {
    return `Bearer ${session.accessToken}`;
  }
  return null;
}

export async function requireConsoleBearer(
  request: Request
): Promise<{ authorization: string } | { errorResponse: NextResponse }> {
  try {
    const authorization = await extractBearerHeaderAsync(request);
    if (!authorization) {
      return {
        errorResponse: jsonNoStore(
          { detail: "Missing, expired, or revoked Bearer authentication session." },
          401
        ),
      };
    }
    return { authorization };
  } catch (err) {
    if (err instanceof ConsoleRevocationStoreUnavailableError) {
      return {
        errorResponse: jsonNoStore(
          { detail: "Distributed session revocation store unavailable; authentication failed closed." },
          503
        ),
      };
    }
    return {
      errorResponse: jsonNoStore(
        { detail: "Unable to validate authentication session." },
        503
      ),
    };
  }
}

const UPSTREAM_TIMEOUT_MS = 8000;

export interface UpstreamFetchResult {
  ok: boolean;
  status: number;
  data: unknown;
}

export async function fetchControlPlane(
  pathWithQuery: string,
  options: {
    method?: "GET" | "PATCH" | "POST";
    authorization?: string;
    requestId?: string;
    idempotencyKey?: string;
    body?: Record<string, unknown>;
  } = {}
): Promise<UpstreamFetchResult> {
  const baseUrl = resolveSafeUpstreamBaseUrl();
  if (!pathWithQuery.startsWith("/api/v1/")) {
    throw new Error("Upstream path must start with /api/v1/.");
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.authorization) {
    headers.Authorization = options.authorization;
  }
  if (options.requestId) {
    headers["X-Request-Id"] = options.requestId;
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }
  if (options.body) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${baseUrl}${pathWithQuery}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { detail: "Upstream returned a non-JSON payload." };
    }
  }

  return {
    ok: response.ok,
    status: response.status,
    data: parsed,
  };
}

export function jsonNoStore(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
