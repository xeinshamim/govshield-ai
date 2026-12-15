import { UuidSchema } from "@/lib/contracts";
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

  const encodedTenant = encodeURIComponent(tenantParsed.data);

  try {
    const [logsRes, chainRes] = await Promise.all([
      fetchControlPlane(`/api/v1/audit/logs?tenant_id=${encodedTenant}`, { authorization }),
      fetchControlPlane(`/api/v1/audit/verify-chain?tenant_id=${encodedTenant}`, { authorization }),
    ]);

    if (!logsRes.ok) {
      return jsonNoStore(logsRes.data, logsRes.status);
    }
    if (!chainRes.ok) {
      return jsonNoStore(chainRes.data, chainRes.status);
    }

    const logsPayload = logsRes.data as { count?: number; entries?: unknown[] } | null;

    return jsonNoStore({
      count: logsPayload?.count ?? 0,
      entries: logsPayload?.entries ?? [],
      verification: chainRes.data,
    });
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for WORM audit verification." },
      502
    );
  }
}
