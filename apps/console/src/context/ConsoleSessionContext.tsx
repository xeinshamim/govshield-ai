"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ROLE_CAPABILITIES,
  UuidSchema,
  getEarliestTrackAAssignmentExpiryMs,
  parseJwtDisplayClaims,
  type AuthorizedNavigationPayload,
  type ConsolePortalId,
  type ConsoleSectionKey,
  type PrincipalDisplayClaims,
} from "@/lib/contracts";
import { CONSOLE_DICTIONARY, type ConsoleDictionary, type ConsoleLocale } from "@/lib/i18n";

export type ConsoleSection = ConsoleSectionKey;
export type ConsoleAuthMode = "sso_cookie" | "manual_bearer" | null;
export const AUTHORIZATION_REVOKED_EVENT = "govshield:authorization-revoked";

const KNOWN_PORTAL_IDS = new Set<ConsolePortalId>([
  "soc",
  "forensics",
  "rules",
  "executive",
  "command",
]);

interface ConsoleSessionContextValue {
  locale: ConsoleLocale;
  dict: ConsoleDictionary;
  toggleLocale: () => void;
  accessToken: string | null;
  authMode: ConsoleAuthMode;
  sessionLoading: boolean;
  navigationLoading: boolean;
  navigationError: string | null;
  navigation: AuthorizedNavigationPayload | null;
  principal: PrincipalDisplayClaims | null;
  activeTenantId: string | null;
  capabilities: (typeof ROLE_CAPABILITIES)[keyof typeof ROLE_CAPABILITIES] | null;
  isAuthenticated: boolean;
  startSsoLogin: () => void;
  signInWithToken: (
    rawToken: string,
    overrideTenantId?: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  signOut: () => void;
  setActiveTenantId: (tenantId: string) => void;
  refreshNavigation: () => Promise<void>;
  revalidateNavigation: (tenantOverride?: string | null) => Promise<AuthorizedNavigationPayload | null>;
  authHeaders: () => Record<string, string>;
}

const ConsoleSessionContext = createContext<ConsoleSessionContextValue | null>(null);

function normalizeNavigationPayload(raw: unknown): AuthorizedNavigationPayload | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Partial<AuthorizedNavigationPayload>;
  if (
    !Array.isArray(obj.assigned_portals) ||
    typeof obj.authorized_modules !== "object" ||
    !obj.authorized_modules ||
    Array.isArray(obj.authorized_modules)
  ) {
    return null;
  }
  const filteredPortals = obj.assigned_portals.filter(
    (pid): pid is ConsolePortalId => typeof pid === "string" && KNOWN_PORTAL_IDS.has(pid as ConsolePortalId)
  );
  const normalizedModules: Partial<Record<ConsolePortalId, string[]>> = {};
  for (const pid of filteredPortals) {
    const rawMods = obj.authorized_modules[pid];
    if (Array.isArray(rawMods)) {
      normalizedModules[pid] = rawMods.filter((m): m is string => typeof m === "string" && m.length > 0);
    }
  }
  const defaultPortal =
    typeof obj.default_portal === "string" && filteredPortals.includes(obj.default_portal as ConsolePortalId)
      ? (obj.default_portal as ConsolePortalId)
      : filteredPortals[0] ?? null;

  return {
    sub: typeof obj.sub === "string" ? obj.sub : undefined,
    role: obj.role,
    is_platform_admin: typeof obj.is_platform_admin === "boolean" ? obj.is_platform_admin : undefined,
    tenant_id: typeof obj.tenant_id === "string" || obj.tenant_id === null ? obj.tenant_id : undefined,
    assigned_portals: filteredPortals,
    authorized_modules: normalizedModules,
    default_portal: defaultPortal,
    assignment_source: obj.assignment_source,
    module_grants: Array.isArray(obj.module_grants) ? obj.module_grants : undefined,
    assignments: Array.isArray(obj.assignments) ? obj.assignments : undefined,
  };
}

/**
 * Supports two sovereign authentication modes:
 *  1. Primary: OIDC Authorization Code + PKCE S256 via Next.js BFF encrypted HttpOnly cookies
 *     (tokens never touch browser JS or Web Storage).
 *  2. Secondary (air-gap/CLI testing): In-memory Bearer token strictly in React state.
 */
