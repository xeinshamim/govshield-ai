import {
  fetchControlPlane,
  jsonNoStore,
  requireConsoleBearer,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

const SAFE_ASSIGNMENT_ID = /^[a-zA-Z0-9_-]{3,80}$/;

export async function POST(request: Request) {
  const csrfError = verifyConsoleMutationOrigin(request);
  if (csrfError) {
    return jsonNoStore({ detail: csrfError }, 403);
  }

  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }
  const { authorization } = auth;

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

  const assignmentId = typeof body.assignment_id === "string" ? body.assignment_id.trim() : "";
  const rawTtl = typeof body.ttl_minutes === "number" ? body.ttl_minutes : Number(body.ttl_minutes);
  const ttlMinutes = Number.isFinite(rawTtl) ? Math.round(rawTtl) : NaN;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";

  if (!SAFE_ASSIGNMENT_ID.test(assignmentId)) {
    return jsonNoStore({ detail: "Valid assignment_id is required." }, 400);
  }
  if (!Number.isInteger(ttlMinutes) || ttlMinutes < 15 || ttlMinutes > 43200) {
    return jsonNoStore({ detail: "ttl_minutes must be an integer between 15 and 43200." }, 400);
  }
  if (reason.length < 6 || reason.length > 300) {
    return jsonNoStore({ detail: "Renewal reason must be between 6 and 300 characters." }, 400);
  }

  try {
    const result = await fetchControlPlane(
      `/api/v1/admin/portal-assignments/${encodeURIComponent(assignmentId)}/renew`,
      {
        method: "POST",
        authorization,
        body: { ttl_minutes: ttlMinutes, reason },
      }
    );
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to forward portal renewal request to Control Plane API." },
      502
    );
  }
}
