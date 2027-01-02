import assert from "node:assert/strict";
import test from "node:test";
import {
  AnalyzeAlertRequestSchema,
  ComplianceRegionSchema,
  CreateApprovalRequestSchema,
  CreateShiftHandoverRequestSchema,
  DecideApprovalRequestSchema,
  ExecuteApprovalRequestSchema,
  PilotTrackSchema,
  ROLE_CAPABILITIES,
  TriageRequestSchema,
  UuidSchema,
  ValidateRuleFixturesRequestSchema,
  VerifyCustodyHashRequestSchema,
  VerifyLicenseRequestSchema,
  VerifyMerkleProofRequestSchema,
  normalizeUnifiedPilotReport,
  parseJwtDisplayClaims,
  type PilotExecutiveReport,
} from "../src/lib/contracts.ts";
import { CONSOLE_DICTIONARY } from "../src/lib/i18n.ts";
import {
  extractBearerHeader,
  resolveSafeUpstreamBaseUrl,
  verifyConsoleMutationOrigin,
} from "../src/lib/upstreamPolicy.ts";

function makeUnsignedTestJwt(header: Record<string, unknown>, payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
  return `${encode(header)}.${encode(payload)}.dummy-signature-segment`;
}

test("parseJwtDisplayClaims accepts valid RS256 OIDC payload with MFA and tenant scope", () => {
  const now = 1_800_000_000;
  const token = makeUnsignedTestJwt(
    { alg: "RS256", typ: "JWT" },
    {
      sub: "lead-dhaka-01",
      iss: "http://keycloak:8080/realms/govshield",
      realm_access: { roles: ["soc_lead"] },
      tenant_id: "11111111-1111-4111-8111-111111111111",
      amr: ["pwd", "mfa"],
      exp: now + 900,
    }
  );

  const result = parseJwtDisplayClaims(token, now);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.claims.sub, "lead-dhaka-01");
    assert.equal(result.claims.role, "soc_lead");
    assert.equal(result.claims.tenantId, "11111111-1111-4111-8111-111111111111");
    assert.equal(result.claims.mfaVerified, true);
  }
});

test("parseJwtDisplayClaims rejects alg=none and expired tokens", () => {
  const now = 1_800_000_000;
  const algNoneToken = makeUnsignedTestJwt(
    { alg: "none", typ: "JWT" },
    { sub: "attacker", role: "platform_superadmin", exp: now + 900 }
  );
  const algNoneResult = parseJwtDisplayClaims(algNoneToken, now);
  assert.equal(algNoneResult.ok, false);

  const expiredToken = makeUnsignedTestJwt(
    { alg: "RS256", typ: "JWT" },
    { sub: "analyst-1", role: "soc_analyst", exp: now - 10 }
  );
  const expiredResult = parseJwtDisplayClaims(expiredToken, now);
  assert.equal(expiredResult.ok, false);
});

test("TriageRequestSchema and UuidSchema enforce strict API v1 contracts", () => {
  const valid = TriageRequestSchema.safeParse({
    tenant_id: "11111111-1111-4111-8111-111111111111",
    status: "in_progress",
    note: "Isolated compromised web worker pending forensic snapshot.",
  });
  assert.equal(valid.success, true);

  const invalidStatus = TriageRequestSchema.safeParse({
    tenant_id: "11111111-1111-4111-8111-111111111111",
    status: "deleted",
    note: "",
  });
  assert.equal(invalidStatus.success, false);

  const tooLongNote = TriageRequestSchema.safeParse({
    tenant_id: "11111111-1111-4111-8111-111111111111",
    status: "resolved",
    note: "x".repeat(501),
  });
  assert.equal(tooLongNote.success, false);

  assert.equal(UuidSchema.safeParse("not-a-uuid").success, false);
});

test("resolveSafeUpstreamBaseUrl enforces SSRF host allowlist and protocol bounds", () => {
  assert.equal(
    resolveSafeUpstreamBaseUrl("http://govshield-api:8000/api/v1/health"),
    "http://govshield-api:8000"
  );

  assert.throws(() => resolveSafeUpstreamBaseUrl("http://169.254.169.254/latest/meta-data"));
  assert.throws(() => resolveSafeUpstreamBaseUrl("file:///etc/passwd"));
  assert.throws(() => resolveSafeUpstreamBaseUrl("http://user:pass@localhost:8000"));
});

