'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileDown, Server } from 'lucide-react';
import {
  CORE_MODULES,
  ENGAGEMENT_MODELS,
  INDUSTRIES_LIST,
  LEADERSHIP_ROLES,
  SITE_BRAND,
  THREAT_LANDSCAPE_ITEMS,
  TRUST_PILLARS,
} from '@/content/siteContent';
import type { SiteLocale } from '@/lib/i18n';
import type { EngagementTrack } from '@/lib/contactSchema';
import { ArchitectureExplorer } from './ArchitectureExplorer';
import { ContactForm } from './ContactForm';
import { LivePlatformStatusStrip } from './LivePlatformStatusStrip';
import { Container } from '@/components/ui/Container';
import { MetaStrip } from '@/components/ui/MetaStrip';
import { SectionHeader } from '@/components/ui/SectionHeader';

interface HomeViewProps {
  locale: SiteLocale;
}

export function HomeView({ locale }: HomeViewProps) {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;
  const [selectedTrack, setSelectedTrack] = useState<EngagementTrack>('general');
  const [heroImgError, setHeroImgError] = useState(false);

  const handleRequestQuote = (track: EngagementTrack) => {
    setSelectedTrack(track);
    const el = document.getElementById('home-contact');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="bg-[var(--background)] divide-y divide-[var(--border-subtle)] min-w-0">
      {/* Editorial Hero + Unobstructed Documentary Photograph */}
      <section className="bg-[var(--surface)] pt-12 sm:pt-16 lg:pt-24 pb-14 sm:pb-20">
        <Container className="space-y-10 sm:space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-8 space-y-5">
              <div className="text-xs sm:text-sm font-medium text-[var(--accent-primary)]">
                {bn
                  ? 'সার্বভৌম মানব-অনুমোদিত সাইবার প্রতিরক্ষা · বাংলাদেশ'
                  : 'Sovereign Human-Authorized Cyber Defense · Bangladesh'}
              </div>

              <h1 className="text-[clamp(2.15rem,4.8vw,4.15rem)] font-semibold leading-[1.04] tracking-[-0.032em] text-[var(--text-primary)] text-balance">
                {SITE_BRAND.tagline[locale]}
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-[1.6] max-w-[58ch] text-pretty">
                {SITE_BRAND.supportingStatement[locale]}
              </p>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <p className="text-sm text-[var(--text-secondary)] leading-[1.68] text-pretty">
                {bn
                  ? 'ব্যাংক, সরকারি প্রতিষ্ঠান ও ক্রিটিক্যাল ন্যাশনাল ইনফ্রাস্ট্রাকচারের জন্য কানেক্টেড অন-প্রেমিস ও সম্পূর্ণ এয়ার-গ্যাপড সাইবার প্রতিরক্ষা আর্কিটেকচার।'
                  : 'Connected on-premises and air-gapped cyber defense architecture engineered for banks, government institutions, and critical national infrastructure.'}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleRequestQuote('pilot_poc')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-3 text-sm font-semibold rounded-[var(--radius-sm)] bg-[var(--text-primary)] text-[var(--background)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  {bn ? 'আর্কিটেকচার ব্রিফিং অনুরোধ' : 'Request Architecture Briefing'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <Link
                  href={`${prefix}/platform`}
                  className="inline-flex items-center min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors whitespace-nowrap"
                >
                  {bn ? 'প্ল্যাটফর্ম আর্কিটেকচার' : 'Platform Architecture'}
                </Link>
              </div>
            </div>
          </div>

          <figure className="space-y-2.5">
            <div className="gs-dark-terminal relative w-full aspect-16/10 sm:aspect-16/9 lg:aspect-21/9 rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-subtle)] bg-[var(--code-bg)]">
              {!heroImgError ? (
                <img
                  src={SITE_BRAND.heroImage}
                  width={1280}
                  height={720}
                  decoding="async"
                  fetchPriority="high"
                  alt={
                    bn
                      ? 'GovShield AI সার্বভৌম অন-প্রেমিস ডেটা সেন্টার ও সিকিউরিটি অপারেশনস'
                      : 'GovShield AI sovereign on-premises security operations engineering center'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[var(--code-header-bg)] text-stone-400">
                  <Server className="w-10 h-10 text-stone-400" aria-hidden="true" />
                  <span className="text-xs font-mono">GovShield AI Sovereign Infrastructure</span>
                </div>
              )}
            </div>
            <figcaption className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                {bn
                  ? 'অন-প্রেমিস ও এয়ার-গ্যাপড সার্বভৌম প্রতিরক্ষা প্রোফাইল'
                  : 'Connected On-Premises & Air-Gapped Sovereign Profiles'}
              </span>
              <span className="font-mono text-[var(--text-secondary)]">
                {bn ? 'শূন্য বাধ্যতামূলক ক্লাউড ইগ্রেস' : 'Zero Mandatory Cloud Egress'}
              </span>
            </figcaption>
          </figure>

          <MetaStrip
            className="pt-4"
            items={[
              bn ? 'গ্রাহক-নিয়ন্ত্রিত অন-প্রেমিস ও এয়ার-গ্যাপড' : 'Customer-Controlled On-Premises & Air-Gapped',
              bn ? 'লোকাল AI ইনফারেন্স (vLLM / Ollama)' : 'Local AI Inference (vLLM / Ollama)',
              bn ? 'টার্গেট: <২% CPU / <১০০MB RAM' : 'Design Target: <2% CPU / <100MB RAM',
              bn ? 'বাংলা ও ইংরেজি ফরেনসিক রিপোর্ট' : 'Bilingual BN/EN Forensic Reporting',
            ]}
          />

          <LivePlatformStatusStrip locale={locale} />
        </Container>
      </section>

      {/* Sovereign Cybersecurity Introduction */}
      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-2.5">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                {bn ? 'কেন সার্বভৌম সাইবার প্রতিরক্ষা' : 'Why Sovereign Cyber Defense'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] leading-[1.15] text-balance">
                {bn
                  ? 'বিদেশি ক্লাউড নির্ভরতা ছাড়াই জাতীয় ও আর্থিক নেটওয়ার্কের পূর্ণ নিয়ন্ত্রণ'
                  : 'Complete operational control without external cloud dependency.'}
              </h2>
            </div>
            <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-[var(--text-secondary)] leading-[1.68] max-w-[65ch] text-pretty">
              <p>
                {bn
                  ? 'GovShield AI Technologies একটি স্বতন্ত্র, অন-প্রেমিস ও এয়ার-গ্যাপড সাইবার প্রতিরক্ষা প্ল্যাটফর্ম নির্মাণ করছে—যা বিশেষভাবে বাংলাদেশের ব্যাংক, সরকারি মন্ত্রণালয় এবং ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের বাস্তব নিরাপত্তা, নিয়ন্ত্রক নীতিমালা ও ডেটা সার্বভৌমত্বের চাহিদা পূরণে ডিজাইন করা।'
                  : 'GovShield AI Technologies is engineering a sovereign, human-authorized on-premises and air-gapped cyber defense platform purpose-built for the security, compliance, and data residency mandates of Bangladesh banks, government agencies, and critical infrastructure.'}
              </p>
              <p className="text-[var(--text-muted)]">
                {bn
                  ? 'আমাদের ২৪ মাসের প্রকৌশল রোডম্যাপ ধাপে ধাপে স্বচ্ছভাবে বাস্তবায়িত হচ্ছে—কর্পোরেট ওয়েবসাইট ও আর্কিটেকচার ফাউন্ডেশন থেকে শুরু করে কোর এন্ডপয়েন্ট এজেন্ট, Sigma ডিটেকশন, লোকাল AI ও অনুমোদিত পাইলট ভ্যালিডেশন পর্যন্ত।'
                  : 'Our 24-month engineering program advances through verifiable acceptance gates—moving methodically from architectural foundation to core endpoint telemetry, Sigma detection, local AI intelligence, independent testing, and authorized pilot deployments.'}
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* Inverted Obsidian Threat Landscape Band */}
      <section className="gs-dark-terminal py-16 sm:py-24">
        <Container className="space-y-12">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-medium text-[var(--accent-primary)]">
              {bn ? 'আঞ্চলিক থ্রেট ল্যান্ডস্কেপ' : 'Regional Threat Landscape'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-stone-100 leading-[1.15] text-balance">
              {bn
                ? 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের ৪টি প্রধান হুমকি ও প্রতিরক্ষা নকশা'
                : 'Four Core Threat Vectors Facing Critical Infrastructure'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 border-t border-stone-800 pt-10">
            {THREAT_LANDSCAPE_ITEMS.map((item) => (
              <article
                key={item.index}
                className="space-y-4 pb-8 border-b border-stone-800 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-stone-400 tabular-nums">{item.index}</div>
                  <h3 className="text-lg font-semibold text-stone-100 leading-snug">
                    {item.title[locale]}
                  </h3>
                  <p className="text-sm text-stone-300 leading-[1.68] max-w-[62ch] text-pretty">
                    {item.description[locale]}
                  </p>
                </div>
                <div className="pt-3 text-xs font-mono text-[var(--accent-primary)]">
                  {item.defense[locale]}
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Four Core Product Modules — Editorial Ledger */}
      <section className="py-16 sm:py-24">
        <Container className="space-y-10">
          <SectionHeader
            kicker={bn ? 'কোর প্রতিরক্ষা মডিউল' : 'Core Product Modules'}
            title={
              bn
                ? 'সমন্বিত এন্ডপয়েন্ট থেকে লোকাল AI ফরেনসিক্স'
                : 'Unified Architecture from Endpoint Telemetry to Local AI'
            }
            actionHref={`${prefix}/platform`}
            actionLabel={
              bn ? 'সম্পূর্ণ প্ল্যাটফর্ম স্পেসিফিকেশন →' : 'Full Platform Specifications →'
            }
          />
          <div className="border-y border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
            {CORE_MODULES.map((mod, idx) => (
              <article
                key={mod.id}
                className="py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10"
              >
                <div className="lg:col-span-5 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    <span className="text-[var(--accent-primary)] font-semibold">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">/</span>
                    <span>{mod.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{mod.stage[locale]}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)] leading-snug">
                    {mod.headline[locale]}
                  </h3>
                  <div className="text-xs font-mono text-[var(--text-muted)]">{mod.techLine}</div>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.68] max-w-[65ch] text-pretty">
                    {mod.summary[locale]}
                  </p>
                  <ul className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
                    {mod.capabilities.map((cap, cIdx) => (
                      <li key={cIdx} className="flex items-start gap-3">
                        <span className="text-[var(--accent-primary)] font-mono shrink-0" aria-hidden="true">
                          —
                        </span>
                        <span>{cap[locale]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Platform Architecture + Connected & Air-Gapped Profiles */}
      <section className="bg-[var(--surface)] py-16 sm:py-24">
        <Container className="space-y-10">
          <SectionHeader
            kicker={
              bn
                ? 'প্ল্যাটফর্ম আর্কিটেকচার ও ডুয়াল ডিপ্লয়মেন্ট'
                : 'Platform Architecture & Dual Deployment'
            }
            title={
              bn
                ? 'একই কোডবেসে কানেক্টেড অন-প্রেমিস ও এয়ার-গ্যাপড প্রতিরক্ষা'
                : 'Connected On-Premises and Air-Gapped Deployment from One Codebase'
            }
            actionHref={`${prefix}/solutions`}
            actionLabel={bn ? 'ডিপ্লয়মেন্ট ও পাইলট গাইড →' : 'Deployment & Pilot Guide →'}
          />
          <ArchitectureExplorer locale={locale} showProfiles />
          <div className="border-t border-[var(--border-subtle)] pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[var(--accent-primary)]">
                {bn ? 'টেকনিক্যাল রেফারেন্স PDF · v2.0' : 'Technical Reference PDF · v2.0'}
              </div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {bn
                  ? 'GovShield AI সার্বভৌম আর্কিটেকচার হোয়াইটপেপার (৬ পৃষ্ঠা)'
                  : 'GovShield AI Sovereign Architecture Whitepaper (6 Pages)'}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {bn
                  ? 'Z1–Z4 ট্রাস্ট জোন, eBPF/Windows কালেক্টর, PostgreSQL RLS, RFC 6962 WORM, প্যাসিভ OT ও কমপ্লায়েন্স রোডম্যাপ।'
                  : 'Z1–Z4 trust zones, eBPF/Windows collectors, PostgreSQL RLS, RFC 6962 WORM, passive OT interlocks, and honest compliance roadmap.'}
              </p>
            </div>
            <a
              href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
              download="GovShield-AI-Architecture-Whitepaper.pdf"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--background)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bn ? 'হোয়াইটপেপার ডাউনলোড (PDF)' : 'Download Whitepaper (PDF)'}</span>
            </a>
          </div>
        </Container>
      </section>

      {/* Industries Served — Unboxed Editorial Columns */}
      <section className="py-16 sm:py-24">
        <Container className="space-y-12">
          <SectionHeader
            kicker={bn ? 'ইন্ডাস্ট্রি ও খাতসমূহ' : 'Industries Served'}
            title={
              bn
                ? 'উচ্চ-নিরাপত্তা ও নিয়ন্ত্রিত প্রতিষ্ঠানের জন্য নির্মিত'
                : 'Engineered for High-Assurance & Regulated Institutions'
            }
            actionHref={`${prefix}/industries`}
            actionLabel={bn ? 'খাতভিত্তিক বিস্তারিত →' : 'Sector Briefs →'}
          />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-10 gap-y-10">
            {INDUSTRIES_LIST.map((sector) => (
              <article
                key={sector.id}
                className="border-t border-[var(--border-default)] pt-6 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-3">
                  <div className="text-xs font-mono text-[var(--accent-primary)]">
                    {sector.id === 'banking'
                      ? bn
                        ? 'আর্থিক খাত'
                        : 'Financial Sector'
                      : sector.id === 'government'
                        ? bn
                          ? 'জাতীয় প্রশাসন'
                          : 'Public Sector'
                        : bn
                          ? 'ক্রিটিক্যাল অবকাঠামো'
                          : 'Critical Infrastructure'}
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)] leading-snug">
                    {sector.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                    {sector.summary[locale]}
                  </p>
                </div>
                <ul className="space-y-2 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  {sector.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="text-[var(--accent-primary)] font-mono shrink-0" aria-hidden="true">
                        —
                      </span>
                      <span>{h[locale]}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Security & Trust Pillars */}
      <section className="bg-[var(--surface)] py-16 sm:py-24">
        <Container className="space-y-10">
          <SectionHeader
            kicker={bn ? 'সিকিউরিটি ও ট্রাস্ট পিলার' : 'Security & Trust Pillars'}
            title={
              bn
                ? 'বিশ্বাস অর্জনের ভিত্তি: যাচাইযোগ্য প্রকৌশল ও স্বচ্ছতা'
                : 'Trust Grounded in Verifiable Engineering & Transparency'
            }
            actionHref={`${prefix}/security`}
            actionLabel={bn ? 'সিকিউরিটি আর্কিটেকচার পড়ুন →' : 'Read Security Architecture →'}
          />
          <div className="border-y border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
            {TRUST_PILLARS.map((pillar) => (
              <div
                key={pillar.index}
                className="py-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-baseline"
              >
                <div className="md:col-span-5 flex items-baseline gap-4">
                  <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    {pillar.index}
                  </span>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {pillar.title[locale]}
                  </h3>
                </div>
                <p className="md:col-span-7 text-sm text-[var(--text-secondary)] leading-[1.68] max-w-[65ch] text-pretty">
                  {pillar.description[locale]}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Enterprise Engagement */}
      <section className="py-16 sm:py-24">
        <Container className="space-y-12">
          <SectionHeader
            kicker={bn ? 'এন্টারপ্রাইজ এনগেজমেন্ট' : 'Enterprise Engagement'}
            title={
              bn
                ? 'সরকারি ও ব্যাংকিং অবকাঠামোর জন্য উপযোগী বাণিজ্যিক কাঠামো'
                : 'Commercial Engagement Models Built for Sovereign Procurement'
            }
          />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-10 gap-y-10">
            {ENGAGEMENT_MODELS.map((model) => (
              <article
                key={model.id}
                className="border-t border-[var(--border-default)] pt-6 flex flex-col justify-between space-y-8"
              >
                <div className="space-y-3">
                  <div className="text-xs font-mono text-[var(--accent-primary)]">
                    {model.audience[locale]}
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)] leading-snug">
                    {model.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                    {model.description[locale]}
                  </p>
                  <ul className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                    {model.includes.map((inc, incIdx) => (
                      <li key={incIdx} className="flex items-start gap-2.5">
                        <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">
                          —
                        </span>
                        <span>{inc[locale]}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleRequestQuote(model.id)}
                  className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  {bn ? 'কাস্টম কোটেশন অনুরোধ করুন' : 'Request Custom Quote'}
                </button>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Founding Leadership & Governance */}
      <section className="bg-[var(--surface)] py-16 sm:py-24">
        <Container className="space-y-12">
          <SectionHeader
            kicker={bn ? 'ফাউন্ডিং টিম ও গভর্নেন্স' : 'Founding Leadership & Governance'}
            title={
              bn
                ? 'শৃঙ্খলাবদ্ধ প্রকৌশল ও সার্বভৌম নেতৃত্ব কাঠামো'
                : 'Disciplined Engineering Leadership & Institutional Governance'
            }
            actionHref={`${prefix}/company`}
            actionLabel={bn ? 'কোম্পানি প্রোফাইল দেখুন →' : 'Company Profile →'}
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-10 gap-y-8">
            {LEADERSHIP_ROLES.map((leader, idx) => (
              <div key={idx} className="border-t border-[var(--border-default)] pt-5 space-y-2.5">
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  {leader.focus[locale]}
                </div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {leader.role[locale]}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                  {leader.summary[locale]}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Inline Contact Section */}
      <section id="home-contact" className="py-16 sm:py-24">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                {bn ? 'এন্টারপ্রাইজ যোগাযোগ' : 'Enterprise Contact'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] leading-[1.15] text-balance">
                {bn
                  ? 'আর্কিটেকচার ব্রিফিং বা পাইলট মূল্যায়নের জন্য যোগাযোগ করুন'
                  : 'Schedule an architecture briefing or pilot review.'}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.68] max-w-[65ch] text-pretty">
                {bn
                  ? 'আপনার প্রতিষ্ঠানের অন-প্রেমিস বা এয়ার-গ্যাপড নিরাপত্তা চাহিদা, PoC পরিধি বা B2G/B2B লাইসেন্সিং নিয়ে সরাসরি আমাদের ফাউন্ডিং ইঞ্জিনিয়ারিং টিমের সঙ্গে কথা বলুন।'
                  : 'Connect directly with our engineering leadership to discuss connected or air-gapped deployment scope, authorized PoC criteria, or enterprise licensing.'}
              </p>
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2 text-xs font-mono text-[var(--text-muted)]">
                <div>
                  {bn ? 'সাধারণ ও এন্টারপ্রাইজ:' : 'General & Enterprise:'}{' '}
                  <a
                    href={`mailto:${SITE_BRAND.email}`}
                    className="text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    {SITE_BRAND.email}
                  </a>
                </div>
                <div>
                  {bn ? 'সিকিউরিটি ডিসক্লোজার:' : 'Security Disclosure:'}{' '}
                  <a
                    href={`mailto:${SITE_BRAND.securityEmail}`}
                    className="text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    {SITE_BRAND.securityEmail}
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <ContactForm locale={locale} initialTrack={selectedTrack} />
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
