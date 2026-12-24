import {
  ConsoleRevocationStoreUnavailableError,
  extractSessionFromRequestAsync,
} from "@/lib/oidcSession";
import { jsonNoStore } from "@/lib/upstream";

export async function GET(request: Request) {
  try {
    const session = await extractSessionFromRequestAsync(request);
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
  } catch (err) {
    if (err instanceof ConsoleRevocationStoreUnavailableError) {
      return jsonNoStore(
        {
          authenticated: false,
          principal: null,
          detail: "Distributed session revocation store unavailable; failed closed.",
        },
        503
      );
    }
    return jsonNoStore({ authenticated: false, principal: null }, 200);
  }
}
