'use client';

import React, { useRef, useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import {
  ARCHITECTURE_LAYERS,
  DEPLOYMENT_PROFILES,
  SITE_BRAND,
} from '@/content/siteContent';
import type { SiteLocale } from '@/lib/i18n';

interface ArchitectureExplorerProps {
  locale: SiteLocale;
  showProfiles?: boolean;
}

export function ArchitectureExplorer({
  locale,
  showProfiles = true,
}: ArchitectureExplorerProps) {
  const bn = locale === 'bn';
  const [activeLayerId, setActiveLayerId] = useState<string>(ARCHITECTURE_LAYERS[0]!.id);
  const [airgapImgError, setAirgapImgError] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeLayer =
    ARCHITECTURE_LAYERS.find((layer) => layer.id === activeLayerId) ?? ARCHITECTURE_LAYERS[0]!;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = ARCHITECTURE_LAYERS.length;
    let nextIndex: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      nextIndex = (index + 1) % count;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + count) % count;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = count - 1;
    }
    if (nextIndex !== null) {
      e.preventDefault();
      const target = ARCHITECTURE_LAYERS[nextIndex];
      if (target) {
        setActiveLayerId(target.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <div className="space-y-12">
      {/* Interactive 5-Layer Architecture Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label={bn ? 'প্ল্যাটফর্ম আর্কিটেকচার লেয়ার' : 'Platform architecture layers'}
          className="lg:col-span-5 space-y-2"
        >
          {ARCHITECTURE_LAYERS.map((layer, index) => {
            const active = layer.id === activeLayer.id;
            return (
              <button
                key={layer.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`tab-${layer.id}`}
                role="tab"
                type="button"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                aria-controls={`panel-${layer.id}`}
                onClick={() => setActiveLayerId(layer.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`relative w-full text-left p-4 rounded-xl border transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-[var(--nav-active-bg)] border-[var(--accent-primary)]/50 text-[var(--nav-active-text)]'
                    : 'bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/35 hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                    {layer.adr}
                  </span>
                  <span className="text-xs text-[var(--text-muted)] font-mono truncate max-w-[65%]">
                    {layer.components.split('·')[0]?.trim()}
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                  {layer.name[locale]}
                </div>
              </button>
            );
          })}
        </div>

        <div
          id={`panel-${activeLayer.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeLayer.id}`}
          tabIndex={0}
          className="lg:col-span-7 bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 sm:p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                {activeLayer.adr}
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)] mt-1">
                {activeLayer.name[locale]}
              </h3>
            </div>
            <div className="text-xs font-mono text-[var(--text-muted)]">{activeLayer.components}</div>
          </div>

          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
            {activeLayer.description[locale]}
          </p>

          <div className="space-y-3 pt-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {bn ? 'মূল প্রকৌশল ও নিরাপত্তা গ্যারান্টি' : 'Core Engineering & Security Guarantees'}
            </div>
            <ul className="space-y-2.5">
              {activeLayer.guarantees.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]/90"
                >
                  <Check
                    className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{item[locale]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Connected vs. Air-Gapped Dual Profiles */}
      {showProfiles && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {[DEPLOYMENT_PROFILES.connected, DEPLOYMENT_PROFILES.airgapped].map((profile, idx) => (
              <article
                key={idx}
                className={`bg-[var(--surface)] gs-card-elevated border rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5 ${
                  idx === 1
                    ? 'border-[var(--accent-primary)]/45'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                <div className="space-y-3">
                  <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                    {profile.tag[locale]} ·{' '}
                    {idx === 0
                      ? bn
                        ? 'গ্রাহক ডেটা সেন্টার'
                        : 'Customer Data Center'
                      : bn
                        ? 'ভৌতভাবে বিচ্ছিন্ন নেটওয়ার্ক'
                        : 'Physically Isolated Network'}
                  </div>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                    {profile.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                    {profile.subtitle[locale]}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)]">
                  {profile.points.map((point, pIdx) => (
                    <li
                      key={pIdx}
                      className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]/90"
                    >
                      <Check
                        className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{point[locale]}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="gs-dark-terminal lg:col-span-7 relative min-h-[240px] bg-[var(--code-bg)]">
              {!airgapImgError ? (
                <img
                  src={SITE_BRAND.airgapImage}
                  width={1280}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  alt={
                    bn
                      ? 'এয়ার-গ্যাপড অন-প্রেমিস নেটওয়ার্ক টপোলজি ভল্ট'
                      : 'Air-gapped on-premises network vault topology'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setAirgapImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-slate-400">
                  <ShieldCheck className="w-10 h-10 text-emerald-400" aria-hidden="true" />
                  <span className="text-xs font-mono">
                    {bn ? 'এয়ার-গ্যাপড ভল্ট টপোলজি' : 'Air-Gapped Vault Topology'}
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
            </div>

            <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-center space-y-4">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {bn ? 'সাইনড অফলাইন ডেলিভারি' : 'Signed Offline Delivery'}
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)] text-balance">
                {bn
                  ? 'একই প্রোডাক্ট কোডবেস, দুটি ডিপ্লয়মেন্ট প্রোফাইল'
                  : 'Single Product Codebase, Two Deployment Profiles'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                {bn
                  ? 'এয়ার-গ্যাপড ডিপ্লয়মেন্ট কোনো আলাদা ফর্ক নয়। প্রতিটি রিলিজ cosign সিগনেচার, Syft SBOM এবং অফলাইন ইনস্টলার বান্ডলসহ প্রস্তুত করা হয় যাতে ইন্টারনেট-বিচ্ছিন্ন নেটওয়ার্কেও শূন্য বাহ্যিক কলে পূর্ণ নিরাপত্তা নিশ্চিত থাকে।'
                  : 'Air-gapped operation is not a separate fork. Every release is designed to ship with cosign image signatures, Syft SBOM manifests, and offline installer bundles validated against zero-egress firewall rules.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
