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
  parseJwtDisplayClaims,
  type PrincipalDisplayClaims,
} from "@/lib/contracts";
import { CONSOLE_DICTIONARY, type ConsoleDictionary, type ConsoleLocale } from "@/lib/i18n";

export type ConsoleSection =
  | "alerts"
  | "rules"
  | "audit"
  | "pilots"
  | "compliance"
  | "agency"
  | "admin"
  | "session";
export type ConsoleAuthMode = "sso_cookie" | "manual_bearer" | null;

interface ConsoleSessionContextValue {
  locale: ConsoleLocale;
  dict: ConsoleDictionary;
  toggleLocale: () => void;
  accessToken: string | null;
  authMode: ConsoleAuthMode;
  sessionLoading: boolean;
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
  authHeaders: () => Record<string, string>;
}

const ConsoleSessionContext = createContext<ConsoleSessionContextValue | null>(null);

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
              audience: "govshield-api",
              expiresAtIso: new Date(data.principal.expiresAtEpochSec * 1000).toISOString(),
            });
            setActiveTenantIdState(data.principal.tenantId);
            setAuthMode("sso_cookie");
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

      // Authoritatively verify the token signature & RBAC policy against services/api via BFF
      try {
        const probeRes = await fetch("/api/console/rules", {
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
      } catch {
        return {
          ok: false,
          error: "Unable to contact Console BFF to verify OIDC token against Control Plane.",
        };
      }

      setAccessToken(cleanedToken);
      setAuthMode("manual_bearer");
      setPrincipal(parsed.claims);
      setActiveTenantIdState(resolvedTenantId);
      return { ok: true };
    },
    []
  );

  const setActiveTenantId = useCallback((tenantId: string) => {
    const valid = UuidSchema.safeParse(tenantId.trim());
    if (valid.success) {
      setActiveTenantIdState(valid.data);
    }
  }, []);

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

  const value = useMemo<ConsoleSessionContextValue>(
    () => ({
      locale,
      dict: CONSOLE_DICTIONARY[locale],
      toggleLocale,
      accessToken,
      authMode,
      sessionLoading,
      principal,
      activeTenantId,
      capabilities: principal ? ROLE_CAPABILITIES[principal.role] : null,
      isAuthenticated: Boolean(principal && (authMode === "sso_cookie" || accessToken)),
      startSsoLogin,
      signInWithToken,
      signOut,
      setActiveTenantId,
      authHeaders,
    }),
    [
      locale,
      toggleLocale,
      accessToken,
      authMode,
      sessionLoading,
      principal,
      activeTenantId,
      startSsoLogin,
      signInWithToken,
      signOut,
      setActiveTenantId,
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
