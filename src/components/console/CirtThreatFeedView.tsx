import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Plus,
  Radio,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { listDigitalAssets } from '../../lib/registryStore';
import { listSecurityEvents } from '../../lib/siemStore';
import {
  CorrelateIocsApiResponse,
  createThreatFeed,
  exportTlpStixBundle,
  ingestStixBundleIntoFeed,
  listThreatFeeds,
  listThreatIocs,
  runLiveIocCorrelation,
  ThreatFeedRecord,
  ThreatIocRecord,
  updateIocStatus,
} from '../../lib/threatVulnStore';
import { TlpLevel } from '../../shared/threatVulnSchema';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingSkeleton,
  StatusBadge,
} from '../ui/PlatformPrimitives';

const SAMPLE_STIX_BUNDLE = JSON.stringify(
  {
    type: 'bundle',
    id: 'bundle--bgd-cirt-live-sample-01',
    objects: [
      {
        type: 'indicator',
        id: 'indicator--bgd-0001',
        name: 'Observed C2 Edge Relay',
        pattern_type: 'stix',
        pattern: "[ipv4-addr:value = '198.51.100.44']",
        confidence: 88,
        labels: ['c2', 'T1059.004'],
      },
      {
        type: 'indicator',
        id: 'indicator--bgd-0002',
        name: 'Suspicious Staging Domain',
        pattern_type: 'stix',
        pattern: "[domain-name:value = 'c2-relay.example.net']",
        confidence: 82,
        labels: ['malware', 'T1105'],
      },
    ],
  },
  null,
  2,
);

