import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FileCode2, Fingerprint, ShieldCheck, Terminal } from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';
import { ProductSpec } from '../../localization/corporateCatalog';

interface ProductPreviewFrameProps {
  product: ProductSpec;
  locale: SiteLocale;
  onExploreProduct?: () => void;
  compact?: boolean;
}

interface SocAlertSpecimen {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  mitre: string;
  host: string;
  summaryEn: string;
  summaryBn: string;
  ocsfClass: string;
  actionEn: string;
  actionBn: string;
}

const SOC_SPECIMEN_ALERTS: SocAlertSpecimen[] = [
  {
    id: 'ALT-9041',
    severity: 'CRITICAL',
    mitre: 'T1003.001',
    host: 'dc-core-02.gov.internal',
    summaryEn: 'LSASS memory handle requested by unsigned child process',
    summaryBn: 'আনসাইনড চাইল্ড প্রসেস থেকে LSASS মেমোরি হ্যান্ডেল অনুরোধ',
    ocsfClass: 'OCSF 1007 · Process Activity',
    actionEn: 'Host isolation queued — awaiting Four-Eyes Tier-2 approval',
    actionBn: 'হোস্ট আইসোলেশন কিউতে — ৪-আইস টিয়ার-২ অনুমোদন অপেক্ষমাণ',
  },
  {
    id: 'ALT-9038',
    severity: 'HIGH',
    mitre: 'T1078.002',
    host: 'iam-gateway-01.cni.internal',
    summaryEn: 'Privileged OIDC token reuse from anomalous ASN',
    summaryBn: 'অস্বাভাবিক ASN থেকে প্রিভিলেজড OIDC টোকেন পুনরায় ব্যবহার',
    ocsfClass: 'OCSF 3002 · Authentication',
    actionEn: 'Session revocation ready — WORM audit event linked',
    actionBn: 'সেশন রিভোকেশন প্রস্তুত — WORM অডিট ইভেন্ট সংযুক্ত',
  },
  {
    id: 'ALT-9034',
    severity: 'MEDIUM',
    mitre: 'T1041',
    host: 'scada-mirror-04.grid.internal',
    summaryEn: 'Outbound DNS beacon cadence deviation (passive tap)',
    summaryBn: 'আউটবাউন্ড DNS বিকন ক্যাডেন্স বিচ্যুতি (প্যাসিভ ট্যাপ)',
    ocsfClass: 'OCSF 4003 · DNS Activity',
    actionEn: 'Passive OT observation only — zero active actuation permitted',
    actionBn: 'শুধুমাত্র প্যাসিভ OT পর্যবেক্ষণ — সক্রিয় হস্তক্ষেপ নিষিদ্ধ',
  },
];

const SIGMA_YAML_SPECIMEN = `title: Sovereign LSASS Credential Memory Access
id: gs-sigma-2026-0114
status: shadow_verified
logsource:
  category: process_access
  product: linux_ebpf
detection:
  selection:
    target_image|endswith: '/lsass'
    granted_access|contains: '0x1010'
  condition: selection
level: critical`;

const SECTOR_READINESS_SPECIMEN = [
  { nameEn: 'Power & Grid Control', nameBn: 'বিদ্যুৎ ও গ্রিড কন্ট্রোল', score: 94, posture: 'Passive OT' },
  { nameEn: 'National Financial Clearing', nameBn: 'জাতীয় আর্থিক ক্লিয়ারিং', score: 91, posture: 'WORM Sealed' },
  { nameEn: 'Telecom Core Backbone', nameBn: 'টেলিকম কোর ব্যাকবোন', score: 87, posture: 'OCSF Active' },
  { nameEn: 'Ministry Identity Mesh', nameBn: 'মন্ত্রণালয় আইডেন্টিটি মেশ', score: 96, posture: 'Four-Eyes' },
];