test("verifyConsoleMutationOrigin and extractBearerHeader enforce anti-CSRF and Bearer hygiene", () => {
  const missingHeaderReq = new Request("http://localhost:3001/api/console/alerts/1/triage", {
    method: "PATCH",
  });
  assert.ok(verifyConsoleMutationOrigin(missingHeaderReq));

  const crossOriginReq = new Request("http://localhost:3001/api/console/alerts/1/triage", {
    method: "PATCH",
    headers: {
      "X-GovShield-Console": "1",
      Origin: "https://evil.example",
      Host: "localhost:3001",
    },
  });
  assert.ok(verifyConsoleMutationOrigin(crossOriginReq));

  const validOriginReq = new Request("http://localhost:3001/api/console/alerts/1/triage", {
    method: "PATCH",
    headers: {
      "X-GovShield-Console": "1",
      Origin: "http://localhost:3001",
      Host: "localhost:3001",
      Authorization: "Bearer header1234567890.payload1234567890.sig",
    },
  });
  assert.equal(verifyConsoleMutationOrigin(validOriginReq), null);
  assert.equal(
    extractBearerHeader(validOriginReq),
    "Bearer header1234567890.payload1234567890.sig"
  );
});

test("RBAC matrix, Phase 5 AI contracts, and bilingual BN/EN console dictionaries stay aligned", () => {
  assert.equal(ROLE_CAPABILITIES.soc_analyst.canTriageAlerts, true);
  assert.equal(ROLE_CAPABILITIES.soc_analyst.canAnalyzeAi, true);
  assert.equal(ROLE_CAPABILITIES.soc_analyst.canReadAudit, false);
  assert.equal(ROLE_CAPABILITIES.auditor_readonly.canTriageAlerts, false);
  assert.equal(ROLE_CAPABILITIES.auditor_readonly.canAnalyzeAi, false);
  assert.equal(ROLE_CAPABILITIES.auditor_readonly.canReadAudit, true);
  assert.equal(ROLE_CAPABILITIES.soc_lead.canAnalyzeAi, true);
  assert.equal(ROLE_CAPABILITIES.soc_lead.mfaRequired, true);

  assert.equal(
    AnalyzeAlertRequestSchema.safeParse({
      tenant_id: "11111111-1111-4111-8111-111111111111",
    }).success,
    true
  );
  assert.equal(AnalyzeAlertRequestSchema.safeParse({ tenant_id: "bad-id" }).success, false);
  assert.equal(PilotTrackSchema.safeParse("bank_revenue_track").success, true);
  assert.equal(PilotTrackSchema.safeParse("government_reference_track").success, true);
  assert.equal(PilotTrackSchema.safeParse("unknown_track").success, false);
  assert.equal(ComplianceRegionSchema.safeParse("bd_primary").success, true);
  assert.equal(ComplianceRegionSchema.safeParse("south_asia").success, true);
  assert.equal(ComplianceRegionSchema.safeParse("gcc").success, true);
  assert.equal(ComplianceRegionSchema.safeParse("eu_west").success, false);
  assert.equal(
    VerifyLicenseRequestSchema.safeParse({
      tenant_id: "11111111-1111-4111-8111-111111111111",
      license_token: "GS1.eyJ0ZXN0IjoxfQ.abcdef1234567890",
      region: "gcc",
    }).success,
    true
  );
  assert.equal(
    VerifyLicenseRequestSchema.safeParse({
      tenant_id: "bad",
      license_token: "short",
    }).success,
    false
  );

  for (const locale of ["bn", "en"] as const) {
    const dict = CONSOLE_DICTIONARY[locale];
    assert.ok(dict.alerts.heading.length > 0);
    assert.ok(dict.alerts.ai.heading.length > 0);
    assert.ok(dict.alerts.ai.injectionWarningTitle.length > 0);
    assert.ok(dict.pilots.heading.length > 0);
    assert.ok(dict.pilots.gateHeading.length > 0);
    assert.ok(dict.compliance.heading.length > 0);
    assert.ok(dict.compliance.controlsHeading.length > 0);
    assert.ok(dict.audit.chainValidTitle.length > 0);
    assert.ok(dict.rules.heading.length > 0);
    assert.equal(Object.keys(dict.statuses).length, 5);
    assert.equal(Object.keys(dict.severities).length, 5);
    assert.equal(Object.keys(dict.roles).length, 6);
  }
});

