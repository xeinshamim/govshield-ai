"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  ClipboardCheck,
  FileCheck2,
  FileCode2,
  Globe,
  Link2,
  LogOut,
  Menu,
  Monitor,
  Moon,
  OctagonAlert,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { useConsoleSession, type ConsoleSection } from "@/context/ConsoleSessionContext";

interface ConsoleShellProps {
  activeSection: ConsoleSection;
  onSelectSection: (section: ConsoleSection) => void;
  onRefresh: () => void;
  refreshing: boolean;
  children: React.ReactNode;
}

export function ConsoleShell({
  activeSection,
  onSelectSection,
  onRefresh,
  refreshing,
  children,
}: ConsoleShellProps) {
  const { locale, dict, toggleLocale, principal, activeTenantId, signOut } = useConsoleSession();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [themePref, setThemePref] = useState<"dark" | "light" | "system">("dark");
  const [systemTheme, setSystemTheme] = useState<"dark" | "light">("dark");
  const theme: "dark" | "light" = themePref === "system" ? systemTheme : themePref;

  useEffect(() => {
    try {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      setSystemTheme(media.matches ? "dark" : "light");
      const saved = window.localStorage.getItem("govshield_console_theme");
      if (saved === "light" || saved === "dark" || saved === "system") {
        setThemePref(saved);
      }
      const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? "dark" : "light");
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem("govshield_console_theme", themePref);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme, themePref]);

  function selectTheme(next: "dark" | "light" | "system") {
    setThemePref(next);
  }

  const navItems: Array<{
    id: ConsoleSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "alerts", label: dict.nav.alerts, icon: ShieldAlert },
    { id: "rules", label: dict.nav.rules, icon: FileCode2 },
    { id: "audit", label: dict.nav.audit, icon: Link2 },
    { id: "pilots", label: dict.nav.pilots, icon: ClipboardCheck },
    { id: "compliance", label: dict.nav.compliance, icon: FileCheck2 },
    { id: "agency", label: dict.nav.agency, icon: Building2 },
    { id: "admin", label: dict.nav.admin, icon: OctagonAlert },
    { id: "session", label: dict.nav.session, icon: UserCheck },
  ];

  const currentNavLabel = navItems.find((item) => item.id === activeSection)?.label ?? "";

  function handleNavClick(section: ConsoleSection) {
    onSelectSection(section);
    setMobileNavOpen(false);
  }

  return (
    <div
      data-theme={theme}
      className={`gs-console-shell min-h-screen bg-[#0A0F1E] text-slate-100 flex ${
        locale === "bn" ? "font-bn" : ""
      }`}
    >
      <a
        href="#console-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-cyan-500 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-slate-950"
      >
        {dict.nav.skipToContent}
      </a>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/70 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Console primary navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-[#0D1426] transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-slate-100">
                {dict.brand.name}
              </div>
              <div className="text-[11px] text-slate-400">SOC Console</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                  active
                    ? "bg-cyan-500/12 text-cyan-300 border border-cyan-500/25"
                    : "border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? "text-cyan-400" : "text-slate-500"}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {principal && (
          <div className="border-t border-slate-800 px-4 py-4 text-xs">
            <div className="font-medium text-slate-200 truncate">{principal.sub}</div>
            <div className="mt-1 text-slate-400">
              {dict.roles[principal.role]}
              {" · "}
              <span className={principal.mfaVerified ? "text-emerald-400" : "text-amber-400"}>
                {principal.mfaVerified ? "MFA" : "No MFA"}
              </span>
            </div>
            {activeTenantId && (
              <div className="font-mono-tabular mt-2 truncate text-[11px] text-slate-500">
                {activeTenantId}
              </div>
            )}
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-800 bg-[#0A0F1E]/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-md border border-slate-800 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>{dict.brand.consoleLabel}</span>
                <span aria-hidden="true">/</span>
                <span className="truncate font-medium text-slate-100">{currentNavLabel}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-cyan-400 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{dict.nav.refresh}</span>
            </button>

            <div
              role="group"
              aria-label={locale === "bn" ? "থিম নির্বাচন করুন" : "Select theme mode"}
              className="inline-flex items-center rounded-md border border-slate-700 bg-[#111827] p-0.5"
            >
              {(
                [
                  { id: "light", label: dict.nav.themeToLight, icon: Sun },
                  { id: "dark", label: dict.nav.themeToDark, icon: Moon },
                  { id: "system", label: locale === "bn" ? "সিস্টেম" : "System", icon: Monitor },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = themePref === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => selectTheme(opt.id)}
                    aria-pressed={active}
                    title={opt.label}
                    aria-label={opt.label}
                    className={`inline-flex items-center justify-center rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-cyan-500/20 text-cyan-300"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <Globe className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>{dict.nav.languageSwitch}</span>
            </button>

            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/50 hover:text-rose-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{dict.nav.signOut}</span>
            </button>
          </div>
        </header>

        <nav
          aria-label="Connected Console Portals"
          className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-[#0D1426] px-4 py-2 text-xs sm:px-6"
        >
          {(
            [
              { id: "alerts", labelBn: "১. SOC অ্যানালিস্ট", labelEn: "1. SOC Console" },
              { id: "audit", labelBn: "২. AI ফরেনসিক ও অডিট", labelEn: "2. Forensic & Audit" },
              { id: "rules", labelBn: "৩. AI রুল বিল্ডার", labelEn: "3. AI Rule Builder" },
              { id: "compliance", labelBn: "৪. CISO ও গভর্নেন্স", labelEn: "4. CISO & Governance" },
              { id: "agency", labelBn: "৫. এজেন্সি পোর্টাল", labelEn: "5. Agency Portal" },
              { id: "admin", labelBn: "৬. প্ল্যাটফর্ম অ্যাডমিন", labelEn: "6. Platform Admin" },
            ] as const
          ).map((portal) => (
            <button
              key={portal.id}
              type="button"
              onClick={() => handleNavClick(portal.id)}
              aria-pressed={activeSection === portal.id}
              className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                activeSection === portal.id
                  ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-300"
                  : "border-slate-800 bg-[#111827] text-slate-300 hover:border-cyan-500/40"
              }`}
            >
              {locale === "bn" ? portal.labelBn : portal.labelEn}
            </button>
          ))}
          <span className="sr-only" aria-live="polite">
            {currentNavLabel}
          </span>
        </nav>

        <main id="console-main" className="flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
