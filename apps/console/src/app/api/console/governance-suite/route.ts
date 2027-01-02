import crypto from "node:crypto";
import { z } from "zod";
import { UuidSchema } from "@/lib/contracts";
import {
  fetchControlPlane,
  jsonNoStore,
  requireConsoleBearer,
  verifyConsoleMutationOrigin,
} from "@/lib/upstream";

const ModuleKeySchema = z.enum(["m1", "m2", "m3", "m4", "m5", "m6", "m7"]);
const FrameworkSchema = z.enum([
  "ISO27001_2022",
  "SOC2_TYPE_II",
  "ISO22301_2019",
  "ISO42001_2023",
  "NIST_CSF_2",
]);

const MUTATION_ACTION_PATHS = {
  "m1.create_committee": "/api/v1/governance/board/committees",
  "m1.propose_resolution": "/api/v1/governance/board/resolutions",
  "m1.record_doa": "/api/v1/governance/doa-thresholds",
  "m1.log_decision": "/api/v1/governance/decisions",
  "m2.record_obligation": "/api/v1/governance/obligations",
  "m2.log_reg_change": "/api/v1/governance/regulatory-changes",
  "m2.submit_claim": "/api/v1/governance/public-claims",
  "m3.create_dsar": "/api/v1/privacy/dsar",
  "m3.create_tia": "/api/v1/privacy/tia",
  "m3.start_breach_clock": "/api/v1/privacy/breach-clocks",
  "m3.approve_disposal": "/api/v1/privacy/disposal-approvals",
  "m4.record_crypto_asset": "/api/v1/security/crypto-inventory/assets",
  "m4.scan_crypto": "/api/v1/security/crypto-inventory/scan",
  "m4.create_pqc_wave": "/api/v1/security/pqc-waves",
  "m5.record_escrow": "/api/v1/continuity/escrow-deposits",
  "m5.record_drill": "/api/v1/continuity/restore-drills",
  "m6.upsert_mapping": "/api/v1/assurance/standard-mappings",
  "m6.create_capa": "/api/v1/assurance/capa",
  "m7.record_budget": "/api/v1/integrations/erp/budget-variances",
  "m7.record_insurance": "/api/v1/integrations/erp/insurance-policies",
  "m7.sync_clearance": "/api/v1/integrations/hris/workforce-clearances",
} as const;

type MutationAction = keyof typeof MUTATION_ACTION_PATHS;

const MutationRequestSchema = z.object({
  action: z.enum(Object.keys(MUTATION_ACTION_PATHS) as [MutationAction, ...MutationAction[]]),
  payload: z.record(z.string(), z.unknown()),
});

function resolveRequestId(request: Request): string {
  const incoming = request.headers.get("x-request-id")?.trim();
  return incoming && incoming.length <= 128 ? incoming : crypto.randomUUID();
}

function buildTenantQuery(rawTenantId: string | null): string | { error: string } {
  if (!rawTenantId || !rawTenantId.trim()) return "";
  const parsed = UuidSchema.safeParse(rawTenantId.trim());
  if (!parsed.success) {
    return { error: "Query parameter 'tenant_id' must be a valid UUID." };
  }
  return `?tenant_id=${encodeURIComponent(parsed.data)}`;
}

async function fetchMultiple(
  paths: Array<[string, string]>,
  authorization: string,
  requestId: string
): Promise<{ status: number; data: Record<string, unknown> }> {
  const results = await Promise.all(
    paths.map(async ([key, path]) => {
      const res = await fetchControlPlane(path, { authorization, requestId });
      return { key, res };
    })
  );

  for (const item of results) {
    if (!item.res.ok) {
      return {
        status: item.res.status,
        data:
          item.res.data && typeof item.res.data === "object"
            ? (item.res.data as Record<string, unknown>)
            : { detail: `Control Plane request failed for ${item.key} (HTTP ${item.res.status}).` },
      };
    }
  }

  const combined: Record<string, unknown> = {};
  for (const item of results) {
    combined[item.key] = item.res.data;
  }
  return { status: 200, data: combined };
}