export const ProductPreviewFrame: React.FC<ProductPreviewFrameProps> = ({
  product,
  locale,
  onExploreProduct,
  compact = false,
}) => {
  const bn = locale === 'bn';
  const [selectedAlertId, setSelectedAlertId] = useState<string>(SOC_SPECIMEN_ALERTS[0].id);
  const [ruleStage, setRuleStage] = useState<'draft' | 'shadow' | 'approved'>('shadow');

  const activeAlert =
    SOC_SPECIMEN_ALERTS.find((a) => a.id === selectedAlertId) ?? SOC_SPECIMEN_ALERTS[0];

  const workspaceRoute =
    product.slug === 'soc-analyst-console'
      ? 'govshield://console/soc-triage'
      : product.slug === 'ai-forensic-studio'
        ? 'govshield://console/forensic-vault'
        : product.slug === 'ai-rule-builder'
          ? 'govshield://console/sigma-studio'
          : 'govshield://command/ciso-ledger';

  return (
    <div className="border border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--surface)] text-[var(--text-primary)] overflow-hidden min-w-0">
      {/* Authentic Dark Sovereign Workspace Specimen Frame */}
      <div className="gs-dark-terminal border-b border-[var(--border-subtle)]">
        {/* Minimal Window Chrome */}
        <div className="gs-terminal-header px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Terminal className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            <span className="font-mono text-stone-200 truncate">{workspaceRoute}</span>
          </div>
          <span className="font-mono text-xs text-stone-400 whitespace-nowrap shrink-0">
            {bn ? 'রোল-ভিত্তিক প্রিভিউ' : 'RBAC Specimen'}
          </span>
        </div>

        {/* Product-Specific Interactive Live Specimen */}
        <div className={compact ? 'p-4' : 'p-4 sm:p-5'}>
          {product.slug === 'soc-analyst-console' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
                <span className="font-mono">
                  {bn ? 'সক্রিয় OCSF অ্যালার্ট কিউ' : 'Live OCSF Triage Queue'}
                </span>
                <span className="font-mono tabular-nums text-[var(--accent-primary)]">
                  3 {bn ? 'নির্বাচিত নমুনা' : 'inspectable events'}
                </span>
              </div>

              <div className="border border-stone-800 rounded-[var(--radius-sm)] divide-y divide-stone-800/90 overflow-hidden">
                {SOC_SPECIMEN_ALERTS.map((alert) => {
                  const selected = alert.id === activeAlert.id;
                  const dotTone =
                    alert.severity === 'CRITICAL'
                      ? 'bg-red-400'
                      : alert.severity === 'HIGH'
                        ? 'bg-orange-400'
                        : 'bg-amber-400';
                  return (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => setSelectedAlertId(alert.id)}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                        selected ? 'bg-stone-800/80' : 'hover:bg-stone-900/70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotTone}`} aria-hidden="true" />
                          <span className="font-mono font-semibold text-stone-100">{alert.id}</span>
                          <span className="font-mono text-stone-400">{alert.mitre}</span>
                        </div>
                        <span className="font-mono text-xs text-stone-400 truncate max-w-full">
                          {alert.host}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-stone-300 leading-relaxed">
                        {bn ? alert.summaryBn : alert.summaryEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="gs-terminal-code-neutral border border-stone-800 rounded-[var(--radius-sm)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="font-mono text-[var(--accent-primary)]">{activeAlert.ocsfClass}</div>
                  <div className="text-stone-300">
                    {bn ? activeAlert.actionBn : activeAlert.actionEn}
                  </div>
                </div>
                <span className="font-mono text-xs text-stone-400 whitespace-nowrap shrink-0">
                  {activeAlert.severity}
                </span>
              </div>
            </div>
          )}

          {product.slug === 'ai-forensic-studio' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-stone-800 pb-2.5">
                <div className="flex items-center gap-2 font-mono text-stone-200 min-w-0">
                  <Fingerprint className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <span className="truncate">SHA-256 · 8f4e2b91c0a3...d71e4c2a</span>
                </div>
                <span className="font-mono text-[var(--accent-primary)] shrink-0">
                  {bn ? 'মারকেল চেইন যাচাইকৃত' : 'Merkle Verified'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-stone-800 rounded-[var(--radius-sm)] p-3.5 space-y-2 bg-stone-950/60">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-[var(--accent-primary)]">
                      {bn ? 'যাচাইকৃত প্রমাণ' : 'VERIFIED FACT'}
                    </span>
                    <span className="text-stone-400">WORM #412</span>
                  </div>
                  <p className="text-xs text-stone-200 leading-relaxed">
                    {bn
                      ? 'মেমোরি ডাম্প এবং প্রসেস ট্রি হ্যাশ কাস্টডি শৃঙ্খলের সাথে ১০০% মিলেছে।'
                      : 'Acquired memory image and eBPF process lineage match sealed custody digest with zero drift.'}
                  </p>
                  <div className="text-xs font-mono text-stone-400 truncate">
                    custody_id: EVD-2026-0891
                  </div>
                </div>

                <div className="border border-stone-800 rounded-[var(--radius-sm)] p-3.5 space-y-2 bg-stone-950/60">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-amber-300">
                      {bn ? 'AI অনুমান · রিভিউ আবশ্যক' : 'AI HYPOTHESIS'}
                    </span>
                    <span className="text-stone-400">Local vLLM</span>
                  </div>
                  <p className="text-xs text-stone-200 leading-relaxed">
                    {bn
                      ? 'ল্যাটারাল মুভমেন্টের সম্ভাব্য পথ চিহ্নিত — বিশ্লেষকের অনুমোদন ছাড়া কোনো পদক্ষেপ নেওয়া হয় না।'
                      : 'Probable credential replay sequence inferred from 3 correlated hosts — human sign-off required.'}
                  </p>
                  <div className="text-xs font-mono text-stone-400 truncate">
                    egress: 0 bytes external
                  </div>
                </div>
              </div>
            </div>
          )}

          {product.slug === 'ai-rule-builder' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-mono text-stone-300">
                  <FileCode2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <span>lsass_sovereign_guard.sigma.yml</span>
                </div>
                <div className="flex items-center gap-1 text-xs font-mono" role="group" aria-label="Rule lifecycle stages">
                  {(['draft', 'shadow', 'approved'] as const).map((stage) => (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => setRuleStage(stage)}
                      className={`px-2 py-1 rounded-[var(--radius-sm)] cursor-pointer transition-colors ${
                        ruleStage === stage
                          ? 'bg-stone-700 text-stone-100'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {stage === 'draft'
                        ? bn
                          ? 'খসড়া'
                          : 'Draft'
                        : stage === 'shadow'
                          ? bn
                            ? 'শ্যাডো'
                            : 'Shadow'
                          : bn
                            ? 'অনুমোদিত'
                            : 'Approved'}
                    </button>
                  ))}
                </div>
              </div>

              <pre className="gs-terminal-code-neutral border border-stone-800 rounded-[var(--radius-sm)] p-3 text-xs font-mono leading-relaxed overflow-x-auto max-w-full">
                <code>{SIGMA_YAML_SPECIMEN}</code>
              </pre>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  {ruleStage === 'draft'
                    ? bn
                      ? 'স্কিমা যাচাই সম্পন্ন · শ্যাডো রিপ্লে অপেক্ষমাণ'
                      : 'Sigma schema valid · awaiting shadow replay'
                    : ruleStage === 'shadow'
                      ? bn
                        ? '৭২ ঘণ্টা শ্যাডো রিপ্লে: ০টি ফলস পজিটিভ'
                        : '72h shadow replay: 0 false positives across OCSF corpus'
                      : bn
                        ? '৪-আইস অনুমোদনে স্বাক্ষরিত · ডিপ্লয় প্রস্তুত'
                        : 'Dual-control signed · ready for staged fleet rollout'}
                </span>
              </div>
            </div>
          )}

          {product.slug === 'executive-ciso' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-stone-300">
                  {bn ? 'জাতীয় CII খাত প্রস্তুতি সূচক' : 'National CII Sector Posture'}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[var(--accent-primary)]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{bn ? 'WORM স্বাক্ষরিত' : 'WORM Attested'}</span>
                </span>
              </div>

              <div className="space-y-2.5">
                {SECTOR_READINESS_SPECIMEN.map((item) => (
                  <div key={item.nameEn} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-stone-200 truncate">
                        {bn ? item.nameBn : item.nameEn}
                      </span>
                      <div className="flex items-center gap-2.5 font-mono tabular-nums shrink-0">
                        <span className="text-stone-400 hidden sm:inline">{item.posture}</span>
                        <span className="text-stone-100 font-semibold">{item.score}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-stone-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-primary)] rounded-full"
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-stone-400">
                <span>ledger_head: 9c21f0e8...44b7</span>
                <span>{bn ? 'রিয়েল-টাইম টেন্যান্ট বিচ্ছিন্নতা' : 'Tenant-Isolated Export'}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Verified Module Specifications Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] bg-[var(--surface)]">
        {product.previewModules.map((mod, idx) => (
          <div key={idx} className="p-4 sm:p-5 space-y-1.5 min-w-0">
            <div className="text-xs font-mono text-[var(--accent-primary)]">{mod.tag}</div>
            <div className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
              {mod.label[locale]}
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {mod.detail[locale]}
            </p>
          </div>
        ))}
      </div>

      {/* Footnote Strip */}
      <div className="px-4 sm:px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--surface-secondary)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs text-[var(--text-muted)]">{product.apiSurfaceNote[locale]}</span>
        {onExploreProduct && (
          <button
            type="button"
            onClick={onExploreProduct}
            className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors self-start sm:self-auto"
          >
            <span>{bn ? 'বিস্তারিত স্পেসিফিকেশন' : 'Full Specification'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
