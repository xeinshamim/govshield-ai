import React from 'react';
import {
  Crosshair,
  Download,
  Plus,
  Upload,
} from 'lucide-react';
import { type DigitalAssetRecord } from '../../lib/registryStore';
import { type SecurityEventRecord } from '../../lib/siemStore';
import {
  type CorrelateIocsApiResponse,
  type RemediationCampaignRecord,
  type ThreatFeedRecord,
  type ThreatIocRecord,
  updateIocStatus,
  updateRemediationCampaignProgress,
  updateThreatFeedStatus,
} from '../../lib/threatVulnStore';
import {
  CAMPAIGN_STATUS_VALUES,
  type RemediationCampaignStatus,
  SAMPLE_STIX_BUNDLE_JSON,
  THREAT_FEED_SOURCE_TYPES,
  type ThreatFeedSourceType,
  TLP_LEVEL_VALUES,
  type TlpLevel,
  VULN_PRIORITY_TIERS,
  type VulnPriorityTier,
} from '../../shared/threatVulnSchema';
import { type SiemSeverity } from '../../shared/siemSchema';
import { EmptyState, ModalDialog } from '../ui/PlatformPrimitives';

interface IntelFeedsCorrelationCampaignTabsProps {
  bn: boolean;
  subTab: 'feeds_iocs' | 'correlation' | 'campaigns';
  activeTenantId: string;
  actorRole: string;
  busy: boolean;
  feeds: ThreatFeedRecord[];
  iocs: ThreatIocRecord[];
  activeIocCount: number;
  assets: DigitalAssetRecord[];
  events: SecurityEventRecord[];
  campaigns: RemediationCampaignRecord[];
  correlationResult: CorrelateIocsApiResponse | null;
  tlpBadge: Record<TlpLevel, string>;
  severityBadge: Record<SiemSeverity, string>;
  priorityBadge: Record<VulnPriorityTier, string>;
  formatDateShort: (ms: number) => string;
  loadTenantIntelData: (tenantId: string) => Promise<void>;
  // Feed form state
  showFeedForm: boolean;
  setShowFeedForm: (val: boolean) => void;
  feedName: string;
  setFeedName: (val: string) => void;
  feedSourceType: ThreatFeedSourceType;
  setFeedSourceType: (val: ThreatFeedSourceType) => void;
  feedTlp: TlpLevel;
  setFeedTlp: (val: TlpLevel) => void;
  feedEndpoint: string;
  setFeedEndpoint: (val: string) => void;
  feedTrust: number;
  setFeedTrust: (val: number) => void;
  handleCreateFeed: (e: React.FormEvent) => Promise<void>;
  // STIX ingestion/export state
  ingestFeedId: string;
  setIngestFeedId: (val: string) => void;
  ingestTlp: TlpLevel;
  setIngestTlp: (val: TlpLevel) => void;
  ingestTtlDays: number;
  setIngestTtlDays: (val: number) => void;
  stixJsonInput: string;
  setStixJsonInput: (val: string) => void;
  exportMaxTlp: TlpLevel;
  setExportMaxTlp: (val: TlpLevel) => void;
  handleIngestStix: (e: React.FormEvent) => Promise<void>;
  handleExportStix: () => Promise<void>;
  handleRunCorrelation: () => Promise<void>;
  // Campaign form state
  showCampForm: boolean;
  setShowCampForm: (val: boolean) => void;
  campTitleEn: string;
  setCampTitleEn: (val: string) => void;
  campTitleBn: string;
  setCampTitleBn: (val: string) => void;
  campPriority: VulnPriorityTier;
  setCampPriority: (val: VulnPriorityTier) => void;
  campOwner: string;
  setCampOwner: (val: string) => void;
  campSlaDays: number;
  setCampSlaDays: (val: number) => void;
  campCves: string;
  setCampCves: (val: string) => void;
  campAssets: string;
  setCampAssets: (val: string) => void;
  handleCreateCampaign: (e: React.FormEvent) => Promise<void>;
}

