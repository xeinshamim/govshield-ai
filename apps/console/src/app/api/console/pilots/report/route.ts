import crypto from "node:crypto";
import {
  PilotExecutiveReport,
  PilotTrackSchema,
  UuidSchema,
  normalizeUnifiedPilotReport,
} from "@/lib/contracts";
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

  const trackRaw = url.searchParams.get("track") ?? "bank_revenue_track";
  const trackParsed = PilotTrackSchema.safeParse(trackRaw);
  if (!trackParsed.success) {
    return jsonNoStore(
      { detail: "Query parameter 'track' must be bank_revenue_track or government_reference_track." },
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
      `/api/v1/pilots/report?tenant_id=${encodeURIComponent(
        tenantParsed.data
      )}&track=${encodeURIComponent(trackParsed.data)}`,
      { authorization, requestId }
    );
    if (
      result.status === 200 &&
      result.data &&
      typeof result.data === "object" &&
      "report" in result.data &&
      (result.data as { report?: PilotExecutiveReport }).report
    ) {
      const payload = result.data as { report: PilotExecutiveReport; [key: string]: unknown };
      return jsonNoStore(
        {
          ...payload,
          report: normalizeUnifiedPilotReport(payload.report),
        },
        200
      );
    }
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for executive pilot report." },
      502
    );
  }
}
