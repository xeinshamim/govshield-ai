import { extractSessionFromRequest } from "@/lib/oidcSession";
import { jsonNoStore } from "@/lib/upstream";

export async function GET(request: Request) {
  const session = extractSessionFromRequest(request);
  if (!session) {
    return jsonNoStore({ authenticated: false, principal: null }, 200);
  }

  return jsonNoStore(
    {
      authenticated: true,
      principal: {
        sub: session.sub,
        role: session.role,
        tenantId: session.tenantId,
        mfaVerified: session.mfaVerified,
        expiresAtEpochSec: session.expiresAtEpochSec,
      },
    },
    200
  );
}
