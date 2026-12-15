import crypto from "node:crypto";
import { ComplianceRegionSchema, UuidSchema } from "@/lib/contracts";
import { extractBearerHeader, fetchControlPlane, jsonNoStore } from "@/lib/upstream";

export async function GET(request: Request) {
  const authorization = extractBearerHeader(request);
  if (!authorization) {
    return jsonNoStore({ detail: "Missing or invalid Bearer authentication token." }, 401);
  }

  const url = new URL(request.url);
  const tenantParsed = UuidSchema.safeParse(url.searchParams.get("tenant_id") ?? "");
  if (!tenantParsed.success) {
    return jsonNoStore({ detail: "Query parameter 'tenant_id' must be a valid UUID." }, 400);
  }

  const regionParsed = ComplianceRegionSchema.safeParse(
    url.searchParams.get("region") ?? "bd_primary"
  );
  if (!regionParsed.success) {
    return jsonNoStore(
      { detail: "Query parameter 'region' must be bd_primary, south_asia, or gcc." },
      400
    );
  }

  const incomingRequestId = request.headers.get("x-request-id")?.trim();
  const requestId =
    incomingRequestId && incomingRequestId.length <= 128
      ? incomingRequestId
      : crypto.randomUUID();

  try {
    const result = await fetchControlPlane(
      `/api/v1/compliance/iso27001?tenant_id=${encodeURIComponent(
        tenantParsed.data
      )}&region=${encodeURIComponent(regionParsed.data)}`,
      { authorization, requestId }
    );
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for ISO/IEC 27001 evidence." },
      502
    );
  }
}