export const IntelFeedsCorrelationCampaignTabs: React.FC<IntelFeedsCorrelationCampaignTabsProps> = ({
  bn,
  subTab,
  activeTenantId,
  actorRole,
  busy,
  feeds,
  iocs,
  activeIocCount,
  assets,
  events,
  campaigns,
  correlationResult,
  tlpBadge,
  severityBadge,
  priorityBadge,
  formatDateShort,
  loadTenantIntelData,
  showFeedForm,
  setShowFeedForm,
  feedName,
  setFeedName,
  feedSourceType,
  setFeedSourceType,
  feedTlp,
  setFeedTlp,
  feedEndpoint,
  setFeedEndpoint,
  feedTrust,
  setFeedTrust,
  handleCreateFeed,
  ingestFeedId,
  setIngestFeedId,
  ingestTlp,
  setIngestTlp,
  ingestTtlDays,
  setIngestTtlDays,
  stixJsonInput,
  setStixJsonInput,
  exportMaxTlp,
  setExportMaxTlp,
  handleIngestStix,
  handleExportStix,
  handleRunCorrelation,
  showCampForm,
  setShowCampForm,
  campTitleEn,
  setCampTitleEn,
  campTitleBn,
  setCampTitleBn,
  campPriority,
  setCampPriority,
  campOwner,
  setCampOwner,
  campSlaDays,
  setCampSlaDays,
  campCves,
  setCampCves,
  campAssets,
  setCampAssets,
  handleCreateCampaign,
}) => {
  if (subTab === 'feeds_iocs') {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {bn ? 'নিবন্ধিত থ্রেট ইন্টেলিজেন্স ফিড' : 'Registered Threat Intelligence Feeds'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {bn
                  ? 'কেবল Tenant Admin / Platform Admin নতুন ফিড নিবন্ধন বা বাতিল করতে পারবেন।'
                  : 'Only Tenant Admins / Platform Admins can register or revoke sovereign intelligence feeds.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowFeedForm(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {bn ? 'নতুন ফিড নিবন্ধন' : 'Register Threat Feed'}
            </button>
          </div>

          <ModalDialog
            open={showFeedForm}
            onClose={() => setShowFeedForm(false)}
            title={bn ? 'নতুন থ্রেট ইন্টেলিজেন্স ফিড নিবন্ধন' : 'Register Sovereign Threat Intelligence Feed'}
            subtitle={
              bn
                ? 'STIX 2.1 / TAXII 2.1 সোর্স এবং ডিফল্ট TLP সীমা নির্ধারণ করুন।'
                : 'Configure source type, endpoint reference, trust score, and default TLP marking.'
            }
            closeLabel={bn ? 'বন্ধ করুন' : 'Close'}
            maxWidthClass="max-w-2xl"
          >
            <form onSubmit={(e) => void handleCreateFeed(e)} className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {bn ? 'ফিডের নাম' : 'Feed Name'}
                  </label>
                  <input
                    required
                    value={feedName}
                    onChange={(e) => setFeedName(e.target.value)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {bn ? 'সোর্সের ধরন' : 'Source Type'}
                  </label>
                  <select
                    value={feedSourceType}
                    onChange={(e) => setFeedSourceType(e.target.value as ThreatFeedSourceType)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  >
                    {THREAT_FEED_SOURCE_TYPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {bn ? 'ডিফল্ট TLP' : 'Default TLP'}
                  </label>
                  <select
                    value={feedTlp}
                    onChange={(e) => setFeedTlp(e.target.value as TlpLevel)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  >
                    {TLP_LEVEL_VALUES.map((tlp) => (
                      <option key={tlp} value={tlp}>
                        {tlp}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {bn ? 'TAXII / অ্যাডভাইজরি রেফারেন্স URI' : 'TAXII / Advisory Endpoint Reference'}
                  </label>
                  <input
                    required
                    value={feedEndpoint}
                    onChange={(e) => setFeedEndpoint(e.target.value)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {bn ? 'ট্রাস্ট স্কোর (০–১০০)' : 'Trust Score (0–100)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={feedTrust}
                    onChange={(e) => setFeedTrust(Number(e.target.value))}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setShowFeedForm(false)}
                  className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md border border-[var(--status-success)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  {bn ? 'ফিড সংরক্ষণ করুন' : 'Save Feed'}
                </button>
              </div>
            </form>
          </ModalDialog>

          {feeds.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {feeds.map((f) => (
                <div
                  key={f.id}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[var(--text-primary)] truncate">{f.name}</span>
                      <span className={`rounded border px-1.5 py-0.5 font-mono text-xs font-semibold ${tlpBadge[f.defaultTlp]}`}>
                        {f.defaultTlp}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[var(--status-success)]">
                        {f.status}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-[var(--text-secondary)] truncate tabular-nums">
                      {f.sourceType} · Trust {f.trustScore}/100 · Ingested {f.ingestedCount}
                    </div>
                  </div>
                  {f.status !== 'REVOKED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void updateThreatFeedStatus({
                          tenantId: activeTenantId,
                          feed: f,
                          status: f.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
                          actorRole,
                        }).then(() => loadTenantIntelData(activeTenantId))
                      }
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs font-mono text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {f.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => void handleIngestStix(e)}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono font-bold text-[var(--accent-primary)] flex items-center gap-1.5">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>
                {bn
                  ? 'STIX 2.1 বান্ডেল ইনজেশন ও SHA-256 ডিডুপ্লিকেশন'
                  : 'STIX 2.1 BUNDLE INGESTION & SHA-256 DEDUPLICATION'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStixJsonInput(SAMPLE_STIX_BUNDLE_JSON)}
              className="text-xs font-mono font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              {bn ? 'নমুনা BGD-CIRT STIX 2.1 বান্ডেল ভরুন' : 'Load Sample BGD-CIRT STIX 2.1 Bundle'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {bn ? 'লক্ষ্য সক্রিয় ফিড' : 'Target ACTIVE Feed'}
              </label>
              <select
                required
                value={ingestFeedId}
                onChange={(e) => setIngestFeedId(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              >
                <option value="">{bn ? 'ফিড নির্বাচন করুন...' : 'Select feed...'}</option>
                {feeds.map((f) => (
                  <option key={f.id} value={f.id}>
                    [{f.status}] {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {bn ? 'TLP স্তর' : 'TLP Marking'}
              </label>
              <select
                value={ingestTlp}
                onChange={(e) => setIngestTlp(e.target.value as TlpLevel)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              >
                {TLP_LEVEL_VALUES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {bn ? 'মেয়াদ (দিন)' : 'Indicator TTL (Days)'}
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={ingestTtlDays}
                onChange={(e) => setIngestTtlDays(Number(e.target.value))}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              />
            </div>
          </div>

          <textarea
            rows={6}
            required
            value={stixJsonInput}
            onChange={(e) => setStixJsonInput(e.target.value)}
            aria-label={bn ? 'STIX 2.1 JSON বান্ডেল' : 'STIX 2.1 JSON bundle payload'}
            className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--code-bg)] p-3 text-xs font-mono text-[var(--code-text)] focus:border-[var(--accent-primary)] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                aria-label="Max TLP Export Boundary"
                value={exportMaxTlp}
                onChange={(e) => setExportMaxTlp(e.target.value as TlpLevel)}
                className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              >
                {TLP_LEVEL_VALUES.map((t) => (
                  <option key={t} value={t}>
                    Export ≤ {t}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy || activeIocCount === 0}
                onClick={() => void handleExportStix()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {bn ? 'STIX 2.1 এক্সপোর্ট' : 'Export STIX 2.1 (.json)'}
              </button>
            </div>

            <button
              type="submit"
              disabled={busy || !ingestFeedId}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--status-success)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-45 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {bn ? 'পার্স, ডিডুপ ও সংরক্ষণ করুন' : 'Parse, Deduplicate & Persist IOCs'}
            </button>
          </div>
        </form>

        {iocs.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] font-mono text-xs text-[var(--text-secondary)]">
                <tr>
                  <th scope="col" className="px-3 py-2.5">{bn ? 'ইন্ডিকেটর (IOC)' : 'Indicator (IOC)'}</th>
                  <th scope="col" className="px-3 py-2.5">Severity / TLP</th>
                  <th scope="col" className="px-3 py-2.5">MITRE &amp; Actor</th>
                  <th scope="col" className="px-3 py-2.5">{bn ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th scope="col" className="px-3 py-2.5">{bn ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {iocs.map((i) => (
                  <tr key={i.id} className="hover:bg-[var(--surface-secondary)]/70 transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-semibold text-[var(--accent-primary)] break-all">
                        [{i.iocType}] {i.canonicalValue}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] truncate max-w-sm">
                        {i.description}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 space-x-1 whitespace-nowrap">
                      <span className={`rounded border px-1.5 py-0.5 font-mono text-xs font-semibold ${severityBadge[i.severity]}`}>
                        {i.severity} ({i.confidence}%)
                      </span>
                      <span className={`rounded border px-1.5 py-0.5 font-mono text-xs font-semibold ${tlpBadge[i.tlpLevel]}`}>
                        {i.tlpLevel}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-[var(--text-primary)]">
                      <div>{i.threatActor}</div>
                      <div className="text-[var(--text-muted)]">{i.mitreTechniques.join(', ') || '—'}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-[var(--status-success)]">
                      {i.status}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap space-x-1.5">
                      {i.status !== 'FALSE_POSITIVE' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void updateIocStatus({
                              tenantId: activeTenantId,
                              ioc: i,
                              status: 'FALSE_POSITIVE',
                              actorRole,
                            }).then(() => loadTenantIntelData(activeTenantId))
                          }
                          className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 text-xs font-mono font-semibold text-[var(--status-warning)] hover:opacity-85 cursor-pointer"
                        >
                          FP
                        </button>
                      )}
                      {i.status !== 'REVOKED' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void updateIocStatus({
                              tenantId: activeTenantId,
                              ioc: i,
                              status: 'REVOKED',
                              actorRole,
                            }).then(() => loadTenantIntelData(activeTenantId))
                          }
                          className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 py-0.5 text-xs font-mono font-semibold text-[var(--status-danger)] hover:opacity-85 cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (subTab === 'correlation') {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {bn
                ? 'ডিটারমিনিস্টিক IOC বনাম অ্যাসেট ও OCSF ইভেন্ট কোরিলেশন'
                : 'Deterministic IOC Correlation (Phase 2 Assets + Phase 3 OCSF Events)'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              {bn
                ? `বর্তমান স্কোপ: ${activeIocCount} সক্রিয় IOC · ${assets.length} ডিজিটাল অ্যাসেট · ${events.length} OCSF ইভেন্ট`
                : `Live Tenant Scope: ${activeIocCount} active IOCs · ${assets.length} registered Digital Assets · ${events.length} OCSF-1.1 Security Events`}
            </p>
          </div>
          <button
            type="button"
            disabled={busy || activeIocCount === 0}
            onClick={() => void handleRunCorrelation()}
            className="inline-flex items-center gap-2 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 cursor-pointer shrink-0"
          >
            <Crosshair className="h-4 w-4" aria-hidden="true" />
            {bn ? 'লাইভ কোরিলেশন চালান' : 'Run Live IOC Correlation'}
          </button>
        </div>

        {correlationResult && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className={correlationResult.matchCount > 0 ? 'text-[var(--status-danger)] font-bold' : 'text-[var(--status-success)] font-bold'}>
                {correlationResult.matchCount > 0
                  ? `MATCHES FOUND: ${correlationResult.matchCount}`
                  : 'ZERO IOC MATCHES DETECTED ACROSS CURRENT TENANT TELEMETRY'}
              </span>
              <span className="text-[var(--text-muted)]">Correlated At: {correlationResult.correlatedAt}</span>
            </div>

            {correlationResult.matches.map((m) => (
              <div
                key={m.matchId}
                className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                  <span className="font-bold text-[var(--status-danger)]">
                    [{m.targetScope}] {m.iocType}: {m.canonicalValue}
                  </span>
                  <span className={`rounded border px-1.5 py-0.5 text-xs font-semibold ${severityBadge[m.severity]}`}>
                    {m.severity} · {m.confidence}%
                  </span>
                </div>
                <div className="text-[var(--text-primary)]">Target: {m.targetLabel}</div>
                <div className="text-xs text-[var(--text-secondary)]">{m.matchReason}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {bn
              ? 'সমন্বিত SLA রিমেডিয়েশন ক্যাম্পেইন'
              : 'Coordinated SLA Remediation Campaigns'}
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'মাল্টি-অ্যাসেট CVE প্যাচিং স্প্রিন্ট ও যাচাইকরণ অগ্রগতি ট্র্যাক করুন।'
              : 'Coordinate multi-asset CVE patching sprints and verify SLA completion.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCampForm(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {bn ? 'নতুন ক্যাম্পেইন তৈরি করুন' : 'Create Remediation Campaign'}
        </button>
      </div>

      <ModalDialog
        open={showCampForm}
        onClose={() => setShowCampForm(false)}
        title={bn ? 'নতুন SLA রিমেডিয়েশন ক্যাম্পেইন' : 'Create Coordinated SLA Remediation Campaign'}
        subtitle={
          bn
            ? 'টার্গেট CVE ও অ্যাসেট জুড়ে প্যাচিং উইন্ডো নির্ধারণ করুন।'
            : 'Schedule multi-asset CVE patching targets and SLA accountability window.'
        }
        closeLabel={bn ? 'বন্ধ করুন' : 'Close'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleCreateCampaign(e)} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {bn ? 'শিরোনাম (ইংরেজি)' : 'Campaign Title (EN)'}
              </label>
              <input
                required
                value={campTitleEn}
                onChange={(e) => setCampTitleEn(e.target.value)}
                placeholder="Enter remediation campaign title"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {bn ? 'শিরোনাম (বাংলা)' : 'Campaign Title (BN)'}
              </label>
              <input
                value={campTitleBn}
                onChange={(e) => setCampTitleBn(e.target.value)}
                placeholder="ক্যাম্পেইনের বাংলা শিরোনাম (ঐচ্ছিক)"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Priority Tier</label>
              <select
                value={campPriority}
                onChange={(e) => setCampPriority(e.target.value as VulnPriorityTier)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              >
                {VULN_PRIORITY_TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Owner Team</label>
              <input
                required
                value={campOwner}
                onChange={(e) => setCampOwner(e.target.value)}
                placeholder="Responsible remediation team"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">SLA Window (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={campSlaDays}
                onChange={(e) => setCampSlaDays(Number(e.target.value))}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Target Advisories / CVEs (comma-separated)
              </label>
              <input
                value={campCves}
                onChange={(e) => setCampCves(e.target.value)}
                placeholder="CVE-YYYY-NNNN, CWE-693"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Target Assets (comma-separated)
              </label>
              <input
                value={campAssets}
                onChange={(e) => setCampAssets(e.target.value)}
                placeholder="asset-hostname.agency.internal"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setShowCampForm(false)}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-md border border-[var(--status-success)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {bn ? 'ক্যাম্পেইন তৈরি করুন' : 'Create Campaign'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {campaigns.length === 0 ? (
        <EmptyState
          title={bn ? 'কোনো ক্যাম্পেইন নেই' : 'No Remediation Campaigns'}
          description={
            bn
              ? 'এখনও কোনো রিমেডিয়েশন ক্যাম্পেইন তৈরি করা হয়নি।'
              : 'No remediation campaigns scheduled yet.'
          }
          actionLabel={bn ? 'নতুন ক্যাম্পেইন তৈরি করুন' : 'Create Remediation Campaign'}
          onAction={() => setShowCampForm(true)}
        />
      ) : (
        <div className="space-y-3">
          {campaigns.map((c) => {
            const pct = Math.min(100, Math.round((c.completedCount / Math.max(1, c.totalCount)) * 100));
            return (
              <div
                key={c.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      {bn && c.titleBn ? c.titleBn : c.titleEn}
                    </span>
                    <span className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold ${priorityBadge[c.priorityTier]}`}>
                      {c.priorityTier}
                    </span>
                    <span className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-0.5 font-mono text-xs text-[var(--accent-primary)]">
                      {c.status}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    Owner: {c.ownerLabel} · SLA: {formatDateShort(c.slaDueAtMs)}
                  </span>
                </div>

                <div className="w-full h-2 rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] overflow-hidden">
                  <div className="h-full bg-[var(--status-success)] transition-all" style={{ width: `${pct}%` }} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                    Progress: {c.completedCount}/{c.totalCount} ({pct}%) · CVEs: {c.targetCveIds.join(', ') || '—'}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {c.completedCount < c.totalCount && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void updateRemediationCampaignProgress({
                            tenantId: activeTenantId,
                            campaign: c,
                            status:
                              c.completedCount + 1 >= c.totalCount
                                ? 'VERIFICATION'
                                : 'IN_PROGRESS',
                            completedCount: c.completedCount + 1,
                            notes: c.notes,
                            actorRole,
                          }).then(() => loadTenantIntelData(activeTenantId))
                        }
                        className="rounded border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-2.5 py-1 text-xs font-mono font-semibold text-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                      >
                        +1 Patched
                      </button>
                    )}
                    {CAMPAIGN_STATUS_VALUES.filter((st) => st !== c.status).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void updateRemediationCampaignProgress({
                            tenantId: activeTenantId,
                            campaign: c,
                            status: st as RemediationCampaignStatus,
                            completedCount:
                              st === 'COMPLETED' ? c.totalCount : c.completedCount,
                            notes: c.notes,
                            actorRole,
                          }).then(() => loadTenantIntelData(activeTenantId))
                        }
                        className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs font-mono text-[var(--text-primary)] hover:border-[var(--status-success)] cursor-pointer disabled:opacity-50"
                      >
                        → {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
