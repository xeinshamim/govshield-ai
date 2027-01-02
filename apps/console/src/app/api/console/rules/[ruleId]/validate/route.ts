import crypto from "node:crypto";
import { ValidateRuleFixturesRequestSchema } from "@/lib/contracts";
import {
  fetchControlPlane,
  jsonNoStore,
  requireConsoleBearer,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

const SAFE_RULE_ID_PATTERN = /^[A-Za-z0-9._-]+$/;

export async function POST(
  request: Request,
  context: { params: Promise<{ ruleId: string }> }
) {
  const csrfError = verifyConsoleMutationOrigin(request);
  if (csrfError) {
    return jsonNoStore({ detail: csrfError }, 403);
  }

  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { ruleId } = await context.params;
  if (!ruleId || ruleId.length > 128 || !SAFE_RULE_ID_PATTERN.test(ruleId)) {
    return jsonNoStore({ detail: "Invalid detection rule identifier." }, 400);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonNoStore({ detail: "Request body must be valid JSON." }, 400);
  }

  const parsed = ValidateRuleFixturesRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonNoStore(
      {
        detail:
          parsed.error.issues[0]?.message ?? "Invalid rule fixture validation payload.",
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
      `/api/v1/rules/${encodeURIComponent(ruleId)}/validate`,
      {
        method: "POST",
        authorization: auth.authorization,
        requestId,
        body: parsed.data,
      }
    );
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for rule fixture validation." },
      502
    );
  }
}
