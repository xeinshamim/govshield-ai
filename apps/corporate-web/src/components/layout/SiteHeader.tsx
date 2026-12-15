'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Shield, X } from 'lucide-react';
import { SITE_BRAND } from '@/content/siteContent';
import { switchLocalePath, type SiteLocale } from '@/lib/i18n';

interface SiteHeaderProps {
  locale: SiteLocale;
}

export function SiteHeader({ locale }: SiteHeaderProps) {
  const pathname = usePathname() || `/${locale}`;
  const [mobileOpen, setMobileOpen] = useState(false);
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const primaryNav = [
    { href: `${prefix}/platform`, label: bn ? 'প্ল্যাটফর্ম' : 'Platform' },
    { href: `${prefix}/solutions`, label: bn ? 'সলিউশন' : 'Solutions' },
    { href: `${prefix}/technology`, label: bn ? 'টেকনোলজি' : 'Technology' },
    { href: `${prefix}/industries`, label: bn ? 'ইন্ডাস্ট্রি' : 'Industries' },
    { href: `${prefix}/security`, label: bn ? 'সিকিউরিটি' : 'Security' },
  ];

  const bnHref = switchLocalePath(pathname, 'bn');
  const enHref = switchLocalePath(pathname, 'en');

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#0A0F1E]/95 backdrop-blur-xs border-b border-slate-800/90">
      <div className="max-w-[1200px] h-full mx-auto px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          href={prefix}
          className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          <Shield className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden="true" />
          <span>{SITE_BRAND.wordmark}</span>
        </Link>

        {/* Zone 2: 5 Concise Single-Line Navigation Links */}
        <nav
          aria-label={bn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
          className="hidden lg:flex items-center gap-7 text-sm font-medium"
        >
          {primaryNav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  active
                    ? 'text-cyan-300 underline underline-offset-8 decoration-cyan-400'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher & Single Primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
            className="flex items-center p-0.5 bg-[#111827] border border-slate-800 rounded-md"
          >
            <Link
              href={bnHref}
              hrefLang="bn"
              aria-current={locale === 'bn' ? 'true' : undefined}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                locale === 'bn'
                  ? 'bg-[#162033] text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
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
                  ? 'bg-[#162033] text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              EN
            </Link>
          </div>

          <Link
            href={`${prefix}/contact`}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
          >
            {bn ? 'যোগাযোগ' : 'Contact'}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            aria-label={bn ? 'মেনু টগল করুন' : 'Toggle navigation menu'}
            className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-primary-nav"
          aria-label={bn ? 'মোবাইল নেভিগেশন' : 'Mobile navigation'}
          className="lg:hidden bg-[#0F172A] border-b border-slate-800 px-4 py-4 space-y-1 shadow-xl"
        >
          {[
            ...primaryNav,
            { href: `${prefix}/company`, label: bn ? 'কোম্পানি' : 'Company' },
            { href: `${prefix}/contact`, label: bn ? 'যোগাযোগ' : 'Contact' },
          ].map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`block min-h-[44px] px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : 'text-slate-300 hover:bg-[#162033] hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
