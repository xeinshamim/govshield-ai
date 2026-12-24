import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  Play,
  RotateCcw,
  Award,
  CheckCircle2,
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
import {
  ErrorState,
  MetricTile,
  SeverityBadge,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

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

      let targetPlaybook =
        playbooks.find((p) => p.status === 'ACTIVE' && p.riskTier === 'LOW_PASSIVE' && p.otSafeOnly) ||
        playbooks.find((p) => p.status === 'ACTIVE' && p.otSafeOnly) ||
        playbooks.find((p) => p.status === 'ACTIVE');
      if (!targetPlaybook) {
        pushLog('[Stage 0] Creating safe ACTIVE LOW_PASSIVE notification playbook for drill verification...');
        const createdPb = await createSoarPlaybook({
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
        targetPlaybook =
          refreshedPbs.find((p) => p.id === createdPb.playbookId && p.status === 'ACTIVE') ||
          refreshedPbs.find((p) => p.status === 'ACTIVE');
      }
      if (!targetPlaybook) {
        throw new Error(
          'No ACTIVE SOAR playbook is available for this tenant. Activate a playbook in SOAR Playbooks or sign in as a Tenant/Platform Admin.',
        );
      }

      const targetAsset = assets[0];
      const targetIdentifier = targetAsset?.canonicalIdentifier || 'cbs-drill-node.internal';
      const targetAssetId = targetAsset?.id || 'drill-target-asset';

      pushLog(`[Stage 1] Dispatching SIEM ingestion pipeline for ${scenario.adversaryTtp} on ${targetIdentifier}...`);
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

      pushLog('[Stage 2] Running detection validator for Sigma & ReDoS/eBPF checks...');
      const t2 = performance.now();
      const sigmaRes = await validateSigmaRuleLive(scenario.sigmaYaml, 'SIGMA_OCSF_PIPELINE');
      const sigmaMs = Math.round(performance.now() - t2);
      pushLog(
        `[Stage 2 OK] ${sigmaMs}ms — valid=${sigmaRes.valid}, sha256=${sigmaRes.ruleDigestSha256.slice(0, 14)}…`,
      );

      pushLog('[Stage 3] Running SOAR dry-run sandbox for blast-radius evaluation...');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Crosshair className="h-4 w-4 text-[var(--status-danger)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn
                ? 'লাইভ ডিফেন্স ভেরিফিকেশন ও সাইবার রেঞ্জ'
                : 'Live Defense Pipeline Verification & Cyber Range'}
            </h2>
            <StatusBadge label={`MEASURED REAL API · ${tenantName}`} tone="nominal" />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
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
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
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
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'ক্লিয়ার' : 'Clear'}</span>
          </button>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? '৪-ধাপের লাইভ পাইপলাইন যাচাইকরণ মহড়া' : '4-Stage Live Defense Verification Pipeline'}
        description={
          bn
            ? 'প্রতিটি মহড়া প্রকৃত OCSF ইনজেশন, Sigma ReDoS/eBPF যাচাই, SOAR ব্লাস্ট-রেডিয়াস ড্রাই-রান এবং WORM অডিট কমিটের বাস্তব সময় পরিমাপ করে।'
            : 'Benchmarks real round-trip latency across OCSF ingestion, Sigma validation, SOAR blast-radius dry-run, and immutable WORM ledger sealing.'
        }
        steps={
          bn
            ? ['মহড়া নির্বাচন', 'SIEM ইনজেস্ট', 'Sigma যাচাই', 'SOAR ড্রাই-রান ও WORM']
            : ['Select Drill Scenario', 'OCSF SIEM Ingest', 'Sigma Validate', 'SOAR Dry-Run & WORM']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'সাইবার রেঞ্জ ত্রুটি' : 'Verification Drill Error'}
          message={errorMsg}
          retryLabel={bn ? 'রিলোড' : 'Reload Prerequisites'}
          onRetry={() => void loadPrereqs(tenantId)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] px-1">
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
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedScenarioId(sc.id);
                    setOutcome(null);
                    setStageLogs([]);
                  }}
                  className={`w-full p-3.5 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                    isSelected
                      ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-[var(--accent-primary)] font-semibold">{sc.id}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[var(--text-muted)]">{sc.adversaryTtp}</span>
                      <SeverityBadge level={sc.severity} bn={bn} />
                    </div>
                  </div>
                  <div className="text-xs font-bold text-[var(--text-primary)] mt-1.5">
                    {bn ? sc.titleBn : sc.titleEn}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-1">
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
            className="w-full min-h-[44px] mt-3 inline-flex items-center justify-center gap-2 rounded-md bg-[var(--status-danger)] hover:opacity-90 py-2.5 text-xs font-semibold text-[var(--status-danger-fg)] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>
              {isDrilling
                ? bn ? 'লাইভ API মহড়া চলছে...' : 'Executing Live Pipeline Verification...'
                : bn ? 'লাইভ পাইপলাইন মহড়া চালান' : 'Execute Measured Live Verification Drill'}
            </span>
          </button>
        </div>

        <div className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-5">
          <div className="border-b border-[var(--border-subtle)] pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {bn ? scenario.titleBn : scenario.titleEn}
              </h3>
              <p className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
                Connectors: {connectors.length} · Assets: {assets.length} · Playbooks: {playbooks.length}
              </p>
            </div>
            <StatusBadge
              label={isDrilling ? 'RUNNING_LIVE' : outcome ? 'VERIFIED' : 'READY'}
              tone={isDrilling ? 'warning' : outcome ? 'nominal' : 'info'}
            />
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--code-bg)] p-3.5 text-[11px] font-mono space-y-1.5 min-h-[140px]">
            <div className="text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-1.5 font-semibold">
              Real-Time API Stage Trace:
            </div>
            {stageLogs.length === 0 ? (
              <div className="text-[var(--text-muted)] pt-1">
                Click &quot;Execute Measured Live Verification Drill&quot; to test live SIEM + Sigma + SOAR + WORM endpoints.
              </div>
            ) : (
              stageLogs.map((l, idx) => (
                <div
                  key={idx}
                  className={l.includes('FAILED') ? 'text-[var(--status-danger)]' : 'text-[var(--status-success)]'}
                >
                  {l}
                </div>
              ))
            )}
          </div>

          {outcome && (
            <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--status-success-border)] pb-2.5">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-[var(--status-success)]" aria-hidden="true" />
                  <span className="font-bold text-[var(--status-success)] text-sm">
                    {bn ? 'পরিমাপকৃত লাইভ স্কোরকার্ড' : 'Measured Live Verification Scorecard'}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[var(--status-success)] flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  WORM #{outcome.auditSequence}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <MetricTile label="SIEM Ingest" value={`${outcome.ingestMs} ms`} sourceLabel="OCSF 1.1" tone="info" />
                <MetricTile label="Sigma Validate" value={`${outcome.sigmaMs} ms`} sourceLabel="ReDoS/eBPF" tone="nominal" />
                <MetricTile label="SOAR Dry-Run" value={`${outcome.soarMs} ms`} sourceLabel={outcome.blastRadiusLevel} tone="neutral" />
                <MetricTile label="End-to-End" value={`${outcome.totalMs} ms`} sourceLabel="Total RTT" tone="nominal" />
              </div>

              <div className="text-[11px] font-mono text-[var(--text-primary)] space-y-1">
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