test("OIDC PKCE S256 generation and AES-256-GCM encrypted HttpOnly session cookie round-trip & tamper rejection", async () => {
  const {
    SESSION_COOKIE_NAME,
    extractSessionFromRequest,
    generatePkcePair,
    sealJsonCookie,
    unsealJsonCookie,
  } = await import("../src/lib/oidcSession.ts");
  const crypto = await import("node:crypto");

  const pkce = generatePkcePair();
  assert.ok(pkce.codeVerifier.length >= 40);
  const recomputedChallenge = crypto
    .createHash("sha256")
    .update(pkce.codeVerifier, "ascii")
    .digest("base64url");
  assert.equal(pkce.codeChallenge, recomputedChallenge);

  const testSecret = "govshield-console-session-test-secret-32-bytes!";
  const payload = {
    accessToken: "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJsZWFkLTEifQ.sig1234567890",
    expiresAtEpochSec: Math.floor(Date.now() / 1000) + 900,
    sub: "lead-1",
    role: "soc_lead",
    tenantId: "11111111-1111-4111-8111-111111111111",
    mfaVerified: true,
  };

  const sealed = sealJsonCookie(payload, testSecret);
  assert.ok(sealed.startsWith("v1."));
  const unsealed = unsealJsonCookie<typeof payload>(sealed, testSecret);
  assert.deepEqual(unsealed, payload);

  // Tampered ciphertext or wrong secret must fail authentication tag verification
  const tampered = `${sealed.slice(0, -4)}AAAA`;
  assert.equal(unsealJsonCookie(tampered, testSecret), null);
  assert.equal(unsealJsonCookie(sealed, "wrong-secret-key-minimum-32-bytes-long!"), null);

  // Request extraction succeeds for valid cookie and rejects expired cookie
  const req = new Request("https://console.govshield.local/api/auth/session", {
    headers: { Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(sealed)}` },
  });
  const extracted = extractSessionFromRequest(req, testSecret);
  assert.equal(extracted?.sub, "lead-1");

  const expiredCookie = sealJsonCookie(
    { ...payload, expiresAtEpochSec: Math.floor(Date.now() / 1000) - 10 },
    testSecret
  );
  const expiredReq = new Request("https://console.govshield.local/api/auth/session", {
    headers: { Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(expiredCookie)}` },
  });
  assert.equal(extractSessionFromRequest(expiredReq, testSecret), null);
});

test("MED-01: resolveOidcRuntimeConfig fails closed in production when GOVSHIELD_OIDC_REDIRECT_URI is omitted", async () => {
  const { resolveOidcRuntimeConfig } = await import("../src/lib/oidcSession.ts");
  const prevNodeEnv = process.env.NODE_ENV;
  const prevRedirect = process.env.GOVSHIELD_OIDC_REDIRECT_URI;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.GOVSHIELD_OIDC_REDIRECT_URI;
    assert.throws(
      () =>
        resolveOidcRuntimeConfig(
          new Request("https://console.govshield.local/api/auth/login", {
            headers: { "x-forwarded-host": "evil.attacker.invalid" },
          })
        ),
      /GOVSHIELD_OIDC_REDIRECT_URI must be explicitly configured/
    );

    process.env.GOVSHIELD_OIDC_REDIRECT_URI = "https://console.govshield.local/api/auth/callback";
    const resolved = resolveOidcRuntimeConfig();
    assert.equal(resolved.redirectUri, "https://console.govshield.local/api/auth/callback");
    assert.equal(resolved.secureCookie, true);
  } finally {
    if (prevNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
    if (prevRedirect === undefined) {
      delete process.env.GOVSHIELD_OIDC_REDIRECT_URI;
    } else {
      process.env.GOVSHIELD_OIDC_REDIRECT_URI = prevRedirect;
    }
  }
});

