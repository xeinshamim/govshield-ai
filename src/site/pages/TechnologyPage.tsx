import React, { useState } from 'react';
import { ArrowRight, BookOpen, FileDown, Lock } from 'lucide-react';
import {
  APPROVED_STACK_GROUPS,
  PERFORMANCE_TARGETS,
  SITE_BRAND,
  SiteLocale,
} from '../../localization/siteContent';
import { ADRS } from '../../data/masterPlanData';
import { SiteLink } from '../components/SiteLink';

interface TechnologyPageProps {
  locale: SiteLocale;
  onNavigate?: (path: string) => void;
}

export const TechnologyPage: React.FC<TechnologyPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;
  const [plateError, setPlateError] = useState(false);

  return (
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'টেকনোলজি ও আর্কিটেকচার ডিসিশন' : 'Technology & Architecture Decisions'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'কম ফুটপ্রিন্ট, উচ্চ নির্ভরযোগ্যতা এবং অন-প্রেমিস ইঞ্জিনিয়ারিং স্ট্যাক'
              : 'Low-footprint, high-reliability on-premises engineering stack.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'GovShield AI-এর প্রতিটি প্রযুক্তি নির্বাচন নথিভুক্ত ADR (Architecture Decision Record)-এর মাধ্যমে নিয়ন্ত্রিত—যাতে বিচ্ছিন্ন সার্ভার থেকে হাই-অ্যাভেইলেবিলিটি ক্লাস্টার পর্যন্ত স্থিতিশীল অপারেশন বজায় থাকে।'
              : 'Every core technology choice in GovShield AI is governed by documented Architecture Decision Records (ADRs) designed for single-site air-gapped estates through HA Kubernetes clusters.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <a
              href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
              download="GovShield-AI-Architecture-Whitepaper.pdf"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bn ? 'আর্কিটেকচার হোয়াইটপেপার (PDF)' : 'Architecture Whitepaper (PDF)'}</span>
            </a>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {bn ? 'v2.0 · ৬ পৃষ্ঠা · Z1–Z4 ও ADR রেফারেন্স' : 'v2.0 · 6 Pages · Z1–Z4 & ADR Reference'}
            </span>
          </div>
          <figure className="pt-6">
            <div className="border border-[var(--border-subtle)] bg-[var(--background)] overflow-hidden">
              <div className="gs-dark-terminal aspect-21/9 w-full overflow-hidden">
                {!plateError ? (
                  <img
                    src={SITE_BRAND.vaultHardwareImage}
                    width={1280}
                    height={720}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setPlateError(true)}
                    alt={
                      bn
                        ? 'এয়ার-গ্যাপড সার্বভৌম ভল্ট র‍্যাক ও ফাইবার ইন্টারকানেক্ট হার্ডওয়্যার'
                        : 'Air-gapped sovereign vault rack and matte fiber interconnect hardware'
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center gap-2 text-stone-400">
                    <Lock className="w-6 h-6 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-mono">
                      {bn ? 'এয়ার-গ্যাপড ভল্ট হার্ডওয়্যার' : 'Air-Gapped Vault Hardware'}
                    </span>
                  </div>
                )}
              </div>
              <figcaption className="px-5 py-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>
                  {bn
                    ? 'হার্ডওয়্যার-আইসোলেটেড mTLS ও অফলাইন WORM স্টোরেজ রেফারেন্স আর্কিটেকচার'
                    : 'Hardware-isolated mTLS and offline WORM storage reference architecture'}
                </span>
                <span className="font-mono">SHA-256 · FIPS 203/204/205 Ready</span>
              </figcaption>
            </div>
          </figure>
        </div>
      </section>

      {/* Approved Stack Table */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--accent-primary)]">
            {bn ? 'অনুমোদিত স্ট্যাক' : 'Approved Stack'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
            {bn ? 'অনুমোদিত এন্টারপ্রাইজ টেকনোলজি স্ট্যাক' : 'Approved Enterprise Technology Stack'}
          </h2>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border-subtle)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                  <th scope="col" className="py-3.5 px-6 font-medium w-56">{bn ? 'লেয়ার' : 'Layer'}</th>
                  <th scope="col" className="py-3.5 px-6 font-medium">{bn ? 'অনুমোদিত প্রযুক্তি' : 'Technologies'}</th>
                  <th scope="col" className="py-3.5 px-6 font-medium">{bn ? 'ইঞ্জিনিয়ারিং ভূমিকা' : 'Engineering Role'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {APPROVED_STACK_GROUPS.map((g, idx) => (
                  <tr key={idx} className="hover:bg-[var(--background)]/60 transition-colors">
                    <td className="py-4 px-6 font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {g.layer[locale]}
                    </td>
                    <td className="py-4 px-6 font-mono text-xs text-[var(--text-primary)]">{g.stack}</td>
                    <td className="py-4 px-6 text-[var(--text-secondary)]">{g.note[locale]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ADR-001 through ADR-005 */}
      <section className="bg-[var(--surface)] border-y border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--accent-primary)] font-mono">ADR-001 → ADR-005</div>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
              {bn ? 'কোর আর্কিটেকচারাল ডিসিশন রেকর্ড' : 'Core Architecture Decision Records'}
            </h2>
          </div>

          <div className="border-y border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
            {ADRS.map((adr) => (
              <article
                key={adr.id}
                className="py-6 sm:py-7 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-baseline"
              >
                <div className="lg:col-span-5 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)]">
                    <span className="text-[var(--text-primary)] font-semibold">{adr.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{adr.decision[locale]}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">{adr.title[locale]}</h3>
                </div>
                <p className="lg:col-span-7 text-sm text-[var(--text-secondary)] leading-[1.65] max-w-[65ch] text-pretty">
                  {adr.rationale[locale]}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Formal Engineering Targets */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
        <div className="space-y-2 max-w-[64ch]">
          <div className="text-xs font-medium text-[var(--status-warning)]">
            {bn ? 'পরিমাপযোগ্য ইঞ্জিনিয়ারিং টার্গেট (Design Targets)' : 'Formal Engineering Acceptance Targets'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
            {bn ? 'পারফরম্যান্স ও রিকভারি বেঞ্চমার্ক লক্ষ্যমাত্রা' : 'Performance & Recovery Design Targets'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
            {bn
              ? 'নিচের মানগুলো আনুষ্ঠানিক ইঞ্জিনিয়ারিং লক্ষ্যমাত্রা। এগুলো প্রোডাকশন দাবি নয়—ডকুমেন্টেড স্টেজিং হার্ডওয়্যারে স্বাধীন বেঞ্চমার্ক সম্পন্ন হলেই কেবল যাচাইকৃত ফলাফল প্রকাশ করা হবে।'
              : 'The figures below are formal engineering design targets rather than claimed production SLAs. Independent staging benchmarks on documented hardware govern production readiness sign-off.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
          {PERFORMANCE_TARGETS.map((item, idx) => (
            <div key={idx} className="bg-[var(--surface)] p-6 space-y-2">
              <div className="text-xs text-[var(--text-muted)]">{item.metric[locale]}</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)] tracking-[-0.02em]">
                {item.target}
              </div>
              <div className="text-xs font-mono text-[var(--text-muted)]">
                {bn ? 'ইঞ্জিনিয়ারিং টার্গেট · স্টেজিং গেট' : 'Engineering target · Staging gate'}
              </div>
            </div>
          ))}
        </div>

        {onNavigate && (
          <div className="pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? 'পূর্ণাঙ্গ আর্কিটেকচার ডক্স ও ADR লাইব্রেরি পড়ুন' : 'Read the Full Architecture & ADR Documentation'}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {bn
                  ? 'সিস্টেম আর্কিটেকচার, API কন্ট্র্যাক্ট, এজেন্ট ডেপ্লয়মেন্ট ও সকল ADR সরাসরি ডকুমেন্টেশন পোর্টালে দেখুন।'
                  : 'Inspect the complete system architecture, API contracts, agent deployment guides, and ADR library in the Docs Portal.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <SiteLink
                href={`${prefix}/docs?cat=system_docs`}
                onNavigate={onNavigate}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bn ? 'ডকুমেন্টেশন পোর্টাল খুলুন' : 'Open Docs Portal'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </SiteLink>
              <SiteLink
                href={`${prefix}/demo`}
                onNavigate={onNavigate}
                className="inline-flex items-center px-4 py-2.5 min-h-[44px] text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                {bn ? 'আর্কিটেকচার ব্রিফিং অনুরোধ' : 'Request Architecture Briefing'}
              </SiteLink>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
