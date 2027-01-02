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

export const CreateShiftHandoverRequestSchema = z
  .object({
    tenant_id: UuidSchema.optional(),
    shift_code: z
      .string()
      .trim()
      .min(2, "Shift code must be at least 2 characters.")
      .max(32, "Shift code must not exceed 32 characters.")
      .regex(/^[A-Za-z0-9._:-]+$/, "Shift code contains unsupported characters."),
    incoming_analyst: z
      .string()
      .trim()
      .min(2, "Incoming analyst identifier is required.")
      .max(128, "Incoming analyst identifier must not exceed 128 characters."),
    open_critical_count: z.number().int().min(0).max(100000).default(0),
    open_high_count: z.number().int().min(0).max(100000).default(0),
    handover_notes: z
      .string()
      .trim()
      .min(5, "Handover notes must be at least 5 characters.")
      .max(1000, "Handover notes must not exceed 1000 characters."),
  })
  .strict();
export type CreateShiftHandoverRequest = z.infer<typeof CreateShiftHandoverRequestSchema>;

export interface ShiftHandoverRecord {
  id: string;
  tenant_id: string;
  shift_code: string;
  outgoing_operator: string;
  incoming_analyst: string;
  open_critical_count: number;
  open_high_count: number;
  handover_notes: string;
  recorded_at: string;
  prev_hash: string;
  entry_hash: string;
}