test("MED-06 & MED-08: Console enforces per-request nonce CSP (including layout.tsx theme-init) and accurate HttpOnly BFF cookie copy", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const middlewarePath = path.resolve(import.meta.dirname, "../src/middleware.ts");
  const middlewareSrc = fs.readFileSync(middlewarePath, "utf8");
  assert.ok(middlewareSrc.includes("script-src 'self' 'nonce-${nonce}' 'strict-dynamic'"));
  assert.ok(middlewareSrc.includes("object-src 'none'"));
  assert.equal(middlewareSrc.includes("script-src 'self' 'unsafe-inline'"), false);

  const layoutPath = path.resolve(import.meta.dirname, "../src/app/layout.tsx");
  const layoutSrc = fs.readFileSync(layoutPath, "utf8");
  assert.ok(layoutSrc.includes('export const dynamic = "force-dynamic"'));
  assert.ok(layoutSrc.includes('get("x-nonce")'));
  assert.ok(layoutSrc.includes('nonce={nonce}'));
  assert.ok(layoutSrc.includes('src="/theme-init.js"'));

  const componentsDir = path.resolve(import.meta.dirname, "../src/components");
  for (const file of fs.readdirSync(componentsDir)) {
    if (!file.endsWith(".tsx")) continue;
    const src = fs.readFileSync(path.join(componentsDir, file), "utf8");
    const badTh = src.match(/<th(\s|>)(?![^>]*scope=)/g);
    assert.equal(badTh, null, `${file} contains <th> missing scope="col"`);
  }

  assert.ok(CONSOLE_DICTIONARY.en.auth.memoryOnlyNotice.includes("HttpOnly"));
  assert.ok(CONSOLE_DICTIONARY.bn.auth.memoryOnlyNotice.includes("HttpOnly"));
});

test("ADR-009 Phase 2C: VerifyMerkleProofRequestSchema, BN/EN merkle dictionary, and BFF verify route enforce strict contracts", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const validRoot = "a".repeat(64);
  const validStepHash = "b".repeat(64);

  const valid = VerifyMerkleProofRequestSchema.safeParse({
    tenant_id: "11111111-1111-4111-8111-111111111111",
    merkle_root: validRoot,
    leaf_record: { alert_id: "al-001", rule_id: "gs-ransomware-backup-tamper-002" },
    proof: [{ position: "left", hash: validStepHash }],
  });
  assert.equal(valid.success, true);

  // Reject uppercase or short digests
  assert.equal(
    VerifyMerkleProofRequestSchema.safeParse({
      merkle_root: "A".repeat(64),
      leaf_record: { alert_id: "al-001" },
      proof: [],
    }).success,
    false
  );
  assert.equal(
    VerifyMerkleProofRequestSchema.safeParse({
      merkle_root: "a".repeat(63),
      leaf_record: { alert_id: "al-001" },
      proof: [],
    }).success,
    false
  );

  // Reject invalid proof position, >64 proof steps, and unknown extra properties (.strict())
  assert.equal(
    VerifyMerkleProofRequestSchema.safeParse({
      merkle_root: validRoot,
      leaf_record: { alert_id: "al-001" },
      proof: [{ position: "center", hash: validStepHash }],
    }).success,
    false
  );
  assert.equal(
    VerifyMerkleProofRequestSchema.safeParse({
      merkle_root: validRoot,
      leaf_record: { alert_id: "al-001" },
      proof: Array.from({ length: 65 }, () => ({ position: "left", hash: validStepHash })),
    }).success,
    false
  );
  assert.equal(
    VerifyMerkleProofRequestSchema.safeParse({
      merkle_root: validRoot,
      leaf_record: { alert_id: "al-001" },
      proof: [],
      unexpected_field: true,
    }).success,
    false
  );

  // Bilingual BN/EN merkle dictionary keys must match and be non-empty
  const enKeys = Object.keys(CONSOLE_DICTIONARY.en.audit.merkle).sort();
  const bnKeys = Object.keys(CONSOLE_DICTIONARY.bn.audit.merkle).sort();
  assert.deepEqual(enKeys, bnKeys);
  assert.ok(enKeys.length >= 15);
  for (const key of enKeys) {
    const typedKey = key as keyof typeof CONSOLE_DICTIONARY.en.audit.merkle;
    assert.ok(CONSOLE_DICTIONARY.en.audit.merkle[typedKey].trim().length > 0);
    assert.ok(CONSOLE_DICTIONARY.bn.audit.merkle[typedKey].trim().length > 0);
  }

  // BFF route must enforce anti-CSRF, Bearer/session auth, Zod validation, and Control Plane path
  const routePath = path.resolve(
    import.meta.dirname,
    "../src/app/api/console/audit/merkle/verify/route.ts"
  );
  const routeSrc = fs.readFileSync(routePath, "utf8");
  assert.ok(routeSrc.includes("verifyConsoleMutationOrigin(request)"));
  assert.ok(routeSrc.includes("requireConsoleBearer(request)"));
  assert.ok(routeSrc.includes("VerifyMerkleProofRequestSchema.safeParse"));
  assert.ok(routeSrc.includes('fetchControlPlane("/api/v1/audit/merkle/verify"'));
  assert.ok(routeSrc.includes("jsonNoStore("));
});

