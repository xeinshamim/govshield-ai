import { jsonNoStore } from "@/lib/upstream";

export async function GET() {
  return jsonNoStore({
    status: "ok",
    service: "govshield-console",
    version: "0.1.0",
    deployment_profile: process.env.GOVSHIELD_DEPLOYMENT_PROFILE || "connected",
    timestamp: new Date().toISOString(),
  });
}
