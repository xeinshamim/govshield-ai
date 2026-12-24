import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  CONSOLE_PORTAL_LABELS,
  CONSOLE_SECTION_PORTAL,
  getEarliestTrackAAssignmentExpiryMs,
  isConsoleSectionAuthorized,
  isTrackAAssignmentExpired,
  resolveDefaultConsoleSection,
  type AuthorizedNavigationPayload,
} from "../src/lib/contracts.ts";

const CONSOLE_ROOT = path.resolve(import.meta.dirname, "..");

function readConsoleFile(relPath: string): string {
  return fs.readFileSync(path.join(CONSOLE_ROOT, relPath), "utf8");
}

test("isTrackAAssignmentExpired treats REVOKED, EXPIRED, past ISO, and malformed timestamps as expired", () => {
  const nowMs = Date.parse("2026-12-24T12:00:00.000Z");

  assert.equal(isTrackAAssignmentExpired({ status: "ACTIVE", expires_at_iso: null }, nowMs), false);
  assert.equal(
    isTrackAAssignmentExpired({ status: "ACTIVE", expires_at_iso: "2026-12-24T13:00:00.000Z" }, nowMs),
    false
  );
  assert.equal(
    isTrackAAssignmentExpired({ status: "ACTIVE", expires_at_iso: "2026-12-24T12:00:00.000Z" }, nowMs),
    true
  );
  assert.equal(
    isTrackAAssignmentExpired({ status: "ACTIVE", expires_at_iso: "2026-12-24T11:59:59.000Z" }, nowMs),
    true
  );
  assert.equal(
    isTrackAAssignmentExpired({ status: "ACTIVE", expires_at_iso: "not-a-timestamp" }, nowMs),
    true
  );
  assert.equal(
    isTrackAAssignmentExpired({ status: "REVOKED", expires_at_iso: "2026-12-25T00:00:00.000Z" }, nowMs),
    true
  );
  assert.equal(
    isTrackAAssignmentExpired({ status: "EXPIRED", expires_at_iso: "2026-12-25T00:00:00.000Z" }, nowMs),
    true
  );
});

test("getEarliestTrackAAssignmentExpiryMs finds earliest active future expiry across assignments and module grants", () => {
  const nowMs = Date.parse("2026-12-24T12:00:00.000Z");
  const nav: AuthorizedNavigationPayload = {
    assigned_portals: ["soc", "forensics"],
    authorized_modules: { soc: ["alerts"], forensics: ["audit"] },
    default_portal: "soc",
    assignments: [
      {
        id: "pa-past",
        sub: "analyst-1",
        tenant_id: "t1",
        portal_id: "soc",
        authorized_modules: ["alerts"],
        scope_type: "TEMPORARY",
        status: "ACTIVE",
        expires_at_iso: "2026-12-24T11:00:00.000Z",
      },
      {
        id: "pa-later",
        sub: "analyst-1",
        tenant_id: "t1",
        portal_id: "soc",
        authorized_modules: ["alerts"],
        scope_type: "TEMPORARY",
        status: "ACTIVE",
        expires_at_iso: "2026-12-24T16:00:00.000Z",
      },
      {
        id: "pa-revoked-soon",
        sub: "analyst-1",
        tenant_id: "t1",
        portal_id: "forensics",
        authorized_modules: ["audit"],
        scope_type: "EMERGENCY",
        status: "REVOKED",
        expires_at_iso: "2026-12-24T12:05:00.000Z",
      },
    ],
    module_grants: [
      {
        assignment_id: "pa-grant-soon",
        sub: "analyst-1",
        tenant_id: "t1",
        portal_id: "forensics",
        module_id: "audit",
        scope_type: "EMERGENCY",
        status: "ACTIVE",
        expires_at_iso: "2026-12-24T12:30:00.000Z",
      },
    ],
  };

  assert.equal(
    getEarliestTrackAAssignmentExpiryMs(nav, nowMs),
    Date.parse("2026-12-24T12:30:00.000Z")
  );
  assert.equal(getEarliestTrackAAssignmentExpiryMs(null, nowMs), null);
});

