import React, { useState } from 'react';
import { ArrowRight, Check, Server, Radio } from 'lucide-react';
import {
  CORE_MODULES,
  ENGAGEMENT_MODELS,
  INDUSTRIES_LIST,
  LEADERSHIP_ROLES,
  SITE_BRAND,
  SiteLocale,
  THREAT_LANDSCAPE_ITEMS,
  TRUST_PILLARS,
} from '../../localization/siteContent';
import { ArchitectureExplorer } from '../components/ArchitectureExplorer';
import { ContactForm, EngagementTrack } from '../components/ContactForm';

interface HomePageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ locale, onNavigate }) => {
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
      {/* 1 & 2. Hero Section + Brand Trust Statement */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-16 sm:pb-20 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6 gs-reveal">
            <div className="text-xs font-mono text-cyan-400">
              {bn
                ? 'সার্বভৌম স্বয়ংক্রিয় সাইবার প্রতিরক্ষা · বাংলাদেশ'
                : 'Sovereign Autonomous Cyber Defense · Bangladesh'}
            </div>

            <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.12] tracking-tight text-slate-100">
              {SITE_BRAND.tagline[locale]}
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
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
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                {bn ? 'আর্কিটেকচার ব্রিফিং অনুরোধ' : 'Request Architecture Briefing'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/console')}
                className="inline-flex items-center gap-1.5 px-4 py-3 min-h-[44px] text-sm font-medium rounded-md border border-slate-700 bg-[#111827] text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Radio className="w-4 h-4 text-cyan-400" />
                <span>{bn ? 'লাইভ এসওসি কনসোল' : 'Live SOC Console'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/command')}
                className="inline-flex items-center gap-1.5 px-4 py-3 min-h-[44px] text-sm font-medium rounded-md border border-slate-800 bg-[#111827] text-slate-300 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Server className="w-4 h-4 text-emerald-400" />
                <span>{bn ? 'কমান্ড সেন্টার ও এসআরই' : 'Command Center & SRE'}</span>
              </button>
              <a
                href={`${prefix}/platform`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`${prefix}/platform`);
                }}
                className="text-sm font-semibold text-slate-300 hover:text-cyan-300 transition-colors whitespace-nowrap py-2"
              >
                {bn ? 'প্ল্যাটফর্ম আর্কিটেকচার দেখুন →' : 'Explore Platform Architecture →'}
              </a>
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
                  <Server className="w-10 h-10 text-cyan-400" />
                  <span className="text-xs font-mono">GovShield AI Sovereign Infrastructure</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/85 via-[#0B1120]/20 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-200">
                <span>{bn ? 'অন-প্রেমিস + এয়ার-গ্যাপড প্রোফাইল' : 'Connected On-Prem + Air-Gapped Profiles'}</span>
                <span className="text-emerald-400">{bn ? 'শূন্য বাহ্যিক ডেটা ট্রান্সফার' : 'Zero Mandatory Cloud Egress'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Brand Trust Statement (Unboxed Typographic Strip — Zero Fake Certs or Logos) */}
        <div className="pt-8 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-y-3 gap-x-6 text-xs sm:text-sm text-slate-300">
          <span>{bn ? '১০০% অন-প্রেমিস ডেটা রেসিডেন্সি' : '100% On-Premises Data Residency'}</span>
          <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
          <span>{bn ? 'OCSF 1.1 নরমালাইজড পাইপলাইন' : 'OCSF 1.1 Normalized Pipeline'}</span>
          <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
          <span>{bn ? '৪-আইস ডুয়াল-কন্ট্রোল SOAR' : '4-Eyes Dual-Control SOAR'}</span>
          <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
          <span>{bn ? 'লোকাল AI (vLLM / Ollama)' : 'Local AI (vLLM / Ollama)'}</span>
          <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
          <span>{bn ? 'মারকেল ক্রিপ্টোগ্রাফিক WORM লেজার' : 'Merkle Cryptographic WORM Ledger'}</span>
          <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
          <span>{bn ? 'এয়ার-গ্যাপড DR (RPO < ১৫ মি.)' : 'Air-Gapped DR (RPO < 15m)'}</span>
        </div>
      </section>

      {/* 4. Sovereign Cybersecurity Introduction */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-2">
            <div className="text-xs font-mono text-cyan-400">
              {bn ? 'কেন সার্বভৌম সাইবার প্রতিরক্ষা' : 'Why Sovereign Cyber Defense'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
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
      </section>

      {/* 5. Threat Landscape */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'আঞ্চলিক থ্রেট ল্যান্ডস্কেপ' : 'Regional Threat Landscape'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
            {bn
              ? 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের ৪টি প্রধান হুমকি ও প্রতিরক্ষা নকশা'
              : 'Four Core Threat Vectors Facing Critical Infrastructure'}
          </h2>
        </div>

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
                <p className="text-sm text-slate-300 leading-relaxed">{item.description[locale]}</p>
              </div>
              <div className="pt-3 border-t border-slate-800/80 text-xs font-mono text-emerald-400">
                {item.defense[locale]}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 6. Eight Core Sovereign Modules (Balanced Bento Grid — Live Operational Baseline) */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono text-cyan-400">
              {bn ? '৮টি সার্বভৌমিক প্রতিরক্ষা ও এসআরই মডিউল' : 'Eight Sovereign Defense & SRE Modules'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
              {bn
                ? 'এন্ডপয়েন্ট থেকে লোকাল AI ও ক্রিটিক্যাল গ্রিড সুরক্ষা'
                : 'From Endpoint eBPF to Local AI & Critical Grid Defense'}
            </h2>
          </div>
          <a
            href={`${prefix}/platform`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`${prefix}/platform`);
            }}
            className="text-sm font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            {bn ? 'সম্পূর্ণ প্ল্যাটফর্ম স্পেসিফিকেশন →' : 'Full Platform Specifications →'}
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
          {CORE_MODULES.map((mod, idx) => {
            const spanClass = idx === 0 || idx === 7 ? 'lg:col-span-12 xl:col-span-6' : 'lg:col-span-6';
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
                    <span className="text-emerald-400 font-medium">{mod.stage[locale]}</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-100">{mod.headline[locale]}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{mod.summary[locale]}</p>
                </div>

                <div className="space-y-4 pt-4 border-t border-slate-800">
                  <ul className="space-y-2 text-sm text-slate-200">
                    {mod.capabilities.map((cap, cIdx) => (
                      <li key={cIdx} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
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
      </section>

      {/* 7, 8 & 9. Platform Architecture + Connected On-Premises + Air-Gapped Deployment */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono text-cyan-400">
              {bn ? 'প্ল্যাটফর্ম আর্কিটেকচার ও ডুয়াল ডিপ্লয়মেন্ট' : 'Platform Architecture & Dual Deployment'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
              {bn
                ? 'একই কোডবেসে কানেক্টেড অন-প্রেমিস ও এয়ার-গ্যাপড প্রতিরক্ষা'
                : 'Connected On-Premises and Air-Gapped Deployment from One Codebase'}
            </h2>
          </div>
          <a
            href={`${prefix}/solutions`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`${prefix}/solutions`);
            }}
            className="text-sm font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            {bn ? 'ডিপ্লয়মেন্ট ও পাইলট গাইড →' : 'Deployment & Pilot Guide →'}
          </a>
        </div>

        <ArchitectureExplorer locale={locale} showProfiles />
      </section>

      {/* 10. Industries Served */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono text-cyan-400">
              {bn ? 'আমরা যে খাতগুলো সুরক্ষিত করি' : 'Industries Served'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
              {bn
                ? 'উচ্চ-নিরাপত্তা ও নিয়ন্ত্রিত প্রতিষ্ঠানের জন্য নির্মিত'
                : 'Engineered for High-Assurance & Regulated Institutions'}
            </h2>
          </div>
          <a
            href={`${prefix}/industries`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`${prefix}/industries`);
            }}
            className="text-sm font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            {bn ? 'খাতভিত্তিক বিস্তারিত →' : 'Sector Briefs →'}
          </a>
        </div>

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
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{h[locale]}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* 11. Security & Trust Pillars */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono text-cyan-400">
              {bn ? 'সিকিউরিটি ও ট্রাস্ট পিলার' : 'Security & Trust Pillars'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
              {bn
                ? 'বিশ্বাস অর্জনের ভিত্তি: যাচাইযোগ্য প্রকৌশল ও স্বচ্ছতা'
                : 'Trust Grounded in Verifiable Engineering & Transparency'}
            </h2>
          </div>
          <a
            href={`${prefix}/security`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`${prefix}/security`);
            }}
            className="text-sm font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            {bn ? 'সিকিউরিটি আর্কিটেকচার পড়ুন →' : 'Read Security Architecture →'}
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
          {TRUST_PILLARS.map((pillar) => (
            <div key={pillar.index} className="border-t border-slate-800 pt-5 space-y-2.5">
              <div className="text-xs font-mono text-emerald-400">{pillar.index}</div>
              <h3 className="text-base font-bold text-slate-100">{pillar.title[locale]}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{pillar.description[locale]}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 12. Enterprise Engagement (Custom Quote Pricing Models) */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'এন্টারপ্রাইজ এনগেজমেন্ট ও কাস্টম কোটেশন' : 'Enterprise Engagement & Custom Quote'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
            {bn
              ? 'সরকারি ও ব্যাংকিং অবকাঠামোর জন্য উপযোগী বাণিজ্যিক কাঠামো'
              : 'Commercial Engagement Models Built for Sovereign Procurement'}
          </h2>
        </div>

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
                <p className="text-sm text-slate-300 leading-relaxed">{model.description[locale]}</p>
                <ul className="space-y-2 pt-3 border-t border-slate-800 text-xs text-slate-200">
                  {model.includes.map((inc, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                      <span>{inc[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleRequestQuote(model.id)}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-100 hover:border-cyan-500 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                {bn ? 'কাস্টম কোটেশন অনুরোধ করুন' : 'Request Custom Quote'}
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* 13. Founding Team & Governance */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono text-cyan-400">
              {bn ? 'ফাউন্ডিং টিম ও গভর্নেন্স' : 'Founding Leadership & Governance'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
              {bn
                ? 'শৃঙ্খলাবদ্ধ প্রকৌশল ও সার্বভৌম নেতৃত্ব কাঠামো'
                : 'Disciplined Engineering Leadership & Institutional Governance'}
            </h2>
          </div>
          <a
            href={`${prefix}/company`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`${prefix}/company`);
            }}
            className="text-sm font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            {bn ? 'কোম্পানি প্রোফাইল দেখুন →' : 'Company Profile →'}
          </a>
        </div>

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
      </section>

      {/* 14. Inline Contact Section */}
      <section id="home-contact" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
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
      </section>
    </div>
  );
};
