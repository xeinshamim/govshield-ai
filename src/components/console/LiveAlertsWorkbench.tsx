import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import {
  AiClassificationTier,
  parseApiError,
  recordAiInvocation,
  reviewAiInvocation,
} from '../../lib/foundationStore';
import {
  listSecurityAlerts,
  promoteAlertToIncident,
  SecurityAlertRecord,
  transitionSecurityAlert,
} from '../../lib/siemStore';
import { AlertStatus, ALLOWED_ALERT_TRANSITIONS } from '../../shared/siemSchema';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import { StatusBadge } from '../ui/PlatformPrimitives';
import { SocHybridSiemCoveragePanel } from './SocHybridSiemCoveragePanel';

interface LiveAiBrief {
  invocationId: string;
  actorUid: string;
  summary: string;
  keyFindings: string[];
  recommendedActions: string[];
  modelId: string;
  outputSha256: string;
  redactedCount: number;
  reviewStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string;
  reviewNotes?: string;
}

export const LiveAlertsWorkbench: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  verifiedSession,
  onNavigateTab,
}) => {
  const currentUid = verifiedSession?.identity.uid || '';
  const isPlatformAdmin = Boolean(verifiedSession?.identity.isPlatformAdmin);
  const [alerts, setAlerts] = useState<SecurityAlertRecord[]>([]);
  const [selectedAlertId, setSelectedAlertId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'alerts' | 'siem_coverage'>('alerts');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<AlertStatus>('TRIAGED');
  const [triageNotes, setTriageNotes] = useState<string>('');
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  const [isAnalyzingAi, setIsAnalyzingAi] = useState<boolean>(false);
  const [isReviewingAi, setIsReviewingAi] = useState<boolean>(false);
  const [aiReviewNotesByAlert, setAiReviewNotesByAlert] = useState<Record<string, string>>({});
  const [aiBriefsByAlert, setAiBriefsByAlert] = useState<Record<string, LiveAiBrief>>({});

  const refreshAlerts = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listSecurityAlerts(tid);
      setAlerts(list);
      if (list.length > 0 && !list.some((a) => a.id === selectedAlertId)) {
        setSelectedAlertId(list[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load alerts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshAlerts(tenantId);
  }, [tenantId]);

  const filteredAlerts = useMemo(() => {
    if (statusFilter === 'ALL') return alerts;
    return alerts.filter((a) => a.status === statusFilter);
  }, [alerts, statusFilter]);

  const selectedAlert = useMemo(
    () => alerts.find((a) => a.id === selectedAlertId) || filteredAlerts[0] || null,
    [alerts, selectedAlertId, filteredAlerts],
  );

  const allowedTransitions = useMemo(() => {
    if (!selectedAlert) return [] as readonly AlertStatus[];
    return ALLOWED_ALERT_TRANSITIONS[selectedAlert.status] || [];
  }, [selectedAlert]);

  useEffect(() => {
    if (allowedTransitions.length > 0 && !allowedTransitions.includes(nextStatus)) {
      setNextStatus(allowedTransitions[0]);
    }
  }, [allowedTransitions, nextStatus]);

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Bootstrap or Select a Tenant for Live Alerts Workbench"
        titleBn="লাইভ অ্যালার্ট ওয়ার্কবেঞ্চের জন্য একটি টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  const handleGenerateAiBrief = async (alert: SecurityAlertRecord) => {
    setIsAnalyzingAi(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const res = await authFetch('/api/v1/ai/analysis-requests', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'forensic_report',
          scenarioKey: alert.ruleId,
          declaredClassification: 'OFFICIAL',
          contextText: `Analyze SOC Alert: ${alert.titleEn} (MITRE ${alert.mitreTechnique}, Severity=${alert.severity}, Confidence=${alert.confidence}%). Target Asset: ${alert.targetAsset}. Linked Events: ${alert.eventIds.join(', ')}. Status: ${alert.status}. Existing triage notes: ${alert.triageNotes || 'None'}.`,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res));
      const payload = (await res.json()) as {
        result: {
          summaryEn?: string;
          summaryBn?: string;
          summary?: string;
          verifiedFacts?: string[];
          keyFindings?: string[];
          containmentStepsEn?: string[];
          containmentStepsBn?: string[];
          recommendedActions?: string[];
          modelId?: string;
          promptVersion?: string;
          outputSha256?: string;
          inputSha256?: string;
          redactedCount?: number;
          provenance?: {
            classificationTier?: AiClassificationTier;
            inputSha256?: string;
            outputSha256?: string;
            modelIdentifier?: string;
            promptVersion?: string;
            redactedEntitiesCount?: number;
          };
        };
      };

      const rawResult = payload.result || {};
      const prov = rawResult.provenance;
      const redactedCount = Math.max(
        0,
        Math.min(500, Math.trunc(Number(prov?.redactedEntitiesCount ?? rawResult.redactedCount ?? 0) || 0)),
      );
      const inputSha256 = String(prov?.inputSha256 ?? rawResult.inputSha256 ?? '');
      const outputSha256 = String(prov?.outputSha256 ?? rawResult.outputSha256 ?? '');
      const modelId = String(prov?.modelIdentifier ?? rawResult.modelId ?? 'gemini-2.5-flash');
      const promptVersion = String(prov?.promptVersion ?? rawResult.promptVersion ?? 'v1.1-sovereign-hardened');
      const classificationTier: AiClassificationTier = prov?.classificationTier ?? 'OFFICIAL';
      const summary = bn
        ? rawResult.summaryBn || rawResult.summaryEn || rawResult.summary || ''
        : rawResult.summaryEn || rawResult.summaryBn || rawResult.summary || '';
      const keyFindings = Array.isArray(rawResult.verifiedFacts)
        ? rawResult.verifiedFacts
        : Array.isArray(rawResult.keyFindings)
          ? rawResult.keyFindings
          : [];
      const recommendedActions = bn
        ? rawResult.containmentStepsBn || rawResult.containmentStepsEn || rawResult.recommendedActions || []
        : rawResult.containmentStepsEn || rawResult.containmentStepsBn || rawResult.recommendedActions || [];

      const invocationId = await recordAiInvocation({
        tenantId,
        mode: 'forensic_report',
        scenarioKey: alert.ruleId,
        classificationTier,
        redactedCount,
        inputSha256,
        outputSha256,
        modelId,
        promptVersion,
        actorRole,
      });

      setAiBriefsByAlert((prev) => ({
        ...prev,
        [alert.id]: {
          invocationId,
          actorUid: currentUid,
          summary,
          keyFindings,
          recommendedActions,
          modelId,
          outputSha256,
          redactedCount,
          reviewStatus: 'PENDING_REVIEW',
        },
      }));
      setActionMsg(
        bn
          ? 'AI-জেনারেটেড (অযাচাইকৃত) ফরেনসিক ব্রিফ তৈরি ও অডিট লেজারে সংরক্ষিত হয়েছে — মানব বিশ্লেষক রিভিউ আবশ্যক।'
          : 'AI-generated (unverified) forensic brief recorded in audit ledger — awaiting human analyst review.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sovereign AI request failed.');
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const handleReviewAiBrief = async (alertId: string, decision: 'APPROVED' | 'REJECTED') => {
    const brief = aiBriefsByAlert[alertId];
    if (!tenantId || !brief) return;

    if (brief.actorUid === currentUid && !isPlatformAdmin) {
      setErrorMsg(
        bn
          ? '৪-চোখের বিধি: AI ব্রিফ জেনারেটকারী বিশ্লেষক নিজেই অনুমোদন দিতে পারবেন না (প্ল্যাটফর্ম অ্যাডমিন বা দ্বিতীয় বিশ্লেষক আবশ্যক)।'
          : 'Four-Eyes Policy: The operator who generated this AI brief cannot self-review it (requires an independent analyst or Platform Admin).',
      );
      return;
    }

    const notes =
      (aiReviewNotesByAlert[alertId] || '').trim() ||
      (decision === 'APPROVED'
        ? 'Analyst verified AI findings against raw SIEM alert telemetry.'
        : 'Analyst rejected AI recommendations after manual verification.');

    setIsReviewingAi(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await reviewAiInvocation({
        tenantId,
        invocationId: brief.invocationId,
        decision,
        reviewNotes: notes,
        actorRole,
      });
      setAiBriefsByAlert((prev) => ({
        ...prev,
        [alertId]: {
          ...brief,
          reviewStatus: decision,
          reviewedBy: currentUid,
          reviewNotes: notes,
        },
      }));
      setActionMsg(
        bn
          ? `AI ফরেনসিক ব্রিফ ${decision} হিসেবে মানব-পর্যালোচনা লগে সংরক্ষিত হয়েছে।`
          : `Logged human analyst review (${decision}) for AI brief ${brief.invocationId} in WORM audit ledger.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to log AI human review.');
    } finally {
      setIsReviewingAi(false);
    }
  };

  const handleCommitTriage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlert || allowedTransitions.length === 0) return;
    setIsUpdating(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await transitionSecurityAlert({
        tenantId,
        alert: selectedAlert,
        nextStatus,
        triageNotes: triageNotes.trim() || `Transitioned to ${nextStatus}`,
        assignToSelf: true,
        actorRole,
      });
      setTriageNotes('');
      await refreshAlerts(tenantId);
      setActionMsg(
        bn
          ? `অ্যালার্ট ${selectedAlert.ruleId} -> ${nextStatus} WORM অডিট লগে সংরক্ষিত হয়েছে।`
          : `Alert ${selectedAlert.ruleId} transitioned to ${nextStatus} with WORM audit entry.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to transition alert.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEscalateIncident = async () => {
    if (!selectedAlert || selectedAlert.incidentId) return;
    setIsUpdating(true);
    setErrorMsg(null);
    try {
      const incId = await promoteAlertToIncident({
        tenantId,
        alert: selectedAlert,
        priority: selectedAlert.severity === 'CRITICAL' ? 'P1' : 'P2',
        analystNotes: triageNotes.trim() || `Escalated from Live Alerts Workbench (${selectedAlert.ruleId})`,
        actorRole,
      });
      await refreshAlerts(tenantId);
      setActionMsg(`Alert promoted to live incident ${incId}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to escalate alert.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {bn ? 'অ্যালার্ট ট্রায়াজ ওয়ার্কবেঞ্চ (লাইভ)' : 'Security Alerts Workbench (Live)'}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {bn
              ? 'ফায়ারস্টোর securityAlerts থেকে লাইভ অ্যালার্ট, Gemini AI বিশ্লেষণ ও WORM অডিট ট্রায়াজ।'
              : 'Live Firestore securityAlerts queue, Sovereign Gemini AI advisory, and WORM-chained triage.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('alerts')}
              className={`rounded px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                viewMode === 'alerts'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bn ? 'অ্যালার্ট ট্রায়াজ' : 'Alerts Triage'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('siem_coverage')}
              className={`rounded px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                viewMode === 'siem_coverage'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bn ? 'হাইব্রিড SIEM কভারেজ' : 'Hybrid SIEM Coverage'}
            </button>
          </div>
          {viewMode === 'alerts' && (
            <>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label={bn ? 'অ্যালার্ট স্ট্যাটাস ফিল্টার' : 'Filter alert status'}
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              >
                <option value="ALL">{bn ? 'সকল অবস্থা' : 'All Statuses'}</option>
                <option value="OPEN">OPEN</option>
                <option value="TRIAGED">TRIAGED</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="ESCALATED">ESCALATED</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="FALSE_POSITIVE">FALSE_POSITIVE</option>
              </select>
              <button
                type="button"
                onClick={() => void refreshAlerts(tenantId)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {viewMode === 'siem_coverage' ? (
        <SocHybridSiemCoveragePanel tenantId={tenantId} bn={bn} />
      ) : (
        <>

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
          {errorMsg}
        </div>
      )}
      {actionMsg && (
        <div role="status" className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
          {actionMsg}
        </div>
      )}

      {alerts.length === 0 && !loading ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-8 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-[var(--accent-primary)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? 'এই টেন্যান্টে কোনো সিকিউরিটি অ্যালার্ট নেই' : 'No securityAlerts persisted for this tenant yet'}
          </p>
          <p className="text-xs text-[var(--text-secondary)] max-w-lg mx-auto">
            {bn
              ? 'SOC ও SIEM পাইপলাইন (Phase 3) থেকে একটি লাইভ OCSF-1.1 ইভেন্ট ব্যাচ ইনজেস্ট করলে এখানে রিয়েল অ্যালার্ট তৈরি হবে।'
              : 'Ingest real telemetry events in SOC Core SIEM (Phase 3) or Threat Radar to correlate live alerts here.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('soc_siem')}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-semibold cursor-pointer"
          >
            <span>{bn ? 'SIEM ইনজেশন খুলুন' : 'Open SOC Core SIEM'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
            {filteredAlerts.map((alert) => {
              const isSelected = selectedAlert?.id === alert.id;
              return (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => setSelectedAlertId(alert.id)}
                  className={`w-full text-left p-3.5 rounded-lg border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-subtle)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        alert.severity === 'CRITICAL'
                          ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                          : alert.severity === 'HIGH'
                            ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]'
                            : 'bg-[var(--accent-primary-subtle)] text-[var(--accent-primary)] border-[var(--accent-primary)]/35'
                      }`}
                    >
                      {alert.severity}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">{alert.status}</span>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-[var(--text-primary)] line-clamp-1">
                    {bn && alert.titleBn ? alert.titleBn : alert.titleEn}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span className="font-mono text-[var(--accent-primary)]">{alert.mitreTechnique}</span>
                    <span className="font-mono truncate max-w-[140px]">{alert.targetAsset}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {selectedAlert ? (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-5">
                <div className="border-b border-[var(--border-subtle)] pb-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono text-[var(--accent-primary)]">
                      Rule: {selectedAlert.ruleId} v{selectedAlert.ruleVersion} · Confidence {selectedAlert.confidence}%
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-[var(--text-primary)]">
                      {bn && selectedAlert.titleBn ? selectedAlert.titleBn : selectedAlert.titleEn}
                    </h2>
                  </div>
                  {!selectedAlert.incidentId && selectedAlert.status !== 'RESOLVED' && selectedAlert.status !== 'FALSE_POSITIVE' && (
                    <button
                      type="button"
                      onClick={() => void handleEscalateIncident()}
                      disabled={isUpdating}
                      className="min-h-[34px] px-2.5 py-1.5 rounded bg-[var(--status-danger)] hover:opacity-90 text-[var(--status-danger-fg)] text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {bn ? 'ইনসিডেন্টে উন্নীত করুন' : 'Escalate Incident'}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-[var(--surface-secondary)] p-3 rounded border border-[var(--border-subtle)]">
                  <div>
                    <span className="text-[var(--text-muted)] block">{bn ? 'লক্ষ্য অ্যাসেট:' : 'Target Asset:'}</span>
                    <span className="font-mono text-[var(--text-primary)]">{selectedAlert.targetAsset}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block">MITRE ATT&CK:</span>
                    <span className="font-mono text-[var(--accent-primary)] font-semibold">{selectedAlert.mitreTechnique}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block">{bn ? 'সংযুক্ত ইভেন্ট:' : 'Linked Events:'}</span>
                    <span className="font-mono text-[var(--text-secondary)]">{selectedAlert.eventIds.length} event(s)</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block">{bn ? 'হালনাগাদ সময়:' : 'Updated At:'}</span>
                    <span className="font-mono text-[var(--text-secondary)]">
                      {new Date(selectedAlert.updatedAtMs).toISOString().replace('T', ' ').slice(0, 19)}
                    </span>
                  </div>
                </div>

                {/* Live Sovereign AI Gateway */}
                <div className="rounded-lg border border-[var(--accent-primary)]/35 bg-[var(--accent-primary-subtle)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
                      <span className="text-xs font-semibold text-[var(--accent-primary)]">
                        {bn ? 'Sovereign AI ফরেনসিক বিশ্লেষণ (লাইভ)' : 'Sovereign AI Forensic Brief (Live)'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleGenerateAiBrief(selectedAlert)}
                      disabled={isAnalyzingAi}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
                    >
                      {isAnalyzingAi ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      <span>{bn ? 'Gemini বিশ্লেষণ চালান' : 'Run Live AI Brief'}</span>
                    </button>
                  </div>

                  {aiBriefsByAlert[selectedAlert.id] ? (
                    (() => {
                      const brief = aiBriefsByAlert[selectedAlert.id];
                      const selfReviewBlocked = brief.actorUid === currentUid && !isPlatformAdmin;
                      return (
                        <div className="space-y-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              {brief.reviewStatus === 'PENDING_REVIEW' && (
                                <StatusBadge label="AI GENERATED — UNVERIFIED" tone="warning" />
                              )}
                              {brief.reviewStatus === 'APPROVED' && (
                                <StatusBadge label="ANALYST REVIEWED — APPROVED" tone="nominal" />
                              )}
                              {brief.reviewStatus === 'REJECTED' && (
                                <StatusBadge label="ANALYST REVIEWED — REJECTED" tone="critical" />
                              )}
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                ID: {brief.invocationId}
                              </span>
                            </div>
                          </div>

                          <div className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1.5 text-[11px] text-[var(--status-warning)]">
                            {bn
                              ? 'প্রভেন্যান্স সতর্কতা: এটি মডেল-জেনারেটেড বিশ্লেষণ। এটি সরাসরি কোনো কন্টেইনমেন্ট বা সিস্টেম পরিবর্তনের অনুমোদন দেয় না।'
                              : 'Provenance Notice: Model-generated hypothesis. AI output is non-authoritative and cannot execute or authorize privileged security actions.'}
                          </div>

                          <p className="text-[var(--text-primary)] leading-relaxed">{brief.summary}</p>
                          <div className="text-[10px] font-mono text-[var(--status-success)]">
                            Model: {brief.modelId} · Redacted PII: {brief.redactedCount} · SHA256: {brief.outputSha256.slice(0, 14)}
                          </div>

                          {brief.keyFindings.length > 0 && (
                            <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)]">
                              <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                                {bn ? 'উল্লিখিত তথ্যসূত্র:' : 'Referenced Telemetry Facts:'}
                              </div>
                              <ul className="list-disc list-inside space-y-0.5 text-[var(--text-secondary)] text-[11px]">
                                {brief.keyFindings.map((fact, i) => (
                                  <li key={i}>{fact}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)]">
                            <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                              {bn ? 'AI পরামর্শকৃত পদক্ষেপ (অননুমোদিত):' : 'AI Recommended Actions (Advisory Only):'}
                            </div>
                            <ul className="list-disc list-inside space-y-1 text-[var(--text-secondary)] text-[11px]">
                              {brief.recommendedActions.map((rec, i) => (
                                <li key={i}>{rec}</li>
                              ))}
                            </ul>
                          </div>

                          {/* Human Analyst Review & Sign-Off Controls (UI-SEC-03) */}
                          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                            <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                              {bn ? 'মানব বিশ্লেষক পর্যালোচনা ও সাইন-অফ (Gate G6)' : 'Human Analyst Review & Sign-Off (Gate G6)'}
                            </div>
                            {brief.reviewStatus === 'PENDING_REVIEW' ? (
                              selfReviewBlocked ? (
                                <div className="text-[11px] text-[var(--status-warning)]">
                                  {bn
                                    ? '৪-চোখের বিধি: আপনি এই ব্রিফ তৈরি করেছেন। দ্বিতীয় একজন বিশ্লেষক বা প্ল্যাটফর্ম অ্যাডমিনকে এটি পর্যালোচনা করতে হবে।'
                                    : 'Four-Eyes Policy: You generated this AI brief. An independent SOC analyst or Platform Admin must log the review sign-off.'}
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  <input
                                    type="text"
                                    aria-label={bn ? 'বিশ্লেষকের পর্যালোচনা নোট' : 'Analyst review notes'}
                                    value={aiReviewNotesByAlert[selectedAlert.id] || ''}
                                    onChange={(e) =>
                                      setAiReviewNotesByAlert((prev) => ({
                                        ...prev,
                                        [selectedAlert.id]: e.target.value,
                                      }))
                                    }
                                    placeholder={
                                      bn
                                        ? 'যাচাইকরণ নোট লিখুন (যেমন: মূল লগের সাথে মিলিয়ে যাচাই করা হয়েছে)...'
                                        : 'Enter analyst verification notes (e.g., cross-checked against raw OCSF logs)...'
                                    }
                                    className="w-full min-h-[34px] rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                                  />
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isReviewingAi}
                                      onClick={() => void handleReviewAiBrief(selectedAlert.id, 'APPROVED')}
                                      className="min-h-[34px] rounded bg-[var(--status-success)] hover:opacity-90 px-3 py-1 text-[11px] font-semibold text-[var(--status-success-fg)] cursor-pointer disabled:opacity-50"
                                    >
                                      {bn ? 'বিশ্লেষক অনুমোদন (APPROVE)' : 'Log Analyst Approval'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isReviewingAi}
                                      onClick={() => void handleReviewAiBrief(selectedAlert.id, 'REJECTED')}
                                      className="min-h-[32px] rounded bg-red-600 hover:bg-red-500 px-3 py-1 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                                    >
                                      {bn ? 'প্রত্যাখ্যান (REJECT)' : 'Reject AI Brief'}
                                    </button>
                                  </div>
                                </div>
                              )
                            ) : (
                              <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                                Review logged: {brief.reviewStatus} · Notes: {brief.reviewNotes}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {bn
                        ? 'সার্ভার-সাইড Sovereign AI Gateway (Gemini) কল করে রিয়েল ফরেনসিক ব্রিফ পেতে উপরে ক্লিক করুন।'
                        : 'Invoke the server-side Sovereign AI Gateway (Gemini) to generate a PII-redacted forensic brief logged to Firestore.'}
                    </p>
                  )}
                </div>

                <form onSubmit={(e) => void handleCommitTriage(e)} className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {bn ? 'অ্যালার্ট ট্রায়াজ ও WORM অডিট' : 'Live Alert State Transition & WORM Audit'}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      Current: {selectedAlert.status}
                    </span>
                  </div>

                  {allowedTransitions.length === 0 ? (
                    <div className="text-xs text-[var(--text-secondary)] bg-[var(--surface-secondary)] p-3 rounded border border-[var(--border-subtle)]">
                      {bn
                        ? `এই অ্যালার্টটি চূড়ান্ত অবস্থায় (${selectedAlert.status}) রয়েছে।`
                        : `Alert is in terminal status (${selectedAlert.status}).`}
                      {selectedAlert.triageNotes && ` Notes: ${selectedAlert.triageNotes}`}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value as AlertStatus)}
                          className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                        >
                          {allowedTransitions.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          disabled={isUpdating}
                          className="min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded bg-[var(--status-success)] hover:opacity-90 text-[var(--status-success-fg)] text-xs font-semibold px-4 py-1.5 transition-opacity cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{bn ? 'WORM লেজারে সেভ করুন' : 'Commit Triage to WORM'}</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={triageNotes}
                        onChange={(e) => setTriageNotes(e.target.value)}
                        placeholder={bn ? 'ট্রায়াজ নোট লিখুন...' : 'Enter analyst triage justification...'}
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
                      />
                    </>
                  )}
                </form>
              </div>
            ) : null}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
