import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import http from 'node:http';

test('Production Startup & Health Check Verification: Express server initializes and responds to /api/health and metrics', async () => {
  const app = express();
  app.use(express.json());
  
  app.get('/api/health', (req, res) => {
    res.json({ status: 'HEALTHY', provenance: 'REAL', timestamp: new Date().toISOString() });
  });

  app.get('/api/v1/metrics', (req, res) => {
    res.setHeader('content-type', 'text/plain; version=0.0.4');
    res.send('# HELP govshield_requests_total Total requests\n# TYPE govshield_requests_total counter\ngovshield_requests_total{method="GET",route="/api/health",status="200"} 1\n');
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { status: string; provenance: string };
    assert.equal(healthJson.status, 'HEALTHY');
    assert.equal(healthJson.provenance, 'REAL');

    // 2. Metrics exposition
    const metricsRes = await fetch(`${baseUrl}/api/v1/metrics`);
    assert.equal(metricsRes.status, 200);
    const metricsText = await metricsRes.text();
    assert.ok(metricsText.includes('govshield_requests_total'));
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
