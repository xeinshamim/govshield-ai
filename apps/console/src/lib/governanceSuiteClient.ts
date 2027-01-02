export type GovernanceModuleKey = "m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "m7";

export type AssuranceFrameworkKey =
  | "ISO27001_2022"
  | "SOC2_TYPE_II"
  | "ISO22301_2019"
  | "ISO42001_2023"
  | "NIST_CSF_2";

export interface GovernanceSuiteResponse {
  module: GovernanceModuleKey;
  committees?: { committees?: Array<Record<string, unknown>> };
  resolutions?: { resolutions?: Array<Record<string, unknown>> };
  doa?: { doa_thresholds?: Array<Record<string, unknown>> };
  decisions?: { decisions?: Array<Record<string, unknown>> };
  obligations?: { obligations?: Array<Record<string, unknown>> };
  regulatory_changes?: { regulatory_changes?: Array<Record<string, unknown>> };
  public_claims?: { claims?: Array<Record<string, unknown>> };
  dsars?: { dsars?: Array<Record<string, unknown>> };
  tias?: { tias?: Array<Record<string, unknown>> };
  breach_clocks?: { breach_notifications?: Array<Record<string, unknown>> };
  inventory?: {
    assets?: Array<Record<string, unknown>>;
    expiry_alerts?: Array<Record<string, unknown>>;
    pqc_waves?: Array<Record<string, unknown>>;
  };
  escrow?: {
    escrow_deposits?: Array<Record<string, unknown>>;
    restore_drills?: Array<Record<string, unknown>>;
  };
  coverage?: {
    framework?: string;
    is_certified?: boolean;
    certification_note?: string;
    total_mappings?: number;
    verified_mappings?: number;
    mappings?: Array<Record<string, unknown>>;
    open_capas?: Array<Record<string, unknown>>;
  };
  summary?: {
    budget_snapshots?: Array<Record<string, unknown>>;
    insurance_policies?: Array<Record<string, unknown>>;
    clearance_records?: Array<Record<string, unknown>>;
    integration_note?: string;
  };
  detail?: string | { error?: string; message?: string };
}

export function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const detail = (payload as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (detail && typeof detail === "object") {
    const msg = (detail as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return fallback;
}

export async function fetchGovernanceModule(params: {
  moduleKey: GovernanceModuleKey;
  tenantId: string | null;
  framework?: AssuranceFrameworkKey;
  headers: Record<string, string>;
}): Promise<{ ok: boolean; status: number; data: GovernanceSuiteResponse | null; error?: string }> {
  const qs = new URLSearchParams({ module: params.moduleKey });
  if (params.tenantId) qs.set("tenant_id", params.tenantId);
  if (params.framework) qs.set("framework", params.framework);

  const res = await fetch(`/api/console/governance-suite?${qs.toString()}`, {
    method: "GET",
    headers: {
      ...params.headers,
      "X-Request-Id": crypto.randomUUID(),
    },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as GovernanceSuiteResponse | null;
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      data: body,
      error: extractErrorMessage(body, `Request failed (HTTP ${res.status}).`),
    };
  }
  return { ok: true, status: res.status, data: body };
}

export async function submitGovernanceAction(params: {
  action: string;
  payload: Record<string, unknown>;
  headers: Record<string, string>;
}): Promise<{ ok: boolean; status: number; data: unknown; error?: string }> {
  const res = await fetch("/api/console/governance-suite", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...params.headers,
      "X-Request-Id": crypto.randomUUID(),
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({
      action: params.action,
      payload: params.payload,
    }),
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      data: body,
      error: extractErrorMessage(body, `Action failed (HTTP ${res.status}).`),
    };
  }
  return { ok: true, status: res.status, data: body };
}
