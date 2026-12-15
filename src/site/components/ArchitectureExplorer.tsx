import React, { useState } from 'react';
import { Check, Lock, Shield, Server } from 'lucide-react';
import {
  ARCHITECTURE_LAYERS,
  DEPLOYMENT_PROFILES,
  SITE_BRAND,
  SiteLocale,
} from '../../localization/siteContent';

interface ArchitectureExplorerProps {
  locale: SiteLocale;
  showProfiles?: boolean;
}

export const ArchitectureExplorer: React.FC<ArchitectureExplorerProps> = ({
  locale,
  showProfiles = true,
}) => {
  const bn = locale === 'bn';
  const [selectedLayerId, setSelectedLayerId] = useState<string>(ARCHITECTURE_LAYERS[0].id);
  const [imgFailed, setImgFailed] = useState(false);

  const activeLayer =
    ARCHITECTURE_LAYERS.find((l) => l.id === selectedLayerId) ?? ARCHITECTURE_LAYERS[0];

  return (
    <div className="space-y-12">
      {/* Interactive 5-Layer Architecture Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 space-y-2" role="tablist" aria-label="Architecture layers">
          {ARCHITECTURE_LAYERS.map((layer) => {
            const active = layer.id === activeLayer.id;
            return (
              <button
                key={layer.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedLayerId(layer.id)}
                className={`w-full min-h-[44px] text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#162033] border-cyan-500/60'
                    : 'bg-[#111827] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className={active ? 'text-cyan-400 font-semibold' : 'text-slate-400'}>
                    {layer.step}. {layer.adr}
                  </span>
                  <span className="text-slate-400 truncate">{layer.components.split('·')[0].trim()}</span>
                </div>
                <div className="text-sm font-semibold text-slate-100 mt-1">
                  {layer.name[locale]}
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden flex flex-col">
          <div className="relative aspect-16/9 w-full bg-[#0F172A] border-b border-slate-800 overflow-hidden">
            {!imgFailed ? (
              <img
                src={SITE_BRAND.airgapImage}
                alt={
                  bn
                    ? 'GovShield AI এয়ার-গ্যাপড অন-প্রেমিস আর্কিটেকচার ভিজ্যুয়ালাইজেশন'
                    : 'GovShield AI air-gapped on-premises vault architecture visualization'
                }
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 bg-gradient-to-br from-[#0F172A] to-[#162033]">
                <Server className="w-8 h-8 text-cyan-400" />
                <span className="text-xs font-mono">{activeLayer.components}</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/90 via-[#0B1120]/30 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-cyan-300">
                  {activeLayer.step} · {activeLayer.adr}
                </div>
                <h3 className="text-lg font-bold text-white">{activeLayer.name[locale]}</h3>
              </div>
              <span className="text-xs font-mono text-slate-300">{activeLayer.components}</span>
            </div>
          </div>

          <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
            <p className="text-sm text-slate-300 leading-relaxed">
              {activeLayer.description[locale]}
            </p>
            <ul className="space-y-2.5 pt-3 border-t border-slate-800">
              {activeLayer.guarantees.map((g, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-200">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{g[locale]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Dual Deployment Profiles: Connected On-Premises vs Air-Gapped On-Premises */}
      {showProfiles && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <article className="bg-[#111827] border border-slate-800 rounded-lg p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-cyan-400">
                <span>{DEPLOYMENT_PROFILES.connected.tag[locale]}</span>
                <Shield className="w-4 h-4 shrink-0" />
              </div>
              <h3 className="text-xl font-bold text-slate-100">
                {DEPLOYMENT_PROFILES.connected.title[locale]}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {DEPLOYMENT_PROFILES.connected.subtitle[locale]}
              </p>
            </div>
            <ul className="space-y-2.5 pt-4 border-t border-slate-800 text-sm text-slate-200">
              {DEPLOYMENT_PROFILES.connected.points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>{pt[locale]}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="bg-[#111827] border border-emerald-500/30 rounded-lg p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-emerald-400">
                <span>{DEPLOYMENT_PROFILES.airgapped.tag[locale]}</span>
                <Lock className="w-4 h-4 shrink-0" />
              </div>
              <h3 className="text-xl font-bold text-slate-100">
                {DEPLOYMENT_PROFILES.airgapped.title[locale]}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {DEPLOYMENT_PROFILES.airgapped.subtitle[locale]}
              </p>
            </div>
            <ul className="space-y-2.5 pt-4 border-t border-slate-800 text-sm text-slate-200">
              {DEPLOYMENT_PROFILES.airgapped.points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{pt[locale]}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      )}
    </div>
  );
};
