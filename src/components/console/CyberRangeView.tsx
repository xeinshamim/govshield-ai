import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  Play,
  RotateCcw,
  Award,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { appendAuditEvent } from '../../lib/foundationStore';
import { DigitalAssetRecord, listDigitalAssets } from '../../lib/registryStore';
import {
  ingestTelemetryBatch,
  listTelemetryConnectors,
  registerTelemetryConnector,
  TelemetryConnectorRecord,
} from '../../lib/siemStore';
import { validateSigmaRuleLive } from '../../lib/detectionStore';
import {
  createSoarPlaybook,
  listSoarPlaybooks,
  runSoarDryRunSimulation,
  SoarPlaybookRecord,
} from '../../lib/soarStore';
import { VulnAssetCriticality } from '../../shared/threatVulnSchema';
import { LiveConsoleModuleProps } from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

interface DrillScenario {
  id: string;
  titleBn: string;
  titleEn: string;
  targetSector: string;
  adversaryTtp: string;
  severity: 'CRITICAL' | 'HIGH';
  eventAction: string;
  mitre: string;
  sigmaYaml: string;
  descriptionBn: string;
  descriptionEn: string;
}

const SCENARIOS: DrillScenario[] = [
  {
    id: 'drill-cbs-revshell',
    titleBn: 'কোর ব্যাংকিং গেটওয়ে রিভার্স শেল যাচাইকরণ মহড়া',
    titleEn: 'Core Banking Gateway Reverse Shell Defense Verification',
    targetSector: 'Banking & Financial Gateways',
    adversaryTtp: 'T1059.004',
    severity: 'CRITICAL',
    eventAction: 'bash_reverse_shell_socket',
    mitre: 'T1059.004',
    sigmaYaml: `title: Core Banking Reverse Shell Verification\nid: drill-cbs-001\nstatus: test\nlevel: critical\nlogsource:\n  category: process_creation\n  product: linux\ndetection:\n  selection:\n    CommandLine|contains: '/dev/tcp/'\n  condition: selection\ntags:\n  - attack.t1059.004`,
    descriptionBn: 'প্রকৃত OCSF-1.1 ইভেন্ট ইনজেশন, লাইভ Sigma ভ্যালিডেশন ও SOAR ড্রাই-রান সেফটি গেট যাচাই করে।',
    descriptionEn: 'Runs real OCSF-1.1 telemetry ingestion, live Sigma rule validation, and SOAR dry-run blast-radius verification.',
  },
  {
    id: 'drill-gov-defacement',
    titleBn: 'পাবলিক পোর্টাল ডিফেসমেন্ট শনাক্তকরণ ও প্রতিক্রিয়া মহড়া',
    titleEn: 'Public Portal Webroot Defacement Pipeline Drill',
    targetSector: 'National Portal Framework',
    adversaryTtp: 'T1491.002',
    severity: 'CRITICAL',
    eventAction: 'webroot_hash_mismatch_detected',
    mitre: 'T1491.002',
    sigmaYaml: `title: Webroot Integrity Drift Verification\nid: drill-web-002\nstatus: test\nlevel: critical\nlogsource:\n  category: file_event\n  product: linux\ndetection:\n  selection:\n    TargetFilename|contains: '/var/www/'\n  condition: selection\ntags:\n  - attack.t1491.002`,
    descriptionBn: 'পোর্টালে অননুমোদিত পরিবর্তন শনাক্ত করে ইভেন্ট কোরিলেশন ও প্লেবুক ড্রাই-রান লেটেন্সি পরিমাপ করে।',
    descriptionEn: 'Measures live OCSF ingestion, Sigma verification, and dry-run containment latency for webroot integrity alerts.',
  },
  {
    id: 'drill-ot-passive',
    titleBn: 'SCADA/OT প্যাসিভ মনিটরিং ইন্টারলক যাচাইকরণ মহড়া',
    titleEn: 'SCADA / ICS Passive Interlock Verification Drill',
    targetSector: 'Critical Energy Infrastructure',
    adversaryTtp: 'T0855',
    severity: 'HIGH',
    eventAction: 'modbus_write_command_observed',
    mitre: 'T0855',
    sigmaYaml: `title: OT Passive Telemetry Verification\nid: drill-ot-003\nstatus: test\nlevel: high\nlogsource:\n  category: network_connection\n  product: ics_passive\ndetection:\n  selection:\n    Action|contains: 'modbus'\n  condition: selection\ntags:\n  - attack.t0855`,
    descriptionBn: 'OT/ICS অ্যাসেটের বিরুদ্ধে প্যাসিভ টেলিমেট্রি এবং অ্যাক্টিভ কমান্ড ব্লকিং ইন্টারলক পরীক্ষা করে।',
    descriptionEn: 'Verifies passive OT telemetry ingestion and server-enforced passive interlock under SOAR dry-run.',
  },
];

