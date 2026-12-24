import React, { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  Plus,
  RefreshCw,
  Satellite,
} from 'lucide-react';
import { DigitalAssetRecord, ensureCandidateAsset, listDigitalAssets } from '../../lib/registryStore';
import {
  listOtPassiveObservations,
  OtPassiveObservationRecord,
  recordOtPassiveObservation,
} from '../../lib/sectorStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  MetricTile,
  StatusBadge,
} from '../ui/PlatformPrimitives';

interface GroundStationSpec {
  id: string;
  name: string;
  latDeg: number;
  lonDeg: number;
  role: string;
}

const BD_GROUND_STATIONS: GroundStationSpec[] = [
  { id: 'gazipur', name: 'Gazipur Sajib Wazed Primary Telehub', latDeg: 23.9999, lonDeg: 90.4203, role: 'Primary Ku/C-Band Uplink' },
  { id: 'betbunia', name: 'Betbunia Rangamati Backup Earth Station', latDeg: 22.5833, lonDeg: 92.1333, role: 'Failover Telemetry Hub' },
  { id: 'chattogram-port', name: 'Chattogram Maritime Terminal Gateway', latDeg: 22.315, lonDeg: 91.805, role: 'AIS / VTS Sea Port Core' },
  { id: 'mongla-port', name: 'Mongla Maritime AIS Relay', latDeg: 22.4875, lonDeg: 89.6075, role: 'Western Maritime Corridor' },
  { id: 'payra-port', name: 'Payra Deep Sea Port Node', latDeg: 21.976, lonDeg: 90.305, role: 'Southern Deepwater Hub' },
];

// Geostationary Satellite Look-Angle Physics (Bangabandhu-1 Orbital Slot = 119.1 deg E)
function computeGeoLookAngles(stationLatDeg: number, stationLonDeg: number, satLonDeg: number) {
  const degToRad = (d: number) => (d * Math.PI) / 180;
  const radToDeg = (r: number) => (r * 180) / Math.PI;
  const Re = 6378.14; // Earth equatorial radius (km)
  const Rs = 42164.17; // Geostationary orbital radius (km)

  const lat = degToRad(stationLatDeg);
  const dLon = degToRad(satLonDeg - stationLonDeg);
  const cosGamma = Math.cos(lat) * Math.cos(dLon);
  const gamma = Math.acos(Math.max(-1, Math.min(1, cosGamma)));

  const slantRangeKm = Math.sqrt(Re * Re + Rs * Rs - 2 * Re * Rs * cosGamma);
  const elevationRad = Math.atan2(cosGamma - Re / Rs, Math.sin(gamma));
  const azBase = Math.atan2(Math.tan(Math.abs(dLon)), Math.sin(lat));
  const azimuthDeg = satLonDeg >= stationLonDeg ? 180 - radToDeg(azBase) : 180 + radToDeg(azBase);
  const oneWayRttMs = ((slantRangeKm * 2) / 299792.458) * 1000;

  return {
    elevationDeg: Number(radToDeg(elevationRad).toFixed(2)),
    azimuthDeg: Number(azimuthDeg.toFixed(2)),
    slantRangeKm: Math.round(slantRangeKm),
    roundTripPropagationMs: Number(oneWayRttMs.toFixed(1)),
  };
}

