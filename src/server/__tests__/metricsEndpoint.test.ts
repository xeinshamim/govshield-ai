import assert from 'node:assert/strict';
import test from 'node:test';
import { metricsService } from '../metricsService.ts';

test('Prometheus & OpenMetrics Telemetry Engine: generates valid metric lines and records HTTP requests', async () => {
  // Record some sample traffic
  metricsService.recordHttpRequest('GET', '/api/health', 200);
  metricsService.recordHttpRequest('GET', '/api/v1/siem/connectors', 200);
  metricsService.recordHttpRequest('POST', '/api/v1/soar/dry-run', 403);

  const rawMetrics = await metricsService.generatePrometheusMetrics();

  assert.ok(rawMetrics.includes('# GovShield AI Technologies — Sovereign Metrics Exposition'));
  assert.ok(rawMetrics.includes('# TYPE process_uptime_seconds gauge'));
  assert.ok(rawMetrics.includes('process_uptime_seconds '));
  assert.ok(rawMetrics.includes('govshield_database_healthy '));
  assert.ok(rawMetrics.includes('govshield_worm_storage_healthy '));
  assert.ok(rawMetrics.includes('govshield_rate_limiter_healthy '));
  assert.ok(rawMetrics.includes('govshield_telemetry_connectors_active '));
  assert.ok(rawMetrics.includes('govshield_security_alerts_total{severity="CRITICAL"}'));
  assert.ok(rawMetrics.includes('govshield_http_requests_total{method="GET",route="/api/health",code="200"}'));
  assert.ok(rawMetrics.includes('govshield_http_requests_total{method="POST",route="/api/v1/soar/dry-run",code="403"}'));

  // Ensure no "undefined" or "NaN" metric values were emitted
  assert.equal(rawMetrics.includes('undefined'), false, 'Metrics must never contain undefined values');
  assert.equal(rawMetrics.includes('NaN'), false, 'Metrics must never contain NaN values');
});
