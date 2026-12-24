import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  GitCompare,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-react';
import { DetectionRuleRecord } from '../../lib/detectionStore';
import {
  deployTranspiledArtifact,
  executeMultiSiemTranspile,
  fetchTranspilerArtifacts,
  fetchTranspilerTargets,
  PipelinePresetDescriptor,
  PipelinePresetKey,
  PySigmaRuntimeProbe,
  reviewTranspiledArtifact,
  SemanticGapEntry,
  SiemTargetDescriptor,
  SiemTargetKey,
  SigmaTranspiledArtifact,
  submitTranspiledArtifact,
  TranspilationAuditEvent,
} from '../../lib/transpilationClient';
import {
  CodeViewer,
  ConfirmationDialog,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';
import { ReauthenticationDialog } from '../ui/SecurityDialogs';

interface MultiSiemTranspilerPanelProps {
  tenantId: string;
  rules: DetectionRuleRecord[];
  actorUid: string;
  operatorEmail?: string;
  bn: boolean;
}

const APPROVAL_TONE: Record<string, 'nominal' | 'warning' | 'critical' | 'info' | 'neutral'> = {
  DRAFT: 'neutral',
  PENDING_APPROVAL: 'warning',
  APPROVED: 'nominal',
  REJECTED: 'critical',
};

export const MultiSiemTranspilerPanel: React.FC<MultiSiemTranspilerPanelProps> = ({
  tenantId,
  rules,
  actorUid,
  operatorEmail = '',
  bn,
}) => {
  const [targets, setTargets] = useState<SiemTargetDescriptor[]>([]);
  const [pipelines, setPipelines] = useState<PipelinePresetDescriptor[]>([]);
  const [runtimeProbe, setRuntimeProbe] = useState<PySigmaRuntimeProbe | null>(null);
  const [artifacts, setArtifacts] = useState<SigmaTranspiledArtifact[]>([]);
  const [auditEvents, setAuditEvents] = useState<TranspilationAuditEvent[]>([]);
  const [auditChainValid, setAuditChainValid] = useState<boolean>(true);

  const [selectedRuleId, setSelectedRuleId] = useState<string>('');
  const [selectedTargets, setSelectedTargets] = useState<SiemTargetKey[]>(['splunk_spl', 'kusto_kql', 'elastic_esql']);
  const [selectedPipeline, setSelectedPipeline] = useState<PipelinePresetKey | ''>('');
  const [overridesJson, setOverridesJson] = useState<string>('{}');
  const [selectedArtifactId, setSelectedArtifactId] = useState<string>('');
  const [reviewNotes, setReviewNotes] = useState<string>('');
  const [pendingDeployArtifact, setPendingDeployArtifact] = useState<SigmaTranspiledArtifact | null>(null);
  const [deployReauthArtifact, setDeployReauthArtifact] = useState<SigmaTranspiledArtifact | null>(null);
  const [failedTargets, setFailedTargets] = useState<
    Array<{ targetKey: SiemTargetKey; errorCode: string; message: string; semanticGaps: SemanticGapEntry[] }>
  >([]);

  const [loading, setLoading] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (rules.length > 0 && !rules.some((r) => r.id === selectedRuleId)) {
      setSelectedRuleId(rules[0].id);
    }
  }, [rules, selectedRuleId]);

  const loadWorkspace = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [catalogRes, artifactsRes] = await Promise.all([
        fetchTranspilerTargets(),
        fetchTranspilerArtifacts(tenantId),
      ]);
      setTargets(catalogRes.targets);
      setPipelines(catalogRes.pipelines);
      setRuntimeProbe(catalogRes.runtimeProbe);
      setArtifacts(artifactsRes.artifacts);
      setAuditEvents(artifactsRes.auditEvents);
      setAuditChainValid(artifactsRes.auditChain.valid);
      if (artifactsRes.artifacts.length > 0) {
        setSelectedArtifactId((prev) =>
          artifactsRes.artifacts.some((a) => a.id === prev) ? prev : artifactsRes.artifacts[0].id,
        );
      } else {
        setSelectedArtifactId('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load multi-SIEM transpiler workspace.');
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const selectedRule = useMemo(
    () => rules.find((r) => r.id === selectedRuleId) ?? null,
    [rules, selectedRuleId],
  );

  const selectedArtifact = useMemo(
    () => artifacts.find((a) => a.id === selectedArtifactId) ?? null,
    [artifacts, selectedArtifactId],
  );

  const toggleTarget = (key: SiemTargetKey) => {
    setSelectedTargets((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleTranspile = async () => {
    if (!tenantId || !selectedRuleId || selectedTargets.length === 0) return;
    let parsedOverrides: Record<string, string> = {};
    try {
      const raw = JSON.parse(overridesJson || '{}') as unknown;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error('Overrides must be a flat JSON string-to-string object.');
      }
      parsedOverrides = raw as Record<string, string>;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid field-mapping overrides JSON.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    setFailedTargets([]);
    try {
      const res = await executeMultiSiemTranspile({
        tenantId,
        ruleId: selectedRuleId,
        targets: selectedTargets,
        pipelineKey: selectedPipeline || undefined,
        fieldMappingOverrides: parsedOverrides,
      });
      setFailedTargets(res.failedTargets);
      await loadWorkspace();
      if (res.artifacts.length > 0) {
        setSelectedArtifactId(res.artifacts[0].id);
      }
      setNotice(
        bn
          ? `pySigma ট্রান্সপিলেশন সম্পন্ন: ${res.artifacts.length} টি আর্টিফ্যাক্ট তৈরি হয়েছে (${res.failedTargets.length} টি ব্যর্থ)।`
          : `pySigma transpilation completed: ${res.artifacts.length} artifact(s) generated, ${res.failedTargets.length} unsupported target failure(s).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'pySigma transpilation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (artifactId: string) => {
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await submitTranspiledArtifact(tenantId, artifactId);
      await loadWorkspace();
      setNotice(
        bn
          ? 'আর্টিফ্যাক্ট চার-চোখের অনুমোদনের জন্য জমা দেওয়া হয়েছে।'
          : 'Submitted transpiled SIEM artifact for independent peer review.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission rejected.');
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (artifactId: string, decision: 'APPROVED' | 'REJECTED') => {
    if (reviewNotes.trim().length < 6) {
      setErrorMsg(bn ? 'অন্তত ৬ অক্ষরের রিভিউ নোট লিখুন।' : 'Provide review notes (minimum 6 characters).');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await reviewTranspiledArtifact({
        tenantId,
        artifactId,
        decision,
        reviewNotes: reviewNotes.trim(),
      });
      setReviewNotes('');
      await loadWorkspace();
      setNotice(
        bn
          ? `পিয়ার রিভিউ সংরক্ষিত হয়েছে (${decision})।`
          : `Four-eyes peer review recorded (${decision}).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Peer review rejected.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeploy = async (artifactId: string, mfaAssertion: string) => {
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await deployTranspiledArtifact(tenantId, artifactId, mfaAssertion);
      await loadWorkspace();
      setNotice(
        bn
          ? 'MFA-যাচাইকৃত মাল্টি-SIEM ডিটেকশন আর্টিফ্যাক্ট ডিপ্লয় সম্পন্ন হয়েছে।'
          : 'Authorized MFA-gated multi-SIEM detection deployment recorded.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bn
            ? 'ডিপ্লয়মেন্ট প্রত্যাখ্যাত হয়েছে।'
            : 'Deployment rejected.',
      );
    } finally {
      setBusy(false);
    }
  };

  const p1Targets = targets.filter((t) => t.priorityTier === 'P1');
  const p2Targets = targets.filter((t) => t.priorityTier === 'P2');

  return (
    <div className="space-y-4">
      <WorkflowGuidanceBanner
        title={bn ? 'মাল্টি-SIEM pySigma ট্রান্সপিলেশন ও গভর্ন্যান্স' : 'Multi-SIEM pySigma Transpilation & Governance Pipeline'}
        description={
          bn
            ? 'সিগমা YAML → বিচ্ছিন্ন pySigma ওয়ার্কার → ফিল্ড ম্যাপিং ও সীমাবদ্ধতা রিপোর্ট → পজিটিভ/নেগেটিভ টেস্ট লিঙ্কেজ → ৪-চোখের অনুমোদন → MFA ডিপ্লয়।'
            : 'Sigma YAML → isolated Python pySigma worker → semantic gap surfacing (no blind semantic parity) → parent test-run verification → four-eyes approval → MFA deploy.'
        }
        steps={
          bn
            ? ['Sigma রুল', 'pySigma ব্যাকএন্ড', 'সিম্যান্টিক গ্যাপ যাচাই', '৪-চোখের অনুমোদন', 'MFA ডিপ্লয়']
            : ['Select Sigma Rule', 'Run pySigma Worker', 'Verify Semantic Gaps', '4-Eyes Review', 'MFA Deploy']
        }
      />

      {/* Runtime Probe Banner */}
      {runtimeProbe && (
        <div
          className={`rounded-lg border p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            runtimeProbe.allBackendsAvailable
              ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
              : 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
          }`}
        >
          <div className="space-y-1">
            <div className="font-mono font-semibold flex items-center gap-2">
              <Cpu className="h-4 w-4 shrink-0" />
              <span>
                {runtimeProbe.allBackendsAvailable
                  ? bn
                    ? `pySigma ওয়ার্কার প্রস্তুত (Python ${runtimeProbe.pythonVersion} · pySigma ${runtimeProbe.pysigmaVersion})`
                    : `pySigma Worker Ready (Python ${runtimeProbe.pythonVersion} · pySigma ${runtimeProbe.pysigmaVersion})`
                  : bn
                    ? `বর্তমান কন্টেইনারে pySigma ব্যাকএন্ড ইনস্টল নেই (Python ${runtimeProbe.pythonVersion})`
                    : `pySigma Worker Backends Not Installed in Current Container (Python ${runtimeProbe.pythonVersion})`}
              </span>
            </div>
            {!runtimeProbe.allBackendsAvailable && (
              <p className="text-[11px] opacity-90">
                {bn ? 'অনুপস্থিত Python প্যাকেজ: ' : 'Missing isolated Python packages: '}
                <span className="font-mono">{runtimeProbe.missingPackages.join(', ')}</span>.{' '}
                {bn
                  ? 'লাইভ এক্সিকিউশনের জন্য services/pysigma_worker/requirements-pysigma.txt ইনস্টল করুন। pySigma অনুপস্থিত থাকলে GovShield কোনো কৃত্রিম SIEM কোয়েরি তৈরি করে না।'
                  : 'Install services/pysigma_worker/requirements-pysigma.txt into /opt/pysigma-venv for live execution. GovShield never fabricates synthetic SIEM queries when pySigma is absent.'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadWorkspace()}
            disabled={loading || busy}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded border border-current px-3 py-1.5 text-[11px] font-mono hover:opacity-80 cursor-pointer shrink-0"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            {bn ? 'ওয়ার্কার পুনরায় যাচাই' : 'Re-Probe Worker'}
          </button>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
          {errorMsg}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Configuration & Target Selection */}
        <div className="xl:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'ট্রান্সপিলেশন কনফিগারেশন' : 'pySigma Transpilation Job'}
            </h3>
            <StatusBadge
              label={
                auditChainValid
                  ? bn
                    ? 'WORM অডিট অক্ষুণ্ণ'
                    : 'WORM AUDIT INTACT'
                  : bn
                    ? 'অডিট সতর্কতা'
                    : 'AUDIT ALERT'
              }
              tone={auditChainValid ? 'nominal' : 'critical'}
            />
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? 'মূল Sigma রুল ও ভার্সন' : 'Parent Sigma Rule & Version'}
            </span>
            <select
              value={selectedRuleId}
              onChange={(e) => setSelectedRuleId(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
            >
              {rules.length === 0 && (
                <option value="">{bn ? 'টেন্যান্টে কোনো Sigma রুল নেই' : 'No Sigma rules in tenant'}</option>
              )}
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.ruleCode} v{r.version} [{r.status}] · Test:{r.lastTestPassed ? 'PASS' : 'PENDING'}
                </option>
              ))}
            </select>
          </label>

          {selectedRule && (
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-2.5 text-[11px] font-mono space-y-1">
              <div className="text-[var(--accent-primary)]">
                Digest: {selectedRule.ruleDigestSha256.slice(0, 24)}…
              </div>
              <div className="text-[var(--text-muted)]">
                {bn ? 'প্যারেন্ট টেস্ট ফলাফল:' : 'Parent Test Verdict:'}{' '}
                {selectedRule.lastTestPassed
                  ? bn
                    ? 'পাসড (যাচাইকৃত)'
                    : 'PASSED (Verified)'
                  : bn
                    ? 'পাস হয়নি — অনুমোদন জমা সীমাবদ্ধ'
                    : 'NOT PASSED — approval submission gated'}
              </div>
            </div>
          )}

          {/* P1 Targets */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono font-semibold text-[var(--accent-primary)] uppercase">
              {bn
                ? 'অগ্রাধিকার ১ ব্যাকএন্ড (Splunk · Sentinel KQL · Elastic)'
                : 'Priority 1 Backends (Splunk · Sentinel KQL · Elastic)'}
            </div>
            <div className="space-y-1.5">
              {p1Targets.map((t) => {
                const probe = runtimeProbe?.backends?.[t.targetKey];
                const checked = selectedTargets.includes(t.targetKey);
                return (
                  <label
                    key={t.targetKey}
                    className={`flex items-start justify-between gap-2 rounded border p-2.5 text-xs cursor-pointer ${
                      checked
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTarget(t.targetKey)}
                        className="mt-0.5"
                      />
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">
                          {t.siemVendor} — <span className="font-mono">{t.queryLanguage}</span>
                        </div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t.pysigmaPackage} ({t.pysigmaLicense})
                        </div>
                      </div>
                    </div>
                    <StatusBadge
                      label={probe?.available ? 'READY' : 'UNINSTALLED'}
                      tone={probe?.available ? 'nominal' : 'warning'}
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* P2 Targets */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono font-semibold text-[var(--text-secondary)] uppercase">
              {bn
                ? 'অগ্রাধিকার ২ ব্যাকএন্ড (IBM QRadar AQL · Google SecOps YARA-L)'
                : 'Priority 2 Backends (IBM QRadar AQL · Google SecOps YARA-L)'}
            </div>
            <div className="space-y-1.5">
              {p2Targets.map((t) => {
                const probe = runtimeProbe?.backends?.[t.targetKey];
                const checked = selectedTargets.includes(t.targetKey);
                return (
                  <label
                    key={t.targetKey}
                    className={`flex items-start justify-between gap-2 rounded border p-2.5 text-xs cursor-pointer ${
                      checked
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTarget(t.targetKey)}
                        className="mt-0.5"
                      />
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">
                          {t.siemVendor} — <span className="font-mono">{t.queryLanguage}</span>
                        </div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t.pysigmaPackage} ({t.maintenanceStatus})
                        </div>
                      </div>
                    </div>
                    <StatusBadge
                      label={probe?.available ? 'READY' : 'UNINSTALLED'}
                      tone={probe?.available ? 'nominal' : 'warning'}
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? 'প্রসেসিং পাইপলাইন ও ফিল্ড ম্যাপিং প্রিসেট' : 'Processing Pipeline & Field Mapping Preset'}
            </span>
            <select
              value={selectedPipeline}
              onChange={(e) => setSelectedPipeline(e.target.value as PipelinePresetKey | '')}
              className="w-full min-h-[44px] sm:min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
            >
              <option value="">
                {bn ? 'টার্গেট ডিফল্ট প্রস্তাবিত পাইপলাইন' : 'Target Default Recommended Pipeline'}
              </option>
              {pipelines.map((p) => (
                <option key={p.pipelineKey} value={p.pipelineKey}>
                  {p.label} ({p.pipelineKey})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {bn ? 'কাস্টম ফিল্ড ম্যাপিং ওভাররাইড (JSON)' : 'Custom Field Mapping Overrides (JSON)'}
            </span>
            <textarea
              rows={3}
              value={overridesJson}
              onChange={(e) => setOverridesJson(e.target.value)}
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--code-bg)] p-2 font-mono text-[11px] text-[var(--code-text)]"
            />
          </label>

          <button
            type="button"
            disabled={busy || !selectedRuleId || selectedTargets.length === 0}
            onClick={() => void handleTranspile()}
            className="w-full min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {bn ? 'pySigma ট্রান্সপাইল চালান (নো অটো-ডিপ্লয়)' : 'Run pySigma Transpilation (Draft Only)'}
            </span>
          </button>

          {failedTargets.length > 0 && (
            <div className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs space-y-1.5 text-[var(--status-danger)]">
              <div className="font-semibold">Backend Rejection / Unsupported Construct Report:</div>
              {failedTargets.map((f) => (
                <div key={f.targetKey} className="font-mono text-[11px]">
                  • {f.targetKey}: [{f.errorCode}] {f.message}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Artifacts Inspector & Four-Eyes Governance */}
        <div className="xl:col-span-7 space-y-4">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? 'ট্রান্সপাইলড SIEM আর্টিফ্যাক্টস' : `Transpiled Multi-SIEM Artifacts (${artifacts.length})`}
              </h3>
            </div>

            {artifacts.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                {bn
                  ? 'এখনও কোনো SIEM ট্রান্সপিলেশন আর্টিফ্যাক্ট তৈরি হয়নি।'
                  : 'No transpiled SIEM query artifacts persisted for this tenant yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {artifacts.map((art) => {
                  const active = art.id === selectedArtifactId;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => setSelectedArtifactId(art.id)}
                      className={`text-left rounded border p-3 transition-colors cursor-pointer space-y-1.5 ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">
                          {art.targetKey}
                        </span>
                        <StatusBadge
                          label={art.deploymentStatus === 'DEPLOYED' ? 'DEPLOYED' : art.approvalStatus}
                          tone={
                            art.deploymentStatus === 'DEPLOYED'
                              ? 'nominal'
                              : APPROVAL_TONE[art.approvalStatus] || 'neutral'
                          }
                        />
                      </div>
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        {art.parentRuleCode} v{art.parentRuleVersion}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        {art.versionDriftDetected && (
                          <StatusBadge label="VERSION DRIFT" tone="critical" />
                        )}
                        {art.semanticGaps.length > 0 && (
                          <StatusBadge label={`${art.semanticGaps.length} SEMANTIC GAPS`} tone="warning" />
                        )}
                        <StatusBadge
                          label={art.testPassed ? 'TEST LINKED' : 'NO TEST RUN'}
                          tone={art.testPassed ? 'nominal' : 'warning'}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {selectedArtifact && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                    <TerminalSquare className="h-4 w-4 text-[var(--accent-primary)]" />
                    <span>
                      {selectedArtifact.parentRuleCode} v{selectedArtifact.parentRuleVersion} →{' '}
                      <span className="font-mono">{selectedArtifact.targetKey}</span>
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                    Parent Digest: {selectedArtifact.parentRuleDigestSha256.slice(0, 20)}… · Pipeline:{' '}
                    {selectedArtifact.pipelineKey} · Backend: {selectedArtifact.backendPackage} ({selectedArtifact.backendVersion})
                  </div>
                </div>
                <StatusBadge
                  label={selectedArtifact.deploymentStatus}
                  tone={selectedArtifact.deploymentStatus === 'DEPLOYED' ? 'nominal' : 'info'}
                />
              </div>

              {selectedArtifact.versionDriftDetected && (
                <div className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)] flex items-start gap-2">
                  <GitCompare className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Parent Sigma Rule Version Drift Detected</div>
                    <p className="text-[11px]">
                      This query was transpiled from version <span className="font-mono">{selectedArtifact.parentRuleVersion}</span>,
                      whereas the live rule is now <span className="font-mono">{selectedArtifact.liveParentRuleVersion || 'missing'}</span>.
                      Re-transpile from the updated Sigma YAML before submitting or deploying.
                    </p>
                  </div>
                </div>
              )}

              <CodeViewer
                code={selectedArtifact.transpiledQuery}
                title={`Generated Target Query (${selectedArtifact.targetKey})`}
                language={selectedArtifact.targetKey}
                maxHeightClass="max-h-56"
              />

              {/* Semantic Gaps & Warnings */}
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-2">
                <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-[var(--status-warning)]" aria-hidden="true" />
                  <span>
                    {bn
                      ? `সিম্যান্টিক গ্যাপ ও ইঞ্জিন সতর্কতা (${selectedArtifact.semanticGaps.length})`
                      : `Explicit Semantic Gaps & Engine Caveats (${selectedArtifact.semanticGaps.length})`}
                  </span>
                </div>
                {selectedArtifact.semanticGaps.length === 0 ? (
                  <p className="text-[11px] text-[var(--status-success)]">
                    {bn
                      ? 'কোনো আনম্যাপড ফিল্ড বা উচ্চ-ঝুঁকিপূর্ণ কাঠামোগত গ্যাপ পাওয়া যায়নি; ডিপ্লয়ের আগে ভেন্ডর টেবিল/ইনডেক্স সামঞ্জস্য যাচাই করুন।'
                      : 'No unmapped fields or high-risk structural caveats detected; still verify vendor table/index alignment prior to deploy.'}
                  </p>
                ) : (
                  <ul className="space-y-1 text-[11px]">
                    {selectedArtifact.semanticGaps.map((g, i) => (
                      <li key={i} className="text-[var(--status-warning)]">
                        <span className="font-mono font-semibold">[{g.severity} · {g.code}]</span> {g.message}
                      </li>
                    ))}
                  </ul>
                )}
                {selectedArtifact.warnings.length > 0 && (
                  <ul className="space-y-0.5 text-[11px] text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-1.5">
                    {selectedArtifact.warnings.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Four-Eyes Governance Actions */}
              <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--text-secondary)]">
                  <span>{bn ? 'লেখক:' : 'Author:'} {selectedArtifact.authorUid}</span>
                  <span>
                    {bn ? 'রিভিউয়ার:' : 'Reviewer:'} {selectedArtifact.reviewerUid || (bn ? 'মুলতুবি' : 'Pending')}
                  </span>
                  <span>
                    {bn ? 'ডিপ্লয়ার:' : 'Deployer:'} {selectedArtifact.deployedByUid || (bn ? 'ডিপ্লয় হয়নি' : 'Not deployed')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(selectedArtifact.approvalStatus === 'DRAFT' ||
                    selectedArtifact.approvalStatus === 'REJECTED') && (
                    <button
                      type="button"
                      disabled={busy || Boolean(selectedArtifact.versionDriftDetected)}
                      onClick={() => void handleSubmit(selectedArtifact.id)}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {bn ? '৪-চোখের অনুমোদনের জন্য জমা দিন' : 'Submit for 4-Eyes Approval'}
                    </button>
                  )}

                  {selectedArtifact.approvalStatus === 'PENDING_APPROVAL' && (
                    <div className="w-full space-y-2">
                      {selectedArtifact.authorUid === actorUid && (
                        <div className="text-[11px] text-[var(--status-warning)]">
                          {bn
                            ? '৪-চোখের নীতি: আপনি এই আর্টিফ্যাক্ট তৈরি করেছেন; দ্বিতীয় ডিটেকশন ইঞ্জিনিয়ারের রিভিউ আবশ্যক।'
                            : 'Four-Eyes Policy: You authored this transpiled artifact; a second detection engineer must review it.'}
                        </div>
                      )}
                      <input
                        type="text"
                        aria-label={bn ? 'পিয়ার ভেরিফিকেশন রিভিউ নোট' : 'Peer verification review notes'}
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                        placeholder={
                          bn
                            ? 'পিয়ার ভেরিফিকেশন নোট লিখুন (যেমন: Splunk CIM ফিল্ড যাচাইকৃত)...'
                            : 'Peer verification notes (e.g., verified Splunk CIM dest mapping & false-positive filter)...'
                        }
                        className="w-full min-h-[44px] sm:min-h-[36px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-base sm:text-xs text-[var(--text-primary)]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy || selectedArtifact.authorUid === actorUid}
                          onClick={() => void handleReview(selectedArtifact.id, 'APPROVED')}
                          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded bg-[var(--status-success)] px-3.5 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {bn ? 'অনুমোদন (৪-চোখ)' : 'Approve (4-Eyes)'}
                        </button>
                        <button
                          type="button"
                          disabled={busy || selectedArtifact.authorUid === actorUid}
                          onClick={() => void handleReview(selectedArtifact.id, 'REJECTED')}
                          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded bg-[var(--status-danger)] px-3.5 py-2 text-xs font-semibold text-[var(--status-danger-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                        >
                          {bn ? 'প্রত্যাখ্যান' : 'Reject'}
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedArtifact.approvalStatus === 'APPROVED' &&
                    selectedArtifact.deploymentStatus !== 'DEPLOYED' && (
                      <button
                        type="button"
                        disabled={busy || Boolean(selectedArtifact.versionDriftDetected)}
                        onClick={() => setPendingDeployArtifact(selectedArtifact)}
                        className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded bg-[var(--status-success)] px-3.5 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        {bn ? 'MFA ডিপ্লয় অনুমোদন করুন' : 'Authorize MFA Deploy'}
                      </button>
                    )}
                </div>
              </div>
            </div>
          )}

          {/* Recent Audit Events */}
          {auditEvents.length > 0 && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {bn
                  ? `ট্রান্সপিলেশন WORM অডিট লগ (সর্বশেষ ${Math.min(5, auditEvents.length)})`
                  : `Transpilation WORM Audit Log (Latest ${Math.min(5, auditEvents.length)})`}
              </div>
              <div className="space-y-1 text-[11px] font-mono">
                {auditEvents.slice(0, 5).map((ev) => (
                  <div key={ev.id} className="flex flex-wrap justify-between gap-2 border-b border-[var(--border-subtle)] pb-1">
                    <span className="text-[var(--accent-primary)]">{ev.eventType}</span>
                    <span className="text-[var(--text-secondary)] truncate max-w-md">{ev.detail}</span>
                    <span className="text-[var(--text-muted)]">{ev.entryHash.slice(0, 12)}…</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Dialog Prior to Step-Up MFA Verification (UI-AUDIT-02) */}
      <ConfirmationDialog
        open={Boolean(pendingDeployArtifact)}
        destructive
        title={bn ? 'মাল্টি-SIEM ডিটেকশন ডিপ্লয় নিশ্চিত করুন' : 'Confirm Multi-SIEM Rule Deployment'}
        description={
          pendingDeployArtifact
            ? bn
              ? `${pendingDeployArtifact.parentRuleCode} v${pendingDeployArtifact.parentRuleVersion} (${pendingDeployArtifact.targetKey}) অনুমোদিত প্রোডাকশন SIEM টার্গেটে ডিপ্লয় করতে স্টেপ-আপ MFA যাচাইকরণ শুরু হবে। সিম্যান্টিক গ্যাপ: ${pendingDeployArtifact.semanticGaps.length}।`
              : `Authorizing deployment of ${pendingDeployArtifact.parentRuleCode} v${pendingDeployArtifact.parentRuleVersion} (${pendingDeployArtifact.targetKey}) initiates step-up MFA verification before releasing to target SIEM governance. Semantic gaps logged: ${pendingDeployArtifact.semanticGaps.length}.`
            : ''
        }
        confirmLabel={bn ? 'MFA যাচাইয়ে অগ্রসর হন' : 'Proceed to MFA Step-Up'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        onCancel={() => setPendingDeployArtifact(null)}
        onConfirm={() => {
          const target = pendingDeployArtifact;
          setPendingDeployArtifact(null);
          if (target) {
            setDeployReauthArtifact(target);
          }
        }}
      />

      {/* Step-Up MFA Re-Authentication Dialog minting X-GovShield-MFA-Assertion */}
      <ReauthenticationDialog
        open={Boolean(deployReauthArtifact)}
        actionLabel={
          deployReauthArtifact
            ? `Deploy ${deployReauthArtifact.parentRuleCode} (${deployReauthArtifact.targetKey})`
            : 'Deploy Transpiled SIEM Rule'
        }
        actionScope="TRANSPILER_DEPLOY"
        operatorEmail={operatorEmail || actorUid || 'operator@gov.bd'}
        bn={bn}
        onClose={() => setDeployReauthArtifact(null)}
        onVerified={(assertion) => {
          const target = deployReauthArtifact;
          setDeployReauthArtifact(null);
          if (target) {
            void handleDeploy(target.id, assertion);
          }
        }}
      />
    </div>
  );
};