export async function GET(request: Request) {
  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }
  const { authorization } = auth;

  const url = new URL(request.url);
  const modParsed = ModuleKeySchema.safeParse((url.searchParams.get("module") ?? "m1").toLowerCase());
  if (!modParsed.success) {
    return jsonNoStore({ detail: "Query parameter 'module' must be one of m1..m7." }, 400);
  }

  const tenantQuery = buildTenantQuery(url.searchParams.get("tenant_id"));
  if (typeof tenantQuery !== "string") {
    return jsonNoStore({ detail: tenantQuery.error }, 400);
  }

  const fwParsed = FrameworkSchema.safeParse(url.searchParams.get("framework") ?? "ISO27001_2022");
  if (!fwParsed.success) {
    return jsonNoStore({ detail: "Unsupported assurance framework parameter." }, 400);
  }

  const requestId = resolveRequestId(request);

  try {
    let paths: Array<[string, string]>;
    switch (modParsed.data) {
      case "m1":
        paths = [
          ["committees", `/api/v1/governance/board/committees${tenantQuery}`],
          ["resolutions", `/api/v1/governance/board/resolutions${tenantQuery}`],
          ["doa", `/api/v1/governance/doa-thresholds${tenantQuery}`],
          ["decisions", `/api/v1/governance/decisions${tenantQuery}`],
        ];
        break;
      case "m2":
        paths = [
          ["obligations", `/api/v1/governance/obligations${tenantQuery}`],
          ["regulatory_changes", `/api/v1/governance/regulatory-changes${tenantQuery}`],
          ["public_claims", `/api/v1/governance/public-claims${tenantQuery}`],
        ];
        break;
      case "m3":
        paths = [
          ["dsars", `/api/v1/privacy/dsar${tenantQuery}`],
          ["tias", `/api/v1/privacy/tia${tenantQuery}`],
          ["breach_clocks", `/api/v1/privacy/breach-clocks${tenantQuery}`],
        ];
        break;
      case "m4":
        paths = [["inventory", `/api/v1/security/crypto-inventory${tenantQuery}`]];
        break;
      case "m5":
        paths = [["escrow", `/api/v1/continuity/escrow-deposits${tenantQuery}`]];
        break;
      case "m6":
        paths = [
          [
            "coverage",
            `/api/v1/assurance/standards/${encodeURIComponent(fwParsed.data)}/coverage${tenantQuery}`,
          ],
        ];
        break;
      case "m7":
        paths = [["summary", `/api/v1/integrations/erp-hr/summary${tenantQuery}`]];
        break;
    }

    const combined = await fetchMultiple(paths, authorization, requestId);
    return jsonNoStore({ module: modParsed.data, ...combined.data }, combined.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for Enterprise Governance Suite." },
      502
    );
  }
}

export async function POST(request: Request) {
  const originError = verifyConsoleMutationOrigin(request);
  if (originError) {
    return jsonNoStore({ detail: originError }, 403);
  }

  const auth = await requireConsoleBearer(request);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }
  const { authorization } = auth;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonNoStore({ detail: "Request body must be valid JSON." }, 400);
  }

  const parsed = MutationRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonNoStore(
      { detail: "Invalid governance suite mutation action or payload schema." },
      400
    );
  }

  const targetPath = MUTATION_ACTION_PATHS[parsed.data.action];
  const requestId = resolveRequestId(request);
  const idempotencyKey = request.headers.get("idempotency-key")?.trim() || crypto.randomUUID();

  try {
    const result = await fetchControlPlane(targetPath, {
      method: "POST",
      authorization,
      requestId,
      idempotencyKey,
      body: parsed.data.payload,
    });
    return jsonNoStore(result.data, result.status);
  } catch {
    return jsonNoStore(
      { detail: "Unable to reach GovShield Control Plane API for governance suite mutation." },
      502
    );
  }
}
