import { spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pgClientManager } from './db/pgClient.ts';
import { detectionStoreService, type DetectionRuleStoredRecord } from './detectionStoreService.ts';

export const SIEM_TARGET_KEYS = [
  'splunk_spl',
  'kusto_kql',
  'elastic_esql',
  'elastic_lucene',
  'elastic_eql',
  'qradar_aql',
  'secops_yaral',
] as const;
export type SiemTargetKey = (typeof SIEM_TARGET_KEYS)[number];

export const PIPELINE_PRESET_KEYS = [
  'windows_splunk_cim',
  'sysmon_to_asim',
  'linux_audit_ecs',
  'qradar_leef',
  'secops_udm',
  'raw_sigma_fields',
] as const;
export type PipelinePresetKey = (typeof PIPELINE_PRESET_KEYS)[number];

export interface SiemTargetDescriptor {
  targetKey: SiemTargetKey;
  siemVendor: string;
  queryLanguage: string;
  priorityTier: 'P1' | 'P2';
  pysigmaPackage: string;
  pysigmaLicense: string;
  defaultPipelineKey: PipelinePresetKey;
  maintenanceStatus: 'MAINTAINED' | 'COMMUNITY_MAINTAINED' | 'DEPRECATED';
  notes: string;
}

export interface PipelinePresetDescriptor {
  pipelineKey: PipelinePresetKey;
  label: string;
  description: string;
  fieldMappings: Record<string, string>;
}

export const SIEM_TARGET_CATALOG: readonly SiemTargetDescriptor[] = [
  {
    targetKey: 'splunk_spl',
    siemVendor: 'Splunk Enterprise / Splunk Cloud',
    queryLanguage: 'SPL',
    priorityTier: 'P1',
    pysigmaPackage: 'pysigma-backend-splunk',
    pysigmaLicense: 'LGPL-3.0',
    defaultPipelineKey: 'windows_splunk_cim',
    maintenanceStatus: 'MAINTAINED',
    notes: 'Requires Splunk CIM index/sourcetype field alignment per agency.',
  },
  {
    targetKey: 'kusto_kql',
    siemVendor: 'Microsoft Sentinel',
    queryLanguage: 'KQL',
    priorityTier: 'P1',
    pysigmaPackage: 'pysigma-backend-kusto',
    pysigmaLicense: 'LGPL-3.0',
    defaultPipelineKey: 'sysmon_to_asim',
    maintenanceStatus: 'MAINTAINED',
    notes: 'Official pySigma Kusto backend targeting Sentinel / ASIM tables (replaces deprecated Azure/Defender packages).',
  },
  {
    targetKey: 'elastic_esql',
    siemVendor: 'Elastic Security',
    queryLanguage: 'ES|QL',
    priorityTier: 'P1',
    pysigmaPackage: 'pysigma-backend-elasticsearch',
    pysigmaLicense: 'LGPL-3.0',
    defaultPipelineKey: 'linux_audit_ecs',
    maintenanceStatus: 'MAINTAINED',
    notes: 'ES|QL does not support all legacy regex/lookbehind modifiers; verify flagged semantic gaps.',
  },
  {
    targetKey: 'elastic_lucene',
    siemVendor: 'Elastic Security',
    queryLanguage: 'Lucene',
    priorityTier: 'P1',
    pysigmaPackage: 'pysigma-backend-elasticsearch',
    pysigmaLicense: 'LGPL-3.0',
    defaultPipelineKey: 'linux_audit_ecs',
    maintenanceStatus: 'MAINTAINED',
    notes: 'Lucene query string syntax for Kibana/Elastic alerting rules.',
  },
  {
    targetKey: 'elastic_eql',
    siemVendor: 'Elastic Security',
    queryLanguage: 'EQL',
    priorityTier: 'P1',
    pysigmaPackage: 'pysigma-backend-elasticsearch',
    pysigmaLicense: 'LGPL-3.0',
    defaultPipelineKey: 'linux_audit_ecs',
    maintenanceStatus: 'MAINTAINED',
    notes: 'EQL requires ECS event.category alignment.',
  },
  {
    targetKey: 'qradar_aql',
    siemVendor: 'IBM QRadar',
    queryLanguage: 'AQL',
    priorityTier: 'P2',
    pysigmaPackage: 'pysigma-backend-qradar-aql',
    pysigmaLicense: 'LGPL-3.0',
    defaultPipelineKey: 'qradar_leef',
    maintenanceStatus: 'COMMUNITY_MAINTAINED',
    notes: 'Custom AQL property names depend on each agency DSM/LEEF log source extension.',
  },
  {
    targetKey: 'secops_yaral',
    siemVendor: 'Google Security Operations',
    queryLanguage: 'YARA-L 2.0',
    priorityTier: 'P2',
    pysigmaPackage: 'pysigma-backend-secops',
    pysigmaLicense: 'LGPL-3.0',
    defaultPipelineKey: 'secops_udm',
    maintenanceStatus: 'MAINTAINED',
    notes: 'YARA-L 2.0 binds tightly to UDM principal/target noun hierarchy.',
  },
] as const;

