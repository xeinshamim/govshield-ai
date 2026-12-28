import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, RefreshCw } from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';

export interface LivePlatformSnapshot {
  status: 'ok' | 'degraded';
  service: string;
  provenance: 'LIVE_SERVER';
  environmentTier: 'INTERNAL_LAB' | 'CONTROLLED_STAGING';
  deploymentProfile: 'connected' | 'airgapped';
  uptimeSeconds: number;
  timestamp: string;
  subsystems: {
    rateLimiter: 'HEALTHY' | 'DEGRADED';
    persistence: 'CONNECTED' | 'LOCAL_DEV' | 'UNAVAILABLE';
    wormStorage: 'HEALTHY' | 'UNAVAILABLE';
    revocationPosture: 'COMPLIANT' | 'SINGLE_NODE_DEV';
  };
  repositoryFacts: {
    docsCatalogTotal: number;
    docsPublicCount: number;
    docsRestrictedCount: number;
    docsLastUpdatedIso: string | null;
    postgresMigrationsCount: number | null;
    helmOverlaysCount: number | null;
    adrDocumentsCount: number | null;
    auditReportsCount: number | null;
  };
}

interface LivePlatformStatusStripProps {
  locale: SiteLocale;
  variant?: 'dark' | 'surface';
  pollIntervalMs?: number;
  onSnapshot?: (snapshot: LivePlatformSnapshot | null) => void;
}

