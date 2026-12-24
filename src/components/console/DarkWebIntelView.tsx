import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { appendAuditEvent, parseApiError, recordAiInvocation } from '../../lib/foundationStore';
import { listThreatIocs, ThreatIocRecord, updateIocStatus } from '../../lib/threatVulnStore';
import {
  checkHibpPwnedLive,
  HibpCheckResult,
  LiveConsoleModuleProps,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from '../ui/PlatformPrimitives';

export const DarkWebIntelView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [candidateSecret, setCandidateSecret] = useState('');
  const [candidateLabel, setCandidateLabel] = useState('SOC Gateway Break-Glass Credential');
  const [checkingHibp, setCheckingHibp] = useState(false);
  const [hibpResult, setHibpResult] = useState<HibpCheckResult | null>(null);

  const [iocs, setIocs] = useState<ThreatIocRecord[]>([]);
  const [loadingIocs, setLoadingIocs] = useState(false);

  const [aiQuery, setAiQuery] = useState('');
  const [aiResult, setAiResult] = useState<{ summary: string; actions: string[]; sha256: string } | null>(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadIocs = async (tid: string) => {
    if (!tid) return;
    setLoadingIocs(true);
    try {
      const list = await listThreatIocs(tid);
      setIocs(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load IOC exposure records.');
    } finally {
      setLoadingIocs(false);
    }
  };

  useEffect(() => {
    void loadIocs(tenantId);
  }, [tenantId]);

  const handleRunHibpCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (candidateSecret.length < 4) return;
    setCheckingHibp(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const res = await checkHibpPwnedLive({ candidateSecret, label: candidateLabel });
      setHibpResult(res);
      setCandidateSecret('');

      if (tenantId) {
        await appendAuditEvent({
          tenantId,
          actorRole,
          action: 'intel.hibp_kanon_checked',
          targetType: 'credential_hygiene',
          targetId: res.sha1PrefixQueried,
          decision: res.compromised ? 'DENY' : 'ALLOW',
          summary: `HIBP k-anonymity check (${res.label}, prefix=${res.sha1PrefixQueried}): compromised=${res.compromised} count=${res.breachExposureCount}`,
          correlationId: res.correlationId,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'HIBP k-anonymity check failed.');
    } finally {
      setCheckingHibp(false);
    }
  };

  const handleRunAiLeakTriage = async () => {
    if (!tenantId || aiQuery.trim().length < 10) return;
    setAnalyzingAi(true);
    setErrorMsg(null);
    try {
      const res = await authFetch('/api/v1/ai/analysis-requests', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'forensic_report',
          scenarioKey: 'darkweb_credential_exposure',
          declaredClassification: 'OFFICIAL',
          contextText: `Credential / Stealer-Log Exposure Triage: ${aiQuery}`,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res));
      const payload = (await res.json()) as {
        result: {
          summaryEn: string;
          summaryBn: string;
          containmentStepsEn: string[];
          containmentStepsBn: string[];
          provenance: {
            inputSha256: string;
            outputSha256: string;
            modelIdentifier: string;
            promptVersion: string;
            redactedEntitiesCount: number;
          };
        };
      };
      await recordAiInvocation({
        tenantId,
        mode: 'forensic_report',
        scenarioKey: 'darkweb_credential_exposure',
        classificationTier: 'OFFICIAL',
        redactedCount: payload.result.provenance.redactedEntitiesCount,
        inputSha256: payload.result.provenance.inputSha256,
        outputSha256: payload.result.provenance.outputSha256,
        modelId: payload.result.provenance.modelIdentifier,
        promptVersion: payload.result.provenance.promptVersion,
        actorRole,
      });
      setAiResult({
        summary: bn ? payload.result.summaryBn : payload.result.summaryEn,
        actions: bn ? payload.result.containmentStepsBn : payload.result.containmentStepsEn,
        sha256: payload.result.provenance.outputSha256,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI leak triage failed.');
    } finally {
      setAnalyzingAi(false);
    }
  };

  const handleSuppressOrRevokeIoc = async (ioc: ThreatIocRecord) => {
    if (!tenantId) return;
    setErrorMsg(null);
    try {
      await updateIocStatus({
        tenantId,
        ioc,
        status: 'REVOKED',
        actorRole,
      });
      await loadIocs(tenantId);
      setActionMsg(`IOC ${ioc.canonicalValue} updated to REVOKED and written to WORM audit log.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update IOC status.');
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Credential & Dark Web Sentinel"
        titleBn="ডার্ক ওয়েব সেন্টিনেলের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[var(--status-danger)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'ডার্ক ওয়েব ও ক্রেডেনশিয়াল ব্রিচ সেন্টিনেল (লাইভ)' : 'Dark Web & Credential Exposure Sentinel (Live)'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'HIBP k-Anonymity (৫-অক্ষরের SHA-1 প্রিফিক্স), স্টিলার লগ ট্রায়াজ ও ফায়ারস্টোর IOC ব্লকলিস্ট।'
              : 'Live HIBP Pwned Passwords v3 k-anonymity lookup (only 5-char SHA-1 prefix transmitted), AI breach triage, and Firestore IOC revocation.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadIocs(tenantId)}
          disabled={loadingIocs}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingIocs ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'এক্সপোজার অপারেশন ত্রুটি' : 'Exposure Check Error'}
          message={errorMsg}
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

      {/* Real HIBP k-Anonymity Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={(e) => void handleRunHibpCheck(e)}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {bn ? 'লাইভ HIBP k-Anonymity পাসওয়ার্ড এক্সপোজার চেক' : 'Live HIBP k-Anonymity Credential Check'}
            </h3>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'প্লেনটেক্সট পাসওয়ার্ড কখনোই সংরক্ষণ বা পাঠানো হয় না — সার্ভার কেবল SHA-1 হ্যাশের প্রথম ৫টি অক্ষর HIBP-এ পাঠায়।'
              : 'Plaintext secret is hashed on server and immediately discarded; only the first 5 SHA-1 hex characters query api.pwnedpasswords.com.'}
          </p>

          <div className="space-y-1">
            <label htmlFor="hibp-cred-label" className="block text-[11px] font-medium text-[var(--text-secondary)]">
              {bn ? 'ক্রেডেনশিয়াল লেবেল' : 'Credential Label'}
            </label>
            <input
              id="hibp-cred-label"
              type="text"
              value={candidateLabel}
              onChange={(e) => setCandidateLabel(e.target.value)}
              placeholder="Credential Label (e.g. Sonali CBS Admin)"
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="hibp-cred-secret" className="block text-[11px] font-medium text-[var(--text-secondary)]">
              {bn ? 'যাচাইযোগ্য পাসওয়ার্ড / সিক্রেট' : 'Candidate Password / Secret'}
            </label>
            <input
              id="hibp-cred-secret"
              type="password"
              value={candidateSecret}
              onChange={(e) => setCandidateSecret(e.target.value)}
              placeholder={bn ? 'যাচাইযোগ্য পাসওয়ার্ড বা ক্যান্ডিডেট লিখুন...' : 'Enter candidate password / secret to test...'}
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={checkingHibp || candidateSecret.length < 4}
            className="w-full min-h-[44px] sm:min-h-[40px] rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            {checkingHibp ? 'Querying HIBP Range API...' : bn ? 'HIBP ব্রিচ ডাটাবেসে যাচাই করুন' : 'Check Against Live HIBP Breaches'}
          </button>

          {hibpResult && (
            <div
              className={`p-3 rounded-md border text-xs space-y-1 ${
                hibpResult.compromised
                  ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                  : 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                {hibpResult.compromised ? (
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {hibpResult.compromised
                    ? `COMPROMISED: Seen ${hibpResult.breachExposureCount.toLocaleString()} time(s) in known breaches`
                    : 'CLEAN: Zero occurrences in HIBP Pwned Passwords database'}
                </span>
              </div>
              <div className="text-[11px] font-mono opacity-90">
                k-Anonymity Prefix: {hibpResult.sha1PrefixQueried}*** · {hibpResult.checkedAt}
              </div>
            </div>
          )}
        </form>

        {/* Live Sovereign AI Leak Triage */}
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {bn ? 'AI ডার্ক ওয়েব/স্টিলার লগ ট্রায়াজ' : 'Sovereign AI Breach & Stealer Log Triage'}
            </h3>
          </div>
          <textarea
            aria-label={bn ? 'লগ বা ব্রিচ বিবরণ' : 'Breach or stealer log triage context'}
            rows={4}
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            placeholder={
              bn
                ? 'সন্দেহজনক ডার্ক ওয়েব মেনশন, পাসওয়ার্ড ডাম্প রেফারেন্স বা টোকেন এক্সপোজার বর্ণনা করুন...'
                : 'Describe suspected dark-web mention, infostealer log metadata, or exposed API secret context (no raw secrets)...'
            }
            className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleRunAiLeakTriage()}
            disabled={analyzingAi || aiQuery.trim().length < 10}
            className="w-full min-h-[44px] sm:min-h-[40px] rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            {analyzingAi ? 'Analyzing via Sovereign AI Gateway...' : bn ? 'AI কন্টেইনমেন্ট প্ল্যান তৈরি করুন' : 'Generate Containment Plan'}
          </button>
          {aiResult && (
            <div className="p-3.5 rounded-md border border-[var(--border-strong)] bg-[var(--accent-subtle)] text-xs space-y-2">
              <div className="text-[var(--text-primary)] font-medium">{aiResult.summary}</div>
              <ul className="list-disc list-inside text-[11px] text-[var(--text-secondary)] space-y-1">
                {aiResult.actions.map((act, i) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
              <div className="text-[10px] font-mono text-[var(--text-muted)]">
                Logged SHA256: {aiResult.sha256.slice(0, 18)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Threat IOCs from Firestore */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {bn ? `টেন্যান্ট থ্রেট IOC ও এক্সপোজার রেকর্ড (${iocs.length})` : `Persisted Tenant Threat & Exposure IOCs (${iocs.length})`}
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('intel_vuln')}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            {bn ? 'ফেজ ৬ STIX ফিড পরিচালনা করুন →' : 'Manage STIX Feeds in Phase 6 →'}
          </button>
        </div>

        {loadingIocs ? (
          <LoadingSkeleton rows={3} />
        ) : iocs.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো IOC রেকর্ড নেই' : 'No IOCs Ingested Yet'}
            description={
              bn
                ? 'এই টেন্যান্টের জন্য কোনো IOC এখনো সংযুক্ত হয়নি। CIRT থ্রেট ফিড বা ফেজ ৬ থ্রেট ইন্টেল থেকে STIX 2.1 বান্ডেল যুক্ত করুন।'
                : 'No IOCs ingested yet for this tenant. Ingest STIX 2.1 bundles in CIRT Threat Feed or Phase 6 Threat Intel.'
            }
          />
        ) : (
          <div className="space-y-2">
            {iocs.slice(0, 20).map((ioc) => (
              <div
                key={ioc.id}
                className="p-3 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-mono text-[var(--accent-primary)] font-bold">
                    [{ioc.iocType}] {ioc.canonicalValue}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-2 mt-0.5">
                    <span>Actor: {ioc.threatActor || 'Unknown'}</span>
                    <span>· {ioc.tlpLevel} ·</span>
                    <StatusBadge
                      label={ioc.status}
                      tone={ioc.status === 'REVOKED' ? 'nominal' : 'warning'}
                    />
                  </div>
                </div>
                {ioc.status !== 'REVOKED' ? (
                  <button
                    type="button"
                    onClick={() => void handleSuppressOrRevokeIoc(ioc)}
                    className="min-h-[34px] px-3 py-1 rounded-md bg-[var(--status-danger)] hover:opacity-90 text-[var(--status-danger-fg)] text-[11px] font-semibold cursor-pointer transition-colors"
                  >
                    Revoke & Audit
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--status-success)] font-mono text-[11px] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    REVOKED
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
