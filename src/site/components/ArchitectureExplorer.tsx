import React, { useState } from 'react';
import { Check, Lock, ShieldCheck, Server } from 'lucide-react';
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
      {/* Interactive 5-Layer Verified Architecture Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div
          className="lg:col-span-5 space-y-2.5"
          role="tablist"
          aria-orientation="vertical"
          aria-label={bn ? 'আর্কিটেকচার লেয়ারসমূহ' : 'Architecture layers'}
        >
          {ARCHITECTURE_LAYERS.map((layer, idx) => {
            const active = layer.id === activeLayer.id;
            return (
              <button
                key={layer.id}
                id={`arch-tab-${layer.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`arch-panel-${layer.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setSelectedLayerId(layer.id)}
                onKeyDown={(e) => {
                  let nextIdx: number | null = null;
                  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                    nextIdx = (idx + 1) % ARCHITECTURE_LAYERS.length;
                  } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                    nextIdx = (idx - 1 + ARCHITECTURE_LAYERS.length) % ARCHITECTURE_LAYERS.length;
                  } else if (e.key === 'Home') {
                    nextIdx = 0;
                  } else if (e.key === 'End') {
                    nextIdx = ARCHITECTURE_LAYERS.length - 1;
                  }
                  if (nextIdx !== null) {
                    e.preventDefault();
                    const nextLayer = ARCHITECTURE_LAYERS[nextIdx];
                    setSelectedLayerId(nextLayer.id);
                    document.getElementById(`arch-tab-${nextLayer.id}`)?.focus();
                  }
                }}
                className={`w-full min-h-[44px] text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--nav-active-bg)] border-[var(--accent-primary)]/60 text-[var(--nav-active-text)]'
                    : 'bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-secondary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-[var(--accent-primary)] font-semibold">{layer.adr}</span>
                  <span className="truncate text-[var(--text-muted)]">
                    {layer.components.split('·')[0].trim()}
                  </span>
                </div>
                <div className="text-sm font-semibold mt-1 text-[var(--text-primary)]">
                  {layer.name[locale]}
                </div>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`arch-panel-${activeLayer.id}`}
          aria-labelledby={`arch-tab-${activeLayer.id}`}
          tabIndex={0}
          className="lg:col-span-7 bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col"
        >
          <div className="gs-dark-terminal relative aspect-16/9 w-full bg-[var(--code-bg)] border-b border-[var(--border-subtle)] overflow-hidden">
            {!imgFailed ? (
              <img
                src={SITE_BRAND.airgapImage}
                alt={
                  bn
                    ? 'GovShield AI অন-প্রেমিস ও এয়ার-গ্যাপড আর্কিটেকচার টপোলজি'
                    : 'GovShield AI on-premises and air-gapped vault architecture topology'
                }
                width={1280}
                height={720}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300 bg-[var(--code-header-bg)]">
                <Server className="w-8 h-8 text-emerald-400" aria-hidden="true" />
                <span className="text-xs font-mono">{activeLayer.components}</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-emerald-400">{activeLayer.adr}</div>
                <h3 className="text-lg font-semibold text-white">{activeLayer.name[locale]}</h3>
              </div>
              <span className="text-xs font-mono text-slate-200">{activeLayer.components}</span>
            </div>
          </div>

          <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
            <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
              {activeLayer.description[locale]}
            </p>
            <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)]">
              {activeLayer.guarantees.map((g, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]">
                  <Check className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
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
          <article className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-[var(--accent-primary)] font-semibold">
                <span>{DEPLOYMENT_PROFILES.connected.tag[locale]}</span>
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                {DEPLOYMENT_PROFILES.connected.title[locale]}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                {DEPLOYMENT_PROFILES.connected.subtitle[locale]}
              </p>
            </div>
            <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
              {DEPLOYMENT_PROFILES.connected.points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{pt[locale]}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="bg-[var(--surface)] gs-card-elevated border border-[var(--accent-primary)]/45 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-[var(--accent-primary)] font-semibold">
                <span>{DEPLOYMENT_PROFILES.airgapped.tag[locale]}</span>
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                {DEPLOYMENT_PROFILES.airgapped.title[locale]}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                {DEPLOYMENT_PROFILES.airgapped.subtitle[locale]}
              </p>
            </div>
            <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
              {DEPLOYMENT_PROFILES.airgapped.points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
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
