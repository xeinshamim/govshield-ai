import crypto from "node:crypto";
import { CreateShiftHandoverRequestSchema, UuidSchema } from "@/lib/contracts";
import {
  fetchControlPlane,
  jsonNoStore,
  requireConsoleBearer,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

export async function GET(request: Request) {
  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const url = new URL(request.url);
  const tenantRaw = url.searchParams.get("tenant_id");
  let tenantQuery = "";
  if (tenantRaw !== null && tenantRaw.trim() !== "") {
    const parsedTenant = UuidSchema.safeParse(tenantRaw);
    if (!parsedTenant.success) {
      return jsonNoStore(
        { detail: "Query parameter 'tenant_id' must be a valid UUID." },
        400
      );
    }
    tenantQuery = `?tenant_id=${encodeURIComponent(parsedTenant.data)}`;
  }

  try {
    const result = await fetchControlPlane(`/api/v1/siem/shifts${tenantQuery}`, {
      authorization: auth.authorization,
    });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for shift handovers." },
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonNoStore({ detail: "Request body must be valid JSON." }, 400);
  }

  const parsed = CreateShiftHandoverRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonNoStore(
      {
        detail:
          parsed.error.issues[0]?.message ?? "Invalid SOC shift handover payload.",
      },
      400
    );
  }

  const incomingRequestId = request.headers.get("x-request-id")?.trim();
  const requestId =
    incomingRequestId && incomingRequestId.length <= 128
      ? incomingRequestId
      : crypto.randomUUID();

  const incomingIdem = request.headers.get("idempotency-key")?.trim();
  const idempotencyKey =
    incomingIdem && incomingIdem.length >= 8 && incomingIdem.length <= 128
      ? incomingIdem
      : crypto.randomUUID();

  try {
    const result = await fetchControlPlane("/api/v1/siem/shifts/handover", {
      method: "POST",
      authorization: auth.authorization,
      requestId,
      idempotencyKey,
      body: parsed.data,
    });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API to record shift handover." },
      502
    );
  }
}