export function ConsoleSessionProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<ConsoleLocale>("bn");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<ConsoleAuthMode>(null);
  const [sessionLoading, setSessionLoading] = useState<boolean>(true);
  const [navigationLoading, setNavigationLoading] = useState<boolean>(false);
  const [navigationError, setNavigationError] = useState<string | null>(null);
  const [navigation, setNavigation] = useState<AuthorizedNavigationPayload | null>(null);
  const [principal, setPrincipal] = useState<PrincipalDisplayClaims | null>(null);
  const [activeTenantId, setActiveTenantIdState] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function hydrateBffSession() {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            principal?: {
              sub: string;
              role: PrincipalDisplayClaims["role"];
              tenantId: string | null;
              mfaVerified: boolean;
              expiresAtEpochSec: number;
            } | null;
          };
          if (data.authenticated && data.principal) {
            setPrincipal({
              sub: data.principal.sub,
              role: data.principal.role,
              tenantId: data.principal.tenantId,
              mfaVerified: data.principal.mfaVerified,
              issuer: process.env.NEXT_PUBLIC_KEYCLOAK_ISSUER || "sovereign-oidc",
              expiresAt: data.principal.expiresAtEpochSec,
            });
            setActiveTenantIdState(data.principal.tenantId);
            setAuthMode("sso_cookie");

            setNavigationLoading(true);
            setNavigationError(null);
            try {
              const navUrl = data.principal.tenantId
                ? `/api/console/navigation?tenant_id=${encodeURIComponent(data.principal.tenantId)}`
                : "/api/console/navigation";
              const navRes = await fetch(navUrl, { cache: "no-store" });
              if (!active) return;
              if (navRes.ok) {
                const navData = await navRes.json();
                setNavigation(normalizeNavigationPayload(navData));
                setNavigationError(null);
              } else {
                const errPayload = (await navRes.json().catch(() => null)) as { detail?: string } | null;
                setNavigation(null);
                setNavigationError(
                  errPayload?.detail ?? `Authorization check failed (HTTP ${navRes.status}).`
                );
              }
            } catch {
              if (active) {
                setNavigation(null);
                setNavigationError("Unable to verify assigned portal navigation with Control Plane API.");
              }
            } finally {
              if (active) setNavigationLoading(false);
            }
          }
        }
      } catch {
        // Ignore transient hydration failures; AuthGate remains interactive
      } finally {
        if (active) {
          setSessionLoading(false);
        }
      }
    }
    void hydrateBffSession();
    return () => {
      active = false;
    };
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale((prev) => (prev === "bn" ? "en" : "bn"));
  }, []);

  const startSsoLogin = useCallback(() => {
    window.location.assign("/api/auth/login");
  }, []);

  const signOut = useCallback(() => {
    if (authMode === "sso_cookie") {
      void fetch("/api/auth/logout", {
        method: "POST",
        headers: { "X-GovShield-Console": "1" },
      }).catch(() => undefined);
    }
    setAccessToken(null);
    setAuthMode(null);
    setPrincipal(null);
    setNavigation(null);
    setNavigationError(null);
    setActiveTenantIdState(null);
  }, [authMode]);

  const signInWithToken = useCallback(
    async (
      rawToken: string,
      overrideTenantId?: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      const cleanedToken = rawToken.trim().replace(/^Bearer\s+/i, "");
      const parsed = parseJwtDisplayClaims(cleanedToken);
      if (!parsed.ok) {
        return { ok: false, error: parsed.error };
      }

      const roleCaps = ROLE_CAPABILITIES[parsed.claims.role];
      let resolvedTenantId = parsed.claims.tenantId;

      if (roleCaps.crossTenantAllowed && overrideTenantId && overrideTenantId.trim()) {
        const tenantValidation = UuidSchema.safeParse(overrideTenantId.trim());
        if (!tenantValidation.success) {
          return { ok: false, error: "Target tenant override must be a valid UUID." };
        }
        resolvedTenantId = tenantValidation.data;
      }

      if (!roleCaps.crossTenantAllowed && !resolvedTenantId) {
        return {
          ok: false,
          error: "Scoped role token must contain a valid UUID 'tenant_id' claim.",
        };
      }

      // Authoritatively verify token signature, RBAC, and assigned portals via BFF -> /api/v1/navigation
      let resolvedNav: AuthorizedNavigationPayload | null = null;
      try {
        const navUrl = resolvedTenantId
          ? `/api/console/navigation?tenant_id=${encodeURIComponent(resolvedTenantId)}`
          : "/api/console/navigation";
        const probeRes = await fetch(navUrl, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${cleanedToken}`,
            Accept: "application/json",
          },
          cache: "no-store",
        });

        if (probeRes.status === 401 || probeRes.status === 403) {
          const payload = (await probeRes.json().catch(() => null)) as { detail?: string } | null;
          return {
            ok: false,
            error:
              payload?.detail ||
              `Control Plane rejected authentication (HTTP ${probeRes.status}).`,
          };
        }

        if (!probeRes.ok) {
          const payload = (await probeRes.json().catch(() => null)) as { detail?: string } | null;
          return {
            ok: false,
            error:
              payload?.detail ||
              `Control Plane verification unavailable (HTTP ${probeRes.status}).`,
          };
        }

        const navBody = await probeRes.json().catch(() => null);
        resolvedNav = normalizeNavigationPayload(navBody);
      } catch {
        return {
          ok: false,
          error: "Unable to contact Console BFF to verify OIDC token against Control Plane.",
        };
      }

      setAccessToken(cleanedToken);
      setAuthMode("manual_bearer");
      setPrincipal(parsed.claims);
      setNavigation(resolvedNav);
      setNavigationError(resolvedNav ? null : "Control Plane returned an invalid navigation payload.");
      setActiveTenantIdState(resolvedTenantId);
      return { ok: true };
    },
    []
  );

  const authHeaders = useCallback((): Record<string, string> => {
    if (authMode === "sso_cookie") {
      return {
        "X-GovShield-Console": "1",
      };
    }
    if (!accessToken) {
      return {};
    }
    return {
      Authorization: `Bearer ${accessToken}`,
      "X-GovShield-Console": "1",
    };
  }, [accessToken, authMode]);

  const revalidateNavigation = useCallback(
    async (tenantOverride?: string | null): Promise<AuthorizedNavigationPayload | null> => {
      const targetTenant = tenantOverride !== undefined ? tenantOverride : activeTenantId;
      if (!authMode) return null;
      setNavigationLoading(true);
      try {
        const navUrl = targetTenant
          ? `/api/console/navigation?tenant_id=${encodeURIComponent(targetTenant)}`
          : "/api/console/navigation";
        const headers: Record<string, string> = { Accept: "application/json" };
        if (authMode === "manual_bearer" && accessToken) {
          headers.Authorization = `Bearer ${accessToken}`;
        }
        const res = await fetch(navUrl, { headers, cache: "no-store" });
        if (res.ok) {
          const normalized = normalizeNavigationPayload(await res.json());
          setNavigation(normalized);
          setNavigationError(
            normalized ? null : "Control Plane returned an invalid navigation payload."
          );
          return normalized;
        }
        const errPayload = (await res.json().catch(() => null)) as { detail?: string } | null;
        if (res.status === 401) {
          setAccessToken(null);
          setAuthMode(null);
          setPrincipal(null);
        }
        setNavigation(null);
        setNavigationError(
          errPayload?.detail ?? `Authorization check failed (HTTP ${res.status}).`
        );
        return null;
      } catch {
        setNavigation(null);
        setNavigationError("Unable to verify assigned portal navigation with Control Plane API.");
        return null;
      } finally {
        setNavigationLoading(false);
      }
    },
    [accessToken, activeTenantId, authMode]
  );

  // Refresh assigned portals on window focus, tab visibility return, or revocation events
  useEffect(() => {
    if (!authMode || !principal) return;
    const onRefreshTrigger = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void revalidateNavigation();
    };
    window.addEventListener("focus", onRefreshTrigger);
    document.addEventListener("visibilitychange", onRefreshTrigger);
    window.addEventListener(AUTHORIZATION_REVOKED_EVENT, onRefreshTrigger);
    return () => {
      window.removeEventListener("focus", onRefreshTrigger);
      document.removeEventListener("visibilitychange", onRefreshTrigger);
      window.removeEventListener(AUTHORIZATION_REVOKED_EVENT, onRefreshTrigger);
    };
  }, [authMode, principal, revalidateNavigation]);

  // Proactively revalidate when the earliest temporary or emergency grant expires
  useEffect(() => {
    if (!authMode || !navigation) return;
    const earliestExpiryMs = getEarliestTrackAAssignmentExpiryMs(navigation);
    if (earliestExpiryMs === null) return;
    const MAX_TIMEOUT_MS = 2_147_483_647;
    const delayMs = Math.min(Math.max(1000, earliestExpiryMs - Date.now() + 250), MAX_TIMEOUT_MS);
    const timer = window.setTimeout(() => {
      void revalidateNavigation();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [authMode, navigation, revalidateNavigation]);

  const setActiveTenantId = useCallback(
    (tenantId: string) => {
      const valid = UuidSchema.safeParse(tenantId.trim());
      if (valid.success) {
        setActiveTenantIdState(valid.data);
        void revalidateNavigation(valid.data);
      }
    },
    [revalidateNavigation]
  );

  const value = useMemo<ConsoleSessionContextValue>(
    () => ({
      locale,
      dict: CONSOLE_DICTIONARY[locale],
      toggleLocale,
      accessToken,
      authMode,
      sessionLoading,
      navigationLoading,
      navigationError,
      navigation,
      principal,
      activeTenantId,
      capabilities: principal ? ROLE_CAPABILITIES[principal.role] : null,
      isAuthenticated: Boolean(principal && (authMode === "sso_cookie" || accessToken)),
      startSsoLogin,
      signInWithToken,
      signOut,
      setActiveTenantId,
      refreshNavigation: async () => {
        await revalidateNavigation();
      },
      revalidateNavigation,
      authHeaders,
    }),
    [
      locale,
      toggleLocale,
      accessToken,
      authMode,
      sessionLoading,
      navigationLoading,
      navigationError,
      navigation,
      principal,
      activeTenantId,
      startSsoLogin,
      signInWithToken,
      signOut,
      setActiveTenantId,
      revalidateNavigation,
      authHeaders,
    ]
  );

  return <ConsoleSessionContext.Provider value={value}>{children}</ConsoleSessionContext.Provider>;
}

export function useConsoleSession(): ConsoleSessionContextValue {
  const ctx = useContext(ConsoleSessionContext);
  if (!ctx) {
    throw new Error("useConsoleSession must be used within ConsoleSessionProvider.");
  }
  return ctx;
}
