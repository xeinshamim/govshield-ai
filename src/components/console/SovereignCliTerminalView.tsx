import React, { useState, useRef, useEffect } from 'react';
import { Terminal } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import {
  fetchPlatformReadiness,
  listRawAuditEvents,
  parseApiError,
  recordAiInvocation,
  verifyTenantAuditChain,
} from '../../lib/foundationStore';
import { listDigitalAssets } from '../../lib/registryStore';
import {
  listSecurityAlerts,
  listTelemetryConnectors,
} from '../../lib/siemStore';
import { listDetectionRules } from '../../lib/detectionStore';
import { listThreatFeeds, listThreatIocs } from '../../lib/threatVulnStore';
import {
  inspectAsnLive,
  inspectTargetSurfaceLive,
  LiveConsoleModuleProps,
  scanSbomLive,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import { StatusBadge } from '../ui/PlatformPrimitives';

interface CommandOutput {
  id: string;
  command: string;
  output: string[];
  timestamp: string;
  isError?: boolean;
}

export const SovereignCliTerminalView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  tenantName,
  actorRole,
  bn,
  verifiedSession,
  onNavigateTab,
}) => {
  const [inputVal, setInputVal] = useState('');
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<CommandOutput[]>([
    {
      id: 'init-1',
      command: 'help',
      output: [
        `GovShield Sovereign Operator CLI — Tenant: ${tenantName || tenantId || 'unselected'}`,
        'All commands invoke real backend APIs and tenant-scoped sovereign Control Plane stores:',
        '  status                Fetch live platform readiness & tenant counts',
        '  assets                List registered tenant digital assets',
        '  alerts                List live tenant security alerts',
        '  rules                 List tenant detection rules',
        '  cirt-feed             Query tenant STIX feeds & IOC indicators',
        '  verify-worm           Run cryptographic SHA-256 chain verification on WORM audit ledger',
        '  dns <domain>          Live authoritative DNS / SPF / DMARC inspection',
        '  tls <domain>          Live TLS certificate & cipher handshake inspection',
        '  asn <AS1234>          Live RIPEstat BGP AS overview & announced prefixes',
        '  sbom-scan             Live CycloneDX 1.5 SBOM + OSV.dev CVE scan',
        '  ai-brief <question>   Invoke governed Gemini AI analysis + audit log',
        '  clear                 Clear terminal history',
      ],
      timestamp: new Date().toISOString().substring(11, 19) + ' UTC',
    },
  ]);

  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const executeCommand = async (cmdRaw: string) => {
    const cmd = cmdRaw.trim();
    if (!cmd || running) return;
    setInputVal('');

    const lower = cmd.toLowerCase();
    const now = new Date().toISOString().substring(11, 19) + ' UTC';

    if (lower === 'clear' || lower === 'cls') {
      setHistory([]);
      return;
    }

    setRunning(true);
    let outputLines: string[] = [];
    let isErr = false;

    try {
      const parts = cmd.split(/\s+/);
      const verb = parts[0] === 'govshield' && parts[1] ? parts[1].toLowerCase() : parts[0].toLowerCase();
      const arg = parts[0] === 'govshield' ? parts.slice(2).join(' ') : parts.slice(1).join(' ');

      if (verb === 'help') {
        outputLines = [
          'Available Live Operator Commands:',
          '  status | assets | alerts | rules | cirt-feed | verify-worm',
          '  dns <domain> | tls <domain> | asn <AS1234> | sbom-scan | ai-brief <prompt> | clear',
        ];
      } else if (verb === 'status') {
        const [readiness, assets, alerts, connectors, rules] = await Promise.all([
          fetchPlatformReadiness(),
          listDigitalAssets(tenantId),
          listSecurityAlerts(tenantId),
          listTelemetryConnectors(tenantId),
          listDetectionRules(tenantId),
        ]);
        outputLines = [
          `[+] Verified Session: ${verifiedSession?.identity.email || 'operator'} (${actorRole})`,
          `[+] Tenant: ${tenantName} (${tenantId})`,
          `[+] AI Provider Configured: ${readiness.aiProviderConfigured} | Controls Active: ${readiness.activeControls.length}`,
          `[+] Digital Assets: ${assets.length} (${assets.filter((a) => a.verificationStatus === 'VERIFIED').length} VERIFIED)`,
          `[+] SIEM Connectors: ${connectors.length} | Security Alerts: ${alerts.length} (${alerts.filter((a) => a.status === 'OPEN').length} OPEN)`,
          `[+] Detection Rules: ${rules.length} (${rules.filter((r) => r.status === 'DEPLOYED').length} DEPLOYED)`,
        ];
      } else if (verb === 'assets') {
        const assets = await listDigitalAssets(tenantId);
        outputLines =
          assets.length === 0
            ? ['(0 digital assets registered in this tenant)']
            : assets.slice(0, 15).map(
                (a) =>
                  `${a.canonicalIdentifier} | type=${a.assetType} | crit=${a.criticality} | status=${a.verificationStatus} | otPassive=${a.otPassiveOnly}`,
              );
      } else if (verb === 'alerts' || verb === 'alert') {
        const alerts = await listSecurityAlerts(tenantId);
        outputLines =
          alerts.length === 0
            ? ['(0 security alerts recorded in this tenant)']
            : alerts.slice(0, 15).map(
                (a) =>
                  `${a.id.slice(0, 16)} | ${a.severity} | ${a.status} | ${a.mitreTechnique} | ${a.targetAsset} — ${a.titleEn}`,
              );
      } else if (verb === 'rules' || verb === 'rule') {
        const rules = await listDetectionRules(tenantId);
        outputLines =
          rules.length === 0
            ? ['(0 custom detection rules in tenant; baseline correlation rules active on backend)']
            : rules.slice(0, 15).map(
                (r) => `${r.ruleCode} v${r.version} | ${r.severity} | ${r.status} | sha256=${r.ruleDigestSha256.slice(0, 14)}`,
              );
      } else if (verb === 'cirt-feed' || verb === 'cirt') {
        const [feeds, iocs] = await Promise.all([listThreatFeeds(tenantId), listThreatIocs(tenantId)]);
        outputLines = [
          `Threat Feeds: ${feeds.length} | IOC Indicators: ${iocs.length}`,
          ...feeds.slice(0, 5).map((f) => `  FEED: ${f.name} (${f.sourceType}) [${f.defaultTlp}] ingested=${f.ingestedCount}`),
          ...iocs.slice(0, 8).map((i) => `  IOC: ${i.iocType} ${i.canonicalValue} | ${i.severity} | ${i.status} | actor=${i.threatActor}`),
        ];
      } else if (verb === 'verify-worm' || verb === 'worm') {
        const events = await listRawAuditEvents(tenantId);
        const verify = await verifyTenantAuditChain(tenantId, events);
        outputLines = [
          `[+] Verified ${verify.checkedCount} WORM audit events for tenant ${tenantId}`,
          `[+] Status: ${verify.status} | Correlation: ${verify.correlationId}`,
          `[+] Head Hash: ${verify.headHash}`,
          `[+] Checkpoint Merkle Root: ${verify.checkpointRootSha256}`,
          ...(verify.brokenSequences.length > 0
            ? verify.brokenSequences.map((b) => `  [!] Seq #${b.sequence}: ${b.reason}`)
            : ['[+] Zero chain breaks or tampering detected.']),
          ...(verify.forensicDiffs && verify.forensicDiffs.length > 0
            ? verify.forensicDiffs.slice(0, 5).map((d) => `  [DIAG] Seq #${d.sequence} (${d.diagnosticVerdict}): ${d.driftHint}`)
            : []),
        ];
      } else if (verb === 'dns' || verb === 'tls' || verb === 'surface') {
        const target = arg.trim();
        if (!target) throw new Error(`Usage: ${verb} <public-domain>`);
        const res = await inspectTargetSurfaceLive({
          target,
          checkType: verb === 'tls' ? 'TLS_CERT' : verb === 'surface' ? 'WEB_INTEGRITY' : 'DNS_BGP',
        });
        outputLines = [
          `[+] Host: ${res.hostname} | Checked: ${res.checkedAt}`,
          `[+] IPv4: ${res.dns.ipv4.join(', ') || 'none'} | NS: ${res.dns.nameservers.join(', ') || 'none'}`,
          `[+] Email Auth: ${res.dns.emailAuthPosture} | SPF: ${res.dns.spfRecord || 'missing'} | DMARC: ${res.dns.dmarcRecord || 'missing'}`,
          `[+] TLS: reachable=${res.tls.reachable} authorized=${res.tls.authorized} ${res.tls.protocol} ${res.tls.cipherName} (${res.tls.pubkeyType}-${res.tls.pubkeyBits}, expires in ${res.tls.daysRemaining ?? '?'}d)`,
          ...(res.http
            ? [
                `[+] HTTPS HTTP ${res.http.statusCode ?? 'ERR'} (${res.http.latencyMs}ms) | SHA-256: ${res.http.bodySha256 || 'n/a'}`,
              ]
            : []),
        ];
      } else if (verb === 'asn') {
        const asnArg = arg.trim().toUpperCase();
        if (!asnArg) throw new Error('Usage: asn <AS1234>');
        const res = await inspectAsnLive(asnArg);
        outputLines = [
          `[+] Source: ${res.source} | ${res.asn} (${res.holder})`,
          `[+] Announced: ${res.announced} | RIR Block: ${res.rirBlock}`,
          `[+] Prefixes: IPv4=${res.ipv4PrefixCount}, IPv6=${res.ipv6PrefixCount}`,
          `[+] Sample Prefixes: ${res.samplePrefixes.join(', ') || 'none'}`,
        ];
      } else if (verb === 'sbom-scan') {
        const res = await scanSbomLive({ mode: 'SELF_PLATFORM', projectName: 'govshield-platform' });
        outputLines = [
          `[+] CycloneDX 1.5 Components: ${res.componentCount} | OSV Status: ${res.osvStatus}`,
          `[+] Findings: ${res.vulnerabilityCount} | BOM SHA-256: ${res.sbomDigestSha256}`,
          ...res.findings.slice(0, 10).map(
            (f) => `  [${f.severity}] ${f.cveId} ${f.packageName}@${f.installedVersion} -> fix ${f.fixedVersion}`,
          ),
        ];
      } else if (verb === 'ai-brief') {
        const prompt = arg.trim();
        if (prompt.length < 10) throw new Error('Usage: ai-brief <security question (min 10 chars)>');
        const res = await authFetch('/api/v1/ai/analysis-requests', {
          method: 'POST',
          body: JSON.stringify({
            mode: 'forensic_report',
            scenarioKey: 'cli_operator_brief',
            contextText: prompt,
            declaredClassification: 'OFFICIAL',
            executionSnapshot: `tenant=${tenantId}`,
          }),
        });
        if (!res.ok) throw new Error(await parseApiError(res));
        const data = (await res.json()) as {
          result: {
            summaryEn: string;
            summaryBn: string;
            containmentStepsEn: string[];
            containmentStepsBn: string[];
            provenance: {
              modelIdentifier: string;
              promptVersion: string;
              redactedEntitiesCount: number;
              inputSha256: string;
              outputSha256: string;
            };
          };
        };
        const prov = data.result.provenance;
        await recordAiInvocation({
          tenantId,
          mode: 'forensic_report',
          scenarioKey: 'cli_operator_brief',
          classificationTier: 'OFFICIAL',
          redactedCount: prov.redactedEntitiesCount,
          inputSha256: prov.inputSha256,
          outputSha256: prov.outputSha256,
          modelId: prov.modelIdentifier,
          promptVersion: prov.promptVersion,
          actorRole,
        });
        const steps = bn ? data.result.containmentStepsBn : data.result.containmentStepsEn;
        outputLines = [
          `[+] Model: ${prov.modelIdentifier} | PII Redacted: ${prov.redactedEntitiesCount}`,
          `[+] Summary: ${bn ? data.result.summaryBn : data.result.summaryEn}`,
          ...(steps || []).map((a, idx) => `  ${idx + 1}. ${a}`),
        ];
      } else {
        isErr = true;
        outputLines = [
          `Unknown command: ${cmd}`,
          'Type "help" for live backend & Firestore commands.',
        ];
      }
    } catch (err) {
      isErr = true;
      outputLines = [`[ERROR] ${err instanceof Error ? err.message : 'Command execution failed.'}`];
    } finally {
      setRunning(false);
    }

    setHistory((prev) => [
      ...prev,
      {
        id: `cmd-${Date.now()}`,
        command: cmd,
        output: outputLines,
        timestamp: now,
        isError: isErr,
      },
    ]);
  };

  if (!tenantId) {
    return <LiveTenantEmptyState bn={bn} onOpenFoundation={() => onNavigateTab('foundation')} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Terminal className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'সভরেইন লাইভ অপারেটর সিএলআই টার্মিনাল' : 'Sovereign Live Operator CLI'}
            </h2>
            <StatusBadge label="GOVERNED API DISPATCHER (RESTRICTED)" tone="info" />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'সকল কমান্ড শুধুমাত্র যাচাইকৃত ব্যাকএন্ড API এবং টেন্যান্ট ফায়ারস্টোর কোয়েরিতে সীমাবদ্ধ। সরাসরি OS শেল (bash/sh/exec) ডিফল্ট-ডিনাই নীতিতে নিষিদ্ধ।'
              : 'OS-level shell execution (bash/sh/exec) is strictly disabled by default-deny policy. All commands run in a restricted allowlisted dispatcher invoking verified platform APIs only.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 shrink-0">
          {['status', 'verify-worm', 'alerts', 'dns bangladesh.gov.bd', 'sbom-scan', 'help'].map((c) => (
            <button
              key={c}
              type="button"
              disabled={running}
              onClick={() => void executeCommand(c)}
              className="min-h-[30px] px-2.5 py-1 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-strong)] text-xs font-mono text-[var(--accent-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
            >
              $ {c}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive CLI terminal intentionally maintains dark console contrast in both Light and Dark themes */}
      <div className="gs-dark-terminal rounded-lg border border-[var(--border-strong)] bg-[var(--code-bg)] text-[var(--code-fg)] shadow-lg overflow-hidden font-mono text-xs">
        <div className="gs-dark-terminal flex items-center justify-between px-4 py-2.5 bg-[var(--code-header-bg)] border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Terminal className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="text-xs text-slate-200 truncate">
              {verifiedSession?.identity.email || 'operator'}@{tenantId}: ~
            </span>
          </div>
          <button
            type="button"
            onClick={() => setHistory([])}
            className="text-xs text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            {bn ? 'স্ক্রিন ক্লিয়ার' : 'Clear Screen'}
          </button>
        </div>

        <div className="p-4 space-y-3 min-h-[380px] max-h-[500px] overflow-y-auto">
          {history.map((item) => (
            <div key={item.id} className="space-y-1">
              <div className="flex items-center gap-2 text-cyan-400">
                <span className="text-emerald-400 font-bold">govshield@live:~$</span>
                <span className="text-slate-100 font-semibold">{item.command}</span>
                <span className="text-xs text-slate-400 ml-auto">{item.timestamp}</span>
              </div>
              <div
                className={`pl-4 space-y-0.5 leading-relaxed whitespace-pre-wrap break-all ${
                  item.isError ? 'text-rose-400' : 'text-slate-200'
                }`}
              >
                {item.output.map((line, lIdx) => (
                  <div key={lIdx}>{line}</div>
                ))}
              </div>
            </div>
          ))}

          <div className="flex items-center gap-2 text-cyan-400 pt-1">
            <label htmlFor="sovereign-cli-input" className="text-emerald-400 font-bold shrink-0">
              {running ? 'running...' : 'govshield@live:~$'}
            </label>
            <input
              id="sovereign-cli-input"
              type="text"
              disabled={running}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void executeCommand(inputVal);
                }
              }}
              aria-label={bn ? 'অপারেটর সিএলআই কমান্ড ইনপুট' : 'Operator CLI command input'}
              placeholder="type live command (e.g. status, verify-worm, tls bangladesh.gov.bd, asn AS17494)..."
              className="flex-1 bg-transparent text-slate-100 focus:outline-none placeholder:text-slate-500 text-xs"
              autoFocus
            />
          </div>
          <div ref={terminalEndRef} />
        </div>
      </div>
    </div>
  );
};