export const PIPELINE_PRESET_CATALOG: readonly PipelinePresetDescriptor[] = [
  {
    pipelineKey: 'windows_splunk_cim',
    label: 'Windows / Splunk CIM',
    description: 'Maps Sigma detection fields into Splunk Common Information Model fields.',
    fieldMappings: {
      targetAsset: 'dest',
      sourceHost: 'src',
      actorLabel: 'user',
      action: 'action',
      outcome: 'status',
      summary: '_raw',
      CommandLine: 'Processes.process',
      ParentImage: 'Processes.parent_process',
      Image: 'Processes.process_name',
    },
  },
  {
    pipelineKey: 'sysmon_to_asim',
    label: 'Sentinel ASIM / Sysmon',
    description: 'Maps Sigma fields into Microsoft Sentinel Advanced Security Information Model.',
    fieldMappings: {
      targetAsset: 'TargetHostname',
      sourceHost: 'SrcHostname',
      actorLabel: 'ActorUsername',
      action: 'EventType',
      outcome: 'EventResult',
      summary: 'EventMessage',
      CommandLine: 'ActingProcessCommandLine',
      Image: 'TargetProcessName',
    },
  },
  {
    pipelineKey: 'linux_audit_ecs',
    label: 'Elastic Common Schema (ECS)',
    description: 'Maps Sigma fields into Elastic Common Schema 8.x.',
    fieldMappings: {
      targetAsset: 'file.path',
      sourceHost: 'host.name',
      actorLabel: 'user.name',
      action: 'event.action',
      outcome: 'event.outcome',
      summary: 'message',
      CommandLine: 'process.command_line',
      Image: 'process.executable',
    },
  },
  {
    pipelineKey: 'qradar_leef',
    label: 'IBM QRadar LEEF',
    description: 'Maps Sigma fields to QRadar LEEF standard & custom property names.',
    fieldMappings: {
      targetAsset: 'dstHost',
      sourceHost: 'srcHost',
      actorLabel: 'usrName',
      action: 'eventName',
      outcome: 'sev',
      summary: 'payload',
      CommandLine: 'cmdLine',
    },
  },
  {
    pipelineKey: 'secops_udm',
    label: 'Google SecOps UDM',
    description: 'Maps Sigma fields into Google SecOps Unified Data Model.',
    fieldMappings: {
      targetAsset: 'target.hostname',
      sourceHost: 'principal.hostname',
      actorLabel: 'principal.user.userid',
      action: 'metadata.product_event_type',
      outcome: 'security_result.action',
      summary: 'metadata.description',
      CommandLine: 'target.process.command_line',
      Image: 'target.process.file.full_path',
    },
  },
  {
    pipelineKey: 'raw_sigma_fields',
    label: 'Unmapped / Raw Sigma Fields',
    description: 'Passes Sigma field names unchanged; flags unmapped fields in semantic gaps.',
    fieldMappings: {},
  },
];

export interface SemanticGapEntry {
  code: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  field: string;
  message: string;
}

export type ArtifactValidationStatus = 'VALIDATED' | 'WARNINGS' | 'FAILED';
export type ArtifactApprovalStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
export type ArtifactDeploymentStatus = 'NOT_DEPLOYED' | 'DEPLOYED' | 'DRIFT_FLAGGED' | 'ROLLED_BACK';

export interface SigmaTranspiledArtifact {
  id: string;
  tenantId: string;
  parentRuleId: string;
  parentRuleCode: string;
  parentRuleVersion: string;
  parentRuleDigestSha256: string;
  targetKey: SiemTargetKey;
  pipelineKey: PipelinePresetKey;
  fieldMapping: Record<string, string>;
  transpiledQuery: string;
  semanticGaps: SemanticGapEntry[];
  warnings: string[];
  backendPackage: string;
  backendVersion: string;
  validationStatus: ArtifactValidationStatus;
  testRunId: string | null;
  testReportSha256: string | null;
  testPassed: boolean;
  authorUid: string;
  reviewerUid: string | null;
  approvalStatus: ArtifactApprovalStatus;
  reviewNotes: string | null;
  reviewedAtIso: string | null;
  deployedByUid: string | null;
  deployedAtIso: string | null;
  deploymentStatus: ArtifactDeploymentStatus;
  createdAtIso: string;
  updatedAtIso: string;
  // Computed live against DetectionRuleStoreService
  versionDriftDetected?: boolean;
  liveParentRuleVersion?: string | null;
  liveParentRuleDigestSha256?: string | null;
}

