import React, { useState } from 'react';
import { Server } from 'lucide-react';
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

const TRUST_ZONE_NODES = [
  { zone: 'Z1', labelEn: 'Endpoints & OT', labelBn: 'এন্ডপয়েন্ট ও OT', x: 16 },
  { zone: 'Z2', labelEn: 'OCSF & NATS', labelBn: 'OCSF ও NATS', x: 176 },
  { zone: 'Z3', labelEn: 'Sigma & Local AI', labelBn: 'Sigma ও AI', x: 336 },
  { zone: 'Z4', labelEn: 'WORM & Command', labelBn: 'WORM ও কমান্ড', x: 496 },
];

export const ArchitectureExplorer: React.FC<ArchitectureExplorerProps> = ({
  locale,
  showProfiles = true,
}) => {
  const bn = locale === 'bn';
  const [selectedLayerId, setSelectedLayerId] = useState<string>(ARCHITECTURE_LAYERS[0].id);
  const [imgFailed, setImgFailed] = useState(false);

  const activeLayerIndex = Math.max(
    0,
    ARCHITECTURE_LAYERS.findIndex((l) => l.id === selectedLayerId),
  );
  const activeLayer = ARCHITECTURE_LAYERS[activeLayerIndex] ?? ARCHITECTURE_LAYERS[0];
  const activeZoneIdx = Math.min(TRUST_ZONE_NODES.length - 1, Math.floor((activeLayerIndex / ARCHITECTURE_LAYERS.length) * TRUST_ZONE_NODES.length));

  return (
    <div className="space-y-16 min-w-0">
      {/* Interactive 5-Layer Verified Architecture Explorer — Responsive Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div
          className="lg:col-span-5 border-t border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] min-w-0"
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
                className={`w-full min-h-[48px] text-left py-4 px-3.5 transition-colors cursor-pointer relative ${
                  active
                    ? 'bg-[var(--surface-secondary)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]/50'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[2px] bg-[var(--accent-primary)]"
                  />
                )}
                <div className="flex items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        active ? 'text-[var(--accent-primary)] font-semibold' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      L{idx + 1}
                    </span>
                    <span className={`text-sm truncate ${active ? 'font-semibold text-[var(--text-primary)]' : 'font-medium'}`}>
                      {layer.name[locale]}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                    {layer.adr}
                  </span>
                </div>
                <div className="mt-1 pl-7 text-xs text-[var(--text-muted)] truncate">
                  {layer.components}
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
          className="lg:col-span-7 border border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--surface)] overflow-hidden min-w-0"
        >
          {/* Clean Unobstructed Documentary Plate (Zero Gradient Text Slapped Over Image) */}
          <figure className="border-b border-[var(--border-subtle)]">
            <div className="gs-dark-terminal relative aspect-16/9 w-full bg-[var(--code-bg)] overflow-hidden">
              {!imgFailed ? (
                <img
                  src={SITE_BRAND.airgapImage}
                  alt={
                    bn
                      ? 'GovShield AI অন-প্রেমিস সার্ভার হল ও এয়ার-গ্যাপড অবকাঠামো'
                      : 'GovShield AI sovereign on-premises server hall and air-gapped infrastructure'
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
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-stone-300 bg-[var(--code-header-bg)]">
                  <Server className="w-8 h-8 text-stone-400" aria-hidden="true" />
                  <span className="text-xs font-mono">{activeLayer.components}</span>
                </div>
              )}
            </div>
            <figcaption className="px-5 py-3 bg-[var(--surface-secondary)]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[var(--accent-primary)]">{activeLayer.adr}</span>
              <span className="font-mono text-[var(--text-muted)] break-words">
                {activeLayer.components}
              </span>
            </figcaption>
          </figure>

          {/* Custom Inline SVG Trust-Zone Pipeline Topology (Z1 → Z4) */}
          <div className="px-5 sm:px-7 pt-5 pb-2 border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
            <svg
              viewBox="0 0 640 76"
              role="img"
              aria-label={bn ? 'Z1 থেকে Z4 সার্বভৌম ট্রাস্ট জোন প্রবাহ' : 'Z1 to Z4 Sovereign Trust Zone pipeline'}
              className="w-full h-auto"
            >
              <line
                x1="80"
                y1="38"
                x2="560"
                y2="38"
                stroke="var(--border-strong)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              {TRUST_ZONE_NODES.map((node, i) => {
                const isActive = i === activeZoneIdx;
                return (
                  <g key={node.zone} transform={`translate(${node.x}, 10)`}>
                    <rect
                      x="0"
                      y="0"
                      width="128"
                      height="56"
                      rx="4"
                      fill={isActive ? 'var(--accent-subtle)' : 'var(--surface)'}
                      stroke={isActive ? 'var(--accent-primary)' : 'var(--border-default)'}
                      strokeWidth={isActive ? '1.5' : '1'}
                    />
                    <text
                      x="12"
                      y="22"
                      fill={isActive ? 'var(--accent-primary)' : 'var(--text-muted)'}
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="600"
                    >
                      {node.zone}
                    </text>
                    <text
                      x="12"
                      y="41"
                      fill="var(--text-primary)"
                      fontSize="11.5"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                      fontWeight={isActive ? '600' : '500'}
                    >
                      {bn ? node.labelBn : node.labelEn}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            <div className="space-y-2">
              <h3 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-[-0.015em]">
                {activeLayer.name[locale]}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.65] max-w-[65ch] text-pretty">
                {activeLayer.description[locale]}
              </p>
            </div>
            <ul className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
              {activeLayer.guarantees.map((g, idx) => (
                <li
                  key={idx}
                  className="py-3 flex items-baseline gap-3 text-sm text-[var(--text-primary)]"
                >
                  <span className="text-xs font-mono text-[var(--accent-primary)] shrink-0" aria-hidden="true">
                    —
                  </span>
                  <span>{g[locale]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Dual Deployment Profiles: Architectural Comparison Band */}
      {showProfiles && (
        <div className="border-t border-b border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-2 lg:divide-x divide-y lg:divide-y-0 divide-[var(--border-subtle)]">
          <article className="py-8 lg:pr-10 space-y-5 min-w-0">
            <div className="space-y-2">
              <div className="text-xs font-mono text-[var(--text-muted)]">
                {DEPLOYMENT_PROFILES.connected.tag[locale]}
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)] tracking-[-0.015em]">
                {DEPLOYMENT_PROFILES.connected.title[locale]}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                {DEPLOYMENT_PROFILES.connected.subtitle[locale]}
              </p>
            </div>
            <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
              {DEPLOYMENT_PROFILES.connected.points.map((pt, idx) => (
                <li key={idx} className="flex items-baseline gap-2.5">
                  <span className="text-[var(--text-muted)] shrink-0" aria-hidden="true">—</span>
                  <span>{pt[locale]}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="py-8 lg:pl-10 space-y-5 min-w-0">
            <div className="space-y-2">
              <div className="text-xs font-mono text-[var(--accent-primary)]">
                {DEPLOYMENT_PROFILES.airgapped.tag[locale]}
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)] tracking-[-0.015em]">
                {DEPLOYMENT_PROFILES.airgapped.title[locale]}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                {DEPLOYMENT_PROFILES.airgapped.subtitle[locale]}
              </p>
            </div>
            <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
              {DEPLOYMENT_PROFILES.airgapped.points.map((pt, idx) => (
                <li key={idx} className="flex items-baseline gap-2.5">
                  <span className="text-[var(--accent-primary)] shrink-0" aria-hidden="true">—</span>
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
