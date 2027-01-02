"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AgencyWorkspaceView } from "@/components/AgencyWorkspaceView";
import { AlertsWorkbench } from "@/components/AlertsWorkbench";
import { ApprovalsCenterView } from "@/components/ApprovalsCenterView";
import { AuditChainVerifier } from "@/components/AuditChainVerifier";
import { AuthGate } from "@/components/AuthGate";
import { ComplianceLicensingView } from "@/components/ComplianceLicensingView";
import { ConsoleShell } from "@/components/ConsoleShell";
import { PilotReportView } from "@/components/PilotReportView";
import { PlatformAdminView } from "@/components/PlatformAdminView";
import { RulesInspector } from "@/components/RulesInspector";
import { SessionPanel } from "@/components/SessionPanel";
import {
  ConsoleSessionProvider,
  useConsoleSession,
  type ConsoleSection,
} from "@/context/ConsoleSessionContext";
import { isConsoleSectionAuthorized, resolveDefaultConsoleSection } from "@/lib/contracts";

const PRIVILEGED_SECTIONS = new Set<ConsoleSection>(["admin", "audit", "approvals"]);

function AuthenticatedWorkspace({
  initialSection,
  explicitSection = false,
}: {
  initialSection?: ConsoleSection;
  explicitSection?: boolean;
}) {
  const {
    isAuthenticated,
    sessionLoading,
    navigation,
    navigationLoading,
    navigationError,
    refreshNavigation,
    revalidateNavigation,
    signOut,
    locale,
  } = useConsoleSession();
  const bn = locale === "bn";
  const [activeSection, setActiveSection] = useState<ConsoleSection>(initialSection ?? "alerts");
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!explicitSection && navigation) {
      const landing = resolveDefaultConsoleSection(navigation);
      if (landing) {
        setActiveSection(landing);
      }
    }
  }, [explicitSection, navigation]);

  const handleSelectSection = useCallback(
    (nextSection: ConsoleSection) => {
      setActiveSection(nextSection);
      if (typeof window !== "undefined") {
        const targetPath = `/${nextSection}`;
        if (window.location.pathname !== targetPath) {
          window.history.replaceState(null, "", targetPath);
        }
      }
      if (PRIVILEGED_SECTIONS.has(nextSection)) {
        void revalidateNavigation();
      }
    },
    [revalidateNavigation]
  );

  const handleRefresh = useCallback(() => {
    setRefreshSignal((prev) => prev + 1);
    void refreshNavigation();
  }, [refreshNavigation]);

  if (sessionLoading) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-[var(--background)] px-4 text-[var(--text-primary)]">
        <div
          role="status"
          className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 text-center text-xs font-mono text-[var(--text-secondary)]"
        >
          {bn
            ? "সার্বভৌম Keycloak সেশন যাচাই হচ্ছে..."
            : "Verifying sovereign Keycloak session..."}
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <AuthGate />;
  }

  if (navigationLoading && !navigation) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-[var(--background)] px-4 text-[var(--text-primary)]">
        <div
          role="status"
          className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 text-center text-xs font-mono text-[var(--text-secondary)]"
        >
          {bn
            ? "নির্ধারিত পোর্টাল ও মডিউল অনুমোদন যাচাই হচ্ছে..."
            : "Verifying assigned portals and authorized modules..."}
        </div>
      </main>
    );
  }

  const authorized = isConsoleSectionAuthorized(navigation, activeSection);
  const fallbackSection = resolveDefaultConsoleSection(navigation);

  // Fail closed with minimal screen (no ConsoleShell sidebar, header, or tenant chrome)
  // when user has zero active assigned portals or authorization failed to load.
  if (!fallbackSection) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-[var(--background)] px-4 text-[var(--text-primary)]">
        <section
          role="alert"
          className="w-full max-w-xl rounded-xl border border-amber-500/40 bg-[var(--surface)] p-6 space-y-4 shadow-lg"
        >
          <h1 className="text-base font-semibold text-[var(--text-primary)]">
            {bn
              ? "৪০৩ — কোনো সক্রিয় পোর্টাল নির্ধারিত নেই"
              : "403 — No Active Portal Assignment"}
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {navigationError ||
              (bn
                ? "আপনার অ্যাকাউন্টে বর্তমানে কোনো সক্রিয় পোর্টাল বা মডিউল অনুমোদন নেই অথবা আপনার অস্থায়ী অনুমোদন মেয়াদোত্তীর্ণ হয়েছে।"
                : "Your identity currently has no active portal or module assignments, or all temporary grants have expired.")}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void refreshNavigation()}
              disabled={navigationLoading}
              className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {bn ? "অনুমোদন রিফ্রেশ করুন" : "Refresh Assignments"}
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex min-h-[40px] items-center rounded-md border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-500 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
            >
              {bn ? "সাইন আউট" : "Sign Out"}
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <ConsoleShell
      activeSection={authorized ? activeSection : fallbackSection}
      onSelectSection={handleSelectSection}
      onRefresh={handleRefresh}
      refreshing={refreshing || navigationLoading}
    >
      {navigationLoading ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6 text-xs font-mono text-[var(--text-secondary)]">
          {bn
            ? "নির্ধারিত পোর্টাল ও মডিউল অনুমোদন যাচাই হচ্ছে..."
            : "Verifying assigned portals and authorized modules..."}
        </div>
      ) : !authorized ? (
        <section
          role="alert"
          className="mx-auto max-w-2xl rounded-xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-3"
        >
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {bn
              ? "৪০৩ — এই পোর্টাল বা মডিউলে প্রবেশাধিকার অনুমোদিত নয়"
              : "403 — Portal or Module Access Not Assigned"}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {bn
              ? "সার্ভার-সাইড অনুমোদন অনুযায়ী এই পোর্টাল বা মডিউলটি আপনার অ্যাকাউন্টে নির্ধারিত নয় অথবা আপনার অনুমোদন মেয়াদোত্তীর্ণ হয়েছে।"
              : "Server-side authorization shows this portal or module is not assigned to your identity, or your temporary assignment has expired."}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSelectSection(fallbackSection)}
              className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer"
            >
              {bn ? "নির্ধারিত পোর্টালে ফিরুন" : "Return to Assigned Portal"}
            </button>
            <button
              type="button"
              onClick={() => void refreshNavigation()}
              className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              {bn ? "অনুমোদন রিফ্রেশ করুন" : "Refresh Assignments"}
            </button>
          </div>
        </section>
      ) : (
        <>
          {activeSection === "alerts" && (
            <AlertsWorkbench
              refreshSignal={refreshSignal}
              onRefreshingChange={setRefreshing}
            />
          )}
          {activeSection === "approvals" && (
            <ApprovalsCenterView
              refreshSignal={refreshSignal}
              onRefreshingChange={setRefreshing}
            />
          )}
          {activeSection === "rules" && (
            <RulesInspector
              refreshSignal={refreshSignal}
              onRefreshingChange={setRefreshing}
            />
          )}
          {activeSection === "audit" && (
            <AuditChainVerifier
              refreshSignal={refreshSignal}
              onRefreshingChange={setRefreshing}
            />
          )}
          {activeSection === "pilots" && (
            <PilotReportView
              refreshSignal={refreshSignal}
              onRefreshingChange={setRefreshing}
            />
          )}
          {activeSection === "compliance" && (
            <ComplianceLicensingView
              refreshSignal={refreshSignal}
              onRefreshingChange={setRefreshing}
            />
          )}
          {activeSection === "agency" && (
            <AgencyWorkspaceView
              refreshSignal={refreshSignal}
              onRefreshingChange={setRefreshing}
            />
          )}
          {activeSection === "admin" && (
            <PlatformAdminView
              refreshSignal={refreshSignal}
              onRefreshingChange={setRefreshing}
            />
          )}
          {activeSection === "session" && <SessionPanel />}
        </>
      )}
    </ConsoleShell>
  );
}

export function ConsoleApp({
  initialSection,
  explicitSection = false,
}: {
  initialSection?: ConsoleSection;
  explicitSection?: boolean;
} = {}) {
  return (
    <ConsoleSessionProvider>
      <AuthenticatedWorkspace
        initialSection={initialSection}
        explicitSection={explicitSection}
      />
    </ConsoleSessionProvider>
  );
}