test("isConsoleSectionAuthorized and resolveDefaultConsoleSection enforce assignment_source, is_platform_admin, and live assignment expiry", () => {
  const nowMs = Date.parse("2026-12-24T12:00:00.000Z");

  const noneSourceNav: AuthorizedNavigationPayload = {
    assigned_portals: ["soc"],
    authorized_modules: { soc: ["alerts"] },
    default_portal: "soc",
    assignment_source: "NONE",
  };
  assert.equal(isConsoleSectionAuthorized(noneSourceNav, "alerts", nowMs), false);
  assert.equal(resolveDefaultConsoleSection(noneSourceNav, nowMs), null);

  const nonAdminWithModuleNav: AuthorizedNavigationPayload = {
    assigned_portals: ["executive"],
    authorized_modules: { executive: ["platform_admin", "compliance"] },
    default_portal: "executive",
    is_platform_admin: false,
  };
  assert.equal(isConsoleSectionAuthorized(nonAdminWithModuleNav, "admin", nowMs), false);
  assert.equal(isConsoleSectionAuthorized(nonAdminWithModuleNav, "compliance", nowMs), true);
  assert.equal(resolveDefaultConsoleSection(nonAdminWithModuleNav, nowMs), "compliance");

  const expiredSocActiveRulesNav: AuthorizedNavigationPayload = {
    assigned_portals: ["soc", "rules"],
    authorized_modules: { soc: ["alerts"], rules: ["rules"] },
    default_portal: "soc",
    assignment_source: "EXPLICIT",
    assignments: [
      {
        id: "pa-soc-exp",
        sub: "analyst-2",
        tenant_id: "t1",
        portal_id: "soc",
        authorized_modules: ["alerts"],
        scope_type: "TEMPORARY",
        status: "ACTIVE",
        expires_at_iso: "2026-12-24T11:30:00.000Z",
      },
      {
        id: "pa-rules-live",
        sub: "analyst-2",
        tenant_id: "t1",
        portal_id: "rules",
        authorized_modules: ["rules"],
        scope_type: "STANDARD",
        status: "ACTIVE",
        expires_at_iso: null,
      },
    ],
  };
  assert.equal(isConsoleSectionAuthorized(expiredSocActiveRulesNav, "alerts", nowMs), false);
  assert.equal(isConsoleSectionAuthorized(expiredSocActiveRulesNav, "rules", nowMs), true);
  assert.equal(resolveDefaultConsoleSection(expiredSocActiveRulesNav, nowMs), "rules");
});

test("ConsoleShell derives portal subtitle and badge dynamically with zero hardcoded SOC labels", () => {
  const shellSource = readConsoleFile("src/components/ConsoleShell.tsx");
  assert.equal(shellSource.includes(">SOC Console<"), false);
  assert.equal(shellSource.includes("SOVEREIGN SOC"), false);
  assert.ok(shellSource.includes("CONSOLE_PORTAL_LABELS"));
  assert.ok(shellSource.includes("activePortalSubtitle"));
  assert.ok(shellSource.includes("activePortalBadge"));
  assert.ok(CONSOLE_PORTAL_LABELS[CONSOLE_SECTION_PORTAL.audit.portalId].badge === "FORENSIC STUDIO");
  assert.ok(CONSOLE_PORTAL_LABELS[CONSOLE_SECTION_PORTAL.rules.portalId].badge === "RULE BUILDER");
});

test("ConsoleApp fails closed outside ConsoleShell during session/navigation loading and zero-assignment states", () => {
  const appSource = readConsoleFile("src/components/ConsoleApp.tsx");
  assert.ok(appSource.includes("if (sessionLoading)"));
  assert.ok(appSource.includes("if (navigationLoading && !navigation)"));
  assert.ok(appSource.includes("if (!fallbackSection)"));
  assert.ok(appSource.includes("Refresh Assignments"));
  assert.ok(appSource.includes("Sign Out"));
  assert.ok(appSource.includes("window.history.replaceState"));
  assert.ok(appSource.includes("PRIVILEGED_SECTIONS"));
  // Zero-assignment denied block must appear before <ConsoleShell
  assert.ok(appSource.indexOf("if (!fallbackSection)") < appSource.indexOf("<ConsoleShell"));
});

test("ConsoleSessionContext supports live focus/visibility/revocation refresh, expiry timers, and Keycloak isolation", () => {
  const ctxSource = readConsoleFile("src/context/ConsoleSessionContext.tsx");
  assert.ok(ctxSource.includes("AUTHORIZATION_REVOKED_EVENT"));
  assert.ok(ctxSource.includes("getEarliestTrackAAssignmentExpiryMs"));
  assert.ok(ctxSource.includes('window.addEventListener("focus"'));
  assert.ok(ctxSource.includes('document.addEventListener("visibilitychange"'));
  assert.ok(ctxSource.includes("module_grants"));
  assert.ok(ctxSource.includes("assignments"));
  assert.ok(ctxSource.includes("is_platform_admin"));
  assert.ok(ctxSource.includes("navigationError"));
  assert.ok(ctxSource.includes("revalidateNavigation"));
  // Strict Track A / Track B auth isolation: no Firebase auth references in Track A session context
  assert.equal(ctxSource.toLowerCase().includes("firebase"), false);
});

test("Track A portal assignment renew BFF route and PlatformAdminView enforce CSRF, bearer auth, renewal UI, and no tenant fallback", () => {
  const renewRoute = readConsoleFile("src/app/api/console/portal-assignments/renew/route.ts");
  assert.ok(renewRoute.includes("verifyConsoleMutationOrigin(request)"));
  assert.ok(renewRoute.includes("requireConsoleBearer(request)"));
  assert.ok(renewRoute.includes("/api/v1/admin/portal-assignments/"));
  assert.ok(renewRoute.includes("/renew"));
  assert.ok(renewRoute.includes("ttlMinutes < 15 || ttlMinutes > 43200"));

  const adminView = readConsoleFile("src/components/PlatformAdminView.tsx");
  assert.equal(adminView.includes("tenant-bd-sovereign-pilot"), false);
  assert.ok(adminView.includes("/api/console/portal-assignments/renew"));
  assert.ok(adminView.includes("handleRenewPortal"));
  assert.ok(adminView.includes("AUTHORIZATION_REVOKED_EVENT"));
});
