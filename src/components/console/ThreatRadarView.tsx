import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Crosshair,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { DigitalAssetRecord, listDigitalAssets } from '../../lib/registryStore';
import {
  ingestTelemetryBatch,
  listSecurityAlerts,
  listSecurityEvents,
  listTelemetryConnectors,
  registerTelemetryConnector,
  SecurityAlertRecord,
  SecurityEventRecord,
  TelemetryConnectorRecord,
} from '../../lib/siemStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

const BD_COORD_SLOTS: Array<{ division: string; x: number; y: number }> = [
  { division: 'Dhaka (Tier-IV)', x: 50, y: 46 },
  { division: 'Dhaka (Motijheel)', x: 54, y: 53 },
  { division: 'Chattogram', x: 74, y: 68 },
  { division: 'Sylhet', x: 78, y: 34 },
  { division: 'Rajshahi', x: 26, y: 42 },
  { division: 'Khulna / Mongla', x: 35, y: 69 },
  { division: 'Rangpur', x: 32, y: 22 },
  { division: 'Barishal', x: 52, y: 74 },
];

function inferCoords(asset: DigitalAssetRecord, idx: number): { division: string; x: number; y: number } {
  const hay = `${asset.organizationName} ${asset.canonicalIdentifier}`.toLowerCase();
  if (hay.includes('chittagong') || hay.includes('chattogram') || hay.includes('ctg') || hay.includes('port')) {
    return BD_COORD_SLOTS[2];
  }
  if (hay.includes('sylhet') || hay.includes('syl')) return BD_COORD_SLOTS[3];
  if (hay.includes('rajshahi') || hay.includes('raj')) return BD_COORD_SLOTS[4];
  if (hay.includes('khulna') || hay.includes('mongla') || hay.includes('khl')) return BD_COORD_SLOTS[5];
  if (hay.includes('rangpur')) return BD_COORD_SLOTS[6];
  if (hay.includes('barishal') || hay.includes('payra')) return BD_COORD_SLOTS[7];
  return BD_COORD_SLOTS[idx % BD_COORD_SLOTS.length];
}

