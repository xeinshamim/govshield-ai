'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { SiteLocale } from '@/lib/i18n';

interface CorporateLiveSnapshot {
  status: 'ok' | 'degraded';
  service: string;
  provenance: 'LIVE_SERVER';
  deploymentProfile: 'connected' | 'airgapped';
  uptimeSeconds: number;
  supportedLocales: string[];
  timestamp: string;
  repositoryFacts: {
    postgresMigrationsCount: number | null;
    helmOverlaysCount: number | null;
    auditReportsCount: number | null;
  };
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

export function LivePlatformStatusStrip({ locale }: { locale: SiteLocale }) {
  const bn = locale === 'bn';
  const [snapshot, setSnapshot] = useState<CorporateLiveSnapshot | null>(null);
  const [state, setState] = useState<'LOADING' | 'LIVE' | 'UNAVAILABLE'>('LOADING');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch('/api/live-status', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as CorporateLiveSnapshot;
      if (data?.provenance !== 'LIVE_SERVER') throw new Error('Invalid provenance');
      setSnapshot(data);
      setState('LIVE');
    } catch {
      setState('UNAVAILABLE');
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load(false);
      }
    }, 15000);
    return () => window.clearInterval(id);
  }, [load]);

  const statusDot =
    state === 'LIVE'
      ? 'bg-[var(--status-success)]'
      : state === 'UNAVAILABLE'
        ? 'bg-[var(--status-warning)]'
        : 'bg-[var(--text-muted)]';

  return (
    <div
      className="border-y border-[var(--border-subtle)] py-4"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-xs">
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusDot}`} aria-hidden="true" />
          <span className="font-medium text-[var(--text-primary)]">
            {state === 'LIVE'
              ? bn
                ? 'সার্ভার-যাচাইকৃত লাইভ অবস্থা'
                : 'Server-Verified Runtime Status'
              : state === 'LOADING'
                ? bn
                  ? 'লাইভ অবস্থা যাচাই হচ্ছে...'
                  : 'Checking live status...'
                : bn
                  ? 'লাইভ স্ট্যাটাস অনুপলব্ধ'
                  : 'Live status unavailable'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs tabular-nums">
          {snapshot && state === 'LIVE' && (
            <>
              <div className="flex items-baseline gap-2">
                <span className="text-[var(--text-muted)]">{bn ? 'সার্ভিস' : 'Service'}</span>
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {snapshot.status.toUpperCase()} · {formatUptime(snapshot.uptimeSeconds)}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[var(--text-muted)]">{bn ? 'প্রোফাইল' : 'Profile'}</span>
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {snapshot.deploymentProfile.toUpperCase()}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[var(--text-muted)]">{bn ? 'SQL মাইগ্রেশন' : 'Migrations'}</span>
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {snapshot.repositoryFacts.postgresMigrationsCount ?? 'N/A'}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[var(--text-muted)]">{bn ? 'Helm / অডিট' : 'Helm / Audits'}</span>
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {snapshot.repositoryFacts.helmOverlaysCount ?? 'N/A'} /{' '}
                  {snapshot.repositoryFacts.auditReportsCount ?? 'N/A'}
                </span>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