export const CirtThreatFeedView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [feeds, setFeeds] = useState<ThreatFeedRecord[]>([]);
  const [iocs, setIocs] = useState<ThreatIocRecord[]>([]);
  const [selectedFeedId, setSelectedFeedId] = useState<string>('');
  const [stixInput, setStixInput] = useState<string>(SAMPLE_STIX_BUNDLE);
  const [tlpFilter, setTlpFilter] = useState<TlpLevel>('TLP_GREEN');
  const [searchQuery, setSearchQuery] = useState('');
  const [correlation, setCorrelation] = useState<CorrelateIocsApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadIntel = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [feedList, iocList] = await Promise.all([listThreatFeeds(tid), listThreatIocs(tid)]);
      setFeeds(feedList);
      setIocs(iocList);
      if (feedList.length > 0 && !feedList.some((f) => f.id === selectedFeedId)) {
        setSelectedFeedId(feedList[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load CIRT feeds.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadIntel(tenantId);
  }, [tenantId]);

  const handleIngestStix = async () => {
    if (!tenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      let feed = feeds.find((f) => f.id === selectedFeedId) || feeds.find((f) => f.status === 'ACTIVE');
      if (!feed) {
        const newFeedId = await createThreatFeed({
          tenantId,
          name: 'BGD e-GOV CIRT STIX 2.1 Feed',
          sourceType: 'BGD_CIRT_ADVISORY',
          endpointRef: 'taxii://cirt.gov.bd/collections/national-ioc',
          defaultTlp: 'TLP_GREEN',
          trustScore: 95,
          actorRole,
        });
        const updatedFeeds = await listThreatFeeds(tenantId);
        feed = updatedFeeds.find((f) => f.id === newFeedId);
      }
      if (!feed) throw new Error('Could not resolve active threat feed.');

      const result = await ingestStixBundleIntoFeed({
        tenantId,
        feed,
        existingIocs: iocs,
        stixBundleJson: stixInput,
        defaultTlp: tlpFilter,
        defaultTtlDays: 30,
        actorRole,
      });

      await loadIntel(tenantId);
      setActionMsg(
        `STIX 2.1 Bundle parsed & persisted: ${result.persistedCount} new IOC(s), ${result.skippedDuplicateCount} duplicate(s) skipped.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'STIX ingestion failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCorrelate = async () => {
    if (!tenantId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const [assets, events] = await Promise.all([listDigitalAssets(tenantId), listSecurityEvents(tenantId)]);
      const res = await runLiveIocCorrelation({
        tenantId,
        iocs,
        assets: assets.map((a) => ({
          assetId: a.id,
          canonicalIdentifier: a.canonicalIdentifier,
          organizationName: a.organizationName,
          criticality: a.criticality,
        })),
        events: events.map((e) => ({
          eventId: e.id,
          sourceHost: e.sourceHost,
          sourceIp: e.sourceIp,
          targetAsset: e.targetAsset,
          summary: e.summary,
        })),
      });
      setCorrelation(res);
      setActionMsg(`Deterministic correlation completed: ${res.matchCount} match(es) across ${res.checkedAssets} asset(s) & ${res.checkedEvents} event(s).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Correlation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportStix = async () => {
    if (!tenantId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const exported = await exportTlpStixBundle({
        tenantId,
        iocs,
        maxTlpAllowed: tlpFilter,
        allowTlpRedExport: false,
        actorRole,
      });
      const blob = new Blob([JSON.stringify(exported.stixBundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bgd-cirt-stix-${tenantId}-${tlpFilter.replace(':', '_').toLowerCase()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setActionMsg(`Exported ${exported.exportedCount} TLP-governed STIX indicator(s) (${exported.withheldByTlpCount} withheld).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'STIX export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleIocBlock = async (ioc: ThreatIocRecord) => {
    if (!tenantId) return;
    try {
      await updateIocStatus({
        tenantId,
        ioc,
        status: ioc.status === 'REVOKED' ? 'ACTIVE' : 'REVOKED',
        actorRole,
      });
      await loadIntel(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update IOC.');
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Live BGD-CIRT STIX 2.1 Feed"
        titleBn="লাইভ BGD-CIRT STIX ফিডের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  const filteredIocs = iocs.filter(
    (i) =>
      i.canonicalValue.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.threatActor.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'BGD e-GOV CIRT লাইভ থ্রেট ইন্টেল ও STIX 2.1 ফিড' : 'BGD e-GOV CIRT Live STIX 2.1 Threat Feed'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'ফায়ারস্টোর threatFeeds এবং iocs সংগ্রহ থেকে রিয়েল STIX 2.1 পার্সিং, কোরিলেশন ও TLP-নিয়ন্ত্রিত এক্সপোর্ট।'
              : 'Real STIX 2.1 bundle ingestion, deterministic asset/SIEM IOC correlation, and TLP-governed JSON export.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCorrelate()}
            disabled={busy || iocs.length === 0}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{bn ? 'লাইভ কোরিলেশন চালান' : 'Correlate vs SIEM & Assets'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportStix()}
            disabled={busy || iocs.length === 0}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export STIX 2.1</span>
          </button>
          <button
            type="button"
            onClick={() => void loadIntel(tenantId)}
            disabled={loading}
            aria-label={bn ? 'থ্রেট ফিড রিফ্রেশ' : 'Refresh threat feed'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'STIX ফিড ত্রুটি' : 'CIRT Threat Feed Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void loadIntel(tenantId)}
        />
      )}
      {actionMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)] font-medium"
        >
          {actionMsg}
        </div>
      )}

      {/* STIX 2.1 Ingest Panel */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'STIX 2.1 বান্ডেল ইনজেশন ও সিঙ্ক' : 'Ingest STIX 2.1 Bundle'}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={bn ? 'TLP লেভেল নির্বাচন' : 'Select TLP governance level'}
              value={tlpFilter}
              onChange={(e) => setTlpFilter(e.target.value as TlpLevel)}
              className="min-h-[34px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="TLP_CLEAR">TLP:CLEAR</option>
              <option value="TLP_GREEN">TLP:GREEN</option>
              <option value="TLP_AMBER">TLP:AMBER</option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleIngestStix()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bn ? 'STIX পার্স ও সেভ করুন' : 'Parse & Persist STIX 2.1'}</span>
            </button>
          </div>
        </div>
        <textarea
          aria-label="STIX 2.1 JSON Bundle"
          rows={5}
          value={stixInput}
          onChange={(e) => setStixInput(e.target.value)}
          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 font-mono text-[11px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
        />
      </div>

      {correlation && correlation.matchCount > 0 && (
        <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 space-y-2 text-xs">
          <div className="font-bold text-[var(--status-warning)]">
            Live Correlation Matches ({correlation.matchCount})
          </div>
          {correlation.matches.map((m) => (
            <div
              key={m.matchId}
              className="p-2.5 rounded-md bg-[var(--surface)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2"
            >
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {m.canonicalValue} → {m.targetLabel}
              </span>
              <span className="text-[var(--text-secondary)]">{m.matchReason}</span>
            </div>
          ))}
        </div>
      )}

      {/* IOC Table */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {bn ? `সক্রিয় IOC সূচকসমূহ (${filteredIocs.length})` : `Live Tenant IOCs (${filteredIocs.length})`}
          </h3>
          <FilterPanel
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={bn ? 'IOC বা থ্রেট অ্যাক্টর খুঁজুন...' : 'Filter IOC or actor...'}
          />
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : filteredIocs.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো IOC পাওয়া যায়নি' : 'No Tenant IOCs Found'}
            description={
              bn
                ? 'এখনো কোনো IOC যুক্ত হয়নি। উপরের "STIX পার্স ও সেভ করুন" বাটনে ক্লিক করে ইনডিকেটর যুক্ত করুন।'
                : 'No IOCs persisted yet. Click "Parse & Persist STIX 2.1" above to ingest live indicators.'
            }
          />
        ) : (
          <div className="space-y-2">
            {filteredIocs.map((ioc) => (
              <div
                key={ioc.id}
                className="p-3 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-mono font-bold text-[var(--accent-primary)]">
                    {ioc.iocType} · {ioc.canonicalValue}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-2 mt-0.5">
                    <span>
                      {ioc.tlpLevel} · Confidence {ioc.confidence}% · SHA256: {ioc.dedupKeySha256.slice(0, 12)}
                    </span>
                    <StatusBadge
                      label={ioc.status}
                      tone={ioc.status === 'REVOKED' ? 'nominal' : 'warning'}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleIocBlock(ioc)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    ioc.status === 'REVOKED'
                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]'
                      : 'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                  }`}
                >
                  {ioc.status === 'REVOKED' ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> REVOKED / BLOCKED
                    </span>
                  ) : (
                    'Revoke / Block'
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
