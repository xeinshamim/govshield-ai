"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  ROLE_CAPABILITIES,
  UuidSchema,
  parseJwtDisplayClaims,
  type PrincipalDisplayClaims,
} from "@/lib/contracts";
import { CONSOLE_DICTIONARY, type ConsoleDictionary, type ConsoleLocale } from "@/lib/i18n";

export type ConsoleSection = "alerts" | "rules" | "audit" | "pilots" | "compliance" | "session";

interface ConsoleSessionContextValue {
  locale: ConsoleLocale;
  dict: ConsoleDictionary;
  toggleLocale: () => void;
  accessToken: string | null;
  principal: PrincipalDisplayClaims | null;
  activeTenantId: string | null;
  capabilities: (typeof ROLE_CAPABILITIES)[keyof typeof ROLE_CAPABILITIES] | null;
  isAuthenticated: boolean;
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
 * Holds OIDC Bearer tokens strictly in React JS memory.
 * NEVER persists credentials to localStorage, sessionStorage, or client cookies.
 */
export function ConsoleSessionProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<ConsoleLocale>("bn");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [principal, setPrincipal] = useState<PrincipalDisplayClaims | null>(null);
  const [activeTenantId, setActiveTenantIdState] = useState<string | null>(null);

  const toggleLocale = useCallback(() => {
    setLocale((prev) => (prev === "bn" ? "en" : "bn"));
  }, []);

  const signOut = useCallback(() => {
    setAccessToken(null);
    setPrincipal(null);
    setActiveTenantIdState(null);
  }, []);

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
    if (!accessToken) {
      return {};
    }
    return {
      Authorization: `Bearer ${accessToken}`,
      "X-GovShield-Console": "1",
    };
  }, [accessToken]);

  const value = useMemo<ConsoleSessionContextValue>(
    () => ({
      locale,
      dict: CONSOLE_DICTIONARY[locale],
      toggleLocale,
      accessToken,
      principal,
      activeTenantId,
      capabilities: principal ? ROLE_CAPABILITIES[principal.role] : null,
      isAuthenticated: Boolean(accessToken && principal),
      signInWithToken,
      signOut,
      setActiveTenantId,
      authHeaders,
    }),
    [
      locale,
      toggleLocale,
      accessToken,
      principal,
      activeTenantId,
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
