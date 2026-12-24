import { fetchControlPlane, jsonNoStore, requireConsoleBearer } from "@/lib/upstream";

export async function GET(request: Request) {
  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }
  const { authorization } = auth;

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
