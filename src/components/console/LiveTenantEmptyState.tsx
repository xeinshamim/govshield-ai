import React from 'react';
import { ShieldAlert, ArrowRight, Database } from 'lucide-react';

interface LiveTenantEmptyStateProps {
  bn: boolean;
  onOpenFoundation: () => void;
  titleEn?: string;
  titleBn?: string;
}

export const LiveTenantEmptyState: React.FC<LiveTenantEmptyStateProps> = ({
  bn,
  onOpenFoundation,
  titleEn = 'Select or Bootstrap a Sovereign Tenant First',
  titleBn = 'প্রথমে একটি সোভেরেইন টেন্যান্ট নির্বাচন বা তৈরি করুন',
}) => (
  <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="flex items-start gap-3">
      <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--status-warning-border)] text-[var(--status-warning)] shrink-0">
        <Database className="w-5 h-5" aria-hidden="true" />
      </div>
      <div>
        <div className="flex items-center gap-2 text-xs font-mono text-[var(--status-warning)] uppercase tracking-wider mb-1">
          <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{bn ? 'টেন্যান্ট স্কোপ প্রয়োজন' : 'TENANT SCOPE REQUIRED'}</span>
        </div>
        <h3 className="text-base font-bold text-[var(--gs-text-primary)]">
          {bn ? titleBn : titleEn}
        </h3>
        <p className="text-xs text-[var(--gs-text-secondary)] mt-1 max-w-2xl">
          {bn
            ? 'এই লাইভ মডিউলটি কোনো মক ডেটা ব্যবহার করে না। লাইভ সংস্থার রেকর্ড ও ব্যাকএন্ড টেলিমেট্রি লোড করতে ফাউন্ডেশন প্যানেল থেকে টেন্যান্ট তৈরি বা নির্বাচন করুন।'
            : 'This live module uses zero mock data. Bootstrap or select an active tenant in Foundation to load live sovereign tenant records and backend telemetry.'}
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={onOpenFoundation}
      className="min-h-[40px] px-4 py-2.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-semibold flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap transition-colors"
    >
      <span>{bn ? 'ফাউন্ডেশনে যান' : 'Open Foundation'}</span>
      <ArrowRight className="w-4 h-4" aria-hidden="true" />
    </button>
  </div>
);
