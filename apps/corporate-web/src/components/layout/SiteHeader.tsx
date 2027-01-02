'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Monitor, Moon, Sun, X } from 'lucide-react';
import { GovShieldMark } from '@/components/ui/GovShieldMark';
import { SITE_BRAND } from '@/content/siteContent';
import { switchLocalePath, type SiteLocale } from '@/lib/i18n';
import { useFocusTrap } from '@/hooks/useFocusTrap';

const CANONICAL_THEME_KEY = 'govshield_theme_mode';
const LEGACY_CORPORATE_THEME_KEY = 'govshield_corporate_theme';

interface SiteHeaderProps {
  locale: SiteLocale;
}

export function SiteHeader({ locale }: SiteHeaderProps) {
  const pathname = usePathname() || `/${locale}`;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [themePref, setThemePref] = useState<'dark' | 'light' | 'system'>('dark');
  const [systemTheme, setSystemTheme] = useState<'dark' | 'light'>('dark');
  const resolvedTheme = themePref === 'system' ? systemTheme : themePref;
  const bn = locale === 'bn';
  const prefix = `/${locale}`;
  const mobileNavRef = useFocusTrap<HTMLElement>(mobileOpen, () => setMobileOpen(false));

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    try {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      setSystemTheme(media.matches ? 'dark' : 'light');
      const saved =
        window.localStorage.getItem(CANONICAL_THEME_KEY) ||
        window.localStorage.getItem(LEGACY_CORPORATE_THEME_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setThemePref(saved);
      }
      const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    try {
      window.localStorage.setItem(CANONICAL_THEME_KEY, themePref);
      window.localStorage.setItem(LEGACY_CORPORATE_THEME_KEY, themePref);
    } catch {
      // Ignore storage restrictions
    }
  }, [resolvedTheme, themePref]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const primaryNav = [
    { href: `${prefix}/platform`, label: bn ? 'প্ল্যাটফর্ম' : 'Platform' },
    { href: `${prefix}/products`, label: bn ? 'প্রোডাক্ট' : 'Products' },
    { href: `${prefix}/solutions`, label: bn ? 'সলিউশন' : 'Solutions' },
    { href: `${prefix}/industries`, label: bn ? 'ইন্ডাস্ট্রি' : 'Industries' },
    { href: `${prefix}/security`, label: bn ? 'সিকিউরিটি' : 'Security' },
    { href: `${prefix}/docs`, label: bn ? 'ডকুমেন্টেশন' : 'Docs' },
    { href: `${prefix}/resources`, label: bn ? 'রিসোর্স' : 'Resources' },
  ];

  const bnHref = switchLocalePath(pathname, 'bn');
  const enHref = switchLocalePath(pathname, 'en');

  return (
    <header className="sticky top-0 z-40 h-16 bg-[var(--background)]/95 backdrop-blur-xs border-b border-[var(--border-subtle)]">
      <div className="max-w-7xl h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
        {/* Zone 1: Custom Faceted Brand Mark & Wordmark */}
        <Link
          href={prefix}
          className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0"
        >
          <GovShieldMark className="w-6 h-6 shrink-0" />
          <span>{SITE_BRAND.wordmark}</span>
        </Link>

        {/* Zone 2: 5 Concise Single-Line Navigation Links — Neutral Active + 2px Sovereign Emerald Indicator */}
        <nav
          aria-label={bn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
          className="hidden lg:flex items-center gap-1.5 text-sm font-medium"
        >
          {primaryNav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative px-3 py-2 rounded-md whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  active
                    ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--nav-active-bg)]/60'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[var(--accent-primary)]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Theme Switcher -> Language Switcher -> Single Sovereign Emerald Primary CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label={bn ? 'থিম নির্বাচন করুন' : 'Select theme mode'}
            className="hidden sm:inline-flex items-center p-0.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md"
          >
            {(
              [
                { id: 'light', label: bn ? 'লাইট' : 'Light', icon: Sun },
                { id: 'dark', label: bn ? 'ডার্ক' : 'Dark', icon: Moon },
                { id: 'system', label: bn ? 'সিস্টেম' : 'System', icon: Monitor },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = themePref === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setThemePref(opt.id)}
                  aria-pressed={active}
                  aria-label={opt.label}
                  title={opt.label}
                  className={`inline-flex items-center justify-center rounded px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
            className="flex items-center p-0.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md"
          >
            <Link
              href={bnHref}
              hrefLang="bn"
              aria-current={locale === 'bn' ? 'true' : undefined}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                locale === 'bn'
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-subtle)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              বাংলা
            </Link>
            <Link
              href={enHref}
              hrefLang="en"
              aria-current={locale === 'en' ? 'true' : undefined}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                locale === 'en'
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-subtle)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              EN
            </Link>
          </div>

          <Link
            href={`${prefix}/contact`}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            {bn ? 'যোগাযোগ' : 'Contact'}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            aria-label={bn ? 'মেনু টগল করুন' : 'Toggle navigation menu'}
            className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--nav-active-bg)] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 top-16 z-30 bg-black/55 backdrop-blur-[1px] lg:hidden"
          />
          <nav
            ref={mobileNavRef}
            id="mobile-primary-nav"
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            aria-label={bn ? 'মোবাইল নেভিগেশন' : 'Mobile navigation'}
            className="relative z-40 lg:hidden bg-[var(--surface-elevated)] gs-card-elevated border-b border-[var(--border-subtle)] px-4 py-4 space-y-1 shadow-xl max-h-[calc(100dvh-4rem)] overflow-y-auto gs-safe-bottom focus:outline-none"
          >
            {[
              ...primaryNav,
              { href: `${prefix}/capabilities`, label: bn ? 'সক্ষমতা' : 'Capabilities' },
              { href: `${prefix}/technology`, label: bn ? 'টেকনোলজি' : 'Technology' },
              { href: `${prefix}/company`, label: bn ? 'কোম্পানি' : 'Company' },
              { href: `${prefix}/demo`, label: bn ? 'ডেমো অনুরোধ' : 'Request a Demo' },
              { href: `${prefix}/contact`, label: bn ? 'যোগাযোগ' : 'Contact' },
              { href: `${prefix}/sign-in`, label: bn ? 'সাইন ইন' : 'Sign In' },
            ].map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center justify-between min-h-[44px] px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--nav-active-bg)]/60 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]"
                    />
                  )}
                </Link>
              );
            })}

            <div className="sm:hidden pt-3 mt-2 border-t border-[var(--border-subtle)] flex items-center justify-between px-3">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {bn ? 'থিম মোড' : 'Theme mode'}
              </span>
              <div
                role="group"
                aria-label={bn ? 'থিম নির্বাচন করুন' : 'Select theme mode'}
                className="inline-flex items-center p-0.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md"
              >
                {(
                  [
                    { id: 'light', label: bn ? 'লাইট' : 'Light', icon: Sun },
                    { id: 'dark', label: bn ? 'ডার্ক' : 'Dark', icon: Moon },
                    { id: 'system', label: bn ? 'সিস্টেম' : 'System', icon: Monitor },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = themePref === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setThemePref(opt.id)}
                      aria-pressed={active}
                      aria-label={opt.label}
                      title={opt.label}
                      className={`inline-flex items-center justify-center rounded min-w-[44px] min-h-[44px] text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--surface)] text-[var(--text-primary)] ring-1 ring-[var(--border-subtle)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
