import {
  fetchControlPlane,
  jsonNoStore,
  requireConsoleBearer,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

const VALID_PORTAL_IDS = new Set(["soc", "forensics", "rules", "executive", "command"]);
const VALID_SCOPES = new Set(["STANDARD", "TEMPORARY", "EMERGENCY"]);

export async function GET(request: Request) {
  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }
  const { authorization } = auth;

  const { searchParams } = new URL(request.url);
  const query = new URLSearchParams();
  const sub = searchParams.get("sub")?.trim();
  const tenantId = searchParams.get("tenant_id")?.trim();
  const portalId = searchParams.get("portal_id")?.trim();
  if (sub) query.set("sub", sub);
  if (tenantId) query.set("tenant_id", tenantId);
  if (portalId && VALID_PORTAL_IDS.has(portalId)) query.set("portal_id", portalId);

  const path = query.toString()
    ? `/api/v1/admin/portal-assignments?${query.toString()}`
    : "/api/v1/admin/portal-assignments";

  try {
    const result = await fetchControlPlane(path, { authorization });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for portal assignments." },
      502
    );
  }
}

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

  const targetSub = typeof body.target_sub === "string" ? body.target_sub.trim() : "";
  const tenantId = typeof body.tenant_id === "string" ? body.tenant_id.trim() : "";
  const portalId = typeof body.portal_id === "string" ? body.portal_id.trim() : "";
  const scopeType = typeof body.scope_type === "string" ? body.scope_type.trim().toUpperCase() : "STANDARD";
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const authorizedModules = Array.isArray(body.authorized_modules)
    ? body.authorized_modules.filter((m): m is string => typeof m === "string" && m.trim().length > 0)
    : [];

  if (targetSub.length < 2 || targetSub.length > 128) {
    return jsonNoStore({ detail: "target_sub (2-128 chars) is required." }, 400);
  }
  if (!tenantId || tenantId.length > 128) {
    return jsonNoStore({ detail: "tenant_id (or *) is required." }, 400);
  }
  if (!VALID_PORTAL_IDS.has(portalId)) {
    return jsonNoStore({ detail: "Invalid portal_id." }, 400);
  }
  if (!VALID_SCOPES.has(scopeType)) {
    return jsonNoStore({ detail: "Invalid scope_type." }, 400);
  }
  if (authorizedModules.length === 0 || authorizedModules.length > 20) {
    return jsonNoStore({ detail: "Select between 1 and 20 authorized modules." }, 400);
  }
  if (reason.length < 6 || reason.length > 400) {
    return jsonNoStore({ detail: "Audit reason must be between 6 and 400 characters." }, 400);
  }

  const payload: Record<string, unknown> = {
    target_sub: targetSub,
    tenant_id: tenantId,
    portal_id: portalId,
    authorized_modules: authorizedModules,
    scope_type: scopeType,
    reason,
  };
  if (typeof body.ttl_minutes === "number" && Number.isFinite(body.ttl_minutes)) {
    payload.ttl_minutes = Math.round(body.ttl_minutes);
  }
  if (typeof body.incident_ticket_ref === "string" && body.incident_ticket_ref.trim()) {
    payload.incident_ticket_ref = body.incident_ticket_ref.trim().slice(0, 80);
  }

  try {
    const result = await fetchControlPlane("/api/v1/admin/portal-assignments", {
      method: "POST",
      authorization,
      body: payload,
    });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to forward portal assignment request to Control Plane API." },
      502
    );
  }
}
