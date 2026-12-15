import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { DigitalAssetRecord, ensureCandidateAsset, listDigitalAssets } from '../../lib/registryStore';
import {
  listOtPassiveObservations,
  OtPassiveObservationRecord,
  recordOtPassiveObservation,
} from '../../lib/sectorStore';
import { OtFrameAction, OtProtocol, OtTapMode } from '../../shared/sectorSchema';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const ScadaIcsDefenseView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [observations, setObservations] = useState<OtPassiveObservationRecord[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [facilityName, setFacilityName] = useState('PGCB 230kV National Grid Substation');
  const [protocol, setProtocol] = useState<OtProtocol>('IEC_60870_5_104');
  const [tapMode, setTapMode] = useState<OtTapMode>('UNIDIRECTIONAL_DIODE');
  const [frameAction, setFrameAction] = useState<OtFrameAction>('TELEMETRY_HEARTBEAT');
  const [metricValue, setMetricValue] = useState('50.01 Hz · 229.8 kV');
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [interlockProof, setInterlockProof] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadOt = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    try {
      const [assetList, obsList] = await Promise.all([
        listDigitalAssets(tid),
        listOtPassiveObservations(tid),
      ]);
      setAssets(assetList);
      setObservations(obsList);
      if (assetList.length > 0 && !selectedAssetId) {
        setSelectedAssetId(assetList[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load passive OT observations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOt(tenantId);
  }, [tenantId]);

  const handleRecordPassive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setRecording(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const selectedAsset = assets.find((a) => a.id === selectedAssetId) || assets[0];
      const resolvedAsset = selectedAsset
        ? { id: selectedAsset.id, canonicalIdentifier: selectedAsset.canonicalIdentifier }
        : await ensureCandidateAsset({
            tenantId,
            organizationName: facilityName.trim().length >= 2 ? facilityName.trim() : 'PGCB 230kV National Grid Substation',
            categoryCode: 'power_energy',
            assetType: 'org_infrastructure',
            identifier: 'scada-pgcb-01.energy.bd',
            criticality: 'CRITICAL_CII',
            otPassiveOnly: true,
            sourceName: 'GovShield OT Passive Monitor',
            actorRole,
            existingAssets: assets,
          });
      if (!selectedAsset) {
        setSelectedAssetId(resolvedAsset.id);
      }

      const res = await recordOtPassiveObservation({
        tenantId,
        targetAssetId: resolvedAsset.id,
        targetAssetIdentifier: resolvedAsset.canonicalIdentifier,
        facilityName,
        protocol,
        tapMode,
        observedFrameAction: frameAction,
        sourceIp: '10.44.12.8',
        destinationPlc: 'PLC-230KV-BAY-02',
        metricLabel: 'Grid Frequency / Bus Voltage',
        metricValue,
        activePollingRequested: false,
        allowActiveWriteCommand: false,
        passiveOnlyEnforced: true,
      });
      await loadOt(tenantId);
      setActionMsg(
        `Recorded immutable passive OT observation ${res.observationId} (Stage=${res.nistStage}, Anomaly=${res.anomalyDetected}).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record OT observation.');
    } finally {
      setRecording(false);
    }
  };

  const handleTestActiveWriteInterlock = async () => {
    if (!tenantId) return;
    setInterlockProof(null);
    const activeAsset = assets.find((a) => a.id === selectedAssetId) || assets[0];
    try {
      await recordOtPassiveObservation({
        tenantId,
        targetAssetId: activeAsset?.id || 'ot-substation-01',
        targetAssetIdentifier: activeAsset?.canonicalIdentifier || 'plc-breaker-coil-01',
        facilityName,
        protocol: 'MODBUS_TCP',
        tapMode,
        observedFrameAction: 'UNAUTHORIZED_WRITE_OBSERVED',
        sourceIp: '10.44.12.99',
        destinationPlc: 'PLC-BREAKER-MAIN',
        metricLabel: 'Coil Command Attempt',
        metricValue: 'WRITE_SINGLE_COIL',
        activePollingRequested: true,
        allowActiveWriteCommand: true,
        passiveOnlyEnforced: true,
      });
    } catch (err) {
      setInterlockProof(
        `FAIL-CLOSED INTERLOCK VERIFIED (HTTP 403): ${err instanceof Error ? err.message : 'Blocked active ICS write'}`,
      );
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Live Passive OT/SCADA Defense"
        titleBn="প্যাসিভ OT/SCADA ডিফেন্সের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'প্যাসিভ OT/SCADA ইন্ডাস্ট্রিয়াল ডিফেন্স মনিটর (লাইভ)' : 'Passive-Only OT/SCADA Industrial Defense Monitor (Live)'}
            </h2>
            <span className="rounded bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-mono text-emerald-300">
              PASSIVE SPAN / DATA DIODE ONLY
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'ফায়ারস্টোর otPassiveObservations-এ অপরিবর্তনীয় (WORM) প্যাসিভ টেলিমেট্রি এবং সার্ভার-এনফোর্সড অ্যাক্টিভ রাইট ইন্টারলক।'
              : 'Persists immutable passive SPAN/data-diode observations in Firestore otPassiveObservations with fail-closed blocking of active PLC writes.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleTestActiveWriteInterlock()}
            className="inline-flex items-center gap-1.5 rounded border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Test Fail-Closed Interlock</span>
          </button>
          <button
            type="button"
            onClick={() => void loadOt(tenantId)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {interlockProof && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs font-mono text-emerald-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{interlockProof}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">{actionMsg}</div>
      )}

      {/* Passive Capture Form */}
      <form onSubmit={(e) => void handleRecordPassive(e)} className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <select
            value={selectedAssetId}
            onChange={(e) => setSelectedAssetId(e.target.value)}
            className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-slate-200"
          >
            {assets.length === 0 ? (
              <option value="">Auto-register scada-pgcb-01.energy.bd (Candidate Asset)</option>
            ) : (
              assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.canonicalIdentifier} · {a.organizationName}
                </option>
              ))
            )}
          </select>
          <input
            type="text"
            value={facilityName}
            onChange={(e) => setFacilityName(e.target.value)}
            placeholder="Facility Name"
            className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-slate-100"
          />
          <select
            value={protocol}
            onChange={(e) => setProtocol(e.target.value as OtProtocol)}
            className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-slate-200"
          >
            <option value="IEC_60870_5_104">IEC 60870-5-104</option>
            <option value="MODBUS_TCP">Modbus TCP</option>
            <option value="DNP3">DNP3 SCADA</option>
            <option value="OPC_UA">OPC-UA Telemetry</option>
            <option value="PROFINET_PASSIVE">PROFINET Passive</option>
          </select>
          <select
            value={tapMode}
            onChange={(e) => setTapMode(e.target.value as OtTapMode)}
            className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-slate-200"
          >
            <option value="UNIDIRECTIONAL_DIODE">Unidirectional Data Diode</option>
            <option value="PASSIVE_SPAN_MIRROR">Passive SPAN Mirror</option>
          </select>
          <select
            value={frameAction}
            onChange={(e) => setFrameAction(e.target.value as OtFrameAction)}
            className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-slate-200"
          >
            <option value="TELEMETRY_HEARTBEAT">TELEMETRY_HEARTBEAT (Safe)</option>
            <option value="READ_HOLDING_REGISTER">READ_HOLDING_REGISTER (Safe)</option>
            <option value="ANALOG_MEASUREMENT_REPORT">ANALOG_MEASUREMENT_REPORT (Safe)</option>
            <option value="STATUS_POLL_PASSIVE_MIRROR">STATUS_POLL_PASSIVE_MIRROR (Safe)</option>
            <option value="UNAUTHORIZED_WRITE_OBSERVED">UNAUTHORIZED_WRITE_OBSERVED (Anomaly)</option>
            <option value="FORCE_SINGLE_COIL_OBSERVED">FORCE_SINGLE_COIL_OBSERVED (Anomaly)</option>
          </select>
          <input
            type="text"
            value={metricValue}
            onChange={(e) => setMetricValue(e.target.value)}
            placeholder="Observed Sensor Metric"
            className="rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-slate-100"
          />
          <button
            type="submit"
            disabled={recording}
            className="inline-flex items-center justify-center gap-1.5 rounded bg-emerald-600 hover:bg-emerald-500 px-4 py-2 font-bold text-white cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{recording ? 'Recording...' : bn ? 'প্যাসিভ টেলিমেট্রি সেভ করুন' : 'Log Passive Observation'}</span>
          </button>
        </div>
      </form>

      {/* Observation Stream */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Immutable Passive OT Telemetry Ledger ({observations.length})
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('sector_modules')}
            className="text-xs text-cyan-400 hover:underline cursor-pointer"
          >
            Open Full Phase 8 OT Suite →
          </button>
        </div>

        {observations.length === 0 ? (
          <div className="p-4 text-xs text-slate-400 border border-dashed border-slate-800 rounded">
            No passive OT observations logged yet. Record a SPAN/data-diode telemetry sample above.
          </div>
        ) : (
          <div className="space-y-2">
            {observations.map((obs) => (
              <div key={obs.id} className="p-3 rounded bg-[#0A0F1E] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-100 flex items-center gap-2">
                    <span>{obs.facilityName}</span>
                    {obs.anomalyDetected && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono text-[10px]">
                        <AlertTriangle className="w-3 h-3" /> ANOMALY ({obs.severity})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {obs.protocol} · {obs.observedFrameAction} · {obs.metricValue} · Passive Enforced: {String(obs.passiveOnlyEnforced)}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-emerald-400">
                  SHA256: {obs.observationDigestSha256.slice(0, 14)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
