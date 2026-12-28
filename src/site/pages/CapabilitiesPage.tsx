import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { SiteLocale, THREAT_LANDSCAPE_ITEMS } from '../../localization/siteContent';
import { PLATFORM_CAPABILITIES } from '../../localization/corporateCatalog';
import { SiteLink } from '../components/SiteLink';

interface CapabilitiesPageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const CapabilitiesPage: React.FC<CapabilitiesPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  return (
    <div>
      {/* Executive Page Header */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-4">
          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
            {bn ? 'প্ল্যাটফর্ম সক্ষমতা ম্যাট্রিক্স' : 'Platform Capabilities Matrix'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] max-w-3xl tracking-tight text-balance">
            {bn
              ? 'সনাক্তকরণ থেকে ফরেনসিক প্রমাণ ও সাইবার রেজিলিয়েন্স পর্যন্ত আটটি কোর সক্ষমতা'
              : 'Eight Core Capabilities Spanning Detection, Forensics, Governance & Cyber Resilience'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-relaxed text-pretty">
            {bn
              ? 'প্রতিটি সক্ষমতা যাচাইযোগ্য ডেটা স্কিমা, সার্ভার-সাইড অথরাইজেশন এবং মানব-অনুমোদিত ওয়ার্কফ্লোর ওপর ভিত্তি করে নির্মিত।'
              : 'Each capability is engineered on normalized schemas, server-side access controls, and human-authorized workflows across on-premises and air-gapped estates.'}
          </p>
        </div>
      </section>

      {/* 8 Capabilities Detailed Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PLATFORM_CAPABILITIES.map((cap) => (
            <article
              key={cap.id}
              className="bg-[var(--surface)] border border-[var(--border-subtle)] gs-card-elevated rounded-lg p-6 sm:p-8 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-2.5">
                <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
                  {cap.title[locale]}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-[65ch] text-pretty">
                  {cap.summary[locale]}
                </p>
              </div>
              <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
                <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                  {cap.highlights.map((h, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{h[locale]}</span>
                    </li>
                  ))}
                </ul>
                <SiteLink
                  href={`${prefix}/products/${cap.relatedProduct}`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <span>{bn ? 'সংশ্লিষ্ট প্রোডাক্ট স্পেসিফিকেশন দেখুন' : 'Inspect Related Product'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </SiteLink>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Threat Scenarios Addressed */}
      <section className="bg-[var(--surface)] border-t border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
              {bn ? 'প্রতিরক্ষা আর্কিটেকচার বনাম হুমকি' : 'Defensive Architecture Against Key Threat Vectors'}
            </div>
            <h2 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
              {bn ? 'চারটি উচ্চ-অগ্রাধিকার হুমকি পরিস্থিতি' : 'Four High-Priority Threat Scenarios'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 border border-[var(--border-subtle)] rounded-lg overflow-hidden">
            {THREAT_LANDSCAPE_ITEMS.map((item, idx) => (
              <article
                key={item.index}
                className={`p-6 sm:p-7 space-y-3 bg-[var(--surface-secondary)] flex flex-col justify-between ${
                  idx > 0 ? 'border-t border-[var(--border-subtle)]' : ''
                } ${idx === 1 ? 'md:border-t-0' : ''} ${
                  idx % 2 === 0 ? 'md:border-r md:border-[var(--border-subtle)]' : ''
                }`}
              >
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {item.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed text-pretty">
                    {item.description[locale]}
                  </p>
                </div>
                <div className="pt-3 border-t border-[var(--border-subtle)] text-xs font-mono text-[var(--status-success)] font-medium">
                  {item.defense[locale]}
                </div>
              </article>
            ))}
          </div>

          <div className="pt-2">
            <SiteLink
              href={`${prefix}/demo`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
            >
              <span>{bn ? 'টেকনিক্যাল ডেমো অনুরোধ করুন' : 'Request a Technical Demo'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>
        </div>
      </section>
    </div>
  );
};
