import React from 'react';
import { CheckCircle2, ShieldCheck, Upload } from 'lucide-react';
import {
  AssetImportBatchRecord,
  StageImportPreviewResponse,
} from '../../lib/registryStore';
import {
  ASSET_PROVENANCE_VALUES,
  AssetProvenance,
  SOURCE_CATEGORY_VALUES,
  SOURCE_TRUST_LEVEL_VALUES,
  SourceCategory,
  SourceTrustLevel,
} from '../../shared/assetRegistryTaxonomy';

export const SAMPLE_STAGING_CSV = [
  'organization_name,organization_name_bn,category_code,asset_type,identifier,criticality,ot_passive_only,source_url',
  'Bangladesh National Web Portal,বাংলাদেশ জাতীয় তথ্য বাতায়ন,gov_ministries,root_domain,bangladesh.gov.bd,CRITICAL_CII,false,https://bangladesh.gov.bd',
  'Sonali Bank PLC (Sample Candidate),সোনালী ব্যাংক পিএলসি (নমুনা),banks,website,https://www.sonalibank.com.bd/,CRITICAL_CII,false,https://www.bb.org.bd',
  'Power Grid Bangladesh SCADA Telemetry (Sample),পাওয়ার গ্রিড বাংলাদেশ (নমুনা OT),power_energy,org_infrastructure,pgcb-grid-telemetry-tap-01,CRITICAL_CII,true,https://pgcb.gov.bd',
].join('\n');

export interface RegistryStagingTabProps {
  bn: boolean;
  busy: boolean;
  batchLabel: string;
  setBatchLabel: (value: string) => void;
  importSourceName: string;
  setImportSourceName: (value: string) => void;
  importFormat: 'csv' | 'json';
  setImportFormat: (value: 'csv' | 'json') => void;
  importSourceCategory: SourceCategory;
  setImportSourceCategory: (value: SourceCategory) => void;
  importSourceTrust: SourceTrustLevel;
  setImportSourceTrust: (value: SourceTrustLevel) => void;
  importProvenance: AssetProvenance;
  setImportProvenance: (value: AssetProvenance) => void;
  rawImportPayload: string;
  setRawImportPayload: (value: string) => void;
  stagePreview: StageImportPreviewResponse | null;
  batches: AssetImportBatchRecord[];
  onRunStagePreview: (e: React.FormEvent) => Promise<void>;
  onCommitStagedBatch: () => Promise<void>;
}

