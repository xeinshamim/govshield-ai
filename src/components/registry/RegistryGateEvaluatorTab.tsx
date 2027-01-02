import React from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import {
  AuthorizationEvaluationResponse,
  AuthorizationGrantRecord,
  DigitalAssetRecord,
} from '../../lib/registryStore';
import {
  AUTHORIZATION_ACTIVITY_LABELS,
  AUTHORIZATION_ACTIVITY_VALUES,
  AuthorizationActivity,
} from '../../shared/assetRegistryTaxonomy';

export interface RegistryGateEvaluatorTabProps {
  bn: boolean;
  busy: boolean;
  assets: DigitalAssetRecord[];
  grants: AuthorizationGrantRecord[];
  gateAssetId: string;
  setGateAssetId: (value: string) => void;
  gateGrantId: string;
  setGateGrantId: (value: string) => void;
  gateActivity: AuthorizationActivity;
  setGateActivity: (value: AuthorizationActivity) => void;
  gateRpm: number;
  setGateRpm: (value: number) => void;
  gateClockOffsetHours: number;
  setGateClockOffsetHours: (value: number) => void;
  gateRecordAudit: boolean;
  setGateRecordAudit: (value: boolean) => void;
  gateResult: AuthorizationEvaluationResponse | null;
  onRunGateEvaluation: (e: React.FormEvent) => Promise<void>;
}

