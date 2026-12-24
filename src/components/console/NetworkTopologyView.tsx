import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  Lock,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { DigitalAssetRecord, listDigitalAssets } from '../../lib/registryStore';
import { listTelemetryConnectors, TelemetryConnectorRecord } from '../../lib/siemStore';
import {
  createApprovalRequest,
  createSoarPlaybook,
  listSoarPlaybooks,
  runSoarDryRunSimulation,
  SoarPlaybookRecord,
} from '../../lib/soarStore';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const NetworkTopologyView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  bn,
  onNavigateTab,
}) => {
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [connectors, setConnectors] = useState<TelemetryConnectorRecord[]>([]);
  const [playbooks, setPlaybooks] = useState<SoarPlaybookRecord[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<DigitalAssetRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [isolating, setIsolating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadTopo = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    try {
      const [aList, cList, pbList] = await Promise.all([
        listDigitalAssets(tid),
        listTelemetryConnectors(tid),
        listSoarPlaybooks(tid),
      ]);
      setAssets(aList);
      setConnectors(cList);
      setPlaybooks(pbList);
      if (aList.length > 0 && !selectedAsset) {
        setSelectedAsset(aList[0]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load live network topology.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTopo(tenantId);
  }, [tenantId]);

  const handleRequestGovernedIsolation = async (asset: DigitalAssetRecord) => {
    if (!tenantId) return;
    setIsolating(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      let pb = playbooks.find((p) => p.status === 'ACTIVE');
      if (!pb) {
        const created = await createSoarPlaybook({
          tenantId,
          titleEn: 'Micro-Segment Quarantine (Reversible)',
          titleBn: 'মাইক্রো-সেগমেন্ট আইসোলেশন (রিভার্সিবল)',
          description: 'Dual-control zero-trust network segment isolation with explicit rollback command.',
          declaredRiskTier: 'HIGH_CONTAINMENT',
          otSafeOnly: false,
          mitreTechniques: ['T1049'],
          activateImmediately: true,
          steps: [
            {
              stepOrder: 1,
              actionType: 'QUARANTINE_WORKLOAD',
              title: 'Stage Zero-Trust Firewall Quarantine Policy',
              targetScope: `EDGE_AND_EAST_WEST (${asset.canonicalIdentifier})`,
              rollbackAction: 'Restore prior micro-segmentation ACL group',
              timeoutSec: 60,
            },
          ],
        });
        const refreshed = await listSoarPlaybooks(tenantId);
        pb = refreshed.find((p) => p.id === created.playbookId) || refreshed[0];
      }
      if (!pb) throw new Error('Unable to initialize isolation playbook.');

      const dry = await runSoarDryRunSimulation({
        tenantId,
        playbook: pb,
        triggerSource: 'SOC_ANALYST_TRIGGER',
        targetAssetId: asset.id,
        targetAssetIdentifier: asset.canonicalIdentifier,
        targetAssetCriticality: asset.criticality,
        targetAssetOtPassive: asset.otPassiveOnly,
      });

      if (!dry.simulation.canProceedToLive) {
        setErrorMsg(`Blocked by OT/Safety policy: ${dry.simulation.blockingReasons.join('; ')}`);
        return;
      }

      const ticket = await createApprovalRequest({
        tenantId,
        playbook: pb,
        targetAssetId: asset.id,
        targetAssetIdentifier: asset.canonicalIdentifier,
        dryRunDigestSha256: dry.simulation.dryRunDigestSha256,
        blastRadiusSummary: dry.simulation.blastRadiusSummary,
        justification: `Governed zero-trust isolation requested from Network Topology for ${asset.canonicalIdentifier}`,
        ttlHours: 12,
      });

      setActionMsg(
        `Dry-run passed (${dry.simulation.blastRadiusLevel}). Dual-control approval ticket ${ticket.approvalId} submitted in Phase 7 SOAR queue.`,
      );
      await loadTopo(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Governed isolation request failed.');
    } finally {
      setIsolating(false);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Live Zero-Trust Network Topology"
        titleBn="নেটওয়ার্ক টপোলজির জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  const z1Assets = assets.filter(
    (a) =>
      !a.otPassiveOnly &&
      (a.assetType === 'root_domain' ||
        a.assetType === 'subdomain' ||
        a.assetType === 'website' ||
        a.assetType === 'web_application' ||
        a.assetType === 'public_api'),
  );
  const z2Assets = assets.filter((a) => !a.otPassiveOnly && !z1Assets.includes(a));
  const z3OtAssets = assets.filter((a) => a.otPassiveOnly);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'জিরো-ট্রাস্ট নেটওয়ার্ক টপোলজি ও ট্রাস্ট জোন (লাইভ)' : 'Live Zero-Trust Topology & Sovereign Trust Zones'}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'ফায়ারস্টোর digitalAssets এবং telemetryConnectors ভিত্তিক ট্রাস্ট-জোন ম্যাপিং ও ডুয়াল-কন্ট্রোল আইসোলেশন।'
              : 'Live trust-zone mapping from Firestore digitalAssets & telemetryConnectors with governed Phase 7 dry-run + dual-control isolation.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadTopo(tenantId)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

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

      {/* Trust Zone Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          {
            zone: bn ? 'Z1 · পাবলিক এজ ও পোর্টাল' : 'Z1 · Public Edge & Portals',
            borderColor: 'border-[var(--status-warning-border)]',
            titleColor: 'text-[var(--status-warning)]',
            items: z1Assets,
          },
          {
            zone: bn ? 'Z2 · কোর SOC ও অভ্যন্তরীণ নোড' : 'Z2 · Core SOC & Internal Nodes',
            borderColor: 'border-[var(--accent-primary)]/40',
            titleColor: 'text-[var(--accent-primary)]',
            items: z2Assets,
          },
          {
            zone: bn ? 'Z3 · প্যাসিভ OT / ডেটা ডায়োড জোন' : 'Z3 · Passive OT / Data Diode Zone',
            borderColor: 'border-[var(--status-success-border)]',
            titleColor: 'text-[var(--status-success)]',
            items: z3OtAssets,
          },
        ].map((col) => (
          <div key={col.zone} className={`rounded-lg border ${col.borderColor} bg-[var(--surface)] p-4 space-y-3`}>
            <div className={`text-xs font-mono font-bold uppercase ${col.titleColor}`}>
              {col.zone} ({col.items.length})
            </div>
            {col.items.length === 0 ? (
              <div className="p-3 text-[11px] text-[var(--text-muted)] border border-dashed border-[var(--border-strong)] rounded">
                {bn ? 'এই ট্রাস্ট জোনে এখনো কোনো অ্যাসেট নেই।' : 'No tenant assets in this trust zone yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {col.items.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelectedAsset(a)}
                    className={`w-full text-left p-2.5 rounded border text-xs cursor-pointer transition-colors ${
                      selectedAsset?.id === a.id
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-subtle)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="font-mono font-bold text-[var(--text-primary)]">{a.canonicalIdentifier}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] flex items-center justify-between mt-1">
                      <span className="truncate">{a.organizationName}</span>
                      <span className="text-[var(--status-success)] font-mono shrink-0">{a.verificationStatus}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Selected Node Isolation Governance */}
      {selectedAsset && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div>
            <div className="font-mono font-bold text-[var(--accent-primary)] text-sm">{selectedAsset.canonicalIdentifier}</div>
            <div className="text-[var(--text-secondary)] mt-0.5">
              {bn ? 'গুরুত্ব:' : 'Criticality:'} {selectedAsset.criticality} ·{' '}
              {bn ? 'OT প্যাসিভ:' : 'OT Passive Only:'} {String(selectedAsset.otPassiveOnly)} ·{' '}
              {bn ? 'সক্রিয় কানেক্টর:' : 'Active Connectors:'} {connectors.filter((c) => c.status === 'ACTIVE').length}
            </div>
          </div>
          {selectedAsset.otPassiveOnly ? (
            <span className="inline-flex items-center gap-1.5 rounded bg-[var(--status-success-bg)] border border-[var(--status-success-border)] px-3 py-1.5 text-[var(--status-success)] font-semibold">
              <Lock className="w-3.5 h-3.5" />
              {bn ? 'প্যাসিভ-অনলি সেফটি ইন্টারলক সক্রিয়' : 'Passive-Only Safety Interlock Enforced'}
            </span>
          ) : (
            <button
              type="button"
              disabled={isolating}
              onClick={() => void handleRequestGovernedIsolation(selectedAsset)}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded bg-[var(--status-danger)] hover:opacity-90 px-4 py-2 font-bold text-[var(--status-danger-fg)] cursor-pointer disabled:opacity-50"
            >
              {isolating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldAlert className="w-3.5 h-3.5" />}
              <span>{bn ? 'ডুয়াল-কন্ট্রোল আইসোলেশন টিকিট সাবমিট' : 'Run Dry-Run & Submit Isolation Approval'}</span>
            </button>
          )}
        </div>
      )}

      {connectors.length > 0 && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2">
          <div className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
            {bn ? `সক্রিয় টেলিমেট্রি লিংক (${connectors.length})` : `Active Telemetry Links (${connectors.length})`}
          </div>
          <div className="flex flex-wrap gap-2">
            {connectors.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)]"
              >
                <CheckCircle2 className="w-3 h-3 text-[var(--status-success)]" />
                {c.name} ({c.status})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