export const SatelliteMaritimeView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [satLonDeg, setSatLonDeg] = useState<number>(119.1);
  const [selectedStationId, setSelectedStationId] = useState<string>(BD_GROUND_STATIONS[0].id);
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [telemetry, setTelemetry] = useState<OtPassiveObservationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedStation = useMemo(
    () => BD_GROUND_STATIONS.find((s) => s.id === selectedStationId) || BD_GROUND_STATIONS[0],
    [selectedStationId],
  );

  const lookAngles = useMemo(
    () => computeGeoLookAngles(selectedStation.latDeg, selectedStation.lonDeg, satLonDeg),
    [selectedStation, satLonDeg],
  );

  const loadData = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [assetList, obsList] = await Promise.all([
        listDigitalAssets(tid),
        listOtPassiveObservations(tid),
      ]);
      setAssets(assetList);
      setTelemetry(obsList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load satellite & maritime telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(tenantId);
  }, [tenantId]);

  const handleLogPassiveStationTelemetry = async () => {
    if (!tenantId) return;
    setRecording(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const stationIdentifier = `ground-${selectedStation.id}.bcscl.bd`;
      const resolvedAsset = await ensureCandidateAsset({
        tenantId,
        organizationName: selectedStation.name,
        categoryCode: selectedStation.id.includes('port') ? 'ports_logistics' : 'telecom',
        assetType: 'org_infrastructure',
        identifier: stationIdentifier,
        criticality: 'CRITICAL_CII',
        otPassiveOnly: true,
        sourceName: 'Bangabandhu-1 Ground Segment Registry',
        actorRole,
        existingAssets: assets,
      });

      const res = await recordOtPassiveObservation({
        tenantId,
        targetAssetId: resolvedAsset.id,
        targetAssetIdentifier: resolvedAsset.canonicalIdentifier,
        facilityName: selectedStation.name,
        protocol: 'OPC_UA',
        tapMode: 'PASSIVE_SPAN_MIRROR',
        observedFrameAction: 'TELEMETRY_HEARTBEAT',
        sourceIp: '198.51.100.119',
        destinationPlc: `SAT-${satLonDeg}E`,
        metricLabel: 'Az/El/Slant-Range',
        metricValue: `Az ${lookAngles.azimuthDeg}° · El ${lookAngles.elevationDeg}° · ${lookAngles.slantRangeKm} km`,
        activePollingRequested: false,
        allowActiveWriteCommand: false,
        passiveOnlyEnforced: true,
      });
      await loadData(tenantId);
      setActionMsg(`Persisted passive orbital link snapshot ${res.observationId} to immutable telemetry ledger.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record link snapshot.');
    } finally {
      setRecording(false);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Satellite & Maritime Security"
        titleBn="স্যাটেলাইট ও মেরিটাইম সিকিউরিটির জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Satellite className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'জিওস্টেশনারি অরবিটাল লিংক জ্যামিতি ও প্যাসিভ মেরিটাইম টেলিমেট্রি' : 'Geostationary Orbital Look-Angle & Passive Maritime Telemetry'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'প্রকৃত গোলকীয় ত্রিকোণমিতি (Spherical Trigonometry) ভিত্তিক Azimuth/Elevation/Slant Range গণনা এবং অপরিবর্তনীয় প্যাসিভ টেলিমেট্রি সংরক্ষণ।'
              : 'Real geostationary spherical trigonometry (Azimuth, Elevation, Slant Range, Speed-of-Light RTT) with immutable passive telemetry logging.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData(tenantId)}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'স্যাটেলাইট টেলিমেট্রি ত্রুটি' : 'Satellite & Maritime Error'}
          message={errorMsg}
          retryLabel={bn ? 'পুনরায় চেষ্টা' : 'Retry'}
          onRetry={() => void loadData(tenantId)}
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

      {/* Ground Station & Orbital Calculator */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label htmlFor="sat-ground-station" className="text-[var(--text-secondary)] font-medium block mb-1">
              Ground / Maritime Terminal
            </label>
            <select
              id="sat-ground-station"
              value={selectedStationId}
              onChange={(e) => setSelectedStationId(e.target.value)}
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              {BD_GROUND_STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.latDeg.toFixed(2)}°N, {s.lonDeg.toFixed(2)}°E)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sat-orbital-slot" className="text-[var(--text-secondary)] font-medium block mb-1">
              Orbital Slot (°E Longitude)
            </label>
            <input
              id="sat-orbital-slot"
              type="number"
              step="0.1"
              min="60"
              max="160"
              value={satLonDeg}
              onChange={(e) => setSatLonDeg(Number(e.target.value) || 119.1)}
              className="w-full min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              disabled={recording}
              onClick={() => void handleLogPassiveStationTelemetry()}
              className="w-full min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] py-2 font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{recording ? 'Logging...' : 'Persist Passive Telemetry Snapshot'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricTile
            label="Azimuth"
            value={`${lookAngles.azimuthDeg}°`}
            sourceLabel={selectedStation.role}
            tone="default"
          />
          <MetricTile
            label="Elevation Angle"
            value={`${lookAngles.elevationDeg}°`}
            sourceLabel="Spherical Trig"
            tone="nominal"
          />
          <MetricTile
            label="Slant Range"
            value={`${lookAngles.slantRangeKm.toLocaleString()} km`}
            sourceLabel="Geo Orbit 42,164 km"
            tone="default"
          />
          <MetricTile
            label="Physics Propagation RTT"
            value={`${lookAngles.roundTripPropagationMs} ms`}
            sourceLabel="Speed of Light"
            tone="default"
          />
        </div>
      </div>

      {/* Maritime & Registered Infra Nodes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[var(--text-secondary)]">
            <Anchor className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Registered Tenant Maritime / Infra Assets ({assets.length})</span>
          </div>
          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : assets.length === 0 ? (
            <EmptyState
              title="No Maritime or Infra Assets"
              description="No tenant digitalAssets registered yet."
            />
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {assets.map((a) => (
                <div
                  key={a.id}
                  className="p-2.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-mono text-[var(--accent-primary)] font-semibold">{a.canonicalIdentifier}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{a.organizationName}</div>
                  </div>
                  <StatusBadge label={a.verificationStatus} tone="nominal" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
          <div className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
            Persisted Passive Telemetry Snapshots ({telemetry.length})
          </div>
          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : telemetry.length === 0 ? (
            <EmptyState
              title="No Orbital Telemetry Snapshots"
              description='Click "Persist Passive Telemetry Snapshot" above to log measurements to Firestore.'
            />
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {telemetry.slice(0, 8).map((obs) => (
                <div
                  key={obs.id}
                  className="p-2.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] text-xs"
                >
                  <div className="font-semibold text-[var(--text-primary)]">{obs.facilityName}</div>
                  <div className="font-mono text-[11px] text-[var(--accent-primary)]">{obs.metricValue}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
