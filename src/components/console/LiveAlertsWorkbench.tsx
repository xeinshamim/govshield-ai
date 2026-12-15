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
  parseApiError,
  recordAiInvocation,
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

interface LiveAiBrief {
  summary: string;
  keyFindings: string[];
  recommendedActions: string[];
  modelId: string;
  outputSha256: string;
  redactedCount: number;
}

export const LiveAlertsWorkbench: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [alerts, setAlerts] = useState<SecurityAlertRecord[]>([]);
  const [selectedAlertId, setSelectedAlertId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<AlertStatus>('TRIAGED');
  const [triageNotes, setTriageNotes] = useState<string>('');
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  const [isAnalyzingAi, setIsAnalyzingAi] = useState<boolean>(false);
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
          summary: string;
          keyFindings: string[];
          recommendedActions: string[];
          modelId: string;
          promptVersion: string;
          outputSha256: string;
          inputSha256: string;
          redactedCount: number;
        };
      };

      await recordAiInvocation({
        tenantId,
        mode: 'forensic_report',
        scenarioKey: alert.ruleId,
        classificationTier: 'OFFICIAL',
        redactedCount: payload.result.redactedCount,
        inputSha256: payload.result.inputSha256,
        outputSha256: payload.result.outputSha256,
        modelId: payload.result.modelId,
        promptVersion: payload.result.promptVersion,
        actorRole,
      });

      setAiBriefsByAlert((prev) => ({
        ...prev,
        [alert.id]: {
          summary: payload.result.summary,
          keyFindings: payload.result.keyFindings,
          recommendedActions: payload.result.recommendedActions,
          modelId: payload.result.modelId,
          outputSha256: payload.result.outputSha256,
          redactedCount: payload.result.redactedCount,
        },
      }));
      setActionMsg(
        bn
          ? 'লাইভ Sovereign AI ব্রিফ তৈরি এবং অডিট লেজারে সংরক্ষিত হয়েছে।'
          : 'Live Sovereign AI forensic brief generated and recorded in audit ledger.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sovereign AI request failed.');
    } finally {
      setIsAnalyzingAi(false);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            {bn ? 'অ্যালার্ট ট্রায়াজ ওয়ার্কবেঞ্চ (লাইভ)' : 'Security Alerts Workbench (Live)'}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {bn
              ? 'ফায়ারস্টোর securityAlerts থেকে লাইভ অ্যালার্ট, Gemini AI বিশ্লেষণ ও WORM অডিট ট্রায়াজ।'
              : 'Live Firestore securityAlerts queue, Sovereign Gemini AI advisory, and WORM-chained triage.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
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
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
          {actionMsg}
        </div>
      )}

      {alerts.length === 0 && !loading ? (
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-8 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-cyan-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">
            {bn ? 'এই টেন্যান্টে কোনো সিকিউরিটি অ্যালার্ট নেই' : 'No securityAlerts persisted for this tenant yet'}
          </p>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            {bn
              ? 'SOC ও SIEM পাইপলাইন (Phase 3) থেকে একটি লাইভ OCSF-1.1 ইভেন্ট ব্যাচ ইনজেস্ট করলে এখানে রিয়েল অ্যালার্ট তৈরি হবে।'
              : 'Ingest real telemetry events in SOC Core SIEM (Phase 3) or Threat Radar to correlate live alerts here.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('soc_siem')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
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
                <div
                  key={alert.id}
                  onClick={() => setSelectedAlertId(alert.id)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-cyan-500/70 bg-cyan-950/20'
                      : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                        alert.severity === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          : alert.severity === 'HIGH'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      }`}
                    >
                      {alert.severity}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{alert.status}</span>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-slate-100 line-clamp-1">
                    {bn && alert.titleBn ? alert.titleBn : alert.titleEn}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-mono text-cyan-400">{alert.mitreTechnique}</span>
                    <span className="font-mono truncate max-w-[140px]">{alert.targetAsset}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {selectedAlert ? (
              <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-5">
                <div className="border-b border-slate-800 pb-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono text-cyan-400">
                      Rule: {selectedAlert.ruleId} v{selectedAlert.ruleVersion} · Confidence {selectedAlert.confidence}%
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-slate-100">
                      {bn && selectedAlert.titleBn ? selectedAlert.titleBn : selectedAlert.titleEn}
                    </h2>
                  </div>
                  {!selectedAlert.incidentId && selectedAlert.status !== 'RESOLVED' && selectedAlert.status !== 'FALSE_POSITIVE' && (
                    <button
                      type="button"
                      onClick={() => void handleEscalateIncident()}
                      disabled={isUpdating}
                      className="px-2.5 py-1.5 rounded bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      {bn ? 'ইনসিডেন্টে উন্নীত করুন' : 'Escalate Incident'}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-[#0A0F1E] p-3 rounded border border-slate-800/80">
                  <div>
                    <span className="text-slate-500 block">Target Asset:</span>
                    <span className="font-mono text-slate-200">{selectedAlert.targetAsset}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">MITRE ATT&CK:</span>
                    <span className="font-mono text-cyan-400 font-semibold">{selectedAlert.mitreTechnique}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Linked Events:</span>
                    <span className="font-mono text-slate-300">{selectedAlert.eventIds.length} event(s)</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Updated At:</span>
                    <span className="font-mono text-slate-300">
                      {new Date(selectedAlert.updatedAtMs).toISOString().replace('T', ' ').slice(0, 19)}
                    </span>
                  </div>
                </div>

                {/* Live Sovereign AI Gateway */}
                <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/20 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-cyan-400" />
                      <span className="text-xs font-semibold text-cyan-300">
                        {bn ? 'Sovereign AI ফরেনসিক বিশ্লেষণ (লাইভ)' : 'Sovereign AI Forensic Brief (Live)'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleGenerateAiBrief(selectedAlert)}
                      disabled={isAnalyzingAi}
                      className="inline-flex items-center gap-1 rounded bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer disabled:opacity-50"
                    >
                      {isAnalyzingAi ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      <span>{bn ? 'Gemini বিশ্লেষণ চালান' : 'Run Live AI Brief'}</span>
                    </button>
                  </div>

                  {aiBriefsByAlert[selectedAlert.id] ? (
                    <div className="space-y-2 text-xs">
                      <p className="text-slate-200 leading-relaxed">{aiBriefsByAlert[selectedAlert.id].summary}</p>
                      <div className="text-[10px] font-mono text-emerald-300">
                        Model: {aiBriefsByAlert[selectedAlert.id].modelId} · Redacted PII: {aiBriefsByAlert[selectedAlert.id].redactedCount} · SHA256: {aiBriefsByAlert[selectedAlert.id].outputSha256.slice(0, 14)}
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px] pt-1 border-t border-cyan-500/20">
                        {aiBriefsByAlert[selectedAlert.id].recommendedActions.map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      {bn
                        ? 'সার্ভার-সাইড Sovereign AI Gateway (Gemini) কল করে রিয়েল ফরেনসিক ব্রিফ পেতে উপরে ক্লিক করুন।'
                        : 'Invoke the server-side Sovereign AI Gateway (Gemini) to generate a PII-redacted forensic brief logged to Firestore.'}
                    </p>
                  )}
                </div>

                <form onSubmit={(e) => void handleCommitTriage(e)} className="space-y-3 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">
                      {bn ? 'অ্যালার্ট ট্রায়াজ ও WORM অডিট' : 'Live Alert State Transition & WORM Audit'}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      Current: {selectedAlert.status}
                    </span>
                  </div>

                  {allowedTransitions.length === 0 ? (
                    <div className="text-xs text-slate-400 bg-[#0A0F1E] p-3 rounded border border-slate-800">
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
                          className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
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
                          className="inline-flex items-center justify-center gap-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-1.5 transition-colors cursor-pointer disabled:opacity-50"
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
                        className="w-full rounded border border-slate-700 bg-[#0A0F1E] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                      />
                    </>
                  )}
                </form>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
