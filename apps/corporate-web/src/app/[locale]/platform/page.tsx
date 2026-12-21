import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check, FileDown } from 'lucide-react';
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
      stage: bn ? 'ইমপ্লিমেন্টেড ও ইউনিট-টেস্টেড · স্টেজিং গেট পেন্ডিং' : 'Implemented & Unit-Tested · Staging Gate Pending',
      desc: bn
        ? 'অথেনটিকেটেড SOC ওয়ার রুম, অ্যাসেট ইনভেন্টরি, অ্যালার্ট, ইনসিডেন্ট টাইমলাইন ও MITRE ATT&CK ম্যাট্রিক্স—পাবলিক ওয়েবসাইট থেকে সম্পূর্ণ বিচ্ছিন্ন।'
        : 'Authenticated SOC War Room, asset inventory, alerts, incident investigation timelines, and MITRE ATT&CK visualization—strictly separated from the public website.',
    },
    {
      name: 'GOVSHIELD ADMIN',
      stage: bn ? 'ইমপ্লিমেন্টেড ও ইউনিট-টেস্টেড · স্টেজিং গেট পেন্ডিং' : 'Implemented & Unit-Tested · Staging Gate Pending',
      desc: bn
        ? 'অর্গানাইজেশন ও টেন্যান্ট অ্যাডমিনিস্ট্রেশন, Keycloak OIDC + RBAC/ABAC, অফলাইন লাইসেন্স ভেরিফিকেশন, WORM অডিট লগ ও সিস্টেম হেলথ।'
        : 'Organization & tenant administration, Keycloak OIDC + RBAC/ABAC governance, offline license verification, WORM audit logs, and system health.',
    },
    {
      name: 'GOVSHIELD RECON & LLM-GUARD',
      stage: bn ? 'কোর ইমপ্লিমেন্টেড · স্টেজিং ভ্যালিডেশন পেন্ডিং' : 'Implemented Core · Staging Validation Pending',
      desc: bn
        ? 'প্যাসিভ এক্সটার্নাল অ্যাটাক সারফেস ম্যানেজমেন্ট (ASM), PQC/TLS রেডিনেস ইনভেন্টরি এবং প্রম্পট-ইনজেকশন গার্ডরেইল—স্টেজিং ভ্যালিডেশন ও গেট ৩ যাচাইয়ের অধীন।'
        : 'Passive External Attack Surface Management (ASM), PQC/TLS readiness inventory, and prompt-injection guardrails—implemented and awaiting Gate 3 staging validation.',
    },
  ];

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'প্ল্যাটফর্ম আর্কিটেকচার' : 'Platform Architecture'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--text-primary)] max-w-3xl leading-[1.15] text-balance">
            {bn
              ? 'এন্ডপয়েন্ট থেকে লোকাল AI ফরেনসিক্স—একটি মডুলার সার্বভৌম প্রতিরক্ষা প্ল্যাটফর্ম'
              : 'From Endpoint Telemetry to Local AI Forensics — One Modular Sovereign Platform'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'নিচে GovShield AI-এর চারটি কোর প্রোডাক্ট মডিউল এবং এন্টারপ্রাইজ কনসোল মডিউলসমূহের স্বচ্ছ কারিগরি পরিধি তুলে ধরা হয়েছে। প্রতিটি মডিউল ইউনিট ও ইন্টিগ্রেশন টেস্টের আওতাভুক্ত এবং লাইভ প্রোডাকশন রিলিজের আগে স্টেজিং ও স্বাধীন সিকিউরিটি গেটের মধ্য দিয়ে যাচাই করা হচ্ছে।'
              : 'Below is the transparent architectural specification of GovShield AI’s four core defensive modules and enterprise consoles. Every module is covered by automated unit and integration tests and remains subject to staging soak and independent security gates prior to production launch.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          {CORE_MODULES.map((mod) => (
            <article
              key={mod.id}
              className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="text-[var(--accent-primary)] font-semibold">{mod.name}</span>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">
                    ·
                  </span>
                  <span className="text-[var(--text-muted)]">{mod.stage[locale]}</span>
                </div>
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  {mod.headline[locale]}
                </h2>
                <div className="text-xs font-mono text-[var(--text-muted)] pt-1">{mod.techLine}</div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
                  {mod.summary[locale]}
                </p>
                <ul className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-sm text-[var(--text-primary)]/90">
                  {mod.capabilities.map((cap, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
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
            title={
              bn
                ? 'পৃথক এন্টারপ্রাইজ কনসোল ও পরবর্তী মডিউলসমূহ'
                : 'Isolated Enterprise Consoles & Planned Modules'
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {consoleModules.map((cm) => (
              <div
                key={cm.name}
                className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-2.5"
              >
                <div className="text-xs font-mono text-amber-600 dark:text-amber-400">{cm.stage}</div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">{cm.name}</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {cm.desc}
                </p>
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

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              href={`${prefix}/contact`}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              {bn ? 'টেকনিক্যাল আর্কিটেকচার ব্রিফিং অনুরোধ' : 'Request Technical Architecture Briefing'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <a
              href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
              download="GovShield-AI-Architecture-Whitepaper.pdf"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
            >
              <FileDown className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span>{bn ? 'আর্কিটেকচার হোয়াইটপেপার (PDF)' : 'Architecture Whitepaper (PDF)'}</span>
            </a>
          </div>
        </Container>
      </section>
    </div>
  );
}