export const ValidateRuleFixturesRequestSchema = z
  .object({
    tenant_id: UuidSchema.optional(),
    positive_event: z.record(z.string(), z.unknown()),
    negative_event: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .strict();
export type ValidateRuleFixturesRequest = z.infer<typeof ValidateRuleFixturesRequestSchema>;

export interface RuleFixtureEvalSummary {
  matched: boolean;
  event_type_match: boolean;
  selection_match: boolean;
  excluded: boolean;
  expected: boolean;
  passed: boolean;
}

export interface RuleFixtureValidationResult {
  provenance: string;
  rule_id: string;
  version: string;
  severity: AlertSeverity;
  event_type: string;
  validated: boolean;
  positive_fixture: RuleFixtureEvalSummary;
  negative_fixture: RuleFixtureEvalSummary | null;
  validated_by: string;
  validated_at: string;
}

export const VerifyCustodyHashRequestSchema = z
  .object({
    tenant_id: UuidSchema.optional(),
    evidence_id: z
      .string()
      .trim()
      .min(2, "Evidence ID must be at least 2 characters.")
      .max(128, "Evidence ID must not exceed 128 characters.")
      .regex(/^[A-Za-z0-9._:-]+$/, "Evidence ID contains unsupported characters."),
    payload_utf8: z
      .string()
      .min(1, "Payload text is required.")
      .max(65536, "Payload text must not exceed 65536 characters."),
    expected_sha256: Sha256HexSchema,
    prev_custody_hash: Sha256HexSchema.nullable().optional(),
  })
  .strict();
export type VerifyCustodyHashRequest = z.infer<typeof VerifyCustodyHashRequestSchema>;

export interface VerifyCustodyHashResult {
  provenance: string;
  tenant_id: string;
  evidence_id: string;
  computed_sha256: string;
  expected_sha256: string;
  digest_valid: boolean;
  prev_custody_hash: string | null;
  custody_link_hash: string | null;
  verified_by: string;
  verified_at: string;
}

export const ApprovalCategorySchema = z.enum([
  "production_deploy",
  "privileged_operation",
  "incident_response",
]);
export type ApprovalCategory = z.infer<typeof ApprovalCategorySchema>;

export const ApprovalDecisionSchema = z.enum(["approved", "rejected"]);
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;

export const CreateApprovalRequestSchema = z
  .object({
    tenant_id: UuidSchema.optional(),
    category: ApprovalCategorySchema,
    action_name: z.string().trim().min(1, "Action name is required.").max(80),
    target_resource: z.string().trim().min(1, "Target resource is required.").max(160),
    justification: z
      .string()
      .trim()
      .min(8, "Justification must be at least 8 characters.")
      .max(500),
    ttl_minutes: z.number().int().min(5).max(1440).default(120),
  })
  .strict();
export type CreateApprovalRequest = z.infer<typeof CreateApprovalRequestSchema>;

export const DecideApprovalRequestSchema = z
  .object({
    tenant_id: UuidSchema.optional(),
    decision: ApprovalDecisionSchema,
    note: z.string().trim().max(500).default(""),
  })
  .strict();
export type DecideApprovalRequest = z.infer<typeof DecideApprovalRequestSchema>;

export const ExecuteApprovalRequestSchema = z
  .object({
    tenant_id: UuidSchema.optional(),
    expected_category: ApprovalCategorySchema,
  })
  .strict();
export type ExecuteApprovalRequest = z.infer<typeof ExecuteApprovalRequestSchema>;

export interface ApprovalRecord {
  approval_id: string;
  tenant_id: string;
  category: ApprovalCategory;
  action_name: string;
  target_resource: string;
  justification: string;
  status: "pending" | "approved" | "rejected" | "executed" | "expired";
  requested_by: string;
  approved_by?: string | null;
  decision_note?: string | null;
  created_at?: string;
  expires_at?: string;
  decided_at?: string | null;
  executed_at?: string | null;
  audit_entry_hash?: string | null;
}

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

export type ConsolePortalId = "soc" | "forensics" | "rules" | "executive" | "command";

export type ConsoleSectionKey =
  | "alerts"
  | "approvals"
  | "rules"
  | "audit"
  | "pilots"
  | "compliance"
  | "agency"
  | "admin"
  | "session";

export type PortalAssignmentScopeType = "STANDARD" | "TEMPORARY" | "EMERGENCY";
export type PortalAssignmentStatus = "ACTIVE" | "EXPIRED" | "REVOKED";

export interface ModuleGrantEntry {
  assignment_id: string;
  sub: string;
  tenant_id: string;
  portal_id: ConsolePortalId;
  module_id: string;
  scope_type: PortalAssignmentScopeType;
  status: PortalAssignmentStatus;
  granted_at_iso?: string;
  expires_at_iso?: string | null;
}

export interface PortalAssignmentEntry {
  id: string;
  sub: string;
  tenant_id: string;
  portal_id: ConsolePortalId;
  authorized_modules: string[];
  scope_type: PortalAssignmentScopeType;
  status: PortalAssignmentStatus;
  granted_by_sub?: string;
  reason?: string;
  granted_at_iso?: string;
  expires_at_iso?: string | null;
  revoked_at_iso?: string | null;
  revoked_by_sub?: string | null;
  incident_ticket_ref?: string | null;
}

export interface AuthorizedNavigationPayload {
  sub?: string;
  role?: ConsoleRole;
  is_platform_admin?: boolean;
  tenant_id?: string | null;
  assigned_portals: ConsolePortalId[];
  authorized_modules: Partial<Record<ConsolePortalId, string[]>>;
  default_portal: ConsolePortalId | null;
  assignment_source?: "EXPLICIT" | "ROLE_BOOTSTRAP" | "NONE";
  module_grants?: ModuleGrantEntry[];
  assignments?: PortalAssignmentEntry[];
}

export const CONSOLE_PORTAL_LABELS: Record<
  ConsolePortalId,
  { en: string; bn: string; badge: string }
> = {
  soc: { en: "SOC Console", bn: "SOC কনসোল", badge: "SOVEREIGN SOC" },
  forensics: { en: "Forensic Studio", bn: "ফরেনসিক স্টুডিও", badge: "FORENSIC STUDIO" },
  rules: { en: "AI Rule Builder", bn: "AI রুল বিল্ডার", badge: "RULE BUILDER" },
  executive: { en: "Executive CISO", bn: "এক্সিকিউটিভ CISO", badge: "CISO GOVERNANCE" },
  command: { en: "Command Portal", bn: "কমান্ড পোর্টাল", badge: "COMMAND PORTAL" },
};

export const CONSOLE_SECTION_PORTAL: Record<
  ConsoleSectionKey,
  { portalId: Exclude<ConsolePortalId, "command">; moduleId: string }
> = {
  alerts: { portalId: "soc", moduleId: "alerts" },
  approvals: { portalId: "soc", moduleId: "soar_approvals" },
  audit: { portalId: "forensics", moduleId: "audit" },
  rules: { portalId: "rules", moduleId: "rules" },
  pilots: { portalId: "executive", moduleId: "pilots" },
  compliance: { portalId: "executive", moduleId: "compliance" },
  agency: { portalId: "executive", moduleId: "agency_workspace" },
  admin: { portalId: "executive", moduleId: "platform_admin" },
  session: { portalId: "executive", moduleId: "session" },
};

const CONSOLE_SECTION_ORDER: ConsoleSectionKey[] = [
  "alerts",
  "approvals",
  "audit",
  "rules",
  "compliance",
  "pilots",
  "agency",
  "admin",
  "session",
];

export function isTrackAAssignmentExpired(
  assignment: Pick<PortalAssignmentEntry, "status" | "expires_at_iso">,
  nowMs = Date.now()
): boolean {
  if (assignment.status !== "ACTIVE") {
    return true;
  }
  if (!assignment.expires_at_iso) {
    return false;
  }
  const expiresMs = Date.parse(assignment.expires_at_iso);
  if (!Number.isFinite(expiresMs)) {
    return true;
  }
  return expiresMs <= nowMs;
}

export function getEarliestTrackAAssignmentExpiryMs(
  navigation: AuthorizedNavigationPayload | null | undefined,
  nowMs = Date.now()
): number | null {
  if (!navigation) return null;
  let earliest: number | null = null;
  const candidates: Array<string | null | undefined> = [];
  if (Array.isArray(navigation.assignments)) {
    for (const item of navigation.assignments) {
      if (item.status === "ACTIVE" && item.expires_at_iso) {
        candidates.push(item.expires_at_iso);
      }
    }
  }
  if (Array.isArray(navigation.module_grants)) {
    for (const grant of navigation.module_grants) {
      if (grant.status === "ACTIVE" && grant.expires_at_iso) {
        candidates.push(grant.expires_at_iso);
      }
    }
  }
  for (const iso of candidates) {
    if (!iso) continue;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms) || ms <= nowMs) continue;
    if (earliest === null || ms < earliest) {
      earliest = ms;
    }
  }
  return earliest;
}

