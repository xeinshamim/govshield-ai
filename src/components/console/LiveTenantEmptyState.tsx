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
  <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="flex items-start gap-3">
      <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 shrink-0">
        <Database className="w-5 h-5" />
      </div>
      <div>
        <div className="flex items-center gap-2 text-xs font-mono text-amber-300 uppercase tracking-wider mb-1">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>{bn ? 'টেন্যান্ট স্কোপ প্রয়োজন' : 'TENANT SCOPE REQUIRED'}</span>
        </div>
        <h3 className="text-base font-bold text-white">{bn ? titleBn : titleEn}</h3>
        <p className="text-xs text-slate-300 mt-1 max-w-2xl">
          {bn
            ? 'এই লাইভ মডিউলটি কোনো মক ডেটা ব্যবহার করে না। লাইভ ফায়ারস্টোর ও ব্যাকএন্ড API ডেটা লোড করতে ফাউন্ডেশন প্যানেল থেকে টেন্যান্ট তৈরি বা নির্বাচন করুন।'
            : 'This live module uses zero mock data. Bootstrap or select an active tenant in Foundation to load live Firestore records and backend telemetry.'}
        </p>
      </div>
    </div>
    <button
      onClick={onOpenFoundation}
      className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 shrink-0 cursor-pointer"
    >
      <span>{bn ? 'ফাউন্ডেশনে যান' : 'Open Foundation'}</span>
      <ArrowRight className="w-4 h-4" />
    </button>
  </div>
);
