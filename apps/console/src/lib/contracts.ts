import { z } from "zod";

export const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export const UuidSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, "Must be a valid UUID v4/RFC-4122 identifier.");

export const AlertSeveritySchema = z.enum(["info", "low", "medium", "high", "critical"]);
export type AlertSeverity = z.infer<typeof AlertSeveritySchema>;

export const AlertStatusSchema = z.enum([
  "open",
  "triaged",
  "in_progress",
  "resolved",
  "false_positive",
]);
export type AlertStatus = z.infer<typeof AlertStatusSchema>;

export const TriageTargetStatusSchema = z.enum([
  "triaged",
  "in_progress",
  "resolved",
  "false_positive",
]);
export type TriageTargetStatus = z.infer<typeof TriageTargetStatusSchema>;

export const TriageRequestSchema = z.object({
  tenant_id: UuidSchema,
  status: TriageTargetStatusSchema,
  note: z.string().trim().max(500, "Triage note must not exceed 500 characters.").default(""),
});
export type TriageRequest = z.infer<typeof TriageRequestSchema>;

export const AnalyzeAlertRequestSchema = z.object({
  tenant_id: UuidSchema,
});
export type AnalyzeAlertRequest = z.infer<typeof AnalyzeAlertRequestSchema>;

export const PilotTrackSchema = z.enum([
  "bank_revenue_track",
  "government_reference_track",
]);
export type PilotTrack = z.infer<typeof PilotTrackSchema>;

export const ComplianceRegionSchema = z.enum(["bd_primary", "south_asia", "gcc"]);
export type ComplianceRegion = z.infer<typeof ComplianceRegionSchema>;

export const VerifyLicenseRequestSchema = z.object({
  tenant_id: UuidSchema,
  license_token: z
    .string()
    .trim()
    .min(10, "License token must be a signed GS1 envelope.")
    .max(4096, "License token exceeds maximum permitted length."),
  region: ComplianceRegionSchema.default("bd_primary"),
});
export type VerifyLicenseRequest = z.infer<typeof VerifyLicenseRequestSchema>;

export const Sha256HexSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-f]{64}$/, "Must be a 64-character lowercase SHA-256 hex digest.");

export const MerkleProofStepSchema = z
  .object({
    position: z.enum(["left", "right"]),
    hash: Sha256HexSchema,
  })
  .strict();
export type MerkleProofStep = z.infer<typeof MerkleProofStepSchema>;

export const VerifyMerkleProofRequestSchema = z
  .object({
    tenant_id: UuidSchema.optional(),
    merkle_root: Sha256HexSchema,
    leaf_record: z.record(z.string(), z.unknown()),
    proof: z
      .array(MerkleProofStepSchema)
      .max(64, "Merkle inclusion proof cannot exceed 64 steps.")
      .default([]),
  })
  .strict();
export type VerifyMerkleProofRequest = z.infer<typeof VerifyMerkleProofRequestSchema>;

export type ConsoleRole =
  | "platform_superadmin"
  | "tenant_admin"
  | "soc_lead"
  | "soc_analyst"
  | "auditor_readonly"
  | "agent_ingestor";

export const ROLE_CAPABILITIES: Record<
  ConsoleRole,
  {
    canReadAlerts: boolean;
    canTriageAlerts: boolean;
    canAnalyzeAi: boolean;
    canReadRules: boolean;
    canReadAudit: boolean;
    mfaRequired: boolean;
    crossTenantAllowed: boolean;
  }
> = {
  platform_superadmin: {
    canReadAlerts: true,
    canTriageAlerts: false,
    canAnalyzeAi: false,
    canReadRules: true,
    canReadAudit: true,
    mfaRequired: true,
    crossTenantAllowed: true,
  },
  tenant_admin: {
    canReadAlerts: true,
    canTriageAlerts: false,
    canAnalyzeAi: false,
    canReadRules: true,
    canReadAudit: true,
    mfaRequired: true,
    crossTenantAllowed: false,
  },
  soc_lead: {
    canReadAlerts: true,
    canTriageAlerts: true,
    canAnalyzeAi: true,
    canReadRules: true,
    canReadAudit: true,
    mfaRequired: true,
    crossTenantAllowed: false,
  },
  soc_analyst: {
    canReadAlerts: true,
    canTriageAlerts: true,
    canAnalyzeAi: true,
    canReadRules: true,
    canReadAudit: false,
    mfaRequired: false,
    crossTenantAllowed: false,
  },
  auditor_readonly: {
    canReadAlerts: true,
    canTriageAlerts: false,
    canAnalyzeAi: false,
    canReadRules: true,
    canReadAudit: true,
    mfaRequired: true,
    crossTenantAllowed: false,
  },
  agent_ingestor: {
    canReadAlerts: false,
    canTriageAlerts: false,
    canAnalyzeAi: false,
    canReadRules: false,
    canReadAudit: false,
    mfaRequired: false,
    crossTenantAllowed: false,
  },
};