export function isConsoleSectionAuthorized(
  navigation: AuthorizedNavigationPayload | null | undefined,
  section: ConsoleSectionKey,
  nowMs = Date.now()
): boolean {
  if (!navigation || !Array.isArray(navigation.assigned_portals)) {
    return false;
  }
  if (navigation.assignment_source === "NONE") {
    return false;
  }
  const mapping = CONSOLE_SECTION_PORTAL[section];
  if (section === "admin" && navigation.is_platform_admin === false) {
    return false;
  }
  if (!navigation.assigned_portals.includes(mapping.portalId)) {
    return false;
  }
  const allowedModules = navigation.authorized_modules?.[mapping.portalId];
  if (!Array.isArray(allowedModules) || !allowedModules.includes(mapping.moduleId)) {
    return false;
  }
  if (Array.isArray(navigation.assignments) && navigation.assignments.length > 0) {
    const hasLiveAssignment = navigation.assignments.some(
      (assignment) =>
        assignment.portal_id === mapping.portalId &&
        Array.isArray(assignment.authorized_modules) &&
        assignment.authorized_modules.includes(mapping.moduleId) &&
        !isTrackAAssignmentExpired(assignment, nowMs)
    );
    if (!hasLiveAssignment) {
      return false;
    }
  }
  return true;
}

export function resolveDefaultConsoleSection(
  navigation: AuthorizedNavigationPayload | null | undefined,
  nowMs = Date.now()
): ConsoleSectionKey | null {
  if (!navigation || !Array.isArray(navigation.assigned_portals)) {
    return null;
  }
  for (const section of CONSOLE_SECTION_ORDER) {
    if (isConsoleSectionAuthorized(navigation, section, nowMs)) {
      return section;
    }
  }
  return null;
}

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

export type PilotGateStatus = "PASSED" | "NOT_CONFIGURED" | "UNVERIFIED" | "FAILED";

