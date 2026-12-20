import {
  extractBearerHeader,
  fetchControlPlane,
  jsonNoStore,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

const ALLOWED_SCOPES = new Set(["GLOBAL", "EXTERNAL_EGRESS", "MODEL", "FEATURE", "AGENCY"]);

export async function GET(request: Request) {
  const authorization = extractBearerHeader(request);
  if (!authorization) {
    return jsonNoStore({ detail: "Missing or invalid Bearer authentication token." }, 401);
  }

  try {
    const result = await fetchControlPlane("/api/v1/ai/kill-switch/status", { authorization });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for AI Kill Switch status." },
      502
    );
  }
}

export async function POST(request: Request) {
  const originCheck = verifyConsoleMutationOrigin(request);
  if (!originCheck.ok) {
    return jsonNoStore({ detail: originCheck.error }, 403);
  }

  const authorization = extractBearerHeader(request);
  if (!authorization) {
    return jsonNoStore({ detail: "Missing or invalid Bearer authentication token." }, 401);
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonNoStore({ detail: "Request body must be a JSON object." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonNoStore({ detail: "Malformed JSON request payload." }, 400);
  }

  const action = body.action === "deactivate" ? "deactivate" : "activate";
  const scope = typeof body.scope === "string" ? body.scope.toUpperCase() : "";
  const target = typeof body.target === "string" ? body.target.trim() : "";
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";

  if (!ALLOWED_SCOPES.has(scope)) {
    return jsonNoStore({ detail: "Invalid AI Kill Switch scope." }, 400);
  }
  if (!target || target.length > 128) {
    return jsonNoStore({ detail: "Valid target identifier (1-128 chars) is required." }, 400);
  }
  if (reason.length < 8 || reason.length > 500) {
    return jsonNoStore({ detail: "Audit justification must be between 8 and 500 characters." }, 400);
  }

  const upstreamPath =
    action === "deactivate"
      ? "/api/v1/ai/kill-switch/deactivate"
      : "/api/v1/ai/kill-switch/activate";

  try {
    const result = await fetchControlPlane(upstreamPath, {
      method: "POST",
      authorization,
      body: {
        scope,
        target,
        reason,
        approval_id: typeof body.approvalId === "string" ? body.approvalId : undefined,
        break_glass: body.breakGlass === true,
      },
    });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to forward AI Kill Switch command to Control Plane API." },
      502
    );
  }
}
