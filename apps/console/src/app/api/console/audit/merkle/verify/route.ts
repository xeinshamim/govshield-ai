import crypto from "node:crypto";
import { VerifyMerkleProofRequestSchema } from "@/lib/contracts";
import {
  extractBearerHeader,
  fetchControlPlane,
  jsonNoStore,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

export async function POST(request: Request) {
  const csrfError = verifyConsoleMutationOrigin(request);
  if (csrfError) {
    return jsonNoStore({ detail: csrfError }, 403);
  }

  const authorization = extractBearerHeader(request);
  if (!authorization) {
    return jsonNoStore({ detail: "Missing or invalid Bearer authentication token." }, 401);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonNoStore({ detail: "Request body must be valid JSON." }, 400);
  }

  const parsed = VerifyMerkleProofRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonNoStore(
      {
        detail:
          parsed.error.issues[0]?.message ?? "Invalid Merkle inclusion proof verification payload.",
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
    const result = await fetchControlPlane("/api/v1/audit/merkle/verify", {
      method: "POST",
      authorization,
      requestId,
      body: parsed.data,
    });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for Merkle proof verification." },
      502
    );
  }
}