function formatUptime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const LivePlatformStatusStrip: React.FC<LivePlatformStatusStripProps> = ({
  locale,
  variant = 'surface',
  pollIntervalMs = 15000,
  onSnapshot,
}) => {
  const bn = locale === 'bn';
  const [snapshot, setSnapshot] = useState<LivePlatformSnapshot | null>(null);
  const [fetchState, setFetchState] = useState<'LOADING' | 'LIVE' | 'UNAVAILABLE'>('LOADING');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStatus = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch('/api/public/live-status', {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as LivePlatformSnapshot;
        if (data?.provenance !== 'LIVE_SERVER') {
          throw new Error('Unexpected response provenance');
        }
        setSnapshot(data);
        setFetchState('LIVE');
        setErrorMsg(null);
        onSnapshot?.(data);
      } catch (err) {
        setFetchState('UNAVAILABLE');
        setErrorMsg(err instanceof Error ? err.message : 'Endpoint unreachable');
        onSnapshot?.(null);
      } finally {
        if (isManual) setRefreshing(false);
      }
    },
    [onSnapshot],
  );

  useEffect(() => {
    void fetchStatus(false);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchStatus(false);
      }
    }, pollIntervalMs);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void fetchStatus(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [fetchStatus, pollIntervalMs]);

  const isDark = variant === 'dark';
  const containerClass = isDark
    ? 'gs-dark-terminal rounded-xl border border-slate-800 bg-[var(--code-header-bg)] text-slate-200 p-4 sm:p-5'
    : 'rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-primary)] p-4 sm:p-5 gs-card-elevated';
  const mutedClass = isDark ? 'text-slate-400' : 'text-[var(--text-muted)]';
  const valueClass = isDark ? 'text-white' : 'text-[var(--text-primary)]';
  const tileClass = isDark
    ? 'rounded-lg border border-slate-800/90 bg-[var(--code-bg)] px-3.5 py-2.5'
    : 'rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3.5 py-2.5';

  return (
    <div
      className={containerClass}
      role="status"
      aria-live="polite"
      aria-label={bn ? 'লাইভ সার্ভার ও রিপোজিটরি অবস্থা' : 'Live server and repository status'}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2 text-xs font-mono">
          {fetchState === 'LIVE' && snapshot?.status === 'ok' ? (
            <Activity className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : fetchState === 'UNAVAILABLE' ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-4 h-4 text-slate-400 animate-spin shrink-0" aria-hidden="true" />
          )}
          <span className={`font-semibold ${valueClass}`}>
            {fetchState === 'LIVE'
              ? bn
                ? `লাইভ সার্ভার টেলিমেট্রি (${snapshot?.environmentTier})`
                : `Live Server Telemetry (${snapshot?.environmentTier})`
              : fetchState === 'LOADING'
                ? bn
                  ? 'লাইভ সার্ভার অবস্থা যাচাই হচ্ছে...'
                  : 'Checking live server status...'
                : bn
                  ? 'লাইভ টেলিমেট্রি অনুপলব্ধ — কোনো ডেমো সংখ্যা দেখানো হচ্ছে না'
                  : 'Live telemetry unavailable — no simulated metrics displayed'}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
          {snapshot?.timestamp && (
            <span className={mutedClass}>
              {new Date(snapshot.timestamp).toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            onClick={() => void fetchStatus(true)}
            disabled={refreshing}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-mono cursor-pointer transition-colors disabled:opacity-50 ${
              isDark
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-500'
                : 'border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
            }`}
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {fetchState === 'UNAVAILABLE' && (
        <div className="text-xs font-mono text-amber-400">
          {bn
            ? `সার্ভার /api/public/live-status সাড়া দেয়নি (${errorMsg || 'unreachable'})।`
            : `Unable to reach /api/public/live-status (${errorMsg || 'unreachable'}).`}
        </div>
      )}

      {snapshot && fetchState === 'LIVE' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs tabular-nums">
          <div className={tileClass}>
            <div className={`text-xs font-mono uppercase ${mutedClass}`}>
              {bn ? 'সার্ভিস অবস্থা' : 'Runtime'}
            </div>
            <div className={`font-mono font-semibold mt-0.5 ${snapshot.status === 'ok' ? 'text-emerald-400' : 'text-amber-400'}`}>
              {snapshot.status.toUpperCase()} · {formatUptime(snapshot.uptimeSeconds)}
            </div>
          </div>

          <div className={tileClass}>
            <div className={`text-xs font-mono uppercase ${mutedClass}`}>
              {bn ? 'প্রোফাইল' : 'Profile'}
            </div>
            <div className={`font-mono font-semibold mt-0.5 ${valueClass}`}>
              {snapshot.deploymentProfile.toUpperCase()}
            </div>
          </div>

          <div className={tileClass}>
            <div className={`text-xs font-mono uppercase ${mutedClass}`}>
              {bn ? 'ডকুমেন্ট ক্যাটালগ' : 'Docs Catalog'}
            </div>
            <div className={`font-mono font-semibold mt-0.5 ${valueClass}`}>
              {snapshot.repositoryFacts.docsCatalogTotal} ({snapshot.repositoryFacts.docsPublicCount}{' '}
              {bn ? 'পাবলিক' : 'pub'} / {snapshot.repositoryFacts.docsRestrictedCount}{' '}
              {bn ? 'RBAC' : 'RBAC'})
            </div>
          </div>

          <div className={tileClass}>
            <div className={`text-xs font-mono uppercase ${mutedClass}`}>
              {bn ? 'SQL মাইগ্রেশন' : 'Migrations'}
            </div>
            <div className={`font-mono font-semibold mt-0.5 ${valueClass}`}>
              {snapshot.repositoryFacts.postgresMigrationsCount ?? 'N/A'}
            </div>
          </div>

          <div className={tileClass}>
            <div className={`text-xs font-mono uppercase ${mutedClass}`}>
              {bn ? 'Helm ওভারলে' : 'Helm Overlays'}
            </div>
            <div className={`font-mono font-semibold mt-0.5 ${valueClass}`}>
              {snapshot.repositoryFacts.helmOverlaysCount ?? 'N/A'}
            </div>
          </div>

          <div className={tileClass}>
            <div className={`text-xs font-mono uppercase ${mutedClass}`}>
              {bn ? 'ADR / অডিট রিপোর্ট' : 'ADRs / Audits'}
            </div>
            <div className={`font-mono font-semibold mt-0.5 ${valueClass}`}>
              {snapshot.repositoryFacts.adrDocumentsCount ?? 'N/A'} /{' '}
              {snapshot.repositoryFacts.auditReportsCount ?? 'N/A'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
