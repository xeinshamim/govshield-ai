'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Server } from 'lucide-react';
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
    <div className="divide-y divide-slate-800/80">
      {/* Sections 1, 2 & 3: Hero + Dominant Visual + Brand Trust Statement */}
      <section className="pt-12 sm:pt-16 pb-16 sm:pb-20">
        <Container className="space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch gs-reveal">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-xs font-mono text-cyan-400">
                {bn
                  ? 'সার্বভৌম স্বয়ংক্রিয় সাইবার প্রতিরক্ষা · বাংলাদেশ'
                  : 'Sovereign Autonomous Cyber Defense · Bangladesh'}
              </div>

              <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.12] tracking-tight text-slate-100">
                {SITE_BRAND.tagline[locale]}
              </h1>

              <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
                {SITE_BRAND.supportingStatement[locale]}
              </p>

              <p className="text-sm text-slate-400 leading-relaxed max-w-xl">
                {bn
                  ? 'ব্যাংক, সরকারি প্রতিষ্ঠান ও ক্রিটিক্যাল ন্যাশনাল ইনফ্রাস্ট্রাকচারের জন্য কানেক্টেড অন-প্রেমিস ও সম্পূর্ণ এয়ার-গ্যাপড সাইবার প্রতিরক্ষা আর্কিটেকচার।'
                  : 'Connected on-premises and air-gapped cyber defense architecture engineered for banks, government institutions, and critical national infrastructure.'}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => handleRequestQuote('pilot_poc')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-3 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {bn ? 'আর্কিটেকচার ব্রিফিং অনুরোধ' : 'Request Architecture Briefing'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <Link
                  href={`${prefix}/platform`}
                  className="text-sm font-semibold text-slate-300 hover:text-cyan-300 transition-colors whitespace-nowrap"
                >
                  {bn ? 'প্ল্যাটফর্ম আর্কিটেকচার দেখুন →' : 'Explore Platform Architecture →'}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full aspect-16/9 lg:aspect-auto lg:h-full min-h-[280px] rounded-lg overflow-hidden border border-slate-800 bg-[#0F172A]">
                {!heroImgError ? (
                  <img
                    src={SITE_BRAND.heroImage}
                    alt={
                      bn
                        ? 'GovShield AI সার্বভৌম অন-প্রেমিস ডেটা সেন্টার প্রতিরক্ষা'
                        : 'GovShield AI sovereign on-premises cyber defense infrastructure vault'
                    }
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#0F172A] to-[#162033] text-slate-400">
                    <Server className="w-10 h-10 text-cyan-400" aria-hidden="true" />
                    <span className="text-xs font-mono">GovShield AI Sovereign Infrastructure</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0F1E]/85 via-[#0A0F1E]/25 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-200">
                  <span>
                    {bn
                      ? 'অন-প্রেমিস + এয়ার-গ্যাপড প্রোফাইল'
                      : 'Connected On-Prem + Air-Gapped Profiles'}
                  </span>
                  <span className="text-emerald-400">
                    {bn ? 'শূন্য বাধ্যতামূলক ক্লাউড ট্রান্সফার' : 'Zero Mandatory Cloud Egress'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Brand Trust Statement (Unboxed Typographic Strip — Zero Fake Claims) */}
          <MetaStrip
            className="pt-8 border-t border-slate-800/90"
            items={[
              bn ? '১০০% অন-প্রেমিস ডেটা রেসিডেন্সি' : '100% On-Premises Data Residency',
              bn ? 'লোকাল AI ইনফারেন্স (vLLM / Ollama)' : 'Local AI Inference (vLLM / Ollama)',
              bn ? 'টার্গেট: <২% CPU / <১০০MB RAM' : 'Design Target: <2% CPU / <100MB RAM',
              bn ? 'বাংলা ও ইংরেজি ফরেনসিক রিপোর্ট' : 'Bilingual BN/EN Forensic Reporting',
            ]}
          />
        </Container>
      </section>

      {/* Section 4: Sovereign Cybersecurity Introduction */}
      <section className="py-16 sm:py-20">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-2.5">
              <div className="text-xs font-mono text-cyan-400">
                {bn ? 'কেন সার্বভৌম সাইবার প্রতিরক্ষা' : 'Why Sovereign Cyber Defense'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-100 leading-tight">
                {bn
                  ? 'বিদেশি ক্লাউড নির্ভরতা ছাড়াই জাতীয় ও আর্থিক নেটওয়ার্কের পূর্ণ নিয়ন্ত্রণ'
                  : 'Complete Operational Control Without External Cloud Dependency'}
              </h2>
            </div>
            <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-slate-300 leading-relaxed">
              <p>
                {bn
                  ? 'GovShield AI Technologies একটি স্বতন্ত্র, অন-প্রেমিস ও এয়ার-গ্যাপড সাইবার প্রতিরক্ষা প্ল্যাটফর্ম নির্মাণ করছে—যা বিশেষভাবে বাংলাদেশের ব্যাংক, সরকারি মন্ত্রণালয় এবং ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের বাস্তব নিরাপত্তা, নিয়ন্ত্রক নীতিমালা ও ডেটা সার্বভৌমত্বের চাহিদা পূরণে ডিজাইন করা।'
                  : 'GovShield AI Technologies is engineering an autonomous, on-premises and air-gapped cyber defense platform purpose-built for the security, compliance, and data residency mandates of Bangladesh banks, government agencies, and critical infrastructure.'}
              </p>
              <p className="text-slate-400">
                {bn
                  ? 'আমাদের ২৪ মাসের প্রকৌশল রোডম্যাপ ধাপে ধাপে স্বচ্ছভাবে বাস্তবায়িত হচ্ছে—কর্পোরেট ওয়েবসাইট ও আর্কিটেকচার ফাউন্ডেশন থেকে শুরু করে কোর এন্ডপয়েন্ট এজেন্ট, Sigma ডিটেকশন, লোকাল AI ও অনুমোদিত পাইলট ভ্যালিডেশন পর্যন্ত।'
                  : 'Our 24-month engineering program advances through verifiable acceptance gates—moving methodically from architectural foundation to core endpoint telemetry, Sigma detection, local AI intelligence, independent testing, and authorized pilot deployments.'}
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* Section 5: Threat Landscape */}
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeader
            kicker={bn ? 'আঞ্চলিক থ্রেট ল্যান্ডস্কেপ' : 'Regional Threat Landscape'}
            title={
              bn
                ? 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের ৪টি প্রধান হুমকি ও প্রতিরক্ষা নকশা'
                : 'Four Core Threat Vectors Facing Critical Infrastructure'
            }
          />
          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-2">
            {THREAT_LANDSCAPE_ITEMS.map((item, idx) => (
              <article
                key={item.index}
                className={`p-6 sm:p-7 space-y-4 flex flex-col justify-between ${
                  idx > 0 ? 'border-t border-slate-800' : ''
                } ${idx === 1 ? 'md:border-t-0' : ''} ${
                  idx % 2 === 0 ? 'md:border-r md:border-slate-800' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-cyan-400">
                    {item.index}. {item.title[locale]}
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {item.description[locale]}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-800/80 text-xs font-mono text-emerald-400">
                  {item.defense[locale]}
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Section 6: Four Core Product Modules (Asymmetric Bento Grid) */}
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeader
            kicker={bn ? '৪টি কোর প্রতিরক্ষা মডিউল' : 'Four Core Product Modules'}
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {CORE_MODULES.map((mod, idx) => {
              const spanClass = idx === 0 || idx === 3 ? 'lg:col-span-7' : 'lg:col-span-5';
              return (
                <article
                  key={mod.id}
                  className={`${spanClass} bg-[#111827] border border-slate-800 rounded-lg p-6 sm:p-7 flex flex-col justify-between space-y-5`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-cyan-400 font-semibold">
                        {mod.index}. {mod.name}
                      </span>
                      <span className="text-slate-400">{mod.stage[locale]}</span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-100">{mod.headline[locale]}</h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{mod.summary[locale]}</p>
                  </div>

                  <div className="space-y-4 pt-4 border-t border-slate-800">
                    <ul className="space-y-2 text-sm text-slate-200">
                      {mod.capabilities.map((cap, cIdx) => (
                        <li key={cIdx} className="flex items-start gap-2.5">
                          <Check
                            className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{cap[locale]}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="text-xs font-mono text-slate-400">{mod.techLine}</div>
                  </div>
                </article>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Sections 7, 8 & 9: Platform Architecture + Connected & Air-Gapped Profiles */}
      <section className="py-16 sm:py-20">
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
        </Container>
      </section>

      {/* Section 10: Industries Served */}
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeader
            kicker={bn ? 'আমরা যে খাতগুলো সুরক্ষিত করি' : 'Industries Served'}
            title={
              bn
                ? 'উচ্চ-নিরাপত্তা ও নিয়ন্ত্রিত প্রতিষ্ঠানের জন্য নির্মিত'
                : 'Engineered for High-Assurance & Regulated Institutions'
            }
            actionHref={`${prefix}/industries`}
            actionLabel={bn ? 'খাতভিত্তিক বিস্তারিত →' : 'Sector Briefs →'}
          />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {INDUSTRIES_LIST.map((sector) => (
              <article
                key={sector.id}
                className="bg-[#111827] border border-slate-800 rounded-lg p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-cyan-400">{sector.index}</div>
                  <h3 className="text-lg font-bold text-slate-100">{sector.title[locale]}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{sector.summary[locale]}</p>
                </div>
                <ul className="space-y-2 pt-4 border-t border-slate-800 text-xs text-slate-300">
                  {sector.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check
                        className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{h[locale]}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Section 11: Security & Trust Pillars */}
      <section className="py-16 sm:py-20">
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
            {TRUST_PILLARS.map((pillar) => (
              <div
                key={pillar.index}
                className="border-t border-slate-800 pt-5 space-y-2.5"
              >
                <div className="text-xs font-mono text-emerald-400">{pillar.index}</div>
                <h3 className="text-base font-bold text-slate-100">{pillar.title[locale]}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {pillar.description[locale]}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Section 12: Enterprise Engagement */}
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeader
            kicker={bn ? 'এন্টারপ্রাইজ এনগেজমেন্ট ও কাস্টম কোটেশন' : 'Enterprise Engagement & Custom Quote'}
            title={
              bn
                ? 'সরকারি ও ব্যাংকিং অবকাঠামোর জন্য উপযোগী বাণিজ্যিক কাঠামো'
                : 'Commercial Engagement Models Built for Sovereign Procurement'
            }
          />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {ENGAGEMENT_MODELS.map((model) => (
              <article
                key={model.id}
                className="bg-[#111827] border border-slate-800 rounded-lg p-6 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-3">
                  <div className="text-xs font-mono text-slate-400">
                    {model.index} · {model.audience[locale]}
                  </div>
                  <h3 className="text-lg font-bold text-slate-100">{model.title[locale]}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {model.description[locale]}
                  </p>
                  <ul className="space-y-2 pt-3 border-t border-slate-800 text-xs text-slate-200">
                    {model.includes.map((inc, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check
                          className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{inc[locale]}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleRequestQuote(model.id)}
                  className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-100 hover:border-cyan-500 hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  {bn ? 'কাস্টম কোটেশন অনুরোধ করুন' : 'Request Custom Quote'}
                </button>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Section 13: Founding Leadership & Governance */}
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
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
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800 border border-slate-800 rounded-lg bg-[#111827]/70 overflow-hidden">
            {LEADERSHIP_ROLES.map((leader, idx) => (
              <div key={idx} className="p-6 sm:p-7 space-y-3">
                <div className="text-xs font-mono text-cyan-400">0{idx + 1}</div>
                <h3 className="text-base font-bold text-slate-100">{leader.role[locale]}</h3>
                <p className="text-xs font-mono text-emerald-400">{leader.focus[locale]}</p>
                <p className="text-sm text-slate-300 leading-relaxed">{leader.summary[locale]}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Section 14: Inline Contact Section */}
      <section id="home-contact" className="py-16 sm:py-20">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="text-xs font-mono text-cyan-400">
                {bn ? 'এন্টারপ্রাইজ যোগাযোগ' : 'Enterprise Contact'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
                {bn
                  ? 'আর্কিটেকচার ব্রিফিং বা পাইলট মূল্যায়নের জন্য যোগাযোগ করুন'
                  : 'Schedule an Architecture Briefing or Pilot Review'}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {bn
                  ? 'আপনার প্রতিষ্ঠানের অন-প্রেমিস বা এয়ার-গ্যাপড নিরাপত্তা চাহিদা, PoC পরিধি বা B2G/B2B লাইসেন্সিং নিয়ে সরাসরি আমাদের ফাউন্ডিং ইঞ্জিনিয়ারিং টিমের সঙ্গে কথা বলুন।'
                  : 'Connect directly with our engineering leadership to discuss connected or air-gapped deployment scope, authorized PoC criteria, or enterprise licensing.'}
              </p>
              <div className="pt-4 border-t border-slate-800 space-y-2 text-xs font-mono text-slate-400">
                <div>
                  {bn ? 'সাধারণ ও এন্টারপ্রাইজ:' : 'General & Enterprise:'}{' '}
                  <span className="text-slate-200">{SITE_BRAND.email}</span>
                </div>
                <div>
                  {bn ? 'সিকিউরিটি ডিসক্লোজার:' : 'Security Disclosure:'}{' '}
                  <span className="text-slate-200">{SITE_BRAND.securityEmail}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <ContactForm locale={locale} initialTrack={selectedTrack} />
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