export interface AlertRecord {
  schema_version?: string;
  alert_id: string;
  tenant_id: string;
  rule_id: string;
  rule_version: string;
  title_bn: string;
  title_en: string;
  severity: AlertSeverity;
  status: AlertStatus;
  mitre_techniques: string[];
  source_event_ids: string[];
  detected_at: string;
  updated_at?: string;
  ai_advisory_only?: boolean;
}

export interface DetectionRuleSummary {
  rule_id: string;
  version: string;
  title_bn: string;
  title_en: string;
  severity: AlertSeverity;
  event_type: string;
  mitre_techniques: string[];
  enabled: boolean;
}

export interface AuditLogEntry {
  id: number;
  tenant_id: string;
  actor_sub: string;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  request_id: string;
  metadata: Record<string, unknown>;
  prev_hash: string;
  entry_hash: string;
  created_at: string;
}

export interface AuditChainResult {
  tenant_id: string;
  checked_entries: number;
  valid: boolean;
}

export interface MerkleVerificationResult {
  tenant_id: string;
  merkle_root: string;
  proof_valid: boolean;
  anchored_in_worm: boolean;
  anchor_audit_id: number | null;
  verified: boolean;
}

export interface UpstreamHealthStatus {
  status: string;
  service: string;
  version: string;
  deployment_profile: string;
  rules_loaded: number;
  ai_provider?: string;
  ai_model?: string;
  timestamp: string;
}

export interface AiForensicBrief {
  alert_id: string;
  tenant_id: string;
  inference_mode: "local_llm" | "deterministic_only" | "deterministic_fallback";
  provider: string;
  model: string;
  fallback_used: boolean;
  fallback_reason: string | null;
  guardrails: {
    prompt_injection_detected: boolean;
    matched_patterns: string[];
    truncated_fields: number;
    evidence_grounded: boolean;
  };
  generated_at: string;
  summary_bn: string;
  summary_en: string;
  recommended_actions_bn: string[];
  recommended_actions_en: string[];
  cited_event_ids: string[];
  confidence_level: "low" | "medium" | "high";
  advisory_only: true;
  human_approval_required: true;
}

export interface PilotGateCheck {
  check_id: string;
  label_bn: string;
  label_en: string;
  passed: boolean;
}

export interface PilotExecutiveReport {
  schema_version: string;
  generated_at: string;
  tenant_id: string;
  track: {
    track_id: PilotTrack;
    title_bn: string;
    title_en: string;
    recommended_profile: string;
    alignment_frameworks: string[];
  };
  deployment_profile: string;
  readiness_tracking_only: true;
  certification_disclaimer_bn: string;
  certification_disclaimer_en: string;
  kpis: {
    rules_loaded: number;
    total_alerts: number;
    open_alerts: number;
    open_critical_alerts: number;
    handled_alerts: number;
    triage_completion_rate_pct: number;
    triage_actions_audited: number;
    ai_analyses_recorded: number;
    prompt_injections_neutralized: number;
    worm_audit_entries: number;
    worm_chain_valid: boolean;
    severity_breakdown: Record<AlertSeverity, number>;
    status_breakdown: Record<AlertStatus, number>;
  };
  gate_g6_readiness: {
    all_passed: boolean;
    checks: PilotGateCheck[];
  };
}

export interface Iso27001ControlEntry {
  control_id: string;
  domain: string;
  title_bn: string;
  title_en: string;
  status: string;
  evidence: string;
}