test("Phase 2: Console supports bilingual Light/Dark theme switching and 4-portal navigation without inline CSP violations", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");

  assert.ok(CONSOLE_DICTIONARY.bn.nav.themeToLight.length > 0);
  assert.ok(CONSOLE_DICTIONARY.bn.nav.themeToDark.length > 0);
  assert.ok(CONSOLE_DICTIONARY.en.nav.themeToLight.length > 0);
  assert.ok(CONSOLE_DICTIONARY.en.nav.themeToDark.length > 0);

  const globalsCss = fs.readFileSync(
    path.resolve(import.meta.dirname, "../src/app/globals.css"),
    "utf8"
  );
  assert.ok(globalsCss.includes('[data-theme="light"] .gs-console-shell'));

  const shellSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../src/components/ConsoleShell.tsx"),
    "utf8"
  );
  assert.ok(shellSrc.includes("govshield_console_theme"));
  assert.ok(shellSrc.includes('aria-label="Connected Console Portals"'));
  assert.ok(shellSrc.includes('aria-live="polite"'));
});

test("Gate G6 Unified Report: normalizeUnifiedPilotReport eliminates WORM and AI review contradictions", () => {
  const contradictoryRaw: PilotExecutiveReport = {
    schema_version: "0.2.0",
    generated_at: "2026-12-22T10:00:00Z",
    tenant_id: "11111111-1111-4111-8111-111111111111",
    track: {
      track_id: "bank_revenue_track",
      title_bn: "ব্যাংক ট্র্যাক",
      title_en: "Bank Track",
      recommended_profile: "connected",
      alignment_frameworks: ["Bangladesh Bank ICT v4.0"],
    },
    deployment_profile: "connected",
    readiness_tracking_only: true,
    certification_disclaimer_bn: "প্রস্তুতি ট্র্যাকিং",
    certification_disclaimer_en: "Readiness tracking only",
    kpis: {
      verified_assets: 2,
      total_assets: 2,
      rules_loaded: 2,
      deployed_rules: 2,
      total_rules: 2,
      total_alerts: 2,
      open_alerts: 0,
      open_critical_alerts: 0,
      handled_alerts: 2,
      triage_completion_rate_pct: 100,
      triage_actions_audited: 2,
      ai_analyses_recorded: 8,
      ai_analyses_reviewed: 0,
      prompt_injections_neutralized: 1,
      worm_audit_entries: 39,
      worm_chain_valid: false,
      verified_sector_profiles: 1,
      ai_provider: "deterministic",
      severity_breakdown: { critical: 1, high: 1, medium: 0, low: 0, info: 0 },
      status_breakdown: { open: 0, triaged: 0, in_progress: 0, resolved: 2, false_positive: 0 },
    },
    gate_g6_readiness: {
      all_passed: true,
      checks: [
        { check_id: "worm_integrity", label_bn: "WORM", label_en: "WORM", passed: true, actual: "VALID (39 entries)" },
        { check_id: "human_ai_review_logged", label_bn: "AI", label_en: "AI", passed: true, actual: "0/0 reviewed" },
      ],
    },
  };

  const normalized = normalizeUnifiedPilotReport(contradictoryRaw);
  const wormCheck = normalized.gate_g6_readiness.checks.find((c) => c.check_id === "worm_integrity");
  const aiCheck = normalized.gate_g6_readiness.checks.find((c) => c.check_id === "human_ai_review_logged");

  assert.equal(normalized.kpis.worm_chain_valid, false);
  assert.equal(wormCheck?.passed, false);
  assert.equal(wormCheck?.status, "FAILED");
  assert.equal(normalized.kpis.worm_status_label, "BROKEN (39 entries)");
  assert.equal(wormCheck?.actual, "BROKEN (39 entries)");

  assert.equal(aiCheck?.passed, false);
  assert.equal(aiCheck?.status, "UNVERIFIED");
  assert.equal(aiCheck?.actual, "0/8 reviewed");
  assert.equal(normalized.gate_g6_readiness.all_passed, false);
  assert.equal(normalized.gate_g6_readiness.passed_gates, 4);
  assert.equal(normalized.gate_g6_readiness.unverified_gates, 1);
  assert.equal(normalized.gate_g6_readiness.failed_gates, 1);
  assert.equal(normalized.gate_g6_readiness.total_gates, 6);

  // Empty 0/0 tenant must report NOT_CONFIGURED / UNVERIFIED instead of FAILED
  const emptyNormalized = normalizeUnifiedPilotReport({
    ...contradictoryRaw,
    kpis: {
      ...contradictoryRaw.kpis,
      verified_assets: 0,
      total_assets: 0,
      rules_loaded: 0,
      deployed_rules: 0,
      total_rules: 0,
      total_alerts: 0,
      open_alerts: 0,
      open_critical_alerts: 0,
      handled_alerts: 0,
      ai_analyses_recorded: 0,
      ai_analyses_reviewed: 0,
      worm_audit_entries: 0,
      worm_chain_valid: false,
      verified_sector_profiles: 0,
    },
    gate_g6_readiness: {
      all_passed: false,
      checks: [],
    },
  });
  assert.equal(emptyNormalized.gate_g6_readiness.passed_gates, 1);
  assert.equal(emptyNormalized.gate_g6_readiness.not_configured_gates, 4);
  assert.equal(emptyNormalized.gate_g6_readiness.unverified_gates, 1);
  assert.equal(emptyNormalized.gate_g6_readiness.failed_gates, 0);
  assert.equal(emptyNormalized.gate_g6_readiness.overall_readiness_pct, 17);

  const cleanNormalized = normalizeUnifiedPilotReport({
    ...contradictoryRaw,
    kpis: {
      ...contradictoryRaw.kpis,
      ai_analyses_recorded: 4,
      ai_analyses_reviewed: 4,
      worm_chain_valid: true,
      worm_audit_entries: 9,
    },
    gate_g6_readiness: {
      all_passed: true,
      checks: [
        { check_id: "worm_integrity", label_bn: "WORM", label_en: "WORM", passed: true },
      ],
    },
  });
  assert.equal(cleanNormalized.gate_g6_readiness.all_passed, true);
  assert.equal(cleanNormalized.gate_g6_readiness.passed_gates, 6);
  assert.equal(cleanNormalized.gate_g6_readiness.total_gates, 6);
  assert.equal(cleanNormalized.gate_g6_readiness.overall_readiness_pct, 100);
  assert.equal(cleanNormalized.kpis.worm_status_label, "VALID (9 entries)");
  assert.equal(
    cleanNormalized.gate_g6_readiness.checks.find((c) => c.check_id === "human_ai_review_logged")?.actual,
    "4/4 reviewed"
  );
});

