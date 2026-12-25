import React, { useEffect, useState } from 'react';
import { Menu, X, Mail, Lock, ShieldCheck } from 'lucide-react';
import {
  ROUTE_SEO,
  SITE_BRAND,
  SiteLocale,
  SitePageKey,
} from '../../localization/siteContent';
import { ThemeSwitcher } from '../../components/ui/PlatformPrimitives';
import { GovShieldMark } from '../../components/ui/GovShieldMark';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface SiteLayoutProps {
  locale: SiteLocale;
  pageKey: SitePageKey;
  isNotFound?: boolean;
  customTitle?: string;
  customDescription?: string;
  canonicalSuffixOverride?: string;
  onNavigate: (path: string) => void;
  onSwitchLocale: (nextLocale: SiteLocale) => void;
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({
  locale,
  pageKey,
  isNotFound = false,
  customTitle,
  customDescription,
  canonicalSuffixOverride,
  onNavigate,
  onSwitchLocale,
  children,
}) => {
  const bn = locale === 'bn';
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileNavRef = useFocusTrap<HTMLDivElement>(mobileOpen, () => setMobileOpen(false));

  const prefix = `/${locale}`;

  // Dynamic localized SEO metadata, Open Graph, Twitter cards, canonical, and hreflang updates
  useEffect(() => {
    const seo = ROUTE_SEO[pageKey];
    const resolvedTitle = isNotFound
      ? bn
        ? '৪০৪ — পৃষ্ঠাটি খুঁজে পাওয়া যায়নি | GovShield AI'
        : '404 — Page Not Found | GovShield AI'
      : customTitle || seo.title[locale];
    const resolvedDescription = customDescription || seo.description[locale];

    document.documentElement.lang = locale;
    document.title = resolvedTitle;

    const setMeta = (selector: string, attr: string, value: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        if (selector.includes('property=')) {
          const prop = selector.match(/property="([^"]+)"/)?.[1];
          if (prop) el.setAttribute('property', prop);
        } else if (selector.includes('name=')) {
          const name = selector.match(/name="([^"]+)"/)?.[1];
          if (name) el.setAttribute('name', name);
        }
        document.head.appendChild(el);
      }
      el.setAttribute(attr, value);
    };

    const setLink = (rel: string, href: string, hreflang?: string) => {
      const selector = hreflang
        ? `link[rel="${rel}"][hreflang="${hreflang}"]`
        : `link[rel="${rel}"]:not([hreflang])`;
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', rel);
        if (hreflang) el.setAttribute('hreflang', hreflang);
        document.head.appendChild(el);
      }
      el.setAttribute(attrHref(href), href);
    };

    function attrHref(_v: string) {
      return 'href';
    }

    const hostname = window.location.hostname;
    const isPreviewOrDevHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.run.app') ||
      hostname.endsWith('.local');
    const seoOrigin = isPreviewOrDevHost ? 'https://govshield.ai' : window.location.origin;
    const suffix =
      canonicalSuffixOverride !== undefined
        ? canonicalSuffixOverride
        : pageKey === 'home'
          ? ''
          : `/${pageKey}`;
    const canonicalUrl = isNotFound
      ? `${seoOrigin}${window.location.pathname}`
      : `${seoOrigin}/${locale}${suffix}`;
    const absoluteOgImage = `${seoOrigin}${SITE_BRAND.ogImage}`;

    setMeta('meta[name="robots"]', 'content', isNotFound ? 'noindex, nofollow' : 'index, follow');
    setMeta('meta[name="description"]', 'content', resolvedDescription);
    setMeta('meta[property="og:title"]', 'content', resolvedTitle);
    setMeta('meta[property="og:description"]', 'content', resolvedDescription);
    setMeta('meta[property="og:url"]', 'content', canonicalUrl);
    setMeta('meta[property="og:image"]', 'content', absoluteOgImage);
    setMeta('meta[property="og:image:type"]', 'content', 'image/jpeg');
    setMeta('meta[property="og:locale"]', 'content', locale === 'bn' ? 'bn_BD' : 'en_US');
    setMeta('meta[name="twitter:title"]', 'content', resolvedTitle);
    setMeta('meta[name="twitter:description"]', 'content', resolvedDescription);
    setMeta('meta[name="twitter:image"]', 'content', absoluteOgImage);

    setLink('canonical', canonicalUrl);
    if (!isNotFound) {
      setLink('alternate', `${seoOrigin}/bn${suffix}`, 'bn');
      setLink('alternate', `${seoOrigin}/en${suffix}`, 'en');
      setLink('alternate', `${seoOrigin}/en${suffix}`, 'x-default');
    }
  }, [bn, canonicalSuffixOverride, customDescription, customTitle, isNotFound, locale, pageKey]);

  const primaryNav: { key: SitePageKey; path: string; labelBn: string; labelEn: string }[] = [
    { key: 'platform', path: `${prefix}/platform`, labelBn: 'প্ল্যাটফর্ম', labelEn: 'Platform' },
    { key: 'solutions', path: `${prefix}/solutions`, labelBn: 'সলিউশন', labelEn: 'Solutions' },
    { key: 'products', path: `${prefix}/products`, labelBn: 'প্রোডাক্ট', labelEn: 'Products' },
    { key: 'industries', path: `${prefix}/industries`, labelBn: 'ইন্ডাস্ট্রি', labelEn: 'Industries' },
    { key: 'resources', path: `${prefix}/resources`, labelBn: 'রিসোর্স', labelEn: 'Resources' },
    { key: 'company', path: `${prefix}/company`, labelBn: 'আমাদের সম্পর্কে', labelEn: 'About' },
    { key: 'contact', path: `${prefix}/contact`, labelBn: 'যোগাযোগ', labelEn: 'Contact' },
  ];

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[var(--background)] text-[var(--text-primary)] flex flex-col selection:bg-[var(--accent-subtle)] selection:text-[var(--text-primary)] transition-colors">
      {/* WCAG 2.2 Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-[var(--accent-primary)] focus:text-[var(--accent-primary-fg)] focus:text-sm focus:font-semibold"
      >
        {bn ? 'মূল কন্টেন্টে যান' : 'Skip to main content'}
      </a>

      {/* Clean Enterprise Corporate Navigation */}
      <header className="sticky top-0 z-40 h-16 bg-[var(--surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Zone 1: Custom Faceted Brand Mark + Track B Environment Guardrail */}
          <div className="inline-flex items-center gap-2.5 min-w-0 shrink-0">
            <a
              href={prefix}
              onClick={(e) => handleLinkClick(e, prefix)}
              className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              <GovShieldMark className="w-6 h-6 shrink-0" />
              <span>{SITE_BRAND.wordmark}</span>
            </a>
            <span
              title={
                bn
                  ? 'ট্র্যাক B ডেভেলপমেন্ট ও স্যান্ডবক্স ওয়ার্কস্পেস (প্রোডাকশন ট্র্যাক A থেকে পৃথক)'
                  : 'Track B Development & Sandbox Workspace (distinct from live Track A production)'
              }
              className="hidden 2xl:inline-flex items-center px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[10px] font-mono font-medium uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap select-none"
            >
              SANDBOX / DEV HUB
            </span>
          </div>

          {/* Zone 2: Clean Single-Line Navigation Links — Neutral Active + 2px Sovereign Emerald Indicator */}
          <nav
            aria-label={bn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
            className="hidden xl:flex items-center gap-1 text-sm font-medium"
          >
            {primaryNav.map((item) => {
              const active =
                pageKey === item.key ||
                (item.key === 'platform' && (pageKey === 'capabilities' || pageKey === 'technology'));
              return (
                <a
                  key={item.key}
                  href={item.path}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`relative px-2.5 py-1.5 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--nav-active-bg)]/60'
                  }`}
                >
                  {bn ? item.labelBn : item.labelEn}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-2.5 right-2.5 h-0.5 rounded-full bg-[var(--accent-primary)]"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Theme -> Language -> Sign In -> Sovereign Emerald Primary CTA */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <ThemeSwitcher bn={bn} compact />
            </div>

            <div
              role="group"
              aria-label={bn ? 'ভাষা নির্বাচন করুন' : 'Select language'}
              className="inline-flex items-center p-0.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md shrink-0"
            >
              <button
                type="button"
                onClick={() => onSwitchLocale('bn')}
                aria-pressed={locale === 'bn'}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  locale === 'bn'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-subtle)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onSwitchLocale('en')}
                aria-pressed={locale === 'en'}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  locale === 'en'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-subtle)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                EN
              </button>
            </div>

            <a
              href={`${prefix}/sign-in`}
              onClick={(e) => handleLinkClick(e, `${prefix}/sign-in`)}
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                pageKey === 'sign-in'
                  ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--nav-active-bg)]/60'
              }`}
            >
              <span>{bn ? 'সাইন ইন' : 'Sign In'}</span>
            </a>

            <a
              href={`${prefix}/demo`}
              onClick={(e) => handleLinkClick(e, `${prefix}/demo`)}
              className="hidden sm:inline-flex items-center px-3.5 py-2 text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap shrink-0"
            >
              {bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}
            </a>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-site-nav"
              aria-label={
                mobileOpen
                  ? bn
                    ? 'মেনু বন্ধ করুন'
                    : 'Close menu'
                  : bn
                    ? 'মেনু খুলুন'
                    : 'Open menu'
              }
              className="xl:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--nav-active-bg)] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Navigation Drawer */}
        {mobileOpen && (
          <>
            <div
              className="fixed inset-0 top-16 bg-slate-950/55 backdrop-blur-xs z-30 xl:hidden"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div
              ref={mobileNavRef}
              id="mobile-site-nav"
              role="dialog"
              aria-modal="true"
              tabIndex={-1}
              aria-label={bn ? 'মোবাইল নেভিগেশন মেনু' : 'Mobile navigation menu'}
              className="relative z-40 xl:hidden bg-[var(--surface-elevated)] gs-card-elevated border-b border-[var(--border-subtle)] px-4 py-4 space-y-3 shadow-xl max-h-[calc(100dvh-4rem)] overflow-y-auto gs-safe-bottom focus:outline-none"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[10px] font-mono font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  SANDBOX / DEV HUB
                </span>
                <div className="sm:hidden">
                  <ThemeSwitcher bn={bn} compact />
                </div>
              </div>

              <nav aria-label={bn ? 'মোবাইল নেভিগেশন' : 'Mobile navigation'} className="space-y-1">
                {[
                  ...primaryNav,
                  { key: 'capabilities' as const, path: `${prefix}/capabilities`, labelBn: 'সক্ষমতা', labelEn: 'Capabilities' },
                  { key: 'security' as const, path: `${prefix}/security`, labelBn: 'সিকিউরিটি ও ট্রাস্ট', labelEn: 'Security & Trust' },
                ].map((item) => {
                  const active = pageKey === item.key;
                  return (
                    <a
                      key={item.key}
                      href={item.path}
                      aria-current={active ? 'page' : undefined}
                      onClick={(e) => handleLinkClick(e, item.path)}
                      className={`flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-md text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--nav-active-bg)]/60 hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{bn ? item.labelBn : item.labelEn}</span>
                      {active && (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]"
                        />
                      )}
                    </a>
                  );
                })}
                <a
                  href={`${prefix}/docs`}
                  onClick={(e) => handleLinkClick(e, `${prefix}/docs`)}
                  className="flex items-center px-3 py-2.5 min-h-[44px] rounded-md text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--nav-active-bg)]/60 hover:text-[var(--text-primary)]"
                >
                  {bn ? 'ডকুমেন্টেশন' : 'Documentation'}
                </a>
              </nav>

              <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={`${prefix}/sign-in`}
                  onClick={(e) => handleLinkClick(e, `${prefix}/sign-in`)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
                >
                  <Lock className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                  <span>{bn ? 'সাইন ইন' : 'Sign In'}</span>
                </a>
                <a
                  href={`${prefix}/demo`}
                  onClick={(e) => handleLinkClick(e, `${prefix}/demo`)}
                  className="inline-flex items-center justify-center px-4 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
                >
                  {bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}
                </a>
              </div>
            </div>
          </>
        )}
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Enterprise Institutional Footer */}
      <footer className="bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-t border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
            {/* Brand Column */}
            <div className="lg:col-span-4 space-y-4">
              <a
                href={prefix}
                onClick={(e) => handleLinkClick(e, prefix)}
                className="inline-flex items-center gap-2.5 text-base font-bold text-[var(--text-primary)]"
              >
                <GovShieldMark className="w-6 h-6 shrink-0" />
                <span>{SITE_BRAND.name}</span>
              </a>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-sm text-pretty">
                {SITE_BRAND.supportingStatement[locale]}
              </p>
              <div className="text-xs font-mono text-[var(--text-muted)] space-y-2 pt-1">
                <div>
                  <a
                    href={`mailto:${SITE_BRAND.email}`}
                    className="text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors inline-flex items-center gap-2"
                  >
                    <Mail className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    <span>{SITE_BRAND.email}</span>
                  </a>
                </div>
                <div>
                  <a
                    href={`mailto:${SITE_BRAND.securityEmail}`}
                    className="text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors inline-flex items-center gap-2"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    <span>{SITE_BRAND.securityEmail}</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Platform Column */}
            <div className="lg:col-span-2 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {bn ? 'প্ল্যাটফর্ম' : 'Platform'}
              </h2>
              <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                <li>
                  <a href={`${prefix}/platform`} onClick={(e) => handleLinkClick(e, `${prefix}/platform`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'প্ল্যাটফর্ম ওভারভিউ' : 'Platform Overview'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/capabilities`} onClick={(e) => handleLinkClick(e, `${prefix}/capabilities`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'সক্ষমতাসমূহ' : 'Capabilities'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/solutions`} onClick={(e) => handleLinkClick(e, `${prefix}/solutions`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'সলিউশন ও ডিপ্লয়মেন্ট' : 'Solutions'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/technology`} onClick={(e) => handleLinkClick(e, `${prefix}/technology`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'আর্কিটেকচার ও স্ট্যাক' : 'Architecture'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Products Column */}
            <div className="lg:col-span-3 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {bn ? 'প্রোডাক্ট' : 'Products'}
              </h2>
              <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                <li>
                  <a href={`${prefix}/products/soc-analyst-console`} onClick={(e) => handleLinkClick(e, `${prefix}/products/soc-analyst-console`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    SOC Analyst Console
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/products/ai-forensic-studio`} onClick={(e) => handleLinkClick(e, `${prefix}/products/ai-forensic-studio`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    AI Forensic Studio
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/products/ai-rule-builder`} onClick={(e) => handleLinkClick(e, `${prefix}/products/ai-rule-builder`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    AI Rule Builder
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/products/executive-ciso`} onClick={(e) => handleLinkClick(e, `${prefix}/products/executive-ciso`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    Executive CISO & Governance
                  </a>
                </li>
              </ul>
            </div>

            {/* Company, Resources & Trust Column */}
            <div className="lg:col-span-3 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {bn ? 'রিসোর্স ও ট্রাস্ট' : 'Company & Trust'}
              </h2>
              <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                <li>
                  <a href={`${prefix}/company`} onClick={(e) => handleLinkClick(e, `${prefix}/company`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'আমাদের সম্পর্কে' : 'About Us'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/industries`} onClick={(e) => handleLinkClick(e, `${prefix}/industries`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'ইন্ডাস্ট্রি' : 'Industries'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/resources`} onClick={(e) => handleLinkClick(e, `${prefix}/resources`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'রিসোর্স' : 'Resources'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/docs`} onClick={(e) => handleLinkClick(e, `${prefix}/docs`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'ডকুমেন্টেশন' : 'Documentation'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/security`} onClick={(e) => handleLinkClick(e, `${prefix}/security`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'সিকিউরিটি ও ট্রাস্ট' : 'Security & Trust'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/contact`} onClick={(e) => handleLinkClick(e, `${prefix}/contact`)} className="hover:text-[var(--accent-primary)] transition-colors">
                    {bn ? 'যোগাযোগ' : 'Contact'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/sign-in`} onClick={(e) => handleLinkClick(e, `${prefix}/sign-in`)} className="font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors">
                    {bn ? 'সিকিউর পোর্টাল সাইন ইন' : 'Secure Platform Sign In'}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Quiet Legal & Copyright Bar */}
          <div className="pt-8 border-t border-[var(--border-subtle)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
            <span>
              © 2026 GovShield AI Technologies. {bn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
            </span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href={`${prefix}/privacy`} onClick={(e) => handleLinkClick(e, `${prefix}/privacy`)} className="hover:text-[var(--text-primary)] transition-colors">
                {bn ? 'প্রাইভেসি পলিসি' : 'Privacy'}
              </a>
              <a href={`${prefix}/terms`} onClick={(e) => handleLinkClick(e, `${prefix}/terms`)} className="hover:text-[var(--text-primary)] transition-colors">
                {bn ? 'ব্যবহারের শর্তাবলি' : 'Terms'}
              </a>
              <a
                href={`${prefix}/responsible-disclosure`}
                onClick={(e) => handleLinkClick(e, `${prefix}/responsible-disclosure`)}
                className="hover:text-[var(--text-primary)] transition-colors"
              >
                {bn ? 'রেসপন্সিবল ডিসক্লোজার' : 'Responsible Disclosure'}
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
