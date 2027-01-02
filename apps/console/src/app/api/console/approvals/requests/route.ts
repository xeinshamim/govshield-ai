import crypto from "node:crypto";
import { CreateApprovalRequestSchema } from "@/lib/contracts";
import {
  fetchControlPlane,
  jsonNoStore,
  requireConsoleBearer,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonNoStore({ detail: "Request body must be valid JSON." }, 400);
  }

  const parsed = CreateApprovalRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonNoStore(
      {
        detail:
          parsed.error.issues[0]?.message ?? "Invalid four-eyes approval request payload.",
      },
      400
    );
  }

  const incomingRequestId = request.headers.get("x-request-id")?.trim();
  const requestId =
    incomingRequestId && incomingRequestId.length <= 128
      ? incomingRequestId
      : crypto.randomUUID();

  const incomingIdempotencyKey = request.headers.get("idempotency-key")?.trim();
  const idempotencyKey =
    incomingIdempotencyKey && incomingIdempotencyKey.length <= 128
      ? incomingIdempotencyKey
      : crypto.randomUUID();

  try {
    const result = await fetchControlPlane("/api/v1/approvals/requests", {
      method: "POST",
      authorization,
      requestId,
      idempotencyKey,
      body: parsed.data,
    });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API to create approval request." },
      502
    );
  }
}
