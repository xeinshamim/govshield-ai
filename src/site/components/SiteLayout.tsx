import React, { useEffect, useState } from 'react';
import { Menu, X, Shield, BookOpen, Server, Mail } from 'lucide-react';
import {
  ROUTE_SEO,
  SITE_BRAND,
  SiteLocale,
  SitePageKey,
} from '../../localization/siteContent';

interface SiteLayoutProps {
  locale: SiteLocale;
  pageKey: SitePageKey;
  isNotFound?: boolean;
  onNavigate: (path: string) => void;
  onSwitchLocale: (nextLocale: SiteLocale) => void;
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({
  locale,
  pageKey,
  isNotFound = false,
  onNavigate,
  onSwitchLocale,
  children,
}) => {
  const bn = locale === 'bn';
  const [mobileOpen, setMobileOpen] = useState(false);

  const prefix = `/${locale}`;

  // Dynamic localized SEO metadata, canonical, and hreflang updates
  useEffect(() => {
    const seo = ROUTE_SEO[pageKey];
    document.documentElement.lang = locale;
    document.title = isNotFound
      ? bn
        ? '৪০৪ — পৃষ্ঠাটি খুঁজে পাওয়া যায়নি | GovShield AI'
        : '404 — Page Not Found | GovShield AI'
      : seo.title[locale];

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
      el.setAttribute('href', href);
    };

    const origin = window.location.origin;
    const suffix = pageKey === 'home' ? '' : `/${pageKey}`;
    const canonicalUrl = isNotFound
      ? window.location.href.split('?')[0]
      : `${origin}/${locale}${suffix}`;
    const absoluteHeroImage = `${origin}${SITE_BRAND.heroImage}`;

    setMeta('meta[name="robots"]', 'content', isNotFound ? 'noindex, nofollow' : 'index, follow');
    setMeta('meta[name="description"]', 'content', seo.description[locale]);
    setMeta('meta[property="og:title"]', 'content', document.title);
    setMeta('meta[property="og:description"]', 'content', seo.description[locale]);
    setMeta('meta[property="og:url"]', 'content', canonicalUrl);
    setMeta('meta[property="og:image"]', 'content', absoluteHeroImage);
    setMeta('meta[property="og:locale"]', 'content', locale === 'bn' ? 'bn_BD' : 'en_US');
    setMeta('meta[name="twitter:title"]', 'content', document.title);
    setMeta('meta[name="twitter:description"]', 'content', seo.description[locale]);
    setMeta('meta[name="twitter:image"]', 'content', absoluteHeroImage);

    setLink('canonical', canonicalUrl);
    if (!isNotFound && pageKey !== 'privacy' && pageKey !== 'terms') {
      setLink('alternate', `${origin}/bn${suffix}`, 'bn');
      setLink('alternate', `${origin}/en${suffix}`, 'en');
      setLink('alternate', `${origin}/bn${suffix}`, 'x-default');
    }
  }, [bn, isNotFound, locale, pageKey]);

