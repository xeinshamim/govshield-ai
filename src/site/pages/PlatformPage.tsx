import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { CORE_MODULES, SiteLocale } from '../../localization/siteContent';
import { ArchitectureExplorer } from '../components/ArchitectureExplorer';

interface PlatformPageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const PlatformPage: React.FC<PlatformPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  const consoleModules = [
    {
      name: 'GOVSHIELD COMMAND PORTAL',
      stage: bn ? 'লাইভ অপারেশনাল · ন্যাশনাল কমান্ড' : 'Live Operational · National Command',
      desc: bn
        ? 'অথেনটিকেটেড ন্যাশনাল সিকিউরিটি কমান্ড সেন্টার: DEFCON পসচার, ওয়ার রুম ওভারভিউ, ফেজ ১–৮ ডিফেন্স ম্যাট্রিক্স, সেক্টর গ্রিড এবং ৪-আইস ডুয়াল-কন্ট্রোল একশন সেন্টার।'
        : 'Authenticated National Security Command Center: DEFCON posture, war room overview, Phase 1–8 defense matrix, sector grid, and 4-eyes dual-control action center.',
    },
    {
      name: 'GOVSHIELD ENTERPRISE CONSOLE',
      stage: bn ? 'লাইভ অপারেশনাল · ফাউন্ডেশন ও এসওসি' : 'Live Operational · Foundation & SOC',
      desc: bn
        ? 'মাল্টি-টেন্যান্ট গভর্নেন্স, Keycloak OIDC + RBAC/ABAC ম্যাট্রিক্স, OCSF 1.1 SIEM, সিগমা রুল স্টুডিও, অফলাইন লাইসেন্স এবং ক্রিপ্টোগ্রাফিক WORM অডিট চেইন।'
        : 'Multi-tenant governance, Keycloak OIDC + RBAC/ABAC matrix, OCSF 1.1 SIEM, Sigma rule studio, offline air-gap license verification, and cryptographic WORM audit chain.',
    },
    {
      name: 'SOVEREIGN SRE & OPERATIONS',
      stage: bn ? 'লাইভ অপারেশনাল · ইনফ্রাস্ট্রাকচার ও এসআরই' : 'Live Operational · Infrastructure & SRE',
      desc: bn
        ? 'সার্বভৌম এয়ার-গ্যাপড ব্যাকআপ ও ডিআর (RPO < ১৫ মি.), ইউনিফাইড WORM অডিট লেজার উইথ মারকেল প্রুফ, সভরেন ফিনঅপ্স কস্ট ক্যালকুলেটর এবং সিকিউর ওয়ার-রুম টিম কমস।'
        : 'Sovereign air-gapped backup & DR (RPO < 15m), unified WORM audit ledger with Merkle proofs, sovereign FinOps cost engine, and secure incident war-room escalation.',
    },
    {
      name: 'GOVSHIELD RECON & LLM-GUARD',
      stage: bn ? 'লাইভ অপারেশনাল · এএসএম ও এলএলএম গার্ড' : 'Live Operational · ASM & LLM-Guard',
      desc: bn
        ? 'এক্সটার্নাল অ্যাটাক সারফেস ম্যানেজমেন্ট (ASM), ওপেন পোর্ট ও ডোমেন ইনভেন্টরি, অন-প্রেমিস vLLM/Ollama ইনফারেন্স এবং আনট্রাস্টেড ডেটা প্রম্পট-স্যানিটাইজেশন গার্ডরেল।'
        : 'External Attack Surface Management (ASM), automated port discovery, on-prem vLLM/Ollama inference, and untrusted telemetry prompt-injection guardrails.',
    },
  ];

  return (
    <div className="divide-y divide-slate-800/80">
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-14 space-y-4">
        <div className="text-xs font-mono text-cyan-400">
          {bn ? 'প্ল্যাটফর্ম আর্কিটেকচার' : 'Platform Architecture'}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 max-w-3xl">
          {bn
            ? 'এন্ডপয়েন্ট থেকে লোকাল AI ফরেনসিক্স—একটি মডুলার সার্বভৌম প্রতিরক্ষা প্ল্যাটফর্ম'
            : 'From Endpoint Telemetry to Local AI Forensics — One Modular Sovereign Platform'}
        </h1>
        <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
          {bn
            ? 'নিচে GovShield AI-এর আটটি লাইভ ডিফেন্স ও এসআরই মডিউল এবং এন্টারপ্রাইজ কনসোলের স্বচ্ছ কারিগরি পরিধি তুলে ধরা হয়েছে। প্রতিটি মডিউল সমন্বিত ও স্বয়ংক্রিয় টেস্ট ফ্রেমওয়ার্কের মাধ্যমে পরিচালিত।'
            : 'Below is the transparent architectural specification of GovShield AI’s eight live defensive & SRE modules and isolated enterprise portals. Every module is verified through automated integration testing.'}
        </p>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-6">
        {CORE_MODULES.map((mod) => (
          <article
            key={mod.id}
            className="bg-[#111827] border border-slate-800 rounded-lg p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="text-cyan-400 font-semibold">
                  {mod.index}. {mod.name}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-emerald-400 font-medium">{mod.stage[locale]}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-100">{mod.headline[locale]}</h2>
              <div className="text-xs font-mono text-emerald-400 pt-1">{mod.techLine}</div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <p className="text-sm text-slate-300 leading-relaxed">{mod.summary[locale]}</p>
              <ul className="space-y-2 pt-3 border-t border-slate-800 text-sm text-slate-200">
                {mod.capabilities.map((cap, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{cap[locale]}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'কনসোল ও অপারেশনাল পোর্টাল' : 'Enterprise Consoles & Operational Portals'}
          </div>
          <h2 className="text-2xl font-bold text-slate-100">
            {bn ? 'পৃথক এন্টারপ্রাইজ কনসোল ও স্পেশালাইজড অপারেশন পোর্টাল' : 'Isolated Enterprise Consoles & Specialized Operations'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {consoleModules.map((cm) => (
            <div key={cm.name} className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="text-xs font-mono text-emerald-400">{cm.stage}</div>
                <h3 className="text-base font-bold text-slate-100">{cm.name}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{cm.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'ইন্টারেক্টিভ লেয়ার এক্সপ্লোরার' : 'Interactive Layer Explorer'}
          </div>
          <h2 className="text-2xl font-bold text-slate-100">
            {bn ? 'ডেটা প্রবাহ ও সিকিউরিটি বাউন্ডারি' : 'Data Flow & Security Boundaries'}
          </h2>
        </div>
        <ArchitectureExplorer locale={locale} showProfiles={false} />

        <div className="pt-4">
          <button
            type="button"
            onClick={() => onNavigate(`${prefix}/contact`)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
          >
            {bn ? 'টেকনিক্যাল আর্কিটেকচার ব্রিফিং অনুরোধ' : 'Request Technical Architecture Briefing'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
