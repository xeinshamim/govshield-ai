import { fetchControlPlane, jsonNoStore } from "@/lib/upstream";

export async function GET() {
  try {
    const result = await fetchControlPlane("/api/v1/health");
    if (!result.ok) {
      return jsonNoStore(
        {
          reachable: false,
          detail: "Control Plane API returned an unhealthy status.",
          upstream_status: result.status,
        },
        502
      );
    }
    return jsonNoStore({
      reachable: true,
      upstream: result.data,
    });
  } catch {
    return jsonNoStore(
      {
        reachable: false,
        detail: "Control Plane API is currently unreachable from the Console BFF.",
      },
      502
    );
  }
}
