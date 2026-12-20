// GovShield AI — k6 Sovereign Performance & SLO Benchmark Gate (Phase 10 Stage 14)
// Executes burst readiness checks and verifies fail-closed auth latency under concurrency.
// Run: k6 run -e BASE_URL=http://127.0.0.1:3099 infrastructure/benchmarks/k6-sovereign-slo.js

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '15s', target: 25 },
    { duration: '30s', target: 75 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<400', 'p(99)<800'],
    http_req_failed: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3099';

export default function () {
  const healthRes = http.get(`${BASE_URL}/api/health`);
  check(healthRes, {
    'health returns 200': (r) => r.status === 200,
    'health latency < 400ms': (r) => r.timings.duration < 400,
  });

  const protectedRes = http.get(`${BASE_URL}/api/v1/ai/kill-switch/status`, {
    responseCallback: http.expectedStatuses(401),
  });
  check(protectedRes, {
    'unauthenticated kill-switch fails closed with 401': (r) => r.status === 401,
  });

  sleep(0.2);
}
