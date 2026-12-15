'use client';

import React, { useState } from 'react';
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

  const activeLayer =
    ARCHITECTURE_LAYERS.find((layer) => layer.id === activeLayerId) ?? ARCHITECTURE_LAYERS[0]!;

  return (
    <div className="space-y-12">
      {/* Interactive 5-Layer Architecture Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          role="tablist"
          aria-label={bn ? 'প্ল্যাটফর্ম আর্কিটেকচার লেয়ার' : 'Platform architecture layers'}
          className="lg:col-span-5 space-y-2"
        >
          {ARCHITECTURE_LAYERS.map((layer) => {
            const active = layer.id === activeLayer.id;
            return (
              <button
                key={layer.id}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls={`panel-${layer.id}`}
                onClick={() => setActiveLayerId(layer.id)}
                className={`w-full text-left p-4 rounded-lg border transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#162033] border-cyan-500/60 text-slate-100'
                    : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-cyan-400">
                    {layer.step}. {layer.adr}
                  </span>
                  <span className="text-xs text-slate-400 font-mono truncate max-w-[60%]">
                    {layer.components.split('·')[0]?.trim()}
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold">{layer.name[locale]}</div>
              </button>
            );
          })}
        </div>

        <div
          id={`panel-${activeLayer.id}`}
          role="tabpanel"
          className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-lg p-6 sm:p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
            <div>
              <div className="text-xs font-mono text-cyan-400">
                {activeLayer.step} · {activeLayer.adr}
              </div>
              <h3 className="text-xl font-bold text-slate-100 mt-1">
                {activeLayer.name[locale]}
              </h3>
            </div>
            <div className="text-xs font-mono text-emerald-400">{activeLayer.components}</div>
          </div>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {activeLayer.description[locale]}
          </p>

          <div className="space-y-3 pt-2">
            <div className="text-xs font-semibold text-slate-400">
              {bn ? 'মূল প্রকৌশল ও নিরাপত্তা গ্যারান্টি' : 'Core Engineering & Security Guarantees'}
            </div>
            <ul className="space-y-2.5">
              {activeLayer.guarantees.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-200">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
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
                className="bg-[#111827] border border-slate-800 rounded-lg p-6 sm:p-7 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="text-xs font-mono text-cyan-400">
                    {profile.tag[locale]} ·{' '}
                    {idx === 0
                      ? bn
                        ? 'গ্রাহক ডেটা সেন্টার'
                        : 'Customer Data Center'
                      : bn
                        ? 'ভৌতভাবে বিচ্ছিন্ন নেটওয়ার্ক'
                        : 'Physically Isolated Network'}
                  </div>
                  <h3 className="text-xl font-bold text-slate-100">{profile.title[locale]}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {profile.subtitle[locale]}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-4 border-t border-slate-800">
                  {profile.points.map((point, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-2.5 text-sm text-slate-200">
                      <Check
                        className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{point[locale]}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 relative min-h-[240px] bg-[#0B1120]">
              {!airgapImgError ? (
                <img
                  src={SITE_BRAND.airgapImage}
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
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0F1E]/80 via-transparent to-transparent" />
            </div>

            <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-center space-y-4">
              <div className="text-xs font-mono text-emerald-400">
                {bn ? 'সাইনড অফলাইন ডেলিভারি' : 'Signed Offline Delivery'}
              </div>
              <h3 className="text-xl font-bold text-slate-100">
                {bn
                  ? 'একই প্রোডাক্ট কোডবেস, দুটি ডিপ্লয়মেন্ট প্রোফাইল'
                  : 'Single Product Codebase, Two Deployment Profiles'}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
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
