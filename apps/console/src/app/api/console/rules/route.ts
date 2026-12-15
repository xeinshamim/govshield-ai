import { extractBearerHeader, fetchControlPlane, jsonNoStore } from "@/lib/upstream";

export async function GET(request: Request) {
  const authorization = extractBearerHeader(request);
  if (!authorization) {
    return jsonNoStore({ detail: "Missing or invalid Bearer authentication token." }, 401);
  }

  try {
    const result = await fetchControlPlane("/api/v1/rules", { authorization });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for detection rules." },
      502
    );
  }
}
