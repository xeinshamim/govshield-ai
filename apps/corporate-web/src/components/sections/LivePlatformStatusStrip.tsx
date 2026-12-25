'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, RefreshCw } from 'lucide-react';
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

  return (
    <div
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5 gs-card-elevated"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 text-xs font-mono">
          {state === 'LIVE' ? (
            <Activity className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          ) : state === 'UNAVAILABLE' ? (
            <AlertTriangle className="w-4 h-4 text-[var(--status-warning)] shrink-0" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-4 h-4 text-[var(--text-muted)] animate-spin shrink-0" aria-hidden="true" />
          )}
          <span className="font-semibold text-[var(--text-primary)]">
            {state === 'LIVE'
              ? bn
                ? 'লাইভ ওয়েব ও রিপোজিটরি অবস্থা (সার্ভার-যাচাইকৃত)'
                : 'Live Web & Repository Status (Server-Verified)'
              : state === 'LOADING'
                ? bn
                  ? 'লাইভ অবস্থা যাচাই হচ্ছে...'
                  : 'Checking live status...'
                : bn
                  ? 'লাইভ স্ট্যাটাস অনুপলব্ধ — কোনো ডেমো ডেটা দেখানো হচ্ছে না'
                  : 'Live status unavailable — no simulated data displayed'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {snapshot && state === 'LIVE' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2">
            <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
              {bn ? 'সার্ভিস' : 'Service'}
            </div>
            <div className="font-mono font-semibold text-[var(--accent-primary)] mt-0.5">
              {snapshot.status.toUpperCase()} · {formatUptime(snapshot.uptimeSeconds)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2">
            <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
              {bn ? 'প্রোফাইল' : 'Profile'}
            </div>
            <div className="font-mono font-semibold text-[var(--text-primary)] mt-0.5">
              {snapshot.deploymentProfile.toUpperCase()}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2">
            <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
              {bn ? 'SQL মাইগ্রেশন' : 'Migrations'}
            </div>
            <div className="font-mono font-semibold text-[var(--text-primary)] mt-0.5">
              {snapshot.repositoryFacts.postgresMigrationsCount ?? 'N/A'}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2">
            <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
              {bn ? 'Helm / অডিট' : 'Helm / Audits'}
            </div>
            <div className="font-mono font-semibold text-[var(--text-primary)] mt-0.5">
              {snapshot.repositoryFacts.helmOverlaysCount ?? 'N/A'} /{' '}
              {snapshot.repositoryFacts.auditReportsCount ?? 'N/A'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
