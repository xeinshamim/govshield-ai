import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { ArchitectureExplorer } from '@/components/sections/ArchitectureExplorer';
import { Container } from '@/components/ui/Container';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { CORE_MODULES } from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'platform');
}

export default async function PlatformPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  const consoleModules = [
    {
      name: 'GOVSHIELD COMMAND',
      stage: bn ? 'পরিকল্পিত · ধাপ ৩.৬' : 'Planned · Phase 3.6',
      desc: bn
        ? 'অথেনটিকেটেড SOC ওয়ার রুম, অ্যাসেট ইনভেন্টরি, অ্যালার্ট, ইনসিডেন্ট টাইমলাইন ও MITRE ATT&CK ম্যাট্রিক্স—পাবলিক ওয়েবসাইট থেকে সম্পূর্ণ বিচ্ছিন্ন।'
        : 'Authenticated SOC War Room, asset inventory, alerts, incident investigation timelines, and MITRE ATT&CK visualization—strictly separated from the public website.',
    },
    {
      name: 'GOVSHIELD ADMIN',
      stage: bn ? 'পরিকল্পিত · ধাপ ৩.৫' : 'Planned · Phase 3.5',
      desc: bn
        ? 'অর্গানাইজেশন ও টেন্যান্ট অ্যাডমিনিস্ট্রেশন, Keycloak OIDC + RBAC/ABAC, অফলাইন লাইসেন্স ভেরিফিকেশন, WORM অডিট লগ ও সিস্টেম হেলথ।'
        : 'Organization & tenant administration, Keycloak OIDC + RBAC/ABAC governance, offline license verification, WORM audit logs, and system health.',
    },
    {
      name: 'GOVSHIELD RECON & LLM-GUARD',
      stage: bn ? 'ভবিষ্যৎ বিস্তার · ধাপ ১১' : 'Future Expansion · Phase 11',
      desc: bn
        ? 'কোর প্ল্যাটফর্ম ও প্রথম গ্রাহক ভ্যালিডেশনের পর এক্সটার্নাল অ্যাটাক সারফেস ম্যানেজমেন্ট (ASM) এবং এন্টারপ্রাইজ LLM-Guard সংযোজন।'
        : 'Attack Surface Management (ASM) and enterprise LLM-Guard planned strictly after core platform hardening and initial pilot validation.',
    },
  ];

  return (
    <div className="divide-y divide-slate-800/80">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'প্ল্যাটফর্ম আর্কিটেকচার' : 'Platform Architecture'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 max-w-3xl leading-tight">
            {bn
              ? 'এন্ডপয়েন্ট থেকে লোকাল AI ফরেনসিক্স—একটি মডুলার সার্বভৌম প্রতিরক্ষা প্ল্যাটফর্ম'
              : 'From Endpoint Telemetry to Local AI Forensics — One Modular Sovereign Platform'}
          </h1>
          <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
            {bn
              ? 'নিচে GovShield AI-এর চারটি কোর প্রোডাক্ট মডিউল এবং পরিকল্পিত এন্টারপ্রাইজ কনসোল মডিউলের স্বচ্ছ কারিগরি পরিধি তুলে ধরা হয়েছে। প্রতিটি মডিউল ধাপে ধাপে স্বয়ংক্রিয় ইন্টিগ্রেশন টেস্টের মাধ্যমে নির্মিত হচ্ছে।'
              : 'Below is the transparent architectural specification of GovShield AI’s four core defensive modules and planned enterprise consoles. Every module follows documented interfaces and automated integration testing.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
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
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-400">{mod.stage[locale]}</span>
                </div>
                <h2 className="text-xl font-bold text-slate-100">{mod.headline[locale]}</h2>
                <div className="text-xs font-mono text-emerald-400 pt-1">{mod.techLine}</div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-slate-300 leading-relaxed">{mod.summary[locale]}</p>
                <ul className="space-y-2 pt-3 border-t border-slate-800 text-sm text-slate-200">
                  {mod.capabilities.map((cap, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{cap[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-8">
          <SectionHeader
            kicker={bn ? 'কনসোল ও বিস্তার রোডম্যাপ' : 'Enterprise Consoles & Expansion Roadmap'}
            title={bn ? 'পৃথক এন্টারপ্রাইজ কনসোল ও পরবর্তী মডিউলসমূহ' : 'Isolated Enterprise Consoles & Planned Modules'}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {consoleModules.map((cm) => (
              <div key={cm.name} className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-2.5">
                <div className="text-xs font-mono text-amber-400">{cm.stage}</div>
                <h3 className="text-base font-bold text-slate-100">{cm.name}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{cm.desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-8">
          <SectionHeader
            kicker={bn ? 'ইন্টারেক্টিভ লেয়ার এক্সপ্লোরার' : 'Interactive Layer Explorer'}
            title={bn ? 'ডেটা প্রবাহ ও সিকিউরিটি বাউন্ডারি' : 'Data Flow & Security Boundaries'}
          />
          <ArchitectureExplorer locale={locale} showProfiles={false} />

          <div className="pt-2">
            <Link
              href={`${prefix}/contact`}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              {bn ? 'টেকনিক্যাল আর্কিটেকচার ব্রিফিং অনুরোধ' : 'Request Technical Architecture Briefing'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>
    </div>
  );
}