test("Four-Eyes Approvals Zod contracts enforce strict categories, justification length, and anti-extra-field rules", () => {
  assert.equal(
    CreateApprovalRequestSchema.safeParse({
      tenant_id: "11111111-1111-4111-8111-111111111111",
      category: "incident_response",
      action_name: "quarantine_subnet",
      target_resource: "subnet:10.42.0.0/24",
      justification: "INC-2026-091 confirmed lateral movement from compromised jump host.",
      ttl_minutes: 60,
    }).success,
    true
  );

  // Reject short justification, invalid category, or extra unknown properties
  assert.equal(
    CreateApprovalRequestSchema.safeParse({
      category: "incident_response",
      action_name: "quarantine",
      target_resource: "host-1",
      justification: "short",
    }).success,
    false
  );
  assert.equal(
    CreateApprovalRequestSchema.safeParse({
      category: "auto_execute",
      action_name: "quarantine",
      target_resource: "host-1",
      justification: "Valid length justification message here.",
    }).success,
    false
  );
  assert.equal(
    DecideApprovalRequestSchema.safeParse({
      decision: "approved",
      note: "Verified ticket and forensic digest.",
    }).success,
    true
  );
  assert.equal(
    DecideApprovalRequestSchema.safeParse({
      decision: "force_approve",
      note: "Invalid decision",
    }).success,
    false
  );
  assert.equal(
    ExecuteApprovalRequestSchema.safeParse({
      expected_category: "privileged_operation",
    }).success,
    true
  );
  assert.equal(
    ExecuteApprovalRequestSchema.safeParse({
      expected_category: "privileged_operation",
      unexpected: true,
    }).success,
    false
  );
});