interface MeasuredDrillOutcome {
  scenarioTitle: string;
  ingestMs: number;
  sigmaMs: number;
  soarMs: number;
  totalMs: number;
  acceptedEvents: number;
  alertsGenerated: number;
  sigmaValid: boolean;
  sigmaDigestSha256: string;
  dryRunDigestSha256: string;
  blastRadiusLevel: string;
  auditSequence: number;
}

function mapCrit(c: DigitalAssetRecord['criticality']): VulnAssetCriticality {
  if (c === 'CRITICAL_CII') return 'CRITICAL_CII';
  if (c === 'HIGH') return 'HIGH';
  if (c === 'MEDIUM') return 'MEDIUM';
  return 'LOW';
}

export const CyberRangeView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [selectedScenarioId, setSelectedScenarioId] = useState(SCENARIOS[0].id);
  const [connectors, setConnectors] = useState<TelemetryConnectorRecord[]>([]);
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [playbooks, setPlaybooks] = useState<SoarPlaybookRecord[]>([]);

  const [loading, setLoading] = useState(false);
  const [isDrilling, setIsDrilling] = useState(false);
  const [stageLogs, setStageLogs] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<MeasuredDrillOutcome | null>(null);

  const loadPrereqs = async (tid: string) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [conns, asts, pbs] = await Promise.all([
        listTelemetryConnectors(tid),
        listDigitalAssets(tid),
        listSoarPlaybooks(tid),
      ]);
      setConnectors(conns);
      setAssets(asts);
      setPlaybooks(pbs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load drill prerequisites.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!tenantId) return;
    void loadPrereqs(tenantId);
  }, [tenantId]);

  const scenario = SCENARIOS.find((s) => s.id === selectedScenarioId) || SCENARIOS[0];

  const handleLaunchLiveDrill = async () => {
    setIsDrilling(true);
    setErrorMsg(null);
    setOutcome(null);
    const logs: string[] = [];
    const pushLog = (msg: string) => {
      logs.push(msg);
      setStageLogs([...logs]);
    };

    try {
      const tStart = performance.now();

      // Ensure an active connector exists for real OCSF ingestion
      let activeConnector = connectors.find((c) => c.status === 'ACTIVE');
      if (!activeConnector) {
        pushLog('[Stage 0] Registering dedicated live drill telemetry connector...');
        await registerTelemetryConnector({
          tenantId,
          name: 'Cyber Range Verification Connector',
          connectorType: 'syslog',
          authMode: 'MTLS_CERT',
          retryPolicy: 'EXPONENTIAL_BACKOFF',
          rateLimitPerMin: 200,
          otPassiveEnforced: true,
          provenance: 'REAL',
          actorRole,
        });
        const refreshed = await listTelemetryConnectors(tenantId);
        setConnectors(refreshed);
        activeConnector = refreshed.find((c) => c.status === 'ACTIVE');
      }
      if (!activeConnector) throw new Error('Unable to acquire active telemetry connector.');

      // Ensure a playbook exists for real SOAR dry-run
      let targetPlaybook = playbooks[0];
      if (!targetPlaybook) {
        pushLog('[Stage 0] Creating safe LOW_PASSIVE notification playbook for drill verification...');
        await createSoarPlaybook({
          tenantId,
          titleEn: 'Cyber Range Safe Notification Verification',
          titleBn: 'সাইবার রেঞ্জ নিরাপদ নোটিফিকেশন যাচাইকরণ',
          description: 'Safe Tier-1 verification playbook executed in dry-run mode during cyber range drills.',
          declaredRiskTier: 'LOW_PASSIVE',
          otSafeOnly: true,
          mitreTechniques: [scenario.mitre],
          steps: [
            {
              stepOrder: 1,
              actionType: 'PASSIVE_NOTIFY_CERT',
              title: 'Alert SOC Lead on Drill Detection',
              targetScope: 'SOC_RANGE_DRILL',
              rollbackAction: 'Log drill closure notification',
              timeoutSec: 30,
            },
          ],
          activateImmediately: true,
        });
        const refreshedPbs = await listSoarPlaybooks(tenantId);
        setPlaybooks(refreshedPbs);
        targetPlaybook = refreshedPbs[0];
      }

      const targetAsset = assets[0];
      const targetIdentifier = targetAsset?.canonicalIdentifier || 'cbs-drill-node.internal';
      const targetAssetId = targetAsset?.id || 'drill-target-asset';

      // Stage 1: Real OCSF Ingestion via /api/v1/siem/ingest
      pushLog(`[Stage 1] Calling /api/v1/siem/ingest for ${scenario.adversaryTtp} on ${targetIdentifier}...`);
      const t1 = performance.now();
      const ingestResult = await ingestTelemetryBatch({
        tenantId,
        connector: activeConnector,
        provenance: 'REAL',
        actorRole,
        rawEvents: [
          {
            idempotencyKey: `drill-${scenario.id}-${Date.now()}`,
            category: 'PROCESS_ACTIVITY',
            severity: scenario.severity,
            sourceHost: targetIdentifier,
            sourceIp: '198.51.100.42',
            targetAsset: targetIdentifier,
            actorLabel: 'cyber-range-verification',
            action: scenario.eventAction,
            outcome: 'BLOCKED',
            summary: `[CYBER RANGE VERIFICATION] ${scenario.titleEn} (${scenario.adversaryTtp})`,
            mitreTechniques: [scenario.mitre],
            occurredAtMs: Date.now(),
          },
        ],
      });
      const ingestMs = Math.round(performance.now() - t1);
      pushLog(
        `[Stage 1 OK] ${ingestMs}ms — accepted=${ingestResult.persistedAccepted}, alerts=${ingestResult.persistedAlerts}`,
      );

      // Stage 2: Real Sigma Rule Validation via /api/v1/detections/validate
      pushLog('[Stage 2] Calling /api/v1/detections/validate for Sigma & ReDoS/eBPF checks...');
      const t2 = performance.now();
      const sigmaRes = await validateSigmaRuleLive(scenario.sigmaYaml, 'SIGMA_OCSF_PIPELINE');
      const sigmaMs = Math.round(performance.now() - t2);
      pushLog(
        `[Stage 2 OK] ${sigmaMs}ms — valid=${sigmaRes.valid}, sha256=${sigmaRes.ruleDigestSha256.slice(0, 14)}…`,
      );

      // Stage 3: Real SOAR Dry-Run Safety Check via /api/v1/soar/dry-run
      pushLog('[Stage 3] Calling /api/v1/soar/dry-run for blast-radius evaluation...');
      const t3 = performance.now();
      const dryRunRes = await runSoarDryRunSimulation({
        tenantId,
        playbook: targetPlaybook,
        triggerSource: 'PLAYBOOK_DRILL',
        targetAssetId,
        targetAssetIdentifier: targetIdentifier,
        targetAssetCriticality: targetAsset ? mapCrit(targetAsset.criticality) : 'HIGH',
        targetAssetOtPassive: targetAsset ? targetAsset.otPassiveOnly : false,
      });
      const soarMs = Math.round(performance.now() - t3);
      const totalMs = Math.round(performance.now() - tStart);
      pushLog(
        `[Stage 3 OK] ${soarMs}ms — blastRadius=${dryRunRes.simulation.blastRadiusLevel}, digest=${dryRunRes.simulation.dryRunDigestSha256.slice(0, 14)}…`,
      );

      // Stage 4: Append WORM Audit Event
      const auditEvt = await appendAuditEvent({
        tenantId,
        actorRole,
        action: 'cyber_range.verification_drill_executed',
        targetType: 'cyber_range_drill',
        targetId: scenario.id,
        decision: 'ALLOW',
        summary: `Measured live 3-stage drill (${scenario.adversaryTtp}) completed in ${totalMs}ms: SIEM=${ingestMs}ms, Sigma=${sigmaMs}ms, SOAR=${soarMs}ms.`,
      });
      pushLog(`[Stage 4 OK] Committed to WORM Audit Chain sequence #${auditEvt.sequence}`);

      setOutcome({
        scenarioTitle: bn ? scenario.titleBn : scenario.titleEn,
        ingestMs,
        sigmaMs,
        soarMs,
        totalMs,
        acceptedEvents: ingestResult.persistedAccepted,
        alertsGenerated: ingestResult.persistedAlerts,
        sigmaValid: sigmaRes.valid,
        sigmaDigestSha256: sigmaRes.ruleDigestSha256,
        dryRunDigestSha256: dryRunRes.simulation.dryRunDigestSha256,
        blastRadiusLevel: dryRunRes.simulation.blastRadiusLevel,
        auditSequence: auditEvt.sequence,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Live cyber drill failed.';
      setErrorMsg(msg);
      pushLog(`[FAILED] ${msg}`);
    } finally {
      setIsDrilling(false);
    }
  };

  if (!tenantId) {
    return <LiveTenantEmptyState bn={bn} onOpenFoundation={() => onNavigateTab('foundation')} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-rose-400" />
            <h2 className="text-base font-bold text-slate-100">
              {bn
                ? 'লাইভ ডিফেন্স ভেরিফিকেশন ও সাইবার রেঞ্জ'
                : 'Live Defense Pipeline Verification & Cyber Range'}
            </h2>
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-mono text-emerald-300 border border-emerald-500/30">
              MEASURED REAL API · {tenantName}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {bn
              ? 'কোনো অনুমাননির্ভর সংখ্যা নয়—প্রকৃত SIEM ইনজেশন, Sigma যাচাই এবং SOAR ড্রাই-রান এপিআই চালিয়ে বাস্তব লেটেন্সি পরিমাপ করে।'
              : 'Executes real end-to-end SIEM ingest, Sigma rule validation, and SOAR dry-run API calls while measuring actual round-trip latencies.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadPrereqs(tenantId)}
            disabled={loading || isDrilling}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStageLogs([]);
              setOutcome(null);
              setErrorMsg(null);
            }}
            disabled={isDrilling}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
            <span>{bn ? 'ক্লিয়ার' : 'Clear'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/20 px-4 py-2.5 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400 px-1">
            {bn ? 'ভেরিফিকেশন ড্রিল নির্বাচন করুন' : 'Select Pipeline Verification Drill'}
          </div>

          <div className="space-y-2.5">
            {SCENARIOS.map((sc) => {
              const isSelected = selectedScenarioId === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  disabled={isDrilling}
                  onClick={() => {
                    setSelectedScenarioId(sc.id);
                    setOutcome(null);
                    setStageLogs([]);
                  }}
                  className={`w-full p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-rose-500/60 bg-rose-950/20 text-rose-200'
                      : 'border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-cyan-400">{sc.id}</span>
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300 border border-rose-500/30">
                      {sc.adversaryTtp} · {sc.severity}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-100 mt-1">
                    {bn ? sc.titleBn : sc.titleEn}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {bn ? sc.descriptionBn : sc.descriptionEn}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isDrilling}
            onClick={() => void handleLaunchLiveDrill()}
            className="w-full mt-3 inline-flex items-center justify-center gap-2 rounded-md bg-rose-500 py-3 text-xs font-bold text-slate-950 hover:bg-rose-400 disabled:opacity-50 transition-colors shadow-md cursor-pointer"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            <span>
              {isDrilling
                ? bn ? 'লাইভ API মহড়া চলছে...' : 'Executing Live Pipeline Verification...'
                : bn ? 'লাইভ পাইপলাইন মহড়া চালান' : 'Execute Measured Live Verification Drill'}
            </span>
          </button>
        </div>

        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-[#0F172A] p-5 space-y-5">
          <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                {bn ? scenario.titleBn : scenario.titleEn}
              </h3>
              <p className="text-[11px] font-mono text-cyan-400 mt-0.5">
                Connectors: {connectors.length} · Assets: {assets.length} · Playbooks: {playbooks.length}
              </p>
            </div>
            <span className="text-xs font-mono text-cyan-400">
              {isDrilling ? 'RUNNING_LIVE' : outcome ? 'VERIFIED' : 'READY'}
            </span>
          </div>

          <div className="rounded-md border border-slate-800 bg-[#070B14] p-3 text-[11px] font-mono space-y-1.5 min-h-[120px]">
            <div className="text-slate-500 border-b border-slate-800 pb-1">
              Real-Time API Stage Trace:
            </div>
            {stageLogs.length === 0 ? (
              <div className="text-slate-600 pt-1">
                Click &quot;Execute Measured Live Verification Drill&quot; to test live SIEM + Sigma + SOAR + WORM endpoints.
              </div>
            ) : (
              stageLogs.map((l, idx) => (
                <div key={idx} className={l.includes('FAILED') ? 'text-rose-400' : 'text-emerald-300'}>
                  {l}
                </div>
              ))
            )}
          </div>

          {outcome && (
            <div className="rounded-md border border-emerald-500/40 bg-emerald-950/20 p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-emerald-500/20 pb-2">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-emerald-400" />
                  <span className="font-bold text-emerald-300 text-sm">
                    {bn ? 'পরিমাপকৃত লাইভ স্কোরকার্ড' : 'Measured Live Verification Scorecard'}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  WORM #{outcome.auditSequence}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-2.5 rounded bg-[#090E1A] border border-slate-800">
                  <div className="text-[10px] font-mono text-slate-400">SIEM Ingest</div>
                  <div className="text-sm font-mono font-bold text-cyan-400 mt-1">
                    {outcome.ingestMs} ms
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#090E1A] border border-slate-800">
                  <div className="text-[10px] font-mono text-slate-400">Sigma Validate</div>
                  <div className="text-sm font-mono font-bold text-emerald-400 mt-1">
                    {outcome.sigmaMs} ms
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#090E1A] border border-slate-800">
                  <div className="text-[10px] font-mono text-slate-400">SOAR Dry-Run</div>
                  <div className="text-sm font-mono font-bold text-slate-200 mt-1">
                    {outcome.soarMs} ms
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#090E1A] border border-slate-800">
                  <div className="text-[10px] font-mono text-slate-400">End-to-End</div>
                  <div className="text-sm font-mono font-bold text-emerald-400 mt-1">
                    {outcome.totalMs} ms
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-mono text-slate-300 space-y-1">
                <div>Blast Radius Policy: {outcome.blastRadiusLevel}</div>
                <div className="break-all">Sigma SHA-256: {outcome.sigmaDigestSha256}</div>
                <div className="break-all">SOAR Dry-Run SHA-256: {outcome.dryRunDigestSha256}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