  const primaryNav: { key: SitePageKey; path: string; labelBn: string; labelEn: string }[] = [
    { key: 'platform', path: `${prefix}/platform`, labelBn: 'প্ল্যাটফর্ম', labelEn: 'Platform' },
    { key: 'solutions', path: `${prefix}/solutions`, labelBn: 'সলিউশন', labelEn: 'Solutions' },
    { key: 'technology', path: `${prefix}/technology`, labelBn: 'টেকনোলজি', labelEn: 'Technology' },
    { key: 'industries', path: `${prefix}/industries`, labelBn: 'ইন্ডাস্ট্রি', labelEn: 'Industries' },
    { key: 'security', path: `${prefix}/security`, labelBn: 'সিকিউরিটি', labelEn: 'Security' },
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
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {/* WCAG Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-cyan-500 focus:text-slate-950 focus:text-sm focus:font-semibold"
      >
        {bn ? 'মূল কন্টেন্টে যান' : 'Skip to main content'}
      </a>

      {/* Top Navigation Header — Disciplined 3-Zone Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#0B1120]/90 backdrop-blur-md border-b border-slate-800/80 transition-colors">
        <div className="max-w-[1200px] h-full mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark with Sovereign Indicator */}
          <a
            href={prefix}
            onClick={(e) => handleLinkClick(e, prefix)}
            className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 group"
          >
            <Shield className="w-5 h-5 text-cyan-400 shrink-0 transition-transform group-hover:scale-105" aria-hidden="true" />
            <span className="flex items-center gap-2">
              <span>{SITE_BRAND.wordmark}</span>
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-cyan-950/70 border border-cyan-800/50 text-cyan-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Sovereign
              </span>
            </span>
          </a>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav
            aria-label={bn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
            className="hidden lg:flex items-center gap-6 xl:gap-7 text-sm font-medium"
          >
            {primaryNav.map((item) => {
              const active = pageKey === item.key;
              return (
                <a
                  key={item.key}
                  href={item.path}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-cyan-300 font-semibold underline underline-offset-8 decoration-cyan-400 decoration-2'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {bn ? item.labelBn : item.labelEn}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Language Toggle, Dual Live Portals & Primary Action */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div
              role="group"
              aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
              className="flex items-center p-0.5 bg-[#111827] border border-slate-800 rounded-md shrink-0"
            >
              <button
                type="button"
                onClick={() => onSwitchLocale('bn')}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  locale === 'bn'
                    ? 'bg-[#162033] text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onSwitchLocale('en')}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  locale === 'en'
                    ? 'bg-[#162033] text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>

            <a
              href="/docs"
              onClick={(e) => handleLinkClick(e, '/docs')}
              className="hidden 2xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border border-slate-800 bg-[#111827] text-slate-300 hover:text-cyan-300 hover:border-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>{bn ? 'ম্যানুয়াল' : 'Manual'}</span>
            </a>

            <a
              href="/console"
              onClick={(e) => handleLinkClick(e, '/console')}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border border-cyan-500/40 bg-cyan-950/30 text-cyan-200 hover:bg-cyan-900/40 hover:text-cyan-100 hover:border-cyan-400/70 transition-colors whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
            </a>

            <a
              href="/command"
              onClick={(e) => handleLinkClick(e, '/command')}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border border-emerald-500/40 bg-emerald-950/30 text-emerald-200 hover:bg-emerald-900/40 hover:text-emerald-100 hover:border-emerald-400/70 transition-colors whitespace-nowrap shrink-0"
            >
              <Server className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
            </a>

            <a
              href={`${prefix}/contact`}
              onClick={(e) => handleLinkClick(e, `${prefix}/contact`)}
              className="hidden sm:inline-flex items-center px-3.5 py-1.5 text-xs font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              {bn ? 'যোগাযোগ' : 'Contact'}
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
              className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-slate-800/60 cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer & Overlay */}
        {mobileOpen && (
          <>
            <div
              className="fixed inset-0 top-16 bg-black/60 backdrop-blur-xs z-30 lg:hidden"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div
              id="mobile-site-nav"
              className="relative z-40 lg:hidden bg-[#0F172A] border-b border-slate-800 px-4 py-4 space-y-2 shadow-2xl max-h-[calc(100vh-4rem)] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pb-2 border-b border-slate-800">
                <a
                  href="/console"
                  onClick={(e) => handleLinkClick(e, '/console')}
                  className="flex items-center gap-2 px-3 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/25 transition-colors"
                >
                  <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>{bn ? 'Enterprise SOC Console (লাইভ প্রিভিউ)' : 'Enterprise SOC Console (Live Preview)'}</span>
                </a>
                <a
                  href="/command"
                  onClick={(e) => handleLinkClick(e, '/command')}
                  className="flex items-center gap-2 px-3 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                >
                  <Server className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{bn ? 'National Command Portal (লাইভ কমান্ড)' : 'National Command Portal (Live Command)'}</span>
                </a>
              </div>
              <a
                href="/docs"
                onClick={(e) => handleLinkClick(e, '/docs')}
                className="flex items-center gap-2 px-3 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-200 hover:text-white hover:border-slate-600 transition-colors"
              >
                <BookOpen className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{bn ? 'ইউজার ম্যানুয়াল ও হেল্প সেন্টার' : 'User Manual & Help Center'}</span>
              </a>
              <div className="pt-1 space-y-1">
                {[
                  ...primaryNav,
                  { key: 'company' as const, path: `${prefix}/company`, labelBn: 'কোম্পানি', labelEn: 'Company' },
                  { key: 'contact' as const, path: `${prefix}/contact`, labelBn: 'যোগাযোগ', labelEn: 'Contact' },
                ].map((item) => (
                  <a
                    key={item.key}
                    href={item.path}
                    onClick={(e) => handleLinkClick(e, item.path)}
                    className={`flex items-center px-3 py-2.5 min-h-[44px] rounded-md text-sm font-medium transition-colors ${
                      pageKey === item.key
                        ? 'bg-cyan-500/15 text-cyan-300 font-semibold'
                        : 'text-slate-300 hover:bg-[#162033] hover:text-white'
                    }`}
                  >
                    {bn ? item.labelBn : item.labelEn}
                  </a>
                ))}
              </div>
            </div>
          </>
        )}
      </header>

      {/* Page Main Content */}
      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-slate-800 bg-[#090E1A]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
            {/* Col 1: Brand & Contact Identity */}
            <div className="lg:col-span-4 space-y-3.5">
              <a
                href={prefix}
                onClick={(e) => handleLinkClick(e, prefix)}
                className="inline-flex items-center gap-2 text-base font-bold text-slate-100"
              >
                <Shield className="w-5 h-5 text-cyan-400" aria-hidden="true" />
                <span>{SITE_BRAND.name}</span>
              </a>
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                {SITE_BRAND.supportingStatement[locale]}
              </p>
              <div className="text-xs font-mono text-slate-400 space-y-1.5 pt-1">
                <div>
                  <a
                    href={`mailto:${SITE_BRAND.email}`}
                    className="text-slate-300 hover:text-cyan-300 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-cyan-400/80 shrink-0" />
                    <span>{SITE_BRAND.email}</span>
                  </a>
                </div>
                <div>
                  <a
                    href={`mailto:${SITE_BRAND.securityEmail}`}
                    className="text-slate-300 hover:text-emerald-300 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Shield className="w-3.5 h-3.5 text-emerald-400/80 shrink-0" />
                    <span>{SITE_BRAND.securityEmail}</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Col 2: Platform Architecture */}
            <div className="lg:col-span-2 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                {bn ? 'প্ল্যাটফর্ম' : 'Platform'}
              </h2>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <a href={`${prefix}/platform`} onClick={(e) => handleLinkClick(e, `${prefix}/platform`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'কোর মডিউল' : 'Core Modules'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/solutions`} onClick={(e) => handleLinkClick(e, `${prefix}/solutions`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'সলিউশন ও ডিপ্লয়মেন্ট' : 'Solutions & DR'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/technology`} onClick={(e) => handleLinkClick(e, `${prefix}/technology`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'টেকনোলজি স্ট্যাক' : 'Technology Stack'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/platform`} onClick={(e) => handleLinkClick(e, `${prefix}/platform`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'আর্কিটেকচার এক্সপ্লোরার' : 'Layer Explorer'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 3: Company & Trust */}
            <div className="lg:col-span-3 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                {bn ? 'প্রতিষ্ঠান ও সিকিউরিটি' : 'Company & Trust'}
              </h2>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <a href={`${prefix}/industries`} onClick={(e) => handleLinkClick(e, `${prefix}/industries`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'সুরক্ষিত খাতসমূহ (CII)' : 'Industries Served'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/security`} onClick={(e) => handleLinkClick(e, `${prefix}/security`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'সিকিউরিটি-বাই-ডিজাইন' : 'Security Architecture'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/security`} onClick={(e) => handleLinkClick(e, `${prefix}/security`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'রেসপন্সিবল ডিসক্লোজার' : 'Responsible Disclosure'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/company`} onClick={(e) => handleLinkClick(e, `${prefix}/company`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'কোম্পানি ও গভর্নেন্স' : 'About Company'}
                  </a>
                </li>
                <li>
                  <a href={`${prefix}/contact`} onClick={(e) => handleLinkClick(e, `${prefix}/contact`)} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'যোগাযোগ ও ব্রিফিং' : 'Contact & Engagement'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 4: Operations & Secure Portals */}
            <div className="lg:col-span-3 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                {bn ? 'গভর্নেন্স ও সিকিউর পোর্টাল' : 'Governance & Portals'}
              </h2>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <a href="/privacy" onClick={(e) => handleLinkClick(e, '/privacy')} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy'}
                  </a>
                </li>
                <li>
                  <a href="/terms" onClick={(e) => handleLinkClick(e, '/terms')} className="hover:text-cyan-300 transition-colors">
                    {bn ? 'ব্যবহারের শর্তাবলি' : 'Terms of Service'}
                  </a>
                </li>
                <li className="pt-2 border-t border-slate-800/80">
                  <a href="/docs" onClick={(e) => handleLinkClick(e, '/docs')} className="text-xs font-semibold text-slate-300 hover:text-cyan-300 transition-colors flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{bn ? 'ইউজার ম্যানুয়াল ও হেল্প সেন্টার →' : 'User Manual & Help Center →'}</span>
                  </a>
                </li>
                <li className="pt-1">
                  <a href="/console" onClick={(e) => handleLinkClick(e, '/console')} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 transition-colors flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{bn ? 'Enterprise SOC Console (লাইভ অ্যাক্সেস) →' : 'Enterprise SOC Console (Live Access) →'}</span>
                  </a>
                </li>
                <li className="pt-1">
                  <a href="/command" onClick={(e) => handleLinkClick(e, '/command')} className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 transition-colors flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{bn ? 'National Command Portal (লাইভ কমান্ড) →' : 'National Command Portal (Live Command) →'}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar with Sovereign Trust Assurance */}
          <div className="pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <span>© 2026 GovShield AI Technologies. {bn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}</span>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                <span>{bn ? '১০০% অন-প্রেমিস ডেটা রেসিডেন্সি' : '100% On-Premises'}</span>
              </span>
              <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
              <span>{bn ? 'জিরো ক্লাউড ইগ্রেস' : 'Zero Cloud Egress'}</span>
              <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
              <span>{bn ? 'বাংলাদেশ · দক্ষিণ এশিয়া' : 'Bangladesh · Sovereign Core'}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
