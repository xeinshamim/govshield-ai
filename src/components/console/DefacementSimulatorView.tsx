import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { appendAuditEvent } from '../../lib/foundationStore';
import { DigitalAssetRecord, listDigitalAssets } from '../../lib/registryStore';
import {
  ingestTelemetryBatch,
  listTelemetryConnectors,
  registerTelemetryConnector,
} from '../../lib/siemStore';
import {
  inspectTargetSurfaceLive,
  LiveConsoleModuleProps,
  SurfaceInspectionResult,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

interface PinnedBaseline {
  hostname: string;
  sha256: string;
  pinnedAt: string;
  statusCode: number | null;
}

export const DefacementSimulatorView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [targetUrl, setTargetUrl] = useState('https://www.google.com');
  const [baselines, setBaselines] = useState<Record<string, PinnedBaseline>>({});
  const [latestCheck, setLatestCheck] = useState<SurfaceInspectionResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!tenantId) return;
    void listDigitalAssets(tenantId)
      .then((list) => {
        setAssets(list);
        const web = list.find((a) => a.canonicalIdentifier.includes('.'));
        if (web) setTargetUrl(`https://${web.canonicalIdentifier.replace(/^https?:\/\//, '')}`);
      })
      .catch(() => {});
  }, [tenantId]);

  const handleRunIntegrityProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const cleanHost = targetUrl.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
      const existingBaseline = baselines[cleanHost];
      const result = await inspectTargetSurfaceLive({
        target: targetUrl,
        checkType: 'WEB_INTEGRITY',
        expectedSha256: existingBaseline?.sha256,
      });
      setLatestCheck(result);

      if (tenantId && result.http?.bodySha256) {
        const drifted = existingBaseline && existingBaseline.sha256 !== result.http.bodySha256;
        await appendAuditEvent({
          tenantId,
          actorRole,
          action: drifted ? 'fim.web_defacement_drift_detected' : 'fim.web_integrity_verified',
          targetType: 'web_portal',
          targetId: result.hostname,
          decision: drifted ? 'DENY' : 'ALLOW',
          summary: `HTTP SHA-256 integrity probe on ${result.hostname}: status=${result.http.statusCode}, digest=${result.http.bodySha256.slice(0, 16)}, drift=${Boolean(drifted)}`,
          correlationId: result.correlationId,
        });

        if (drifted) {
          const conns = await listTelemetryConnectors(tenantId);
          let activeConn = conns.find((c) => c.status === 'ACTIVE');
          if (!activeConn) {
            const newId = await registerTelemetryConnector({
              tenantId,
              name: 'FIM Web Integrity Watcher',
              connectorType: 'web_application',
              authMode: 'SIGNED_BEARER',
              retryPolicy: 'EXPONENTIAL_BACKOFF',
              rateLimitPerMin: 60,
              otPassiveEnforced: false,
              provenance: 'REAL',
              actorRole,
            });
            const refreshed = await listTelemetryConnectors(tenantId);
            activeConn = refreshed.find((c) => c.id === newId);
          }
          if (activeConn) {
            await ingestTelemetryBatch({
              tenantId,
              connector: activeConn,
              provenance: 'REAL',
              actorRole,
              rawEvents: [
                {
                  sourceHost: result.hostname,
                  sourceIp: result.dns.ipv4[0] || '0.0.0.0',
                  targetAsset: result.hostname,
                  actorLabel: 'fim-web-monitor',
                  action: 'webroot_index_hash_mismatch',
                  outcome: 'FAILURE',
                  category: 'FILE_INTEGRITY',
                  severity: 'CRITICAL',
                  summary: `Web integrity SHA-256 drift detected on ${result.hostname} (expected ${existingBaseline.sha256.slice(0, 12)}, got ${result.http.bodySha256.slice(0, 12)})`,
                  mitreTechniques: ['T1491.002'],
                  occurredAtMs: Date.now(),
                },
              ],
            });
          }
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Web integrity check failed.');
    } finally {
      setChecking(false);
    }
  };

  const handlePinBaseline = () => {
    if (!latestCheck?.http?.bodySha256) return;
    setBaselines((prev) => ({
      ...prev,
      [latestCheck.hostname]: {
        hostname: latestCheck.hostname,
        sha256: latestCheck.http!.bodySha256!,
        pinnedAt: latestCheck.checkedAt,
        statusCode: latestCheck.http!.statusCode,
      },
    }));
    setActionMsg(
      `Pinned SHA-256 baseline (${latestCheck.http.bodySha256.slice(0, 16)}...) for ${latestCheck.hostname}. Future probes will verify exact hash match.`,
    );
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Live Web Integrity & Defacement Monitor"
        titleBn="লাইভ ওয়েব ইন্টিগ্রিটি মনিটরের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'লাইভ ওয়েব পোর্টাল ইন্টিগ্রিটি ও SHA-256 ডিফেসমেন্ট মনিটর' : 'Live Web Integrity & SHA-256 Defacement Monitor'}
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'সরকারি ও প্রাতিষ্ঠানিক ওয়েব পোর্টালের লাইভ HTTPS বডি SHA-256 হ্যাশ যাচাই, বেজলাইন পিন এবং WORM + OCSF-1.1 এলার্ট লগিং।'
              : 'Real SSRF-guarded HTTPS body SHA-256 hashing, cryptographic baseline pinning, and automatic OCSF-1.1 alert emission on hash drift.'}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">{actionMsg}</div>
      )}

      <form onSubmit={(e) => void handleRunIntegrityProbe(e)} className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://portal.gov.bd"
            className="flex-1 rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-xs font-mono text-slate-100"
          />
          {assets.length > 0 && (
            <select
              onChange={(e) => e.target.value && setTargetUrl(`https://${e.target.value.replace(/^https?:\/\//, '')}`)}
              defaultValue=""
              className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-xs text-slate-200"
            >
              <option value="">Select Registered Portal...</option>
              {assets.map((a) => (
                <option key={a.id} value={a.canonicalIdentifier}>
                  {a.canonicalIdentifier}
                </option>
              ))}
            </select>
          )}
          <button
            type="submit"
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded bg-cyan-500 hover:bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking HTTPS SHA-256...' : bn ? 'লাইভ ইন্টিগ্রিটি যাচাই' : 'Verify Live Integrity'}</span>
          </button>
        </div>

        {latestCheck && latestCheck.http && (
          <div className="rounded border border-slate-800 bg-[#0A0F1E] p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="font-mono font-bold text-cyan-300">
                {latestCheck.httpsUrl} · HTTP {latestCheck.http.statusCode ?? 'ERR'} ({latestCheck.http.latencyMs}ms)
              </div>
              {latestCheck.http.baselineMatched === true && (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> SHA-256 BASELINE MATCHED
                </span>
              )}
              {latestCheck.http.baselineMatched === false && (
                <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                  <AlertTriangle className="w-4 h-4" /> HASH DRIFT DETECTED (TAMPER ALERT LOGGED)
                </span>
              )}
              {latestCheck.http.baselineMatched === null && latestCheck.http.bodySha256 && (
                <button
                  type="button"
                  onClick={handlePinBaseline}
                  className="inline-flex items-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  <span>Pin Current SHA-256 Baseline</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[11px]">
              <div>
                <span className="text-slate-500 block">Computed Body SHA-256:</span>
                <span className="text-emerald-300 break-all">{latestCheck.http.bodySha256 || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">TLS Cert Fingerprint SHA-256:</span>
                <span className="text-cyan-300 break-all">{latestCheck.tls.fingerprint256 || 'N/A'}</span>
              </div>
            </div>
            {latestCheck.http.titleSnippet && (
              <div className="text-slate-300">
                Observed HTML Title: <span className="italic">{latestCheck.http.titleSnippet}</span> ({latestCheck.http.bodyBytes.toLocaleString()} bytes inspected)
              </div>
            )}
          </div>
        )}
      </form>

      {/* Pinned Baselines */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>{bn ? 'পিনকৃত SHA-256 বেজলাইন তালিকা' : 'Active Pinned Web Integrity Baselines'}</span>
        </div>
        {Object.keys(baselines).length === 0 ? (
          <div className="text-xs text-slate-400">Run a live integrity verification above and click "Pin Current SHA-256 Baseline".</div>
        ) : (
          <div className="space-y-2">
            {Object.values(baselines).map((b) => (
              <div key={b.hostname} className="p-3 rounded bg-[#0A0F1E] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-cyan-300 font-bold">{b.hostname}</span>
                <span className="text-emerald-300">{b.sha256.slice(0, 32)}...</span>
                <span className="text-slate-400">HTTP {b.statusCode} · {b.pinnedAt}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
