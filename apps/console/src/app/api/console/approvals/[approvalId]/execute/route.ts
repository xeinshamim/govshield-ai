import crypto from "node:crypto";
import { ExecuteApprovalRequestSchema, UuidSchema } from "@/lib/contracts";
import {
  fetchControlPlane,
  jsonNoStore,
  requireConsoleBearer,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

export async function POST(
  request: Request,
  context: { params: Promise<{ approvalId: string }> }
) {
  const csrfError = verifyConsoleMutationOrigin(request);
  if (csrfError) {
    return jsonNoStore({ detail: csrfError }, 403);
  }

  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }
  const { authorization } = auth;

  const { approvalId } = await context.params;
  const idCheck = UuidSchema.safeParse(approvalId);
  if (!idCheck.success) {
    return jsonNoStore({ detail: "Path parameter 'approvalId' must be a valid UUID." }, 400);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonNoStore({ detail: "Request body must be valid JSON." }, 400);
  }

  const parsed = ExecuteApprovalRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonNoStore(
      {
        detail: parsed.error.issues[0]?.message ?? "Invalid approval execution payload.",
      },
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
      `/api/v1/approvals/${encodeURIComponent(idCheck.data)}/execute`,
      {
        method: "POST",
        authorization,
        requestId,
        body: parsed.data,
      }
    );
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API to execute approved action." },
      502
    );
  }
}
