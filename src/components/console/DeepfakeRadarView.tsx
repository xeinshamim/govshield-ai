import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileUp,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Video,
} from 'lucide-react';
import { recordAiInvocation } from '../../lib/foundationStore';
import {
  analyzeMediaAuthenticityLive,
  LiveConsoleModuleProps,
  MediaForensicResult,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import { ErrorState, MetricTile } from '../ui/PlatformPrimitives';

type AllowedMediaMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'audio/mpeg'
  | 'audio/wav'
  | 'audio/ogg'
  | 'video/mp4';

const ALLOWED_MIMES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'video/mp4',
];

export const DeepfakeRadarView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [contextText, setContextText] = useState(
    'Analyze suspected social-media video/audio claim asserting an unverified emergency banking holiday and evaluate visual/linguistic disinformation indicators conservatively.',
  );
  const [mediaUrl, setMediaUrl] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    mimeType: AllowedMediaMime;
    base64: string;
    sizeKb: number;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<MediaForensicResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setErrorMsg(null);
    if (!file) {
      setUploadedFile(null);
      return;
    }
    if (!ALLOWED_MIMES.includes(file.type)) {
      setErrorMsg(`Unsupported media format "${file.type}". Use JPEG, PNG, WEBP, MP3, WAV, OGG, or MP4.`);
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      setErrorMsg('Media file must be under 3.5 MB for real-time forensic upload.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      setUploadedFile({
        name: file.name,
        mimeType: file.type as AllowedMediaMime,
        base64,
        sizeKb: Math.round(file.size / 1024),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId || contextText.trim().length < 10) return;
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const res = await analyzeMediaAuthenticityLive({
        contextText: contextText.trim(),
        mediaUrl: mediaUrl.trim() || undefined,
        mediaMimeType: uploadedFile?.mimeType,
        mediaBase64: uploadedFile?.base64,
        declaredClassification: 'OFFICIAL',
      });
      setResult(res);

      await recordAiInvocation({
        tenantId,
        mode: 'forensic_report',
        scenarioKey: 'deepfake_media_authenticity',
        classificationTier: 'OFFICIAL',
        redactedCount: res.aiGovernance.redactedEntitiesCount,
        inputSha256: res.aiGovernance.inputSha256,
        outputSha256: res.aiGovernance.outputSha256,
        modelId: res.aiGovernance.modelId,
        promptVersion: res.aiGovernance.promptVersion,
        actorRole,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Multimodal forensic analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleExportDossier = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify({ tenantId, analyzedAt: new Date().toISOString(), result }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cirt-media-authenticity-dossier-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Live Deepfake & Disinformation Forensics"
        titleBn="ডিপফেক ও বিভ্রান্তিকর প্রচার বিশ্লেষণের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-[var(--status-danger)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'লাইভ মাল্টিমোডাল ডিপফেক ও ডিজইনফর্মেশন র‍্যাডার' : 'Live Multimodal Media Authenticity & Disinformation Radar'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'আসল ছবি/অডিও/ভিডিও ফাইল আপলোড বা দাবি ইনপুট দিয়ে ফরেনসিক বিশ্লেষণ এবং দ্বিভাষিক CIRT বিবৃতি তৈরি করুন।'
              : 'Upload real image/audio/video evidence or disinformation claims for server-side multimodal authenticity scoring and rebuttal drafting.'}
          </p>
        </div>
        {result && (
          <button
            type="button"
            onClick={handleExportDossier}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{bn ? 'CIRT ডসিয়ার ডাউনলোড' : 'Export Rebuttal Dossier'}</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'মিডিয়া ফরেনসিক ত্রুটি' : 'Media Forensics Error'}
          message={errorMsg}
        />
      )}

      <form
        onSubmit={(e) => void handleRunAnalysis(e)}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="deepfake-context" className="text-xs font-semibold text-[var(--text-primary)] block">
              {bn ? 'দাবি / প্রোপাগান্ডা কনটেক্সট (বাধ্যতামূলক)' : 'Claim / Incident Context (Required)'}
            </label>
            <textarea
              id="deepfake-context"
              rows={4}
              value={contextText}
              onChange={(e) => setContextText(e.target.value)}
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-3">
            <div>
              <span className="text-xs font-semibold text-[var(--text-primary)] block mb-1">
                {bn ? 'মিডিয়া ফাইল আপলোড (ঐচ্ছিক, max 3.5MB)' : 'Attach Binary Media (Optional: JPEG, PNG, WEBP, MP3, WAV, MP4)'}
              </span>
              <label className="flex items-center gap-2 rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2.5 text-xs text-[var(--text-secondary)] cursor-pointer hover:border-[var(--accent-primary)] transition-colors">
                <FileUp className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{uploadedFile ? `${uploadedFile.name} (${uploadedFile.sizeKb} KB)` : 'Choose image/audio/video file...'}</span>
                <input type="file" onChange={handleFileChange} className="hidden" />
              </label>
            </div>
            <div>
              <label htmlFor="deepfake-source-url" className="text-xs font-semibold text-[var(--text-primary)] block mb-1">
                {bn ? 'সূত্র URL (ঐচ্ছিক)' : 'Source URL Reference (Optional)'}
              </label>
              <input
                id="deepfake-source-url"
                type="text"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://example.org/claim-reference"
                className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={analyzing || contextText.trim().length < 10}
          className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-2 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
        >
          {analyzing ? (
            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{analyzing ? 'Running Multimodal Forensic Scan...' : bn ? 'লাইভ ফরেনসিক বিশ্লেষণ চালান' : 'Run Live Multimodal Forensic Analysis'}</span>
        </button>
      </form>

      {result && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              {result.verdict === 'AUTHENTIC_LIKELY' ? (
                <CheckCircle2 className="w-5 h-5 text-[var(--status-success)]" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-[var(--status-warning)]" aria-hidden="true" />
              )}
              <span className="text-sm font-bold text-[var(--text-primary)]">Verdict: {result.verdict}</span>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {result.aiGovernance.modelId} · Output SHA256: {result.aiGovernance.outputSha256.slice(0, 14)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <MetricTile
              label={bn ? 'ভিজ্যুয়াল ম্যানিপুলেশন স্কোর' : 'Visual Manipulation Score'}
              value={`${result.visualManipulationScore}%`}
              sourceLabel="Multimodal Forensic Engine"
              tone={result.visualManipulationScore > 50 ? 'critical' : 'default'}
            />
            <MetricTile
              label={bn ? 'অ্যাকোস্টিক সিনথেটিক স্কোর' : 'Acoustic Synthetic Score'}
              value={`${result.acousticSyntheticScore}%`}
              sourceLabel="Spectral Audio Analysis"
              tone={result.acousticSyntheticScore > 50 ? 'warning' : 'default'}
            />
            <MetricTile
              label={bn ? 'টেম্পোরাল কনসিসটেন্সি' : 'Temporal Consistency'}
              value={`${result.temporalConsistencyScore}%`}
              sourceLabel="Frame Coherence Check"
              tone="nominal"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] space-y-1.5">
              <div className="font-semibold text-[var(--status-success)]">Observed Signals & Facts</div>
              <ul className="list-disc list-inside text-[var(--text-secondary)] space-y-1">
                {result.verifiedObservations.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            </div>
            <div className="p-3.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] space-y-1.5">
              <div className="font-semibold text-[var(--status-warning)]">Gaps & Uncertainties (Honesty Check)</div>
              <ul className="list-disc list-inside text-[var(--text-secondary)] space-y-1">
                {result.uncertainties.map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[var(--accent-subtle)] border border-[var(--border-strong)] space-y-2 text-xs">
            <div className="font-bold text-[var(--accent-primary)]">
              {bn ? 'প্রস্তাবিত অফিসিয়াল খণ্ডন বিবৃতি (মানব-অনুমোদন সাপেক্ষ)' : 'Draft Official Public Rebuttal (Pending Human Sign-off)'}
            </div>
            <p className="text-[var(--text-primary)] leading-relaxed">
              {bn ? result.rebuttalStatementBn : result.rebuttalStatementEn}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
