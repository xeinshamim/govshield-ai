import crypto from "node:crypto";
import { AnalyzeAlertRequestSchema, UuidSchema } from "@/lib/contracts";
import {
  extractBearerHeader,
  fetchControlPlane,
  jsonNoStore,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

export async function POST(
  request: Request,
  context: { params: Promise<{ alertId: string }> }
) {
  const originError = verifyConsoleMutationOrigin(request);
  if (originError) {
    return jsonNoStore({ detail: originError }, 403);
  }

  const authorization = extractBearerHeader(request);
  if (!authorization) {
    return jsonNoStore({ detail: "Missing or invalid Bearer authentication token." }, 401);
  }

  const { alertId } = await context.params;
  const parsedAlertId = UuidSchema.safeParse(alertId);
  if (!parsedAlertId.success) {
    return jsonNoStore({ detail: "Path parameter 'alertId' must be a valid UUID." }, 400);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonNoStore({ detail: "Request body must be valid JSON." }, 400);
  }

  const parsedBody = AnalyzeAlertRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return jsonNoStore({ detail: "Body must include a valid UUID 'tenant_id'." }, 400);
  }

  const incomingRequestId = request.headers.get("x-request-id")?.trim();
  const requestId =
    incomingRequestId && incomingRequestId.length <= 128
      ? incomingRequestId
      : crypto.randomUUID();

  try {
    const result = await fetchControlPlane(
      `/api/v1/alerts/${encodeURIComponent(parsedAlertId.data)}/analyze`,
      {
        method: "POST",
        authorization,
        requestId,
        body: parsedBody.data,
      }
    );
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for sovereign AI analysis." },
      502
    );
  }
}