export interface TranspilationAuditEvent {
  id: string;
  tenantId: string;
  artifactId: string | null;
  occurredAtIso: string;
  eventType: string;
  actorUid: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

export interface WorkerBackendProbeEntry {
  available: boolean;
  package: string;
  installedVersion: string | null;
  backendSymbol: string | null;
  license: string;
}

export interface PySigmaRuntimeProbe {
  ok: boolean;
  pythonVersion: string;
  pyyamlAvailable: boolean;
  pysigmaCoreAvailable: boolean;
  pysigmaVersion: string | null;
  allBackendsAvailable: boolean;
  missingPackages: string[];
  backends: Partial<Record<SiemTargetKey, WorkerBackendProbeEntry>>;
  checkedAtIso: string;
  workerPath: string;
}

export interface WorkerRunInput {
  mode: 'probe' | 'transpile';
  payload?: {
    sigmaYaml: string;
    targetKey: SiemTargetKey;
    pipelineKey: PipelinePresetKey;
    fieldMappingOverrides: Record<string, string>;
  };
}

export interface WorkerRunOutput {
  ok: boolean;
  errorCode?: string;
  message?: string;
  missingPackages?: string[];
  pythonVersion?: string;
  pyyamlAvailable?: boolean;
  pysigmaCoreAvailable?: boolean;
  pysigmaVersion?: string | null;
  allBackendsAvailable?: boolean;
  backends?: Partial<Record<SiemTargetKey, WorkerBackendProbeEntry>>;
  targetKey?: SiemTargetKey;
  pipelineKey?: PipelinePresetKey;
  backendPackage?: string;
  backendVersion?: string;
  transpiledQuery?: string;
  effectiveFieldMapping?: Record<string, string>;
  semanticGaps?: SemanticGapEntry[];
  warnings?: string[];
}

export type WorkerRunnerFn = (input: WorkerRunInput) => Promise<WorkerRunOutput>;

interface TranspilationStoreState {
  version: number;
  artifacts: SigmaTranspiledArtifact[];
  auditEvents: TranspilationAuditEvent[];
}

export class TranspilationDomainError extends Error {
  public readonly statusCode: number;
  public readonly typeSlug: string;

  constructor(statusCode: number, typeSlug: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.typeSlug = typeSlug;
  }
}

const MAX_SIGMA_YAML_BYTES = 32 * 1024;
const WORKER_TIMEOUT_MS = 5000;
const WORKER_MAX_STDOUT_BYTES = 1024 * 1024;
const WORKER_MAX_STDERR_BYTES = 64 * 1024;
const GENESIS_HASH = '0'.repeat(64);
const UNSAFE_YAML_TAG_RE = /(^|\s)(!!python|!python|!tag:|!<|!!js|!!binary\s)/im;

function computeSha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function resolvePySigmaPythonBinary(): string {
  const configured = process.env.GOVSHIELD_PYSIGMA_PYTHON?.trim();
  if (configured) return configured;
  const candidates = [
    '/opt/pysigma-venv/bin/python3',
    path.resolve(process.cwd(), '.venv-pysigma', 'bin', 'python3'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'python3';
}

export function defaultPySigmaWorkerRunner(workerScriptPath: string): WorkerRunnerFn {
  return (input: WorkerRunInput) =>
    new Promise<WorkerRunOutput>((resolve, reject) => {
      const pythonBin = resolvePySigmaPythonBinary();
      const args = [workerScriptPath, '--mode', input.mode];
      const safeEnv: NodeJS.ProcessEnv = {
        PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
        PYTHONDONTWRITEBYTECODE: '1',
        PYTHONUNBUFFERED: '1',
      };

      const child = spawn(pythonBin, args, {
        shell: false,
        env: safeEnv,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          child.kill('SIGKILL');
          reject(
            new TranspilationDomainError(
              504,
              'pysigma-worker-timeout',
              `Isolated pySigma worker exceeded ${WORKER_TIMEOUT_MS}ms timeout.`,
            ),
          );
        }
      }, WORKER_TIMEOUT_MS);

      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
        if (Buffer.byteLength(stdout, 'utf8') > WORKER_MAX_STDOUT_BYTES && !settled) {
          settled = true;
          clearTimeout(timer);
          child.kill('SIGKILL');
          reject(
            new TranspilationDomainError(
              502,
              'pysigma-worker-output-limit',
              'pySigma worker output exceeded 1 MiB safety limit.',
            ),
          );
        }
      });

      child.stderr.on('data', (chunk: Buffer) => {
        if (Buffer.byteLength(stderr, 'utf8') >= WORKER_MAX_STDERR_BYTES) {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            child.kill('SIGKILL');
            reject(
              new TranspilationDomainError(
                502,
                'pysigma-worker-stderr-limit',
                'pySigma worker stderr exceeded 64 KiB safety limit.',
              ),
            );
          }
          return;
        }
        stderr += chunk.toString('utf8').slice(0, WORKER_MAX_STDERR_BYTES);
      });

      child.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(
            new TranspilationDomainError(
              503,
              'pysigma-runtime-unavailable',
              `Unable to launch Python pySigma worker (${pythonBin}): ${err.message}`,
            ),
          );
        }
      });

      child.on('close', (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!stdout.trim()) {
          reject(
            new TranspilationDomainError(
              502,
              'pysigma-worker-failed',
              `pySigma worker exited (${code}) with empty output. ${stderr.slice(0, 300)}`,
            ),
          );
          return;
        }
        try {
          resolve(JSON.parse(stdout) as WorkerRunOutput);
        } catch (err) {
          reject(
            new TranspilationDomainError(
              502,
              'pysigma-worker-malformed',
              `pySigma worker returned invalid JSON: ${err instanceof Error ? err.message : 'parse error'}`,
            ),
          );
        }
      });

      if (input.mode === 'transpile') {
        const serialized = JSON.stringify(input.payload ?? {});
        child.stdin.write(serialized, 'utf8');
      }
      child.stdin.end();
    });
}

export class MultiSiemTranspilationService {
  private readonly storePath: string;
  private readonly workerScriptPath: string;
  private readonly workerRunner: WorkerRunnerFn;
  private readonly ruleStoreOverride?: {
    listRules: (tenantId: string) => DetectionRuleStoredRecord[];
    listTestRuns: (tenantId: string, ruleId?: string) => Array<{
      id: string;
      ruleId: string;
      ruleDigestSha256: string;
      passed: boolean;
      testReportSha256: string;
    }>;
  };
  private state: TranspilationStoreState;

