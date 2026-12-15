import { AlertStatusSchema, UuidSchema } from "@/lib/contracts";
import { extractBearerHeader, fetchControlPlane, jsonNoStore } from "@/lib/upstream";

export async function GET(request: Request) {
  const authorization = extractBearerHeader(request);
  if (!authorization) {
    return jsonNoStore({ detail: "Missing or invalid Bearer authentication token." }, 401);
  }

  const url = new URL(request.url);
  const tenantRaw = url.searchParams.get("tenant_id") ?? "";
  const tenantParsed = UuidSchema.safeParse(tenantRaw);
  if (!tenantParsed.success) {
    return jsonNoStore(
      { detail: "Query parameter 'tenant_id' must be a valid UUID." },
      400
    );
  }

  const statusRaw = url.searchParams.get("status");
  let statusQuery = "";
  if (statusRaw && statusRaw !== "all") {
    const statusParsed = AlertStatusSchema.safeParse(statusRaw);
    if (!statusParsed.success) {
      return jsonNoStore({ detail: "Query parameter 'status' is invalid." }, 400);
    }
    statusQuery = `&status=${encodeURIComponent(statusParsed.data)}`;
  }

  try {
    const result = await fetchControlPlane(
      `/api/v1/alerts?tenant_id=${encodeURIComponent(tenantParsed.data)}${statusQuery}`,
      { authorization }
    );
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for alerts." },
      502
    );
  }
}
