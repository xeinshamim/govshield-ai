import React from 'react';
import Link from 'next/link';
import { GovShieldMark } from '@/components/ui/GovShieldMark';
import { SITE_BRAND } from '@/content/siteContent';
import type { SiteLocale } from '@/lib/i18n';

interface SiteFooterProps {
  locale: SiteLocale;
}

export function SiteFooter({ locale }: SiteFooterProps) {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--surface-secondary)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <Link
              href={prefix}
              className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-[var(--text-primary)]"
            >
              <GovShieldMark className="w-6 h-6 shrink-0" />
              <span>{SITE_BRAND.name}</span>
            </Link>
            <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-sm text-pretty">
              {SITE_BRAND.supportingStatement[locale]}
            </p>
            <div className="text-xs font-mono text-[var(--text-muted)] space-y-1 pt-1">
              <div>
                <a
                  href={`mailto:${SITE_BRAND.email}`}
                  className="hover:text-[var(--accent-primary)] transition-colors"
                >
                  {SITE_BRAND.email}
                </a>
              </div>
              <div>
                <a
                  href={`mailto:${SITE_BRAND.securityEmail}`}
                  className="hover:text-[var(--accent-primary)] transition-colors"
                >
                  {SITE_BRAND.securityEmail}
                </a>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              {bn ? 'প্ল্যাটফর্ম ও প্রোডাক্ট' : 'Platform & Products'}
            </h2>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li>
                <Link href={`${prefix}/platform`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'কোর মডিউল' : 'Platform Overview'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/products`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'প্রোডাক্ট স্যুট' : 'Product Suite'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/capabilities`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'সক্ষমতাসমূহ' : 'Capabilities'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/solutions`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'সলিউশন ও ডিপ্লয়মেন্ট' : 'Solutions'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/technology`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'টেকনোলজি স্ট্যাক' : 'Technology'}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              {bn ? 'প্রতিষ্ঠান ও রিসোর্স' : 'Company & Resources'}
            </h2>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li>
                <Link href={`${prefix}/industries`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'ইন্ডাস্ট্রি' : 'Industries'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/docs`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'টেকনিক্যাল ডকুমেন্টেশন' : 'Documentation Portal'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/resources`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'রিসোর্স ও হোয়াইটপেপার' : 'Resources & Briefs'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/security`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'সিকিউরিটি ও ট্রাস্ট' : 'Security & Trust'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/company`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'আমাদের সম্পর্কে' : 'About Company'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/demo`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'টেকনিক্যাল ডেমো' : 'Request a Demo'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/contact`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'যোগাযোগ' : 'Contact'}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              {bn ? 'আইনি ও পোর্টাল' : 'Legal & Portal'}
            </h2>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li>
                <Link href={`${prefix}/privacy`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy'}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/terms`} className="hover:text-[var(--accent-primary)] transition-colors">
                  {bn ? 'ব্যবহারের শর্তাবলি' : 'Terms of Service'}
                </Link>
              </li>
              <li>
                <Link
                  href={`${prefix}/responsible-disclosure`}
                  className="hover:text-[var(--accent-primary)] transition-colors"
                >
                  {bn ? 'রেসপন্সিবল ডিসক্লোজার' : 'Responsible Disclosure'}
                </Link>
              </li>
              <li>
                <Link
                  href={`${prefix}/sign-in`}
                  className="font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
                >
                  {bn ? 'সিকিউর পোর্টাল সাইন ইন' : 'Secure Platform Sign In'}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <span>
            © 2026 {SITE_BRAND.name}. {bn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
          </span>
          <span>
            {bn
              ? 'বাংলাদেশ · দক্ষিণ এশিয়া · উপসাগরীয় অঞ্চল · সেলফ-হোস্টেড জিরো-CDN'
              : 'Bangladesh · South Asia · Gulf Region · Self-Hosted Zero-CDN'}
          </span>
        </div>
      </div>
    </footer>
  );
}
