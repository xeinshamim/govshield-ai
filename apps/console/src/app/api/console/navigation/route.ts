import { UuidSchema } from "@/lib/contracts";
import { fetchControlPlane, jsonNoStore, requireConsoleBearer } from "@/lib/upstream";

export async function GET(request: Request) {
  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }
  const { authorization } = auth;

  const { searchParams } = new URL(request.url);
  const rawTenantId = searchParams.get("tenant_id")?.trim() ?? "";
  let pathWithQuery = "/api/v1/navigation";

  if (rawTenantId) {
    const parsedTenant = UuidSchema.safeParse(rawTenantId);
    if (!parsedTenant.success) {
      return jsonNoStore(
        { detail: "Query parameter 'tenant_id' must be a valid RFC-4122 UUID." },
        400
      );
    }
    pathWithQuery = `/api/v1/navigation?tenant_id=${encodeURIComponent(parsedTenant.data)}`;
  }

  try {
    const result = await fetchControlPlane(pathWithQuery, { authorization });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for assigned portal navigation." },
      502
    );
  }
}
