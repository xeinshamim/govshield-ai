import React, { useEffect, useState } from 'react';
import {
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
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  SeverityBadge,
  StatusBadge,
} from '../ui/PlatformPrimitives';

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
    setErrorMsg(null);
    try {
      const [assetList, obsList] = await Promise.all([
        listDigitalAssets(tid),
        listOtPassiveObservations(tid),
      ]);
      setAssets(assetList);
      setObservations(obsList);
      setSelectedAssetId((prev) =>
        assetList.length > 0 && assetList.some((a) => a.id === prev) ? prev : (assetList[0]?.id ?? ''),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load passive OT observations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedAssetId('');
    setInterlockProof(null);
    setActionMsg(null);
    void loadOt(tenantId);
  }, [tenantId]);

  const handleRecordPassive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    const trimmedFacility = facilityName.trim();
    const trimmedMetric = metricValue.trim();
    if (trimmedFacility.length < 2) {
      setErrorMsg(
        bn
          ? 'ফ্যাসিলিটির নাম কমপক্ষে ২ অক্ষরের হতে হবে।'
          : 'Facility name must be at least 2 characters.',
      );
      return;
    }
    if (trimmedMetric.length < 1) {
      setErrorMsg(
        bn
          ? 'সেন্সর মেট্রিক মান প্রদান করা আবশ্যক।'
          : 'Observed sensor metric value is required.',
      );
      return;
    }
    setRecording(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const selectedAsset = assets.find((a) => a.id === selectedAssetId) || assets[0];
      const resolvedAsset = selectedAsset
        ? { id: selectedAsset.id, canonicalIdentifier: selectedAsset.canonicalIdentifier }
        : await ensureCandidateAsset({
            tenantId,
            organizationName: trimmedFacility.slice(0, 160),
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
        facilityName: trimmedFacility.slice(0, 160),
        protocol,
        tapMode,
        observedFrameAction: frameAction,
        sourceIp: '10.44.12.8',
        destinationPlc: 'PLC-230KV-BAY-02',
        metricLabel: 'Grid Frequency / Bus Voltage',
        metricValue: trimmedMetric.slice(0, 80),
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
    setErrorMsg(null);
    const activeAsset = assets.find((a) => a.id === selectedAssetId) || assets[0];
    const safeFacility =
      facilityName.trim().length >= 2
        ? facilityName.trim().slice(0, 160)
        : 'PGCB 230kV National Grid Substation';
    try {
      await recordOtPassiveObservation({
        tenantId,
        targetAssetId: activeAsset?.id || 'ot-substation-01',
        targetAssetIdentifier: activeAsset?.canonicalIdentifier || 'plc-breaker-coil-01',
        facilityName: safeFacility,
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
      const msg = err instanceof Error ? err.message : 'Blocked active ICS write';
      if (msg.includes('Safety Policy Denied') || msg.includes('Interlock')) {
        setInterlockProof(`FAIL-CLOSED INTERLOCK VERIFIED (HTTP 403): ${msg}`);
      } else {
        setErrorMsg(msg);
      }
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="h-4 w-4 text-[var(--status-success)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'প্যাসিভ OT/SCADA ইন্ডাস্ট্রিয়াল ডিফেন্স মনিটর (লাইভ)' : 'Passive-Only OT/SCADA Industrial Defense Monitor (Live)'}
            </h2>
            <StatusBadge label="PASSIVE SPAN / DATA DIODE ONLY" tone="nominal" />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'অপরিবর্তনীয় (WORM) প্যাসিভ SPAN/ডেটা-ডায়োড টেলিমেট্রি লেজার এবং সার্ভার-এনফোর্সড অ্যাক্টিভ PLC রাইট ইন্টারলক (HTTP 403)।'
              : 'Persists immutable passive SPAN/data-diode observations in the WORM telemetry ledger with fail-closed server blocking of active PLC writes.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleTestActiveWriteInterlock()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 cursor-pointer transition-opacity"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Test Fail-Closed Interlock</span>
          </button>
          <button
            type="button"
            onClick={() => void loadOt(tenantId)}
            disabled={loading}
            aria-label={bn ? 'OT টেলিমেট্রি রিফ্রেশ' : 'Refresh OT telemetry'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {interlockProof && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs font-mono text-[var(--status-success)] flex items-center gap-2"
        >
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{interlockProof}</span>
        </div>
      )}
      {errorMsg && (
        <ErrorState
          title={bn ? 'OT/SCADA ত্রুটি' : 'OT/SCADA Monitor Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় লোড' : 'Reload'}
          onRetry={() => void loadOt(tenantId)}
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

      {/* Passive Capture Form */}
      <form
        onSubmit={(e) => void handleRecordPassive(e)}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <select
            aria-label={bn ? 'OT অ্যাসেট নির্বাচন' : 'Select OT asset'}
            value={selectedAssetId}
            onChange={(e) => setSelectedAssetId(e.target.value)}
            className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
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
            aria-label={bn ? 'ফ্যাসিলিটি নাম' : 'Facility Name'}
            type="text"
            required
            minLength={2}
            maxLength={160}
            value={facilityName}
            onChange={(e) => setFacilityName(e.target.value)}
            placeholder="Facility Name"
            className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <select
            aria-label={bn ? 'OT প্রোটোকল' : 'OT Protocol'}
            value={protocol}
            onChange={(e) => setProtocol(e.target.value as OtProtocol)}
            className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="IEC_60870_5_104">IEC 60870-5-104</option>
            <option value="MODBUS_TCP">Modbus TCP</option>
            <option value="DNP3">DNP3 SCADA</option>
            <option value="OPC_UA">OPC-UA Telemetry</option>
            <option value="PROFINET_PASSIVE">PROFINET Passive</option>
          </select>
          <select
            aria-label={bn ? 'ট্যাপ মোড' : 'Passive Tap Mode'}
            value={tapMode}
            onChange={(e) => setTapMode(e.target.value as OtTapMode)}
            className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="UNIDIRECTIONAL_DIODE">Unidirectional Data Diode</option>
            <option value="PASSIVE_SPAN_MIRROR">Passive SPAN Mirror</option>
          </select>
          <select
            aria-label={bn ? 'পর্যবেক্ষিত ফ্রেম অ্যাকশন' : 'Observed Frame Action'}
            value={frameAction}
            onChange={(e) => setFrameAction(e.target.value as OtFrameAction)}
            className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="TELEMETRY_HEARTBEAT">TELEMETRY_HEARTBEAT (Safe)</option>
            <option value="READ_HOLDING_REGISTER">READ_HOLDING_REGISTER (Safe)</option>
            <option value="ANALOG_MEASUREMENT_REPORT">ANALOG_MEASUREMENT_REPORT (Safe)</option>
            <option value="STATUS_POLL_PASSIVE_MIRROR">STATUS_POLL_PASSIVE_MIRROR (Safe)</option>
            <option value="UNAUTHORIZED_WRITE_OBSERVED">UNAUTHORIZED_WRITE_OBSERVED (Anomaly)</option>
            <option value="FORCE_SINGLE_COIL_OBSERVED">FORCE_SINGLE_COIL_OBSERVED (Anomaly)</option>
          </select>
          <input
            aria-label={bn ? 'সেন্সর মেট্রিক মান' : 'Observed Sensor Metric'}
            type="text"
            required
            minLength={1}
            maxLength={80}
            value={metricValue}
            onChange={(e) => setMetricValue(e.target.value)}
            placeholder="Observed Sensor Metric"
            className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={recording}
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{recording ? 'Recording...' : bn ? 'প্যাসিভ টেলিমেট্রি সেভ করুন' : 'Log Passive Observation'}</span>
          </button>
        </div>
      </form>

      {/* Observation Stream */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {bn ? `অপরিবর্তনীয় প্যাসিভ OT টেলিমেট্রি লেজার (${observations.length})` : `Immutable Passive OT Telemetry Ledger (${observations.length})`}
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('sector_modules')}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            {bn ? 'পূর্ণ ফেজ ৮ OT স্যুইট খুলুন →' : 'Open Full Phase 8 OT Suite →'}
          </button>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : observations.length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো প্যাসিভ OT পর্যবেক্ষণ নেই' : 'No Passive OT Observations Logged'}
            description={
              bn
                ? 'উপরের ফর্ম ব্যবহার করে SPAN বা ডেটা-ডায়োড থেকে প্যাসিভ টেলিমেট্রি নথিভুক্ত করুন।'
                : 'No passive OT observations logged yet. Record a SPAN/data-diode telemetry sample above.'
            }
          />
        ) : (
          <div className="space-y-2">
            {observations.map((obs) => (
              <div
                key={obs.id}
                className="p-3 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--text-primary)] flex flex-wrap items-center gap-2">
                    <span>{obs.facilityName}</span>
                    {obs.anomalyDetected && <SeverityBadge level={obs.severity} bn={bn} />}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                    {obs.protocol} · {obs.observedFrameAction} · {obs.metricValue} · Passive Enforced: {String(obs.passiveOnlyEnforced)}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-[var(--status-success)]">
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
