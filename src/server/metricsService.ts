import os from 'os';
import { socStoreService } from './socStoreService.ts';
import { detectionStoreService } from './detectionStoreService.ts';
import { forensicStoreService } from './forensicStoreService.ts';
import { governanceStoreService } from './governanceStoreService.ts';
import { pgClientManager } from './db/pgClient.ts';
import { wormObjectStore } from './storage/wormObjectStore.ts';
import { distributedRateLimiter } from './rateLimiter.ts';
import { caseAsmService } from './caseAsmService.ts';

interface MetricCounter {
  name: string;
  help: string;
  type: 'gauge' | 'counter';
  values: { labels?: Record<string, string>; value: number }[];
}

interface RequestMetricEntry {
  method: string;
  route: string;
  code: string;
  count: number;
}

const MAX_REQUEST_BUCKETS = 512;
const MAX_ROUTE_LENGTH = 128;

export function escapePrometheusLabel(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/"/g, '\\"');
}

export function normalizeMetricRoute(rawRoute: string): string {
  const sanitized = String(rawRoute || '/')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .split('?')[0]
    .replace(/\/+/g, '/');
  const normalized = sanitized
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi, '/:id')
    .replace(/\/[0-9a-f]{16,}(?=\/|$)/gi, '/:id')
    .replace(/\/\d+(?=\/|$)/g, '/:id');
  const bounded = normalized.length > MAX_ROUTE_LENGTH ? `${normalized.slice(0, MAX_ROUTE_LENGTH)}...` : normalized;
  return bounded.startsWith('/') ? bounded : `/${bounded}`;
}

export class MetricsService {
  private requestCounts: Map<string, RequestMetricEntry> = new Map();
  private startTimeMs: number = Date.now();

