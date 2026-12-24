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
    const upstream =
      result.data && typeof result.data === "object"
        ? (result.data as Record<string, unknown>)
        : {};
    return jsonNoStore({
      reachable: true,
      upstream: {
        status: typeof upstream.status === "string" ? upstream.status : "ok",
        deployment_profile:
          typeof upstream.deployment_profile === "string"
            ? upstream.deployment_profile
            : "unknown",
        rules_loaded:
          typeof upstream.rules_loaded === "number" ? upstream.rules_loaded : 0,
        timestamp:
          typeof upstream.timestamp === "string"
            ? upstream.timestamp
            : new Date().toISOString(),
      },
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
