"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  ClipboardCheck,
  Eye,
  EyeOff,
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
  ShieldAlert,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { useConsoleSession, type ConsoleSection } from "@/context/ConsoleSessionContext";
import {
  CONSOLE_PORTAL_LABELS,
  CONSOLE_SECTION_PORTAL,
  isConsoleSectionAuthorized,
} from "@/lib/contracts";
import { GovShieldMark } from "@/components/GovShieldMark";
import { useFocusTrap } from "@/hooks/useFocusTrap";

const CANONICAL_THEME_KEY = "govshield_theme_mode";
const LEGACY_CONSOLE_THEME_KEY = "govshield_console_theme";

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
  const { locale, dict, toggleLocale, principal, activeTenantId, navigation, signOut } =
    useConsoleSession();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [themePref, setThemePref] = useState<"dark" | "light" | "system">("dark");
  const [systemTheme, setSystemTheme] = useState<"dark" | "light">("dark");
  const theme: "dark" | "light" = themePref === "system" ? systemTheme : themePref;
  const mobileDrawerRef = useFocusTrap<HTMLElement>(mobileNavOpen, () => setMobileNavOpen(false));

  useEffect(() => {
    try {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      setSystemTheme(media.matches ? "dark" : "light");
      const saved =
        window.localStorage.getItem(CANONICAL_THEME_KEY) ||
        window.localStorage.getItem(LEGACY_CONSOLE_THEME_KEY);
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
      window.localStorage.setItem(CANONICAL_THEME_KEY, themePref);
      window.localStorage.setItem(LEGACY_CONSOLE_THEME_KEY, themePref);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme, themePref]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    document.documentElement.dataset.privacyMode = privacyMode ? "true" : "false";
    return () => {
      document.documentElement.dataset.privacyMode = "false";
    };
  }, [privacyMode]);

  function selectTheme(next: "dark" | "light" | "system") {
    setThemePref(next);
  }

  const allNavItems: Array<{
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

  const navItems = allNavItems.filter((item) =>
    isConsoleSectionAuthorized(navigation, item.id)
  );

  const visiblePortalLinks = (
    [
      { id: "alerts", labelBn: "SOC অ্যানালিস্ট", labelEn: "SOC Console" },
      { id: "audit", labelBn: "AI ফরেনসিক ও অডিট", labelEn: "Forensic & Audit" },
      { id: "rules", labelBn: "AI রুল বিল্ডার", labelEn: "AI Rule Builder" },
      { id: "compliance", labelBn: "CISO ও গভর্নেন্স", labelEn: "CISO & Governance" },
      { id: "agency", labelBn: "এজেন্সি পোর্টাল", labelEn: "Agency Portal" },
      { id: "admin", labelBn: "প্ল্যাটফর্ম অ্যাডমিন", labelEn: "Platform Admin" },
    ] as const
  ).filter((portal) => isConsoleSectionAuthorized(navigation, portal.id));

  const currentNavLabel = navItems.find((item) => item.id === activeSection)?.label ?? "";
  const activePortalId = CONSOLE_SECTION_PORTAL[activeSection].portalId;
  const activePortalMeta = CONSOLE_PORTAL_LABELS[activePortalId];
  const activePortalSubtitle =
    activeSection === "admin"
      ? locale === "bn"
        ? "প্ল্যাটফর্ম অ্যাডমিন"
        : "Platform Admin"
      : locale === "bn"
        ? activePortalMeta.bn
        : activePortalMeta.en;
  const activePortalBadge = activeSection === "admin" ? "Platform Admin" : activePortalMeta.badge;

  function handleNavClick(section: ConsoleSection) {
    onSelectSection(section);
    setMobileNavOpen(false);
  }

  const renderThemeControl = (touchLarge = false) => (
    <div
      role="group"
      aria-label={locale === "bn" ? "থিম নির্বাচন করুন" : "Select theme mode"}
      className="inline-flex items-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-0.5 shrink-0"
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
            className={`inline-flex items-center justify-center rounded text-xs font-medium transition-colors cursor-pointer ${
              touchLarge ? "min-h-[44px] min-w-[44px]" : "min-h-[32px] min-w-[32px] px-2 py-1"
            } ${
              active
                ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-subtle)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      data-theme={theme}
      className={`gs-console-shell min-h-dvh bg-[var(--background)] text-[var(--text-primary)] flex ${
        locale === "bn" ? "font-bn" : ""
      }`}
    >
      <a href="#console-main" className="gs-skip-link">
        {dict.nav.skipToContent}
      </a>

      {/* Tablet Icon Rail (md: 768px–1023px) & Full Desktop Sidebar (lg+: 1024px+) */}
      <aside
        aria-label="Console primary navigation"
        className="hidden md:flex md:w-16 lg:w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--surface)] transition-[width] duration-150"
      >
        <div className="flex h-16 items-center justify-center lg:justify-between border-b border-[var(--border-subtle)] px-3 lg:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <GovShieldMark className="h-7 w-7 shrink-0 text-[var(--accent-primary)]" />
            <div className="hidden lg:block min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                {dict.brand.name}
              </div>
              <div className="truncate text-xs text-[var(--text-secondary)]">
                {activePortalSubtitle}
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-2 lg:px-3 py-4 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`relative flex w-full min-h-[44px] items-center justify-center lg:justify-start gap-3 rounded-md px-2 lg:px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer ${
                  active
                    ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] border border-[var(--border-strong)]"
                    : "border border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-[var(--accent-primary)]"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[var(--accent-primary)]" : "text-[var(--text-muted)]"
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden lg:inline truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {principal && (
          <div className="hidden lg:block border-t border-[var(--border-subtle)] px-4 py-4 text-xs">
            <div className="font-medium text-[var(--text-primary)] truncate">{principal.sub}</div>
            <div className="mt-1 text-[var(--text-secondary)]">
              {dict.roles[principal.role]}
              {" · "}
              <span
                className={
                  principal.mfaVerified
                    ? "text-[var(--status-success)]"
                    : "text-[var(--status-warning)]"
                }
              >
                {principal.mfaVerified ? "MFA" : "No MFA"}
              </span>
            </div>
            {activeTenantId && (
              <div className="font-mono-tabular mt-2 truncate text-xs text-[var(--text-muted)]">
                {activeTenantId}
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Mobile Navigation Drawer (<md) — Conditionally mounted with Focus Trap & Escape close */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-[var(--overlay-backdrop)] backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside
            ref={mobileDrawerRef}
            id="console-a-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Console mobile navigation"
            tabIndex={-1}
            className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl gs-safe-top gs-safe-bottom focus:outline-none"
          >
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <GovShieldMark className="h-7 w-7 shrink-0 text-[var(--accent-primary)]" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                    {dict.brand.name}
                  </div>
                  <div className="truncate text-xs text-[var(--text-secondary)]">
                    {activePortalSubtitle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto" aria-label="Mobile sections">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex w-full min-h-[44px] items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] border border-[var(--border-strong)]"
                        : "border border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-[var(--accent-primary)]"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-[var(--accent-primary)]" : "text-[var(--text-muted)]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[var(--border-subtle)] px-4 py-3 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--text-secondary)]">
                  {locale === "bn" ? "থিম মোড" : "Theme"}
                </span>
                {renderThemeControl(true)}
              </div>

              {principal && (
                <div className="pt-2 border-t border-[var(--border-subtle)]">
                  <div className="font-medium text-[var(--text-primary)] truncate">{principal.sub}</div>
                  <div className="mt-0.5 text-[var(--text-secondary)]">
                    {dict.roles[principal.role]}
                    {" · "}
                    <span
                      className={
                        principal.mfaVerified
                          ? "text-[var(--status-success)]"
                          : "text-[var(--status-warning)]"
                      }
                    >
                      {principal.mfaVerified ? "MFA" : "No MFA"}
                    </span>
                  </div>
                  {activeTenantId && (
                    <div className="font-mono-tabular mt-1.5 truncate text-xs text-[var(--text-muted)]">
                      {activeTenantId}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  signOut();
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--status-danger)] cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{dict.nav.signOut}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface)]/95 px-3 backdrop-blur sm:px-6 gs-safe-top">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-expanded={mobileNavOpen}
              aria-controls="console-a-mobile-drawer"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] md:hidden shrink-0 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <span className="hidden sm:inline shrink-0">{dict.brand.consoleLabel}</span>
                <span className="hidden sm:inline" aria-hidden="true">/</span>
                <span className="truncate font-semibold text-[var(--text-primary)]">
                  {currentNavLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* 1. Privacy Mode (Blur PII during screen shares) */}
            <button
              type="button"
              onClick={() => setPrivacyMode((prev) => !prev)}
              aria-pressed={privacyMode}
              aria-label={
                privacyMode
                  ? locale === "bn"
                    ? "প্রাইভেসি মোড বন্ধ করুন (PII দেখান)"
                    : "Disable Privacy Mode (show PII)"
                  : locale === "bn"
                    ? "প্রাইভেসি মোড চালু করুন (PII ব্লার করুন)"
                    : "Enable Privacy Mode (blur PII)"
              }
              title={
                privacyMode
                  ? locale === "bn"
                    ? "PII ব্লার সক্রিয়"
                    : "PII blur active"
                  : locale === "bn"
                    ? "প্রাইভেসি মোড"
                    : "Privacy mode"
              }
              className={`hidden md:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border transition-colors shrink-0 cursor-pointer ${
                privacyMode
                  ? "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                  : "border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {privacyMode ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {/* 2. Portal Context Indicator */}
            <span className="hidden xl:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" aria-hidden="true" />
              {activePortalBadge}
            </span>

            {/* 3. Theme Switcher */}
            <div className="hidden sm:inline-flex shrink-0">{renderThemeControl(false)}</div>

            {/* 4. Language Toggle */}
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{dict.nav.languageSwitch}</span>
            </button>

            {/* 5. Primary Sovereign Emerald Action */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              aria-label={dict.nav.refresh}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{dict.nav.refresh}</span>
            </button>

            <button
              type="button"
              onClick={signOut}
              aria-label={dict.nav.signOut}
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--status-danger-border)] hover:text-[var(--status-danger)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">{dict.nav.signOut}</span>
            </button>
          </div>
        </header>

        {visiblePortalLinks.length > 1 ? (
          <nav
            aria-label="Connected Console Portals"
            className="flex flex-nowrap overflow-x-auto items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs sm:px-6"
          >
            {visiblePortalLinks.map((portal) => {
              const active = activeSection === portal.id;
              return (
                <button
                  key={portal.id}
                  type="button"
                  onClick={() => handleNavClick(portal.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative min-h-[36px] rounded-md border px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "border-[var(--border-strong)] bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                      : "border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {locale === "bn" ? portal.labelBn : portal.labelEn}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-[var(--accent-primary)]"
                    />
                  )}
                </button>
              );
            })}
            <span className="sr-only" aria-live="polite">
              {currentNavLabel}
            </span>
          </nav>
        ) : (
          <div aria-label="Connected Console Portals" className="sr-only" aria-live="polite">
            {currentNavLabel}
          </div>
        )}

        <main id="console-main" tabIndex={-1} className="flex-1 p-3.5 sm:p-6 gs-safe-bottom focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  );
}