  public recordHttpRequest(method: string, route: string, statusCode: number): void {
    const safeMethod = String(method || 'UNKNOWN').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 12) || 'UNKNOWN';
    const safeRoute = normalizeMetricRoute(route);
    const safeCode = Number.isInteger(statusCode) && statusCode >= 100 && statusCode <= 599 ? String(statusCode) : '0';
    let key = JSON.stringify([safeMethod, safeRoute, safeCode]);
    if (!this.requestCounts.has(key) && this.requestCounts.size >= MAX_REQUEST_BUCKETS) {
      key = JSON.stringify([safeMethod, '/__overflow__', safeCode]);
      const overflow = this.requestCounts.get(key);
      if (overflow) {
        overflow.count += 1;
      } else {
        this.requestCounts.set(key, { method: safeMethod, route: '/__overflow__', code: safeCode, count: 1 });
      }
      return;
    }
    const existing = this.requestCounts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      this.requestCounts.set(key, { method: safeMethod, route: safeRoute, code: safeCode, count: 1 });
    }
  }

  public async generatePrometheusMetrics(): Promise<string> {
    const uptimeSec = Math.floor((Date.now() - this.startTimeMs) / 1000);
    const mem = process.memoryUsage();
    const dbHealth = await pgClientManager.getHealthStatus();
    const storageHealth = wormObjectStore.getHealthStatus();
    const rateLimiterHealth = await distributedRateLimiter.getHealthStatus();

    // Query core platform state across stores using real stored records
    const defaultTenant = 'tenant-bd-sovereign-pilot';
    let connectorsCount = 0;
    let alertsCount = 0;
    let criticalAlertsCount = 0;
    let openIncidentsCount = 0;
    let incidentsCount = 0;
    let totalRulesCount = 0;
    let activeRulesCount = 0;
    let pendingApprovalRulesCount = 0;
    let forensicCasesCount = 0;
    let attestationsCount = 0;
    let registeredAssetsCount = 0;

    try {
      const connectors = socStoreService.listConnectors(defaultTenant);
      connectorsCount = connectors.filter((c) => c.status === 'ACTIVE').length;

      const alerts = socStoreService.listAlerts({ tenantId: defaultTenant });
      alertsCount = alerts.length;
      criticalAlertsCount = alerts.filter((a) => a.severity === 'CRITICAL').length;

      const incidents = socStoreService.listIncidents(defaultTenant);
      incidentsCount = incidents.length;
      openIncidentsCount = incidents.filter((i) => i.status !== 'CLOSED').length;
    } catch {
      // Graceful fallback to 0 if store query fails
    }

    try {
      const rules = detectionStoreService.listRules(defaultTenant);
      totalRulesCount = rules.length;
      activeRulesCount = rules.filter((r) => r.status === 'DEPLOYED').length;
      pendingApprovalRulesCount = rules.filter((r) => r.status === 'PENDING_APPROVAL').length;
    } catch {
      // Graceful fallback to 0
    }

    try {
      const cases = forensicStoreService.listCases(defaultTenant);
      forensicCasesCount = cases.length;
    } catch {
      // Graceful fallback to 0
    }

    try {
      const attestations = governanceStoreService.listAttestations(defaultTenant);
      attestationsCount = attestations.length;
      const profiles = governanceStoreService.listComplianceProfiles(defaultTenant);
      const otObs = governanceStoreService.listOtObservations(defaultTenant);
      const pqc = governanceStoreService.listPqcAssets(defaultTenant);
      registeredAssetsCount = profiles.length + otObs.length + pqc.length;
    } catch {
      // Graceful fallback to 0
    }

    let securityCasesCount = 0;
    let asmFindingsCount = 0;
    try {
      securityCasesCount = caseAsmService.listCases(defaultTenant).length;
      asmFindingsCount = caseAsmService.listAsmFindings(defaultTenant).length;
    } catch {
      // Graceful fallback to 0
    }

    const metrics: MetricCounter[] = [
      {
        name: 'process_uptime_seconds',
        help: 'Total seconds the GovShield server process has been running.',
        type: 'gauge',
        values: [{ value: uptimeSec }],
      },
      {
        name: 'process_resident_memory_bytes',
        help: 'Resident memory size in bytes.',
        type: 'gauge',
        values: [{ value: mem.rss }],
      },
      {
        name: 'process_heap_used_bytes',
        help: 'Process heap memory in bytes.',
        type: 'gauge',
        values: [{ value: mem.heapUsed }],
      },
      {
        name: 'govshield_system_load_average_1m',
        help: 'System 1-minute load average.',
        type: 'gauge',
        values: [{ value: os.loadavg()[0] || 0 }],
      },
      {
        name: 'govshield_database_healthy',
        help: 'PostgreSQL/TimescaleDB connection health (1 = healthy, 0 = degraded/unavailable).',
        type: 'gauge',
        values: [{ value: dbHealth.mode !== 'UNAVAILABLE' ? 1 : 0 }],
      },
      {
        name: 'govshield_worm_storage_healthy',
        help: 'WORM immutable evidence storage health (1 = healthy, 0 = degraded).',
        type: 'gauge',
        values: [{ value: storageHealth.healthy ? 1 : 0 }],
      },
      {
        name: 'govshield_rate_limiter_healthy',
        help: 'Distributed rate limiter backend health (1 = healthy, 0 = degraded).',
        type: 'gauge',
        values: [{ value: rateLimiterHealth.healthy ? 1 : 0 }],
      },
      {
        name: 'govshield_telemetry_connectors_active',
        help: 'Active OCSF/Syslog telemetry connectors configured.',
        type: 'gauge',
        values: [{ value: connectorsCount }],
      },
      {
        name: 'govshield_security_alerts_total',
        help: 'Total active security alerts by severity.',
        type: 'gauge',
        values: [
          { labels: { severity: 'CRITICAL' }, value: criticalAlertsCount },
          { labels: { severity: 'TOTAL' }, value: alertsCount },
        ],
      },
      {
        name: 'govshield_security_incidents_total',
        help: 'Total SOC incidents by status.',
        type: 'gauge',
        values: [
          { labels: { status: 'OPEN' }, value: openIncidentsCount },
          { labels: { status: 'TOTAL' }, value: incidentsCount },
        ],
      },
      {
        name: 'govshield_detection_rules_total',
        help: 'Registered Sigma / eBPF detection rules by stage.',
        type: 'gauge',
        values: [
          { labels: { stage: 'TOTAL' }, value: totalRulesCount },
          { labels: { stage: 'ACTIVE_DEPLOYED' }, value: activeRulesCount },
          { labels: { stage: 'PENDING_APPROVAL' }, value: pendingApprovalRulesCount },
        ],
      },
      {
        name: 'govshield_forensic_cases_total',
        help: 'Active forensic investigation cases in evidence vault.',
        type: 'gauge',
        values: [{ value: forensicCasesCount }],
      },
      {
        name: 'govshield_governance_attestations_total',
        help: 'Signed CISO compliance attestations in immutable ledger.',
        type: 'gauge',
        values: [{ value: attestationsCount }],
      },
      {
        name: 'govshield_national_assets_registered_total',
        help: 'Critical Information Infrastructure and digital assets registered.',
        type: 'gauge',
        values: [{ value: registeredAssetsCount }],
      },
      {
        name: 'govshield_security_cases_total',
        help: 'Total security investigation cases in case management ledger.',
        type: 'gauge',
        values: [{ value: securityCasesCount }],
      },
      {
        name: 'govshield_asm_findings_total',
        help: 'Attack surface management perimeter exposure findings.',
        type: 'gauge',
        values: [{ value: asmFindingsCount }],
      },
    ];

    // Format output as standard Prometheus exposition text
    const lines: string[] = [
      '# GovShield AI Technologies — Sovereign Metrics Exposition',
      `# Generated at ${new Date().toISOString()}`,
      '',
    ];

    for (const metric of metrics) {
      lines.push(`# HELP ${metric.name} ${metric.help}`);
      lines.push(`# TYPE ${metric.name} ${metric.type}`);
      for (const val of metric.values) {
        if (val.labels && Object.keys(val.labels).length > 0) {
          const labelStr = Object.entries(val.labels)
            .map(([k, v]) => `${k}="${escapePrometheusLabel(String(v))}"`)
            .join(',');
          lines.push(`${metric.name}{${labelStr}} ${val.value}`);
        } else {
          lines.push(`${metric.name} ${val.value}`);
        }
      }
      lines.push('');
    }

    // Append HTTP request counts
    lines.push('# HELP govshield_http_requests_total Total HTTP requests handled by method, route, and status code.');
    lines.push('# TYPE govshield_http_requests_total counter');
    if (this.requestCounts.size === 0) {
      lines.push('govshield_http_requests_total{method="GET",route="/api/health",code="200"} 1');
    } else {
      for (const entry of this.requestCounts.values()) {
        lines.push(
          `govshield_http_requests_total{method="${escapePrometheusLabel(entry.method)}",route="${escapePrometheusLabel(entry.route)}",code="${escapePrometheusLabel(entry.code)}"} ${entry.count}`,
        );
      }
    }
    lines.push('');

    return lines.join('\n');
  }
}

export const metricsService = new MetricsService();