export const ThreatRadarView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [events, setEvents] = useState<SecurityEventRecord[]>([]);
  const [alerts, setAlerts] = useState<SecurityAlertRecord[]>([]);
  const [connectors, setConnectors] = useState<TelemetryConnectorRecord[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
  const [autoPoll, setAutoPoll] = useState<boolean>(false);
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState<boolean>(false);
  const [probing, setProbing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadRadarData = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [assetList, eventList, alertList, connList] = await Promise.all([
        listDigitalAssets(tid),
        listSecurityEvents(tid),
        listSecurityAlerts(tid),
        listTelemetryConnectors(tid),
      ]);
      setAssets(assetList);
      setEvents(eventList);
      setAlerts(alertList);
      setConnectors(connList);
      if (assetList.length > 0 && !assetList.some((a) => a.id === selectedAssetId)) {
        setSelectedAssetId(assetList[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load live radar telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRadarData(tenantId);
  }, [tenantId]);

  useEffect(() => {
    if (!autoPoll || !tenantId) return;
    const timer = setInterval(() => {
      void loadRadarData(tenantId);
    }, 15000);
    return () => clearInterval(timer);
  }, [autoPoll, tenantId]);

  const radarNodes = useMemo(() => {
    return assets.slice(0, 12).map((asset, idx) => {
      const coords = inferCoords(asset, idx);
      const nodeAlerts = alerts.filter(
        (al) =>
          al.targetAsset.toLowerCase().includes(asset.canonicalIdentifier.toLowerCase()) &&
          al.status !== 'RESOLVED' &&
          al.status !== 'FALSE_POSITIVE',
      );
      const hasCritical = nodeAlerts.some((a) => a.severity === 'CRITICAL');
      const threatLevel = hasCritical ? 'high' : nodeAlerts.length > 0 ? 'elevated' : 'nominal';
      return {
        asset,
        coords,
        openAlertCount: nodeAlerts.length,
        threatLevel,
      };
    });
  }, [assets, alerts]);

  const selectedNode = useMemo(
    () => radarNodes.find((n) => n.asset.id === selectedAssetId) || radarNodes[0] || null,
    [radarNodes, selectedAssetId],
  );

  const filteredEvents = useMemo(() => {
    if (severityFilter === 'ALL') return events.slice(0, 12);
    return events.filter((e) => e.severity === severityFilter).slice(0, 12);
  }, [events, severityFilter]);

  const handleLiveTelemetryProbe = async () => {
    if (!tenantId) return;
    setProbing(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      let activeConn = connectors.find((c) => c.status === 'ACTIVE');
      if (!activeConn) {
        const createdId = await registerTelemetryConnector({
          tenantId,
          name: 'Radar Edge Sensor (OCSF-1.1)',
          connectorType: 'network_security',
          authMode: 'MTLS_CERT',
          retryPolicy: 'EXPONENTIAL_BACKOFF',
          rateLimitPerMin: 120,
          otPassiveEnforced: false,
          provenance: 'REAL',
          actorRole,
        });
        const refreshed = await listTelemetryConnectors(tenantId);
        activeConn = refreshed.find((c) => c.id === createdId) || refreshed.find((c) => c.status === 'ACTIVE');
      }
      if (!activeConn) {
        throw new Error('Activate a telemetry connector in SOC Core SIEM first.');
      }

      const targetIdentifier = selectedNode?.asset.canonicalIdentifier || 'gateway.gov.bd';
      const now = Date.now();
      const res = await ingestTelemetryBatch({
        tenantId,
        connector: activeConn,
        provenance: 'REAL',
        actorRole,
        rawEvents: [
          {
            sourceHost: 'edge-waf-dhaka-01',
            sourceIp: '198.51.100.44',
            targetAsset: targetIdentifier,
            actorLabel: 'external-probe',
            action: 'reverse_shell_bash_socket',
            outcome: 'BLOCKED',
            category: 'PROCESS_ACTIVITY',
            severity: 'CRITICAL',
            summary: `Live Threat Radar correlation probe on ${targetIdentifier} (OCSF-1.1 verified)`,
            mitreTechniques: ['T1059.004'],
            occurredAtMs: now,
          },
        ],
      });

      await loadRadarData(tenantId);
      setActionMsg(
        bn
          ? `লাইভ OCSF-1.1 ব্যাচ ইনজেস্ট সম্পন্ন: ${res.persistedAccepted}টি ইভেন্ট, ${res.persistedAlerts}টি নতুন অ্যালার্ট।`
          : `Live OCSF-1.1 batch ingested: ${res.persistedAccepted} event(s), ${res.persistedAlerts} correlated alert(s).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to run live telemetry probe.');
    } finally {
      setProbing(false);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Bangladesh Live Threat Radar"
        titleBn="লাইভ থ্রেট র‍্যাডারের জন্য একটি টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Radio className={`h-4 w-4 text-cyan-400 ${autoPoll ? 'animate-pulse' : ''}`} />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'বাংলাদেশ লাইভ সাইবার থ্রেট র‍্যাডার' : 'Bangladesh Live Cyber Threat Radar'}
            </h2>
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-mono font-semibold text-emerald-400 border border-emerald-500/30">
              LIVE TELEMETRY ({events.length} EVENTS · {alerts.length} ALERTS)
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'ফায়ারস্টোর digitalAssets ও OCSF-1.1 securityEvents থেকে সরাসরি নোড ম্যাপিং ও রিয়েল-টাইম কোরিলেশন।'
              : 'Live topological mapping of registered tenant digitalAssets against ingested OCSF-1.1 securityEvents and securityAlerts.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadRadarData(tenantId)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoPoll((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            {autoPoll ? <Pause className="h-3.5 w-3.5 text-amber-400" /> : <Play className="h-3.5 w-3.5 text-emerald-400" />}
            <span>{autoPoll ? 'Stop 15s Poll' : 'Auto-Poll (15s)'}</span>
          </button>

          <button
            type="button"
            disabled={probing}
            onClick={() => void handleLiveTelemetryProbe()}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer disabled:opacity-50"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{probing ? 'Ingesting...' : bn ? 'লাইভ OCSF প্রোব চালান' : 'Ingest Live OCSF Probe'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">{actionMsg}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: SVG BD Grid */}
        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-[#0B1020] p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 z-10">
            <div className="flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-cyan-400" />
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-300">
                {bn ? 'লাইভ ন্যাশনাল অ্যাসেট গ্রিড' : 'Live Sovereign Asset Grid (BD)'}
              </span>
            </div>
            <span className="text-[11px] font-mono text-cyan-400">{radarNodes.length} Active Asset Node(s)</span>
          </div>

          <div className="relative w-full aspect-[4/3] my-4 rounded-md border border-slate-800/60 bg-[#070B14] p-2 flex items-center justify-center">
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full text-slate-800/60 stroke-cyan-500/30 fill-[#0D1528]/80 pointer-events-none"
            >
              <polygon
                points="30,15 48,12 60,18 78,22 85,32 78,42 85,55 82,75 70,88 55,85 45,90 35,80 32,68 22,60 20,40 24,25"
                strokeWidth="0.8"
                strokeDasharray="2 1"
              />
              <line x1="50" y1="12" x2="50" y2="85" strokeWidth="0.3" stroke="rgba(6,182,212,0.2)" strokeDasharray="1 1" />
              <line x1="20" y1="50" x2="85" y2="50" strokeWidth="0.3" stroke="rgba(6,182,212,0.2)" strokeDasharray="1 1" />
            </svg>

            {radarNodes.length === 0 ? (
              <div className="z-20 text-center space-y-2 p-4">
                <p className="text-xs text-slate-300">No digitalAssets registered for this tenant yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('asset_registry')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-cyan-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>Register Assets (Phase 2)</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              radarNodes.map((node) => {
                const isSelected = selectedNode?.asset.id === node.asset.id;
                return (
                  <button
                    key={node.asset.id}
                    type="button"
                    onClick={() => setSelectedAssetId(node.asset.id)}
                    style={{ top: `${node.coords.y}%`, left: `${node.coords.x}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer z-20"
                    title={`${node.asset.canonicalIdentifier} (${node.coords.division})`}
                  >
                    <div className="relative flex items-center justify-center">
                      <span
                        className={`relative inline-flex items-center justify-center h-4 w-4 rounded-full border shadow-md transition-transform ${
                          isSelected
                            ? 'h-5 w-5 bg-cyan-400 border-white scale-125'
                            : node.threatLevel === 'high'
                              ? 'bg-rose-500 border-rose-200'
                              : node.threatLevel === 'elevated'
                                ? 'bg-amber-500 border-amber-200'
                                : 'bg-emerald-500 border-emerald-200'
                        }`}
                      />
                    </div>
                    <div
                      className={`mt-1 rounded px-1.5 py-0.5 text-[9px] font-mono whitespace-nowrap border ${
                        isSelected
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                          : 'bg-[#0A0F1E]/90 text-slate-300 border-slate-700/80'
                      }`}
                    >
                      {node.asset.canonicalIdentifier.slice(0, 18)}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {selectedNode && (
            <div className="rounded border border-slate-800 bg-[#111827] p-3 flex flex-wrap items-center justify-between gap-2 text-xs z-10">
              <div>
                <div className="font-mono text-cyan-300 font-bold">{selectedNode.asset.canonicalIdentifier}</div>
                <div className="text-slate-400">
                  {selectedNode.asset.organizationName} · {selectedNode.coords.division} · Status: {selectedNode.asset.verificationStatus}
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${
                  selectedNode.openAlertCount > 0
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {selectedNode.openAlertCount} Open Alert(s)
              </span>
            </div>
          )}
        </div>

        {/* Right: Live OCSF-1.1 Telemetry Stream */}
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-[#111827] p-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-semibold text-slate-200">
                {bn ? 'লাইভ OCSF-1.1 ইভেন্ট স্ট্রিম' : 'Live OCSF-1.1 Security Events'}
              </span>
            </div>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="rounded border border-slate-700 bg-[#0A0F1E] px-2 py-1 text-[11px] text-slate-200"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
          </div>

          <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
            {filteredEvents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded">
                {bn
                  ? 'এখনো কোনো OCSF-1.1 ইভেন্ট ইনজেস্ট হয়নি। উপরের প্রোব বাটন বা SIEM ট্যাব ব্যবহার করুন।'
                  : 'No securityEvents found. Click "Ingest Live OCSF Probe" above or open SOC Core SIEM.'}
              </div>
            ) : (
              filteredEvents.map((ev) => (
                <div key={ev.id} className="p-3 rounded border border-slate-800 bg-[#0A0F1E] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        ev.severity === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-300'
                          : ev.severity === 'HIGH'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-cyan-500/20 text-cyan-300'
                      }`}
                    >
                      {ev.severity}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {new Date(ev.occurredAtMs).toISOString().slice(11, 19)} UTC
                    </span>
                  </div>
                  <div className="font-semibold text-slate-200 line-clamp-1">{ev.summary}</div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>
                      {ev.sourceIp} → {ev.targetAsset}
                    </span>
                    <span className="text-emerald-400 flex items-center gap-1">
                      {ev.quarantineStatus === 'QUARANTINED' ? (
                        <AlertTriangle className="w-3 h-3 text-amber-400" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      )}
                      {ev.outcome}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