test("Phase 1 Core Hardening: Shift Handover, Rule Validation, and Custody Digest contracts & BFF routes", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");

  // Shift handover Zod contract
  assert.equal(
    CreateShiftHandoverRequestSchema.safeParse({
      tenant_id: "11111111-1111-4111-8111-111111111111",
      shift_code: "ALPHA-NIGHT",
      incoming_analyst: "analyst.rahman",
      open_critical_count: 1,
      open_high_count: 4,
      handover_notes: "Ongoing containment ticket #INC-101 handed over cleanly.",
    }).success,
    true
  );
  assert.equal(
    CreateShiftHandoverRequestSchema.safeParse({
      shift_code: "bad code!",
      incoming_analyst: "a",
      handover_notes: "ok",
    }).success,
    false
  );

  // Rule fixture validation Zod contract
  assert.equal(
    ValidateRuleFixturesRequestSchema.safeParse({
      positive_event: { event_type: "process_exec", payload: { cmdline: "nc -e /bin/sh" } },
      negative_event: { event_type: "process_exec", payload: { cmdline: "ls -la" } },
    }).success,
    true
  );
  assert.equal(
    ValidateRuleFixturesRequestSchema.safeParse({
      positive_event: { event_type: "process_exec" },
      extra_field: "blocked",
    }).success,
    false
  );

  // Custody SHA-256 verification Zod contract
  assert.equal(
    VerifyCustodyHashRequestSchema.safeParse({
      evidence_id: "ev-bd-001",
      payload_utf8: "forensic-evidence-payload",
      expected_sha256: "a".repeat(64),
      prev_custody_hash: "b".repeat(64),
    }).success,
    true
  );
  assert.equal(
    VerifyCustodyHashRequestSchema.safeParse({
      evidence_id: "ev-bd-001",
      payload_utf8: "x",
      expected_sha256: "NOT_HEX_64",
    }).success,
    false
  );

  // Bilingual BN/EN keys parity for Phase 1 Console additions
  for (const group of [
    ["alerts.shifts", CONSOLE_DICTIONARY.en.alerts.shifts, CONSOLE_DICTIONARY.bn.alerts.shifts],
    ["rules.validator", CONSOLE_DICTIONARY.en.rules.validator, CONSOLE_DICTIONARY.bn.rules.validator],
    ["audit.custody", CONSOLE_DICTIONARY.en.audit.custody, CONSOLE_DICTIONARY.bn.audit.custody],
  ] as const) {
    const [, enObj, bnObj] = group;
    assert.deepEqual(Object.keys(enObj).sort(), Object.keys(bnObj).sort());
  }

  // BFF proxy routes enforce CSRF origin verification, Bearer session auth, and Track A upstream paths
  const bffChecks = [
    [
      "../src/app/api/console/siem/shifts/route.ts",
      ["verifyConsoleMutationOrigin(request)", "requireConsoleBearer(request)", "/api/v1/siem/shifts/handover"],
    ],
    [
      "../src/app/api/console/rules/[ruleId]/validate/route.ts",
      ["verifyConsoleMutationOrigin(request)", "requireConsoleBearer(request)", "/api/v1/rules/"],
    ],
    [
      "../src/app/api/console/forensics/verify-hash/route.ts",
      ["verifyConsoleMutationOrigin(request)", "requireConsoleBearer(request)", "/api/v1/forensics/custody/verify-hash"],
    ],
  ] as const;

  for (const [relPath, markers] of bffChecks) {
    const full = path.resolve(import.meta.dirname, relPath);
    const src = fs.readFileSync(full, "utf8");
    for (const marker of markers) {
      assert.ok(src.includes(marker), `${relPath} missing expected security marker: ${marker}`);
    }
  }
});