export const RegistryGateEvaluatorTab: React.FC<RegistryGateEvaluatorTabProps> = ({
  bn,
  busy,
  assets,
  grants,
  gateAssetId,
  setGateAssetId,
  gateGrantId,
  setGateGrantId,
  gateActivity,
  setGateActivity,
  gateRpm,
  setGateRpm,
  gateClockOffsetHours,
  setGateClockOffsetHours,
  gateRecordAudit,
  setGateRecordAudit,
  gateResult,
  onRunGateEvaluation,
}) => (
  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
    <form
      onSubmit={(e) => void onRunGateEvaluation(e)}
      className="lg:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
    >
      <div className="border-b border-[var(--border-subtle)] pb-3">
        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>{bn ? 'এক্সিকিউশন-টাইম প্রি-ফ্লাইট গেট টেস্ট' : 'Execution-Time Pre-Flight Gate Evaluator'}</span>
        </h3>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          {bn
            ? 'সার্ভার-সাইড প্রি-ফ্লাইট নীতি ইঞ্জিন কল করে রিয়েল-টাইম ALLOW/DENY ও SHA-256 ডিসিশন রসিদ যাচাই করুন।'
            : 'Evaluates 9 fail-closed server-side authorization checks in real time and issues a cryptographic SHA-256 decision receipt.'}
        </p>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="text-[var(--text-secondary)] font-medium">{bn ? 'লক্ষ্য অ্যাসেট *' : 'Target Digital Asset *'}</span>
        <select
          required
          value={gateAssetId}
          onChange={(e) => {
            const nextId = e.target.value;
            setGateAssetId(nextId);
            const matching = grants.find((g) => g.assetId === nextId && g.status === 'APPROVED');
            setGateGrantId(matching ? matching.id : 'NONE');
          }}
          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
        >
          <option value="">{bn ? '-- অ্যাসেট নির্বাচন করুন --' : '-- Select Asset --'}</option>
          {assets.map((a) => (
            <option key={a.id} value={a.id}>
              {a.canonicalIdentifier} [{a.verificationStatus}] {a.otPassiveOnly ? '· OT PASSIVE' : ''}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1 text-xs">
        <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উপস্থাপিত অথরাইজেশন গ্র্যান্ট' : 'Presented Authorization Grant'}</span>
        <select
          value={gateGrantId}
          onChange={(e) => setGateGrantId(e.target.value)}
          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
        >
          <option value="NONE">NONE (NOT_REQUESTED — Test Fail-Closed Deny)</option>
          {grants.map((g) => (
            <option key={g.id} value={g.id}>
              {g.writtenAuthRef} [{g.status}] -&gt; {g.assetIdentifier}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-1 text-xs">
        <span className="text-[var(--text-secondary)] font-medium">{bn ? 'অনুরোধকৃত কার্যক্রম' : 'Requested Operation Activity'}</span>
        <select
          value={gateActivity}
          onChange={(e) => setGateActivity(e.target.value as AuthorizationActivity)}
          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
        >
          {AUTHORIZATION_ACTIVITY_VALUES.map((act) => (
            <option key={act} value={act}>
              {bn ? AUTHORIZATION_ACTIVITY_LABELS[act].bn : AUTHORIZATION_ACTIVITY_LABELS[act].en} ({act})
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'অনুরোধকৃত রেট (req/min)' : 'Requested Rate (rpm)'}</span>
          <input
            type="number"
            min={1}
            max={10000}
            value={gateRpm}
            onChange={(e) => setGateRpm(Number(e.target.value))}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ক্লক অফসেট টেস্ট (ঘণ্টা)' : 'Clock Offset Test (hrs)'}</span>
          <input
            type="number"
            min={-1000}
            max={10000}
            value={gateClockOffsetHours}
            onChange={(e) => setGateClockOffsetHours(Number(e.target.value))}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          />
        </label>
      </div>

      <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
        <input
          type="checkbox"
          checked={gateRecordAudit}
          onChange={(e) => setGateRecordAudit(e.target.checked)}
        />
        <span>
          {bn
            ? 'সিদ্ধান্তটি WORM SHA-256 অডিট লেজারে সংরক্ষণ করুন'
            : 'Append gate verdict to WORM SHA-256 audit ledger'}
        </span>
      </label>

      <button
        type="submit"
        disabled={busy || assets.length === 0}
        className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
      >
        <ShieldCheck className="w-4 h-4" />
        <span>{bn ? 'অথরাইজেশন গেট মূল্যায়ন চালান' : 'Evaluate Authorization Gate'}</span>
      </button>
    </form>

    {/* Gate Evaluation Result */}
    <div className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
      {!gateResult ? (
        <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center space-y-2 text-[var(--text-secondary)]">
          <ShieldAlert className="w-8 h-8 text-[var(--text-muted)]" />
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? 'প্রি-ফ্লাইট মূল্যায়ন ফলাফল এখানে দেখা যাবে' : 'Pre-Flight Authorization Verdict Will Appear Here'}
          </div>
          <p className="text-xs max-w-md">
            {bn
              ? 'বাম দিক থেকে একটি অ্যাসেট ও কার্যক্রম নির্বাচন করুন। গ্র্যান্ট না থাকলে, মেয়াদোত্তীর্ণ হলে, অথবা OT অ্যাসেটে সক্রিয় স্ক্যান চাইলে গেট স্বয়ংক্রিয়ভাবে DENY করবে।'
              : 'Select an asset and activity on the left. Missing grants, unverified assets, expired windows, rate excess, or active probes on OT assets will deterministically return DENY.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={`rounded-md border p-4 flex items-start justify-between gap-3 ${
              gateResult.decision === 'ALLOW'
                ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)]'
                : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {gateResult.decision === 'ALLOW' ? (
                  <CheckCircle2 className="w-5 h-5 text-[var(--status-success)]" />
                ) : (
                  <XCircle className="w-5 h-5 text-[var(--status-danger)]" />
                )}
                <span
                  className={`text-base font-bold font-mono ${
                    gateResult.decision === 'ALLOW' ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'
                  }`}
                >
                  DECISION: {gateResult.decision}
                </span>
                <span className="px-2 py-0.5 text-xs font-mono rounded bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]">
                  {gateResult.reasonCode}
                </span>
              </div>
              <p className="text-xs text-[var(--text-primary)]">{gateResult.summary}</p>
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 font-mono text-xs text-[var(--text-secondary)] space-y-1">
            <div>CORRELATION ID: {gateResult.correlationId}</div>
            <div>EVALUATED AT:   {gateResult.evaluatedAt}</div>
            <div className="break-all text-[var(--accent-primary)]">
              RECEIPT SHA-256: {gateResult.decisionDigestSha256}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              {bn ? 'নীতিমালা যাচাইকরণ ধাপসমূহ' : 'Fail-Closed Policy Check Trace'}
            </div>
            <div className="space-y-1.5">
              {gateResult.checks.map((chk) => (
                <div
                  key={chk.code}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 flex items-start gap-2.5 text-xs"
                >
                  {chk.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[var(--status-danger)] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">{chk.code}</div>
                    <div className="text-[var(--text-secondary)]">{chk.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
);