export interface Iso27001EvidencePack {
  schema_version: string;
  generated_at: string;
  tenant_id: string;
  region: {
    region_id: ComplianceRegion;
    title_bn: string;
    title_en: string;
    data_residency_policy: string;
    default_timezone: string;
    primary_frameworks: string[];
  };
  deployment_profile: string;
  readiness_tracking_only: true;
  certification_disclaimer_bn: string;
  certification_disclaimer_en: string;
  summary: {
    total_controls: number;
    verified_controls: number;
    readiness_score_pct: number;
    triage_sla_compliance_pct: number;
    open_critical_alerts: number;
    worm_audit_entries: number;
    worm_chain_valid: boolean;
    license_entitlement_verified: boolean;
  };
  controls: Iso27001ControlEntry[];
}

export interface LicenseEntitlementResult {
  valid: boolean;
  license_id: string;
  tenant_id: string;
  organization: string;
  tier: string;
  region: ComplianceRegion;
  deployment_profile: string;
  max_endpoints: number;
  issued_at: string;
  expires_at: string;
  features: string[];
}

export interface PrincipalDisplayClaims {
  sub: string;
  role: ConsoleRole;
  tenantId: string | null;
  mfaVerified: boolean;
  issuer: string | null;
  expiresAt: number;
}

export type JwtParseResult =
  | { ok: true; claims: PrincipalDisplayClaims }
  | { ok: false; error: string };

const KNOWN_ROLES = new Set<ConsoleRole>([
  "platform_superadmin",
  "tenant_admin",
  "soc_lead",
  "soc_analyst",
  "auditor_readonly",
  "agent_ingestor",
]);

function decodeBase64UrlToUtf8(segment: string): string {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padding = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padding);

  if (typeof Buffer !== "undefined") {
    return Buffer.from(padded, "base64").toString("utf8");
  }
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

/**
 * Inspects an OIDC JWT solely for local UI display (role badge, tenant scope, expiry countdown).
 * Authoritative cryptographic signature verification is ALWAYS enforced server-side by
 * `services/api/app/core/oidc.py`.
 */
export function parseJwtDisplayClaims(
  rawToken: string,
  nowEpochSeconds = Math.floor(Date.now() / 1000)
): JwtParseResult {
  const token = rawToken.trim().replace(/^Bearer\s+/i, "");
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) {
    return { ok: false, error: "Token must be a 3-segment signed JWT (header.payload.signature)." };
  }

  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(decodeBase64UrlToUtf8(parts[0])) as Record<string, unknown>;
    payload = JSON.parse(decodeBase64UrlToUtf8(parts[1])) as Record<string, unknown>;
  } catch {
    return { ok: false, error: "Unable to decode Base64URL JSON segments in JWT." };
  }

  const alg = typeof header.alg === "string" ? header.alg : "";
  if (!alg || alg.toLowerCase() === "none") {
    return { ok: false, error: "Unsigned JWT algorithm ('none') is prohibited." };
  }

  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  if (!sub) {
    return { ok: false, error: "JWT payload is missing required 'sub' claim." };
  }

  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  if (!Number.isFinite(exp) || exp <= nowEpochSeconds) {
    return { ok: false, error: "OIDC session token is expired or missing 'exp' claim." };
  }

  const realmAccess = payload.realm_access as { roles?: unknown } | undefined;
  const realmRoles = Array.isArray(realmAccess?.roles)
    ? realmAccess.roles.filter((r): r is string => typeof r === "string")
    : [];
  const directRole = typeof payload.role === "string" ? payload.role : null;

  const candidateRoles = [...realmRoles, ...(directRole ? [directRole] : [])];
  const matchedRole = candidateRoles.find((r): r is ConsoleRole =>
    KNOWN_ROLES.has(r as ConsoleRole)
  );
  if (!matchedRole) {
    return {
      ok: false,
      error: "Token does not contain a recognized GovShield RBAC role claim.",
    };
  }

  const tenantId =
    typeof payload.tenant_id === "string" && UUID_PATTERN.test(payload.tenant_id)
      ? payload.tenant_id
      : null;

  const amr = Array.isArray(payload.amr)
    ? payload.amr.filter((item): item is string => typeof item === "string")
    : [];
  const acr = typeof payload.acr === "string" ? payload.acr : "";
  const mfaVerified =
    payload.mfa_verified === true ||
    amr.some((item) => item === "mfa" || item === "otp" || item === "hwk" || item === "totp") ||
    acr === "aal2" ||
    acr === "aal3";

  const issuer = typeof payload.iss === "string" ? payload.iss : null;

  return {
    ok: true,
    claims: {
      sub,
      role: matchedRole,
      tenantId,
      mfaVerified,
      issuer,
      expiresAt: exp,
    },
  };
}
