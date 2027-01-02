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
    ? 'gs-dark-terminal border-y border-[var(--border-subtle)] bg-[var(--code-bg)] text-[var(--text-primary)] py-4 px-4 sm:px-5'
    : 'border-y border-[var(--border-subtle)] py-4 text-[var(--text-primary)]';
  const mutedClass = 'text-[var(--text-muted)]';
  const valueClass = 'text-[var(--text-primary)]';

  return (
    <div
      className={containerClass}
      role="status"
      aria-live="polite"
      aria-label={bn ? 'লাইভ সার্ভার ও রিপোজিটরি অবস্থা' : 'Live server and repository status'}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          {fetchState === 'LIVE' && snapshot?.status === 'ok' ? (
            <Activity className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          ) : fetchState === 'UNAVAILABLE' ? (
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--status-warning)] shrink-0" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 text-[var(--text-muted)] animate-spin shrink-0" aria-hidden="true" />
          )}
          <span className={`font-medium ${valueClass}`}>
            {fetchState === 'LIVE'
              ? bn
                ? 'সিস্টেম ভেরিফিকেশন লেজার'
                : 'Live Runtime Ledger'
              : fetchState === 'LOADING'
                ? bn
                  ? 'লাইভ সার্ভার অবস্থা যাচাই হচ্ছে...'
                  : 'Verifying live server status...'
                : bn
                  ? 'লাইভ সার্ভার অনুপলব্ধ'
                  : 'Live runtime unreachable'}
          </span>
          {fetchState === 'LIVE' && snapshot && (
            <span className={`hidden sm:inline ${mutedClass}`}>
              · {snapshot.environmentTier.replace(/_/g, ' ')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs tabular-nums">
          {snapshot?.timestamp && (
            <span className={mutedClass}>
              {new Date(snapshot.timestamp).toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            onClick={() => void fetchStatus(true)}
            disabled={refreshing}
            className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors disabled:opacity-50 ${mutedClass} hover:text-[var(--text-primary)]`}
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {fetchState === 'UNAVAILABLE' && (
        <div className="mt-2 text-xs text-[var(--status-warning)]">
          {bn
            ? `সার্ভার /api/public/live-status সাড়া দেয়নি (${errorMsg || 'unreachable'})।`
            : `Unable to reach /api/public/live-status (${errorMsg || 'unreachable'}).`}
        </div>
      )}

      {snapshot && fetchState === 'LIVE' && (
        <dl className="mt-3 pt-3 border-t border-[var(--border-subtle)]/70 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-y-3 gap-x-6 text-xs tabular-nums">
          <div>
            <dt className={mutedClass}>{bn ? 'সার্ভিস অবস্থা' : 'Runtime'}</dt>
            <dd className={`font-mono font-medium mt-0.5 ${snapshot.status === 'ok' ? 'text-[var(--accent-primary)]' : 'text-[var(--status-warning)]'}`}>
              {snapshot.status === 'ok' ? 'Operational' : 'Degraded'} · {formatUptime(snapshot.uptimeSeconds)}
            </dd>
          </div>

          <div>
            <dt className={mutedClass}>{bn ? 'প্রোফাইল' : 'Profile'}</dt>
            <dd className={`font-mono font-medium mt-0.5 ${valueClass}`}>
              {snapshot.deploymentProfile === 'airgapped' ? 'Air-Gapped' : 'Connected'}
            </dd>
          </div>

          <div>
            <dt className={mutedClass}>{bn ? 'ডকুমেন্ট ক্যাটালগ' : 'Docs Catalog'}</dt>
            <dd className={`font-mono font-medium mt-0.5 ${valueClass}`}>
              {snapshot.repositoryFacts.docsCatalogTotal} ({snapshot.repositoryFacts.docsPublicCount}{' '}
              {bn ? 'পাবলিক' : 'public'} / {snapshot.repositoryFacts.docsRestrictedCount}{' '}
              {bn ? 'RBAC' : 'RBAC'})
            </dd>
          </div>

          <div>
            <dt className={mutedClass}>{bn ? 'SQL মাইগ্রেশন' : 'SQL Migrations'}</dt>
            <dd className={`font-mono font-medium mt-0.5 ${valueClass}`}>
              {snapshot.repositoryFacts.postgresMigrationsCount ?? 'N/A'}
            </dd>
          </div>

          <div>
            <dt className={mutedClass}>{bn ? 'Helm ওভারলে' : 'Helm Overlays'}</dt>
            <dd className={`font-mono font-medium mt-0.5 ${valueClass}`}>
              {snapshot.repositoryFacts.helmOverlaysCount ?? 'N/A'}
            </dd>
          </div>

          <div>
            <dt className={mutedClass}>{bn ? 'ADR / অডিট রিপোর্ট' : 'ADRs / Audits'}</dt>
            <dd className={`font-mono font-medium mt-0.5 ${valueClass}`}>
              {snapshot.repositoryFacts.adrDocumentsCount ?? 'N/A'} /{' '}
              {snapshot.repositoryFacts.auditReportsCount ?? 'N/A'}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
};