export interface PilotGateCheck {
  check_id: string;
  label_bn: string;
  label_en: string;
  passed: boolean;
  status?: PilotGateStatus;
  actual?: string;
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
    verified_assets?: number;
    total_assets?: number;
    rules_loaded: number;
    deployed_rules?: number;
    total_rules?: number;
    total_alerts: number;
    open_alerts: number;
    open_critical_alerts: number;
    handled_alerts: number;
    triage_completion_rate_pct: number;
    triage_actions_audited: number;
    ai_analyses_recorded: number;
    ai_analyses_reviewed?: number;
    prompt_injections_neutralized: number;
    worm_audit_entries: number;
    worm_chain_valid: boolean;
    worm_status_label?: string;
    verified_sector_profiles?: number;
    ai_provider?: string;
    severity_breakdown: Record<AlertSeverity, number>;
    status_breakdown: Record<AlertStatus, number>;
  };
  gate_g6_readiness: {
    all_passed: boolean;
    passed_gates?: number;
    not_configured_gates?: number;
    unverified_gates?: number;
    failed_gates?: number;
    total_gates?: number;
    overall_readiness_pct?: number;
    hmac_sha256_signature?: string;
    checks: PilotGateCheck[];
  };
}

/**
 * Guarantees top KPI cards and Gate G6 checklist items always derive from the exact same
 * server-verified WORM and AI audit counts with zero contradictions.
 */
