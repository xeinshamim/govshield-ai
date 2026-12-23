import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FileDown } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import {
  ADR_DECISIONS,
  APPROVED_STACK_GROUPS,
  PERFORMANCE_TARGETS,
} from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'technology');
}

export default async function TechnologyPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'টেকনোলজি ও আর্কিটেকচার ডিসিশন' : 'Technology & Architecture Decisions'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--text-primary)] max-w-3xl leading-[1.15] text-balance">
            {bn
              ? 'কম ফুটপ্রিন্ট, উচ্চ নির্ভরযোগ্যতা এবং সম্পূর্ণ অন-প্রেমিস ইঞ্জিনিয়ারিং স্ট্যাক'
              : 'Low-Footprint, High-Reliability On-Premises Engineering Stack'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'GovShield AI-এর প্রতিটি প্রযুক্তি নির্বাচন নথিভুক্ত ADR (Architecture Decision Record)-এর মাধ্যমে নিয়ন্ত্রিত—যাতে এয়ার-গ্যাপড সার্ভার থেকে ৩-নোড হাই-অ্যাভেইলেবিলিটি ক্লাস্টার পর্যন্ত স্থিতিশীল পারফরম্যান্স নিশ্চিত করা যায়।'
              : 'Every technology selection in GovShield AI is governed by formal Architecture Decision Records (ADRs) engineered for low-footprint air-gapped VMs through 3-node HA Kubernetes clusters.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
              download="GovShield-AI-Architecture-Whitepaper.pdf"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bn ? 'আর্কিটেকচার হোয়াইটপেপার ডাউনলোড (PDF)' : 'Download Architecture Whitepaper (PDF)'}</span>
            </a>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {bn ? 'v2.0 · ৬ পৃষ্ঠা · এয়ার-গ্যাপ ও Z1–Z4 রেফারেন্স' : 'v2.0 · 6 Pages · Z1–Z4 & Air-Gap Reference'}
            </span>
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'অনুমোদিত এন্টারপ্রাইজ টেকনোলজি স্ট্যাক' : 'Approved Enterprise Technology Stack'}
          </h2>
          <div className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)] bg-[var(--surface-secondary)]">
                    <th scope="col" className="py-3 px-6 font-semibold w-56">
                      {bn ? 'লেয়ার' : 'Layer'}
                    </th>
                    <th scope="col" className="py-3 px-6 font-semibold">
                      {bn ? 'অনুমোদিত প্রযুক্তি' : 'Approved Technologies'}
                    </th>
                    <th scope="col" className="py-3 px-6 font-semibold">
                      {bn ? 'ইঞ্জিনিয়ারিং ভূমিকা' : 'Engineering Role'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {APPROVED_STACK_GROUPS.map((g, idx) => (
                    <tr key={idx} className="hover:bg-[var(--nav-active-bg)]/50 transition-colors">
                      <td className="py-4 px-6 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {g.layer[locale]}
                      </td>
                      <td className="py-4 px-6 font-mono text-xs text-[var(--accent-primary)]">
                        {g.stack}
                      </td>
                      <td className="py-4 px-6 text-[var(--text-secondary)]">{g.note[locale]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <div className="space-y-1.5">
            <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
              ADR-001 → ADR-005
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              {bn ? 'কোর আর্কিটেকচারাল ডিসিশন রেকর্ড' : 'Core Architecture Decision Records'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {ADR_DECISIONS.map((adr) => (
              <article
                key={adr.id}
                className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-[var(--accent-primary)] font-semibold">{adr.id}</span>
                  <span className="text-[var(--text-muted)]">{bn ? 'গৃহীত' : 'Approved'}</span>
                </div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {adr.title[locale]}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {adr.rationale[locale]}
                </p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
              {bn
                ? 'পরিমাপযোগ্য প্রকৌশল লক্ষ্যমাত্রা (Design Targets)'
                : 'Measurable Engineering Acceptance Targets'}
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              {bn
                ? 'পারফরম্যান্স ও রিকভারি বেঞ্চমার্ক লক্ষ্যমাত্রা'
                : 'Performance & Recovery Acceptance Targets'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-[65ch] text-pretty">
              {bn
                ? 'নিচের মানগুলো আমাদের আনুষ্ঠানিক ইঞ্জিনিয়ারিং গ্রহণযোগ্যতা লক্ষ্যমাত্রা—যেগুলো ডকুমেন্টেড অন-প্রেমিস হার্ডওয়্যারে এজেন্সি-হোস্টেড স্যান্ডবক্স বা অনুমোদিত পাইলটের বাস্তব এন্ডপয়েন্ট টেলিমেট্রিতে পরিমাপ করে প্রমাণিত হলেই কেবল অর্জিত হিসেবে প্রকাশিত হবে।'
                : 'The figures below represent formal engineering acceptance targets to be measured on documented on-premises hardware during agency-hosted sandbox or pilot deployments using real endpoint telemetry—never reported as achieved prior to verification.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PERFORMANCE_TARGETS.map((item, idx) => (
              <div
                key={idx}
                className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-5 space-y-1.5"
              >
                <div className="text-xs text-[var(--text-muted)]">{item.metric[locale]}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {item.target}
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  {bn ? 'ইঞ্জিনিয়ারিং টার্গেট · স্টেজিং সোক গেট ৩ বাকি' : 'Engineering Target · Pending Staging Soak (Gate 3)'}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </div>
  );
}