  constructor(options?: {
    baseDir?: string;
    workerScriptPath?: string;
    workerRunner?: WorkerRunnerFn;
    ruleStore?: {
      listRules: (tenantId: string) => DetectionRuleStoredRecord[];
      listTestRuns: (tenantId: string, ruleId?: string) => Array<{
        id: string;
        ruleId: string;
        ruleDigestSha256: string;
        passed: boolean;
        testReportSha256: string;
      }>;
    };
  }) {
    const dataDir =
      options?.baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(dataDir, { recursive: true });
    this.storePath = path.join(dataDir, 'transpilation-store.json');
    this.workerScriptPath =
      options?.workerScriptPath ||
      path.resolve(process.cwd(), 'services', 'pysigma_worker', 'transpile_worker.py');
    this.workerRunner = options?.workerRunner || defaultPySigmaWorkerRunner(this.workerScriptPath);
    this.ruleStoreOverride = options?.ruleStore;
    this.state = this.loadState();
  }

  private getRuleStore() {
    return this.ruleStoreOverride || detectionStoreService;
  }

  private loadState(): TranspilationStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<TranspilationStoreState>;
        return {
          version: 1,
          artifacts: Array.isArray(parsed.artifacts) ? parsed.artifacts : [],
          auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
        };
      }
    } catch {
      // Fallback to clean state
    }
    const clean: TranspilationStoreState = {
      version: 1,
      artifacts: [],
      auditEvents: [],
    };
    this.persistState(clean);
    return clean;
  }

  private persistState(next: TranspilationStoreState = this.state): void {
    const tmpPath = `${this.storePath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
  }

  private async tryPgSync(
    tenantId: string,
    operationName: string,
    fn: (query: (sql: string, params: readonly unknown[]) => Promise<unknown>) => Promise<void>,
  ): Promise<void> {
    if (!pgClientManager.isConfigured()) return;
    try {
      await pgClientManager.withTenantTransaction(tenantId, async (client) => {
        await fn((sql, params) => client.query(sql, params as unknown[]));
      });
    } catch (err) {
      if (process.env.GOVSHIELD_REQUIRE_PG === 'true') {
        throw new TranspilationDomainError(
          503,
          'pg-sync-failed',
          `PostgreSQL sync (${operationName}) failed: ${err instanceof Error ? err.message : 'db error'}`,
        );
      }
    }
  }

  private appendAuditEvent(params: {
    tenantId: string;
    artifactId: string | null;
    eventType: string;
    actorUid: string;
    detail: string;
  }): TranspilationAuditEvent {
    const prevHash =
      this.state.auditEvents.length > 0
        ? this.state.auditEvents[this.state.auditEvents.length - 1].entryHash
        : GENESIS_HASH;
    const occurredAtIso = new Date().toISOString();
    const id = `txaudit_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const entryHash = computeSha256(
      JSON.stringify({
        id,
        tenantId: params.tenantId,
        artifactId: params.artifactId,
        occurredAtIso,
        eventType: params.eventType,
        actorUid: params.actorUid,
        detail: params.detail,
        prevHash,
      }),
    );
    const evt: TranspilationAuditEvent = {
      id,
      tenantId: params.tenantId,
      artifactId: params.artifactId,
      occurredAtIso,
      eventType: params.eventType,
      actorUid: params.actorUid,
      detail: params.detail,
      prevHash,
      entryHash,
    };
    this.state.auditEvents.push(evt);
    this.persistState();

    void this.tryPgSync(params.tenantId, 'append_transpilation_audit', async (query) => {
      await query(
        `INSERT INTO soc.siem_transpilation_audit_events (
           id, tenant_key, artifact_id, occurred_at, event_type, actor_uid, detail, prev_hash, entry_hash
         ) VALUES ($1, $2, $3, $4::timestamptz, $5, $6, $7, $8, $9)`,
        [
          evt.id,
          evt.tenantId,
          evt.artifactId,
          evt.occurredAtIso,
          evt.eventType,
          evt.actorUid,
          evt.detail,
          evt.prevHash,
          evt.entryHash,
        ],
      );
    });

    return evt;
  }

  public verifyAuditChain(): { valid: boolean; totalEvents: number; brokenAtId?: string } {
    let expectedPrev = GENESIS_HASH;
    for (const evt of this.state.auditEvents) {
      if (evt.prevHash !== expectedPrev) {
        return { valid: false, totalEvents: this.state.auditEvents.length, brokenAtId: evt.id };
      }
      const recomputed = computeSha256(
        JSON.stringify({
          id: evt.id,
          tenantId: evt.tenantId,
          artifactId: evt.artifactId,
          occurredAtIso: evt.occurredAtIso,
          eventType: evt.eventType,
          actorUid: evt.actorUid,
          detail: evt.detail,
          prevHash: evt.prevHash,
        }),
      );
      if (recomputed !== evt.entryHash) {
        return { valid: false, totalEvents: this.state.auditEvents.length, brokenAtId: evt.id };
      }
      expectedPrev = evt.entryHash;
    }
    return { valid: true, totalEvents: this.state.auditEvents.length };
  }

  public listTargetCatalog() {
    return {
      targets: SIEM_TARGET_CATALOG,
      pipelines: PIPELINE_PRESET_CATALOG,
    };
  }

  public async probeRuntime(): Promise<PySigmaRuntimeProbe> {
    const out = await this.workerRunner({ mode: 'probe' });
    return {
      ok: Boolean(out.ok),
      pythonVersion: out.pythonVersion || 'unknown',
      pyyamlAvailable: Boolean(out.pyyamlAvailable),
      pysigmaCoreAvailable: Boolean(out.pysigmaCoreAvailable),
      pysigmaVersion: out.pysigmaVersion ?? null,
      allBackendsAvailable: Boolean(out.allBackendsAvailable),
      missingPackages: Array.isArray(out.missingPackages) ? out.missingPackages : [],
      backends: out.backends ?? {},
      checkedAtIso: new Date().toISOString(),
      workerPath: this.workerScriptPath,
    };
  }

  private enrichArtifactWithParentState(
    artifact: SigmaTranspiledArtifact,
    parentRule: DetectionRuleStoredRecord | undefined,
  ): SigmaTranspiledArtifact {
    const versionDriftDetected = parentRule
      ? parentRule.ruleDigestSha256 !== artifact.parentRuleDigestSha256 ||
        parentRule.version !== artifact.parentRuleVersion
      : true;
    return {
      ...artifact,
      versionDriftDetected,
      liveParentRuleVersion: parentRule?.version ?? null,
      liveParentRuleDigestSha256: parentRule?.ruleDigestSha256 ?? null,
    };
  }

  public listArtifacts(tenantId: string, ruleId?: string): SigmaTranspiledArtifact[] {
    const rules = this.getRuleStore().listRules(tenantId);
    const ruleMap = new Map(rules.map((r) => [r.id, r]));
    return this.state.artifacts
      .filter((a) => a.tenantId === tenantId && (!ruleId || a.parentRuleId === ruleId))
      .map((a) => this.enrichArtifactWithParentState(a, ruleMap.get(a.parentRuleId)))
      .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
  }

  public listAuditEvents(tenantId: string, limit = 50): {
    events: TranspilationAuditEvent[];
    auditChain: { valid: boolean; totalEvents: number; brokenAtId?: string };
  } {
    const clamped = Math.max(1, Math.min(200, Math.trunc(limit)));
    const filtered = this.state.auditEvents
      .filter((e) => e.tenantId === tenantId)
      .slice(-clamped)
      .reverse();
    return {
      events: filtered,
      auditChain: this.verifyAuditChain(),
    };
  }

  private findLatestPassingTestRun(tenantId: string, ruleId: string, digestSha256: string) {
    const runs = this.getRuleStore().listTestRuns(tenantId, ruleId);
    return (
      runs.find((r) => r.ruleId === ruleId && r.ruleDigestSha256 === digestSha256 && r.passed) ?? null
    );
  }

  public async transpileRule(params: {
    tenantId: string;
    ruleId: string;
    targets: SiemTargetKey[];
    pipelineKey?: PipelinePresetKey;
    fieldMappingOverrides?: Record<string, string>;
    actorUid: string;
  }): Promise<{
    artifacts: SigmaTranspiledArtifact[];
    failedTargets: Array<{ targetKey: SiemTargetKey; errorCode: string; message: string; semanticGaps: SemanticGapEntry[] }>;
  }> {
    const rules = this.getRuleStore().listRules(params.tenantId);
    const parentRule = rules.find((r) => r.id === params.ruleId && r.tenantId === params.tenantId);
    if (!parentRule) {
      throw new TranspilationDomainError(
        404,
        'parent-rule-not-found',
        `Detection rule '${params.ruleId}' not found in tenant '${params.tenantId}'.`,
      );
    }

    const yamlBytes = Buffer.byteLength(parentRule.sigmaYaml, 'utf8');
    if (yamlBytes > MAX_SIGMA_YAML_BYTES) {
      throw new TranspilationDomainError(
        400,
        'yaml-size-exceeded',
        `Sigma YAML exceeds 32 KiB security limit (${yamlBytes} bytes).`,
      );
    }
    if (UNSAFE_YAML_TAG_RE.test(parentRule.sigmaYaml)) {
      throw new TranspilationDomainError(
        400,
        'yaml-safety-violation',
        'Unsafe YAML tag rejected prior to worker execution.',
      );
    }

    const uniqueTargets = Array.from(new Set(params.targets));
    if (uniqueTargets.length === 0) {
      throw new TranspilationDomainError(400, 'validation-error', 'Select at least one SIEM target.');
    }

    const passingRun = this.findLatestPassingTestRun(
      params.tenantId,
      parentRule.id,
      parentRule.ruleDigestSha256,
    );

    const createdArtifacts: SigmaTranspiledArtifact[] = [];
    const failedTargets: Array<{
      targetKey: SiemTargetKey;
      errorCode: string;
      message: string;
      semanticGaps: SemanticGapEntry[];
    }> = [];

    for (const targetKey of uniqueTargets) {
      const targetSpec = SIEM_TARGET_CATALOG.find((t) => t.targetKey === targetKey);
      if (!targetSpec) {
        throw new TranspilationDomainError(400, 'unsupported-target', `Unsupported target '${targetKey}'.`);
      }
      const pipelineKey = params.pipelineKey || targetSpec.defaultPipelineKey;

      const workerOut = await this.workerRunner({
        mode: 'transpile',
        payload: {
          sigmaYaml: parentRule.sigmaYaml,
          targetKey,
          pipelineKey,
          fieldMappingOverrides: params.fieldMappingOverrides ?? {},
        },
      });

      if (!workerOut.ok) {
        if (workerOut.errorCode === 'PYSIGMA_RUNTIME_UNAVAILABLE') {
          throw new TranspilationDomainError(
            503,
            'pysigma-runtime-unavailable',
            workerOut.message ||
              `Official pySigma package '${targetSpec.pysigmaPackage}' is unavailable in this Python runtime.`,
          );
        }
        if (workerOut.errorCode === 'YAML_SAFETY_VIOLATION' || workerOut.errorCode === 'YAML_SIZE_EXCEEDED') {
          throw new TranspilationDomainError(
            400,
            workerOut.errorCode.toLowerCase().replace(/_/g, '-'),
            workerOut.message || 'Unsafe or oversized Sigma YAML rejected.',
          );
        }
        failedTargets.push({
          targetKey,
          errorCode: workerOut.errorCode || 'PYSIGMA_CONVERSION_ERROR',
          message: workerOut.message || `Conversion failed for ${targetKey}.`,
          semanticGaps: workerOut.semanticGaps ?? [],
        });
        this.appendAuditEvent({
          tenantId: params.tenantId,
          artifactId: null,
          eventType: 'TRANSPILATION_FAILED',
          actorUid: params.actorUid,
          detail: `${parentRule.ruleCode} v${parentRule.version} -> ${targetKey} failed: ${workerOut.errorCode}`,
        });
        continue;
      }

      const semanticGaps = Array.isArray(workerOut.semanticGaps) ? workerOut.semanticGaps : [];
      const warnings = Array.isArray(workerOut.warnings) ? workerOut.warnings : [];
      const nowIso = new Date().toISOString();
      const artifactId = `txart_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      const artifact: SigmaTranspiledArtifact = {
        id: artifactId,
        tenantId: params.tenantId,
        parentRuleId: parentRule.id,
        parentRuleCode: parentRule.ruleCode,
        parentRuleVersion: parentRule.version,
        parentRuleDigestSha256: parentRule.ruleDigestSha256,
        targetKey,
        pipelineKey,
        fieldMapping: workerOut.effectiveFieldMapping ?? {},
        transpiledQuery: workerOut.transpiledQuery || '',
        semanticGaps,
        warnings,
        backendPackage: workerOut.backendPackage || targetSpec.pysigmaPackage,
        backendVersion: workerOut.backendVersion || 'unknown',
        validationStatus: semanticGaps.length > 0 ? 'WARNINGS' : 'VALIDATED',
        testRunId: passingRun?.id ?? null,
        testReportSha256: passingRun?.testReportSha256 ?? null,
        testPassed: Boolean(passingRun?.passed),
        authorUid: params.actorUid,
        reviewerUid: null,
        approvalStatus: 'DRAFT',
        reviewNotes: null,
        reviewedAtIso: null,
        deployedByUid: null,
        deployedAtIso: null,
        deploymentStatus: 'NOT_DEPLOYED',
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
        versionDriftDetected: false,
        liveParentRuleVersion: parentRule.version,
        liveParentRuleDigestSha256: parentRule.ruleDigestSha256,
      };

      this.state.artifacts.push(artifact);
      this.persistState();
      this.appendAuditEvent({
        tenantId: params.tenantId,
        artifactId: artifact.id,
        eventType: 'ARTIFACT_TRANSPILED',
        actorUid: params.actorUid,
        detail: `${parentRule.ruleCode} v${parentRule.version} (${parentRule.ruleDigestSha256.slice(0, 12)}) -> ${targetKey} [${artifact.validationStatus}, ${semanticGaps.length} gaps]`,
      });

      void this.tryPgSync(params.tenantId, 'insert_transpiled_artifact', async (query) => {
        await query(
          `INSERT INTO soc.sigma_transpiled_artifacts (
             id, tenant_key, parent_rule_id, parent_rule_code, parent_rule_version,
             parent_rule_digest_sha256, target_key, pipeline_key, field_mapping_json,
             transpiled_query, semantic_gaps_json, warnings_json, backend_package, backend_version,
             validation_status, test_run_id, test_report_sha256, test_passed, author_uid,
             approval_status, deployment_status, created_at, updated_at
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11::jsonb, $12::jsonb,
             $13, $14, $15, $16, $17, $18, $19, $20, $21, $22::timestamptz, $23::timestamptz
           )`,
          [
            artifact.id,
            artifact.tenantId,
            artifact.parentRuleId,
            artifact.parentRuleCode,
            artifact.parentRuleVersion,
            artifact.parentRuleDigestSha256,
            artifact.targetKey,
            artifact.pipelineKey,
            JSON.stringify(artifact.fieldMapping),
            artifact.transpiledQuery,
            JSON.stringify(artifact.semanticGaps),
            JSON.stringify(artifact.warnings),
            artifact.backendPackage,
            artifact.backendVersion,
            artifact.validationStatus,
            artifact.testRunId,
            artifact.testReportSha256,
            artifact.testPassed,
            artifact.authorUid,
            artifact.approvalStatus,
            artifact.deploymentStatus,
            artifact.createdAtIso,
            artifact.updatedAtIso,
          ],
        );
      });

      createdArtifacts.push(artifact);
    }

    return {
      artifacts: createdArtifacts,
      failedTargets,
    };
  }

  public submitForApproval(params: {
    tenantId: string;
    artifactId: string;
    actorUid: string;
  }): SigmaTranspiledArtifact {
    const idx = this.state.artifacts.findIndex(
      (a) => a.id === params.artifactId && a.tenantId === params.tenantId,
    );
    if (idx === -1) {
      throw new TranspilationDomainError(404, 'artifact-not-found', 'Transpiled artifact not found.');
    }
    const current = this.state.artifacts[idx];
    if (current.approvalStatus !== 'DRAFT' && current.approvalStatus !== 'REJECTED') {
      throw new TranspilationDomainError(
        409,
        'invalid-artifact-state',
        `Cannot submit artifact in '${current.approvalStatus}' status.`,
      );
    }
    if (current.validationStatus === 'FAILED') {
      throw new TranspilationDomainError(
        409,
        'validation-failed',
        'Cannot submit a failed transpilation artifact for approval.',
      );
    }

    const parentRule = this.getRuleStore()
      .listRules(params.tenantId)
      .find((r) => r.id === current.parentRuleId);
    if (!parentRule) {
      throw new TranspilationDomainError(404, 'parent-rule-not-found', 'Parent Sigma rule no longer exists.');
    }
    if (
      parentRule.ruleDigestSha256 !== current.parentRuleDigestSha256 ||
      parentRule.version !== current.parentRuleVersion
    ) {
      throw new TranspilationDomainError(
        409,
        'rule-version-drift',
        `Parent Sigma rule updated (${parentRule.version} / ${parentRule.ruleDigestSha256.slice(0, 12)}). Re-transpile from current Sigma YAML before submitting.`,
      );
    }

    const passingRun = this.findLatestPassingTestRun(
      params.tenantId,
      parentRule.id,
      current.parentRuleDigestSha256,
    );
    if (!passingRun) {
      throw new TranspilationDomainError(
        409,
        'missing-passing-test-run',
        'Submission blocked: parent Sigma rule has no passing positive/negative test run for this exact SHA-256 digest.',
      );
    }

    const updated: SigmaTranspiledArtifact = {
      ...current,
      testRunId: passingRun.id,
      testReportSha256: passingRun.testReportSha256,
      testPassed: true,
      approvalStatus: 'PENDING_APPROVAL',
      updatedAtIso: new Date().toISOString(),
    };
    this.state.artifacts[idx] = updated;
    this.persistState();
    this.appendAuditEvent({
      tenantId: params.tenantId,
      artifactId: updated.id,
      eventType: 'ARTIFACT_SUBMITTED_FOR_APPROVAL',
      actorUid: params.actorUid,
      detail: `${updated.parentRuleCode} (${updated.targetKey}) submitted with verified test run ${passingRun.id}`,
    });
    return this.enrichArtifactWithParentState(updated, parentRule);
  }

  public reviewArtifact(params: {
    tenantId: string;
    artifactId: string;
    decision: 'APPROVED' | 'REJECTED';
    reviewNotes: string;
    reviewerUid: string;
  }): SigmaTranspiledArtifact {
    const idx = this.state.artifacts.findIndex(
      (a) => a.id === params.artifactId && a.tenantId === params.tenantId,
    );
    if (idx === -1) {
      throw new TranspilationDomainError(404, 'artifact-not-found', 'Transpiled artifact not found.');
    }
    const current = this.state.artifacts[idx];
    if (current.approvalStatus !== 'PENDING_APPROVAL') {
      throw new TranspilationDomainError(
        409,
        'invalid-artifact-state',
        `Artifact must be in PENDING_APPROVAL state for peer review (current: ${current.approvalStatus}).`,
      );
    }
    if (params.reviewerUid === current.authorUid) {
      throw new TranspilationDomainError(
        403,
        'sod-violation',
        'Four-eyes separation of duties prohibits the artifact author from approving their own transpiled rule.',
      );
    }

    const nowIso = new Date().toISOString();
    const updated: SigmaTranspiledArtifact = {
      ...current,
      approvalStatus: params.decision,
      reviewerUid: params.reviewerUid,
      reviewNotes: params.reviewNotes.trim(),
      reviewedAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    this.state.artifacts[idx] = updated;
    this.persistState();
    this.appendAuditEvent({
      tenantId: params.tenantId,
      artifactId: updated.id,
      eventType: `ARTIFACT_${params.decision}`,
      actorUid: params.reviewerUid,
      detail: `${updated.parentRuleCode} (${updated.targetKey}) ${params.decision}: ${updated.reviewNotes}`,
    });
    const parentRule = this.getRuleStore()
      .listRules(params.tenantId)
      .find((r) => r.id === updated.parentRuleId);
    return this.enrichArtifactWithParentState(updated, parentRule);
  }

  public authorizeDeploy(params: {
    tenantId: string;
    artifactId: string;
    actorUid: string;
    mfaVerified: boolean;
  }): SigmaTranspiledArtifact {
    if (!params.mfaVerified) {
      throw new TranspilationDomainError(
        403,
        'mfa-required',
        'Privileged MFA verification is required before deploying a multi-SIEM detection rule.',
      );
    }
    const idx = this.state.artifacts.findIndex(
      (a) => a.id === params.artifactId && a.tenantId === params.tenantId,
    );
    if (idx === -1) {
      throw new TranspilationDomainError(404, 'artifact-not-found', 'Transpiled artifact not found.');
    }
    const current = this.state.artifacts[idx];
    if (current.approvalStatus !== 'APPROVED') {
      throw new TranspilationDomainError(
        409,
        'approval-required',
        'Deployment blocked: four-eyes peer approval is required prior to SIEM deployment.',
      );
    }
    if (!current.testPassed) {
      throw new TranspilationDomainError(
        409,
        'missing-passing-test-run',
        'Deployment blocked: linked passing positive/negative test run is required.',
      );
    }

    const parentRule = this.getRuleStore()
      .listRules(params.tenantId)
      .find((r) => r.id === current.parentRuleId);
    if (!parentRule) {
      throw new TranspilationDomainError(404, 'parent-rule-not-found', 'Parent Sigma rule not found.');
    }
    if (
      parentRule.ruleDigestSha256 !== current.parentRuleDigestSha256 ||
      parentRule.version !== current.parentRuleVersion
    ) {
      throw new TranspilationDomainError(
        409,
        'rule-version-drift',
        `Deployment blocked due to parent Sigma version drift (artifact=${current.parentRuleVersion}, live=${parentRule.version}). Re-transpile and re-approve.`,
      );
    }

    const nowIso = new Date().toISOString();
    const updated: SigmaTranspiledArtifact = {
      ...current,
      deployedByUid: params.actorUid,
      deployedAtIso: nowIso,
      deploymentStatus: 'DEPLOYED',
      updatedAtIso: nowIso,
    };
    this.state.artifacts[idx] = updated;
    this.persistState();
    this.appendAuditEvent({
      tenantId: params.tenantId,
      artifactId: updated.id,
      eventType: 'ARTIFACT_DEPLOYED',
      actorUid: params.actorUid,
      detail: `Authorized MFA deploy: ${updated.parentRuleCode} v${updated.parentRuleVersion} -> ${updated.targetKey}`,
    });
    return this.enrichArtifactWithParentState(updated, parentRule);
  }

  public getSocCoverageOverview(tenantId: string) {
    const rules = this.getRuleStore().listRules(tenantId);
    const artifacts = this.listArtifacts(tenantId);
    const artifactsByRule = new Map<string, SigmaTranspiledArtifact[]>();
    for (const art of artifacts) {
      const list = artifactsByRule.get(art.parentRuleId) ?? [];
      list.push(art);
      artifactsByRule.set(art.parentRuleId, list);
    }

    const coverageRows = rules.map((rule) => {
      const ruleArtifacts = artifactsByRule.get(rule.id) ?? [];
      const targets: Partial<
        Record<
          SiemTargetKey,
          {
            artifactId: string;
            approvalStatus: ArtifactApprovalStatus;
            deploymentStatus: ArtifactDeploymentStatus;
            versionDriftDetected: boolean;
            semanticGapCount: number;
            parentRuleVersion: string;
          }
        >
      > = {};
      for (const art of ruleArtifacts) {
        if (!targets[art.targetKey]) {
          targets[art.targetKey] = {
            artifactId: art.id,
            approvalStatus: art.approvalStatus,
            deploymentStatus: art.deploymentStatus,
            versionDriftDetected: Boolean(art.versionDriftDetected),
            semanticGapCount: art.semanticGaps.length,
            parentRuleVersion: art.parentRuleVersion,
          };
        }
      }
      return {
        ruleId: rule.id,
        ruleCode: rule.ruleCode,
        version: rule.version,
        titleEn: rule.titleEn,
        severity: rule.severity,
        ruleStatus: rule.status,
        ruleDigestSha256: rule.ruleDigestSha256,
        targets,
      };
    });

    const targetCoverageSummary = SIEM_TARGET_CATALOG.map((t) => {
      const matching = artifacts.filter((a) => a.targetKey === t.targetKey);
      return {
        targetKey: t.targetKey,
        siemVendor: t.siemVendor,
        queryLanguage: t.queryLanguage,
        priorityTier: t.priorityTier,
        totalArtifacts: matching.length,
        deployedCount: matching.filter((a) => a.deploymentStatus === 'DEPLOYED' && !a.versionDriftDetected).length,
        driftedCount: matching.filter((a) => a.versionDriftDetected).length,
      };
    });

    return {
      tenantId,
      totalRules: rules.length,
      totalArtifacts: artifacts.length,
      deployedArtifactsCount: artifacts.filter((a) => a.deploymentStatus === 'DEPLOYED').length,
      driftedArtifactsCount: artifacts.filter((a) => a.versionDriftDetected).length,
      artifactsWithSemanticGapsCount: artifacts.filter((a) => a.semanticGaps.length > 0).length,
      targetCoverageSummary,
      coverageRows,
    };
  }
}

export const multiSiemTranspilationService = new MultiSiemTranspilationService();