export function normalizeUnifiedPilotReport(report: PilotExecutiveReport): PilotExecutiveReport {
  const kpis = report.kpis;
  const wormEntries = Number.isFinite(kpis.worm_audit_entries) ? Math.max(0, kpis.worm_audit_entries) : 0;
  const existingMap = new Map(
    (report.gate_g6_readiness?.checks ?? []).map((c) => [c.check_id, c])
  );
  const upstreamWormCheck = existingMap.get("worm_integrity");
  // Fail-closed: if either KPI or upstream WORM check reports broken, or entries === 0, gate cannot pass
  const wormValid =
    Boolean(kpis.worm_chain_valid) &&
    (upstreamWormCheck ? Boolean(upstreamWormCheck.passed) : true) &&
    wormEntries >= 1;
  const wormStatusLabel = wormValid
    ? `VALID (${wormEntries} entries)`
    : wormEntries === 0
      ? "NO ENTRIES (0 entries)"
      : `BROKEN (${wormEntries} entries)`;

  const verifiedAssets = Math.max(0, Number(kpis.verified_assets ?? 0));
  const totalAssets = Math.max(verifiedAssets, Number(kpis.total_assets ?? verifiedAssets));
  const openCriticalAlerts = Math.max(0, Number(kpis.open_critical_alerts ?? 0));
  const deployedRules = Math.max(0, Number(kpis.deployed_rules ?? kpis.rules_loaded ?? 0));
  const totalRules = Math.max(deployedRules, Number(kpis.total_rules ?? deployedRules));
  const aiTotal = Math.max(0, Number(kpis.ai_analyses_recorded ?? 0));
  const aiReviewed = Math.min(aiTotal, Math.max(0, Number(kpis.ai_analyses_reviewed ?? 0)));
  const aiReviewPassed = aiTotal > 0 && aiReviewed > 0;
  const verifiedProfiles = Math.max(0, Number(kpis.verified_sector_profiles ?? 0));

  const canonicalChecks: PilotGateCheck[] = [
    {
      check_id: "verified_asset_registry",
      label_bn:
        existingMap.get("verified_asset_registry")?.label_bn ??
        "যাচাইকৃত জাতীয় ডিজিটাল অ্যাসেট রেজিস্ট্রি (>= ১টি যাচাইকৃত অ্যাসেট)",
      label_en:
        existingMap.get("verified_asset_registry")?.label_en ??
        "Verified National Digital Asset Registry (>=1 verified asset)",
      passed: verifiedAssets >= 1,
      status: verifiedAssets >= 1 ? "PASSED" : totalAssets === 0 ? "NOT_CONFIGURED" : "UNVERIFIED",
      actual: `${verifiedAssets} verified / ${totalAssets} total`,
    },
    {
      check_id: "zero_unaddressed_critical",
      label_bn:
        existingMap.get("zero_unaddressed_critical")?.label_bn ??
        "কোনো অ-ট্রায়াজকৃত সংকটজনক অ্যালার্ট নেই",
      label_en:
        existingMap.get("zero_unaddressed_critical")?.label_en ??
        "Zero Untriaged CRITICAL Security Alerts",
      passed: openCriticalAlerts === 0,
      status: openCriticalAlerts === 0 ? "PASSED" : "FAILED",
      actual: `${openCriticalAlerts} untriaged CRITICAL`,
    },
    {
      check_id: "signed_detection_rules_active",
      label_bn:
        existingMap.get("signed_detection_rules_active")?.label_bn ??
        "স্বাক্ষরিত ও পরীক্ষিত ডিটেকশন রুলস সক্রিয় (>= ১টি রুল)",
      label_en:
        existingMap.get("signed_detection_rules_active")?.label_en ??
        "Signed & Tested Detection Rules Active",
      passed: deployedRules >= 1,
      status: deployedRules >= 1 ? "PASSED" : totalRules === 0 ? "NOT_CONFIGURED" : "UNVERIFIED",
      actual: `${deployedRules} deployed / ${totalRules} total`,
    },
    {
      check_id: "worm_integrity",
      label_bn:
        existingMap.get("worm_integrity")?.label_bn ??
        "ক্রিপ্টোগ্রাফিক WORM SHA-256 অডিট চেইন যাচাইকৃত",
      label_en:
        existingMap.get("worm_integrity")?.label_en ??
        "Cryptographic WORM Audit Chain Verified",
      passed: wormValid,
      status: wormValid ? "PASSED" : wormEntries === 0 ? "UNVERIFIED" : "FAILED",
      actual: wormStatusLabel,
    },
    {
      check_id: "human_ai_review_logged",
      label_bn:
        existingMap.get("human_ai_review_logged")?.label_bn ??
        "AI আউটপুটে মানব পর্যালোচনা লগকৃত",
      label_en:
        existingMap.get("human_ai_review_logged")?.label_en ??
        "Human Review Logged on AI Outputs",
      passed: aiReviewPassed,
      status: aiReviewPassed ? "PASSED" : aiTotal === 0 ? "NOT_CONFIGURED" : "UNVERIFIED",
      actual: `${aiReviewed}/${aiTotal} reviewed`,
    },
    {
      check_id: "verified_sector_compliance",
      label_bn:
        existingMap.get("verified_sector_compliance")?.label_bn ??
        "যাচাইকৃত সেক্টর কমপ্লায়েন্স প্রোফাইল সংরক্ষিত",
      label_en:
        existingMap.get("verified_sector_compliance")?.label_en ??
        "Verified Sector Compliance Profile Recorded",
      passed: verifiedProfiles >= 1,
      status: verifiedProfiles >= 1 ? "PASSED" : "NOT_CONFIGURED",
      actual: `${verifiedProfiles} verified profile(s)`,
    },
  ];

  const passedGates = canonicalChecks.filter((c) => c.passed).length;
  const notConfiguredGates = canonicalChecks.filter((c) => c.status === "NOT_CONFIGURED").length;
  const unverifiedGates = canonicalChecks.filter((c) => c.status === "UNVERIFIED").length;
  const failedGates = canonicalChecks.filter((c) => c.status === "FAILED").length;
  const totalGates = canonicalChecks.length;
  const overallReadinessPct = totalGates > 0 ? Math.round((passedGates / totalGates) * 100) : 0;

  return {
    ...report,
    kpis: {
      ...kpis,
      verified_assets: verifiedAssets,
      total_assets: totalAssets,
      deployed_rules: deployedRules,
      total_rules: totalRules,
      open_critical_alerts: openCriticalAlerts,
      ai_analyses_recorded: aiTotal,
      ai_analyses_reviewed: aiReviewed,
      worm_audit_entries: wormEntries,
      worm_chain_valid: wormValid,
      worm_status_label: wormStatusLabel,
      verified_sector_profiles: verifiedProfiles,
    },
    gate_g6_readiness: {
      ...report.gate_g6_readiness,
      all_passed: totalGates > 0 && passedGates === totalGates,
      passed_gates: passedGates,
      not_configured_gates: notConfiguredGates,
      unverified_gates: unverifiedGates,
      failed_gates: failedGates,
      total_gates: totalGates,
      overall_readiness_pct: overallReadinessPct,
      checks: canonicalChecks,
    },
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
  governanceRole?: string | null;
  orgType?: string;
  clearanceTier?: string;
  sovereignEnclave?: string;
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

const GOVERNANCE_ROLE_TO_CONSOLE_ROLE: Record<string, ConsoleRole> = {
  gov_ncgb_chair: "auditor_readonly",
  gov_nca_commander: "platform_superadmin",
  gov_platform_owner: "platform_superadmin",
  gov_system_owner: "platform_superadmin",
  gov_giso: "platform_superadmin",
  gov_data_governance: "auditor_readonly",
  gov_procurement_officer: "auditor_readonly",
  gov_infra_ops: "tenant_admin",
  gov_audit_authority: "auditor_readonly",
  gov_bcdr_authority: "auditor_readonly",
  agency_head: "auditor_readonly",
  agency_ciso: "tenant_admin",
  agency_security_officer: "tenant_admin",
  agency_admin: "tenant_admin",
  agency_soc_manager: "soc_lead",
  agency_soc_analyst_l1: "soc_analyst",
  agency_soc_analyst_l2: "soc_analyst",
  agency_incident_commander: "soc_lead",
  agency_forensic_investigator: "soc_lead",
  agency_evidence_custodian: "auditor_readonly",
  nsoc_director: "soc_lead",
  nsoc_manager: "soc_lead",
  nsoc_analyst_l1: "soc_analyst",
  nsoc_analyst_l2: "soc_analyst",
  nsoc_analyst_l3: "soc_lead",
  nsoc_threat_intel: "soc_analyst",
  nsoc_incident_coordinator: "soc_analyst",
  nsoc_incident_commander: "soc_lead",
  nsoc_detection_lead: "soc_lead",
  nsoc_platform_operator: "soc_analyst",
  vendor_exec_sponsor: "auditor_readonly",
  vendor_sdm: "auditor_readonly",
  vendor_devsecops: "soc_analyst",
  vendor_app_engineer: "soc_analyst",
  vendor_db_infra_engineer: "soc_analyst",
  vendor_security_engineer: "auditor_readonly",
  vendor_soc_surge_engineer: "soc_analyst",
  vendor_release_manager: "auditor_readonly",
  ind_vapt_assessor: "auditor_readonly",
  ind_security_auditor: "auditor_readonly",
  ind_dr_witness: "auditor_readonly",
};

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
  let matchedRole = candidateRoles.find((r): r is ConsoleRole =>
    KNOWN_ROLES.has(r as ConsoleRole)
  );
  const explicitGovRole =
    typeof payload.governance_role === "string" && payload.governance_role.trim()
      ? payload.governance_role.trim()
      : candidateRoles.find((r) => Object.prototype.hasOwnProperty.call(GOVERNANCE_ROLE_TO_CONSOLE_ROLE, r)) ??
        null;

  if (!matchedRole && explicitGovRole) {
    matchedRole = GOVERNANCE_ROLE_TO_CONSOLE_ROLE[explicitGovRole];
  }

  if (!matchedRole) {
    return {
      ok: false,
      error: "Token does not contain a recognized GovShield RBAC role claim.",
    };
  }

  const orgType =
    typeof payload.org_type === "string" && payload.org_type.trim()
      ? payload.org_type.trim().toLowerCase()
      : "government";

  if (orgType === "vendor" && matchedRole === "platform_superadmin") {
    return {
      ok: false,
      error: "ABAC sovereign boundary: vendor principal cannot hold standing platform_superadmin role.",
    };
  }

  const clearanceTier =
    typeof payload.clearance_tier === "string" && payload.clearance_tier.trim()
      ? payload.clearance_tier.trim().toUpperCase()
      : "RESTRICTED";
  const sovereignEnclave =
    typeof payload.sovereign_enclave === "string" && payload.sovereign_enclave.trim()
      ? payload.sovereign_enclave.trim()
      : "bd-sovereign-primary";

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
      governanceRole: explicitGovRole,
      orgType,
      clearanceTier,
      sovereignEnclave,
    },
  };
}