export const RegistryStagingTab: React.FC<RegistryStagingTabProps> = ({
  bn,
  busy,
  batchLabel,
  setBatchLabel,
  importSourceName,
  setImportSourceName,
  importFormat,
  setImportFormat,
  importSourceCategory,
  setImportSourceCategory,
  importSourceTrust,
  setImportSourceTrust,
  importProvenance,
  setImportProvenance,
  rawImportPayload,
  setRawImportPayload,
  stagePreview,
  batches,
  onRunStagePreview,
  onCommitStagedBatch,
}) => (
  <div className="space-y-5">
    <form
      onSubmit={(e) => void onRunStagePreview(e)}
      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Upload className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>
              {bn
                ? 'CSV / JSON স্টেজিং ইমপোর্ট পাইপলাইন (সার্ভার-যাচাইকৃত)'
                : 'CSV / JSON Staging Import Pipeline (Server-Validated)'}
            </span>
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {bn
              ? 'সকল ইমপোর্টকৃত সারি সার্ভারে ক্যানোনিকালাইজ, ডুপ্লিকেট-মুক্ত এবং SHA-256 হ্যাশ করা হয়। কোনো অ্যাসেট স্বয়ংক্রিয়ভাবে VERIFIED হয় না।'
              : 'Every row is normalized, deduplicated, SSRF-checked, and SHA-256 hashed server-side by the staging validator. Imported rows stay DISCOVERED or CANDIDATE.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setImportFormat('csv');
            setImportProvenance('UNVERIFIED');
            setImportSourceTrust('INSTITUTIONAL');
            setRawImportPayload(SAMPLE_STAGING_CSV);
          }}
          className="shrink-0 rounded border border-[var(--status-info-border)] bg-[var(--accent-subtle)] px-3 py-1.5 text-xs font-mono font-semibold text-[var(--accent-primary)] hover:opacity-90 cursor-pointer"
        >
          {bn ? '৩-সারির নমুনা CSV লোড করুন (UNVERIFIED)' : 'Load 3-Row Sample CSV (UNVERIFIED)'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ব্যাচ লেবেল *' : 'Batch Label *'}</span>
          <input
            required
            minLength={3}
            maxLength={120}
            value={batchLabel}
            onChange={(e) => setBatchLabel(e.target.value)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উৎসের নাম *' : 'Source Name *'}</span>
          <input
            required
            minLength={2}
            maxLength={160}
            value={importSourceName}
            onChange={(e) => setImportSourceName(e.target.value)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ফরম্যাট' : 'Format'}</span>
          <select
            value={importFormat}
            onChange={(e) => setImportFormat(e.target.value as 'csv' | 'json')}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
          >
            <option value="csv">CSV (Header Row Required)</option>
            <option value="json">JSON Array</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উৎস ক্যাটাগরি' : 'Source Category'}</span>
          <select
            value={importSourceCategory}
            onChange={(e) => setImportSourceCategory(e.target.value as SourceCategory)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
          >
            {SOURCE_CATEGORY_VALUES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'উৎস ট্রাস্ট স্তর' : 'Source Trust Level'}</span>
          <select
            value={importSourceTrust}
            onChange={(e) => setImportSourceTrust(e.target.value as SourceTrustLevel)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
          >
            {SOURCE_TRUST_LEVEL_VALUES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)] font-medium">{bn ? 'ডেটা প্রোভেন্যান্স' : 'Provenance Tag'}</span>
          <select
            value={importProvenance}
            onChange={(e) => setImportProvenance(e.target.value as AssetProvenance)}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-primary)]"
          >
            {ASSET_PROVENANCE_VALUES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="text-[var(--text-secondary)] font-medium">
          {bn ? 'স্টেজিং পেলোড (CSV বা JSON, সর্বোচ্চ ২০০ সারি)' : 'Staging Payload (CSV or JSON, max 200 rows)'}
        </span>
        <textarea
          required
          rows={6}
          value={rawImportPayload}
          onChange={(e) => setRawImportPayload(e.target.value)}
          placeholder="organization_name,organization_name_bn,category_code,asset_type,identifier,criticality,ot_passive_only,source_url"
          className="w-full rounded border border-[var(--border-strong)] bg-[var(--code-bg)] p-3 font-mono text-xs text-[var(--code-text)] focus:border-[var(--accent-primary)] focus:outline-none"
        />
      </label>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{bn ? 'ধাপ ১: সার্ভার ড্রাই-রান ও SHA-256 ম্যানিফেস্ট যাচাই' : 'Step 1: Validate & Hash Staging Batch'}</span>
        </button>
      </div>
    </form>

    {/* Dry-Run Preview Results */}
    {stagePreview && (
      <div className="rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--surface-elevated)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <div className="text-xs font-mono text-[var(--accent-primary)] font-semibold break-all">
              MANIFEST SHA-256: {stagePreview.batch.manifestSha256}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-1">
              Total: {stagePreview.batch.totalRows} · Accepted: {stagePreview.batch.acceptedRows} · Rejected:{' '}
              {stagePreview.batch.rejectedRows} · Duplicates: {stagePreview.batch.duplicateRows}
            </div>
          </div>

          {stagePreview.batch.acceptedRows > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onCommitStagedBatch()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--status-success)] px-4 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{bn ? 'ধাপ ২: ফায়ারস্টোরে স্টেজিং কমিট করুন' : 'Step 2: Commit Staged Batch to Registry'}</span>
            </button>
          )}
        </div>

        {stagePreview.batch.stagedAssets.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-muted)]">
                  <th scope="col" className="py-2 pr-3">Identifier</th>
                  <th scope="col" className="py-2 pr-3">Organization</th>
                  <th scope="col" className="py-2 pr-3">Category</th>
                  <th scope="col" className="py-2 pr-3">OT Guard</th>
                  <th scope="col" className="py-2">Initial Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {stagePreview.batch.stagedAssets.map((item) => (
                  <tr key={item.suggestedAssetId}>
                    <td className="py-2 pr-3 font-mono text-[var(--accent-primary)]">{item.canonicalIdentifier}</td>
                    <td className="py-2 pr-3 text-[var(--text-primary)]">{item.organizationName}</td>
                    <td className="py-2 pr-3 text-[var(--text-secondary)]">{item.categoryCode}</td>
                    <td className="py-2 pr-3 font-mono text-[var(--status-warning)]">
                      {item.otPassiveOnly ? 'OT_PASSIVE_ONLY' : 'STANDARD'}
                    </td>
                    <td className="py-2 font-mono text-[var(--text-secondary)]">{item.verificationStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {stagePreview.batch.rejections.length > 0 && (
          <div className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 space-y-1.5">
            <div className="text-xs font-semibold text-[var(--status-danger)]">
              {bn ? 'প্রত্যাখ্যাত সারি (Rejections)' : 'Rejected Rows'}
            </div>
            {stagePreview.batch.rejections.map((r, idx) => (
              <div key={idx} className="text-xs font-mono text-[var(--status-danger)]">
                Row #{r.rowNumber} ({r.rawIdentifier}): {r.reason}
              </div>
            ))}
          </div>
        )}
      </div>
    )}

    {/* Immutable Batch History */}
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-xs font-semibold text-[var(--text-primary)]">
        {bn ? 'অপরিবর্তনীয় স্টেজিং ব্যাচ ম্যানিফেস্ট ইতিহাস' : 'Immutable Staging Batch Manifest History'}
      </div>
      {batches.length === 0 ? (
        <div className="p-6 text-center text-xs text-[var(--text-muted)]">
          {bn ? 'এখনো কোনো স্টেজিং ব্যাচ কমিট হয়নি।' : 'No staging import batches recorded yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-muted)]">
                <th scope="col" className="px-4 py-2.5">Batch</th>
                <th scope="col" className="px-4 py-2.5">Source & Provenance</th>
                <th scope="col" className="px-4 py-2.5">Row Counts</th>
                <th scope="col" className="px-4 py-2.5">Manifest SHA-256</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-[var(--text-primary)]">{b.batchLabel}</div>
                    <div className="text-xs font-mono text-[var(--text-muted)]">{b.id}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="text-[var(--text-secondary)]">{b.sourceName}</div>
                    <div className="text-xs font-mono text-[var(--accent-primary)]">
                      {b.provenance} · {b.sourceTrustLevel}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                    total={b.totalRows} · ok={b.acceptedRows} · rej={b.rejectedRows} · dup={b.duplicateRows}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-[var(--status-success)]">
                    {b.manifestSha256.slice(0, 20)}...
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  </div>
);
