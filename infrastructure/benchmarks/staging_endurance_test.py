#!/usr/bin/env python3
"""
GovShield AI Technologies — Repeatable Staging Load, Burst & Endurance Harness (Phase 7)

Measures HTTP throughput (RPS), latency percentiles (p50, p95, p99, max), HTTP status
distribution, error rate, burst resilience, and post-burst recovery against a live
staging or local preview endpoint using Python 3 stdlib only (zero external dependencies).

Usage examples:
  # Local 3-second dev-server smoke check (NOT a staging/production endurance proof)
  python3 infrastructure/benchmarks/staging_endurance_test.py \
    --base-url http://127.0.0.1:3000 --duration-seconds 3 --concurrency 10

  # 60-minute controlled staging endurance + burst test
  python3 infrastructure/benchmarks/staging_endurance_test.py \
    --base-url https://staging-api.govshield.local \
    --duration-seconds 3600 --concurrency 50 --burst-multiplier 2 \
    --mode api_mixed --bearer-token "$GOVSHIELD_STAGING_TOKEN" \
    --output-json /tmp/staging-endurance-report.json
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import math
import statistics
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from typing import Any


def _percentile(sorted_values: list[float], pct: float) -> float:
    if not sorted_values:
        return 0.0
    if len(sorted_values) == 1:
        return round(sorted_values[0], 3)
    idx = (len(sorted_values) - 1) * (pct / 100.0)
    lo = math.floor(idx)
    hi = math.ceil(idx)
    if lo == hi:
        return round(sorted_values[lo], 3)
    frac = idx - lo
    return round(sorted_values[lo] + (sorted_values[hi] - sorted_values[lo]) * frac, 3)


def _single_request(url: str, headers: dict[str, str], timeout: float) -> tuple[int, float, str | None]:
    req = urllib.request.Request(url, headers=headers, method="GET")
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp.read()
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            return int(resp.status), elapsed_ms, None
    except urllib.error.HTTPError as exc:
        try:
            exc.read()
        except Exception:
            pass
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        return int(exc.code), elapsed_ms, None
    except Exception as exc:
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        return 0, elapsed_ms, type(exc).__name__


def _run_phase(
    base_url: str,
    paths: list[str],
    headers: dict[str, str],
    duration_seconds: float,
    concurrency: int,
    timeout: float,
) -> dict[str, Any]:
    latencies_ms: list[float] = []
    status_counts: Counter[str] = Counter()
    errors: Counter[str] = Counter()
    deadline = time.perf_counter() + duration_seconds
    start = time.perf_counter()

    def _worker(worker_id: int) -> tuple[list[float], Counter[str], Counter[str]]:
        w_lat: list[float] = []
        w_status: Counter[str] = Counter()
        w_err: Counter[str] = Counter()
        idx = worker_id
        while time.perf_counter() < deadline:
            path = paths[idx % len(paths)]
            idx += 1
            code, ms, err = _single_request(f"{base_url.rstrip('/')}{path}", headers, timeout)
            w_lat.append(ms)
            w_status[str(code)] += 1
            if err is not None:
                w_err[err] += 1
        return w_lat, w_status, w_err

    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:
        futures = [pool.submit(_worker, i) for i in range(concurrency)]
        for fut in concurrent.futures.as_completed(futures):
            w_lat, w_status, w_err = fut.result()
            latencies_ms.extend(w_lat)
            status_counts.update(w_status)
            errors.update(w_err)

    actual_elapsed = max(time.perf_counter() - start, 0.001)
    total = len(latencies_ms)
    sorted_lat = sorted(latencies_ms)
    # Count transport failures (0) and 5xx as server errors; 429 is tracked separately for rate-limit visibility
    server_errors = sum(cnt for code, cnt in status_counts.items() if code == "0" or code.startswith("5"))
    rate_limited = status_counts.get("429", 0)

    return {
        "duration_seconds_actual": round(actual_elapsed, 3),
        "concurrency": concurrency,
        "total_requests": total,
        "rps": round(total / actual_elapsed, 2),
        "server_error_count": server_errors,
        "server_error_rate_pct": round((server_errors / total) * 100.0, 3) if total else 0.0,
        "rate_limited_429_count": rate_limited,
        "latency_ms": {
            "min": round(sorted_lat[0], 3) if sorted_lat else 0.0,
            "mean": round(statistics.fmean(sorted_lat), 3) if sorted_lat else 0.0,
            "p50": _percentile(sorted_lat, 50.0),
            "p95": _percentile(sorted_lat, 95.0),
            "p99": _percentile(sorted_lat, 99.0),
            "max": round(sorted_lat[-1], 3) if sorted_lat else 0.0,
        },
        "status_counts": dict(sorted(status_counts.items())),
        "transport_errors": dict(errors),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="GovShield AI Staging Load & Endurance Test Harness")
    parser.add_argument("--base-url", default="http://127.0.0.1:3000", help="Target base URL")
    parser.add_argument("--duration-seconds", type=float, default=60.0, help="Steady-state duration in seconds (3600 for 60m staging endurance)")
    parser.add_argument("--concurrency", type=int, default=10, help="Steady-state concurrent worker threads")
    parser.add_argument("--burst-multiplier", type=int, default=2, help="Burst concurrency multiplier (1 disables burst phase)")
    parser.add_argument("--burst-seconds", type=float, default=0.0, help="Burst phase duration (defaults to min(30s, duration/3))")
    parser.add_argument("--mode", choices=["health", "fastapi_health", "api_mixed"], default="health", help="Endpoint profile")
    parser.add_argument("--bearer-token", default="", help="Optional OIDC/Firebase Bearer token for authenticated api_mixed mode")
    parser.add_argument("--timeout-seconds", type=float, default=5.0, help="Per-request HTTP timeout")
    parser.add_argument("--max-error-rate-pct", type=float, default=1.0, help="Maximum allowed 5xx/transport error rate percentage")
    parser.add_argument("--output-json", default="", help="Optional file path to write JSON evidence report")
    args = parser.parse_args()

    if args.duration_seconds <= 0 or args.concurrency < 1:
        print("ERROR: --duration-seconds and --concurrency must be positive.", file=sys.stderr)
        return 2

    headers = {"Accept": "application/json", "User-Agent": "GovShield-Endurance-Harness/1.0"}
    if args.bearer_token:
        headers["Authorization"] = f"Bearer {args.bearer_token}"

    if args.mode == "health":
        paths = ["/api/health"]
    elif args.mode == "fastapi_health":
        paths = ["/healthz", "/readyz"]
    else:
        paths = [
            "/api/health",
            "/api/v1/soc/overview",
            "/api/v1/alerts",
            "/api/v1/detection/rules",
            "/api/v1/governance/posture",
        ]

    steady_result = _run_phase(
        base_url=args.base_url,
        paths=paths,
        headers=headers,
        duration_seconds=args.duration_seconds,
        concurrency=args.concurrency,
        timeout=args.timeout_seconds,
    )

    burst_result: dict[str, Any] | None = None
    if args.burst_multiplier > 1:
        burst_dur = args.burst_seconds if args.burst_seconds > 0 else min(30.0, max(1.0, args.duration_seconds / 3.0))
        burst_result = _run_phase(
            base_url=args.base_url,
            paths=paths,
            headers=headers,
            duration_seconds=burst_dur,
            concurrency=args.concurrency * args.burst_multiplier,
            timeout=args.timeout_seconds,
        )

    # Post-burst recovery health check
    rec_code, rec_ms, rec_err = _single_request(f"{args.base_url.rstrip('/')}/api/health", headers, args.timeout_seconds)
    recovery_ok = rec_code == 200 and rec_err is None

    scope_label = (
        "STAGING_60M_ENDURANCE"
        if args.duration_seconds >= 3600 and "127.0.0.1" not in args.base_url and "localhost" not in args.base_url
        else "LOCAL_OR_SHORT_SMOKE_NOT_STAGING_ENDURANCE"
    )

    report = {
        "executed_at_utc": datetime.now(timezone.utc).isoformat(),
        "classification": scope_label,
        "target_base_url": args.base_url,
        "mode": args.mode,
        "steady_state": steady_result,
        "burst_phase": burst_result,
        "post_burst_recovery": {
            "http_status": rec_code,
            "latency_ms": round(rec_ms, 3),
            "error": rec_err,
            "healthy": recovery_ok,
        },
        "gate_thresholds": {
            "max_server_error_rate_pct": args.max_error_rate_pct,
            "steady_passed": steady_result["server_error_rate_pct"] <= args.max_error_rate_pct,
            "burst_passed": (burst_result is None) or (burst_result["server_error_rate_pct"] <= args.max_error_rate_pct),
            "recovery_passed": recovery_ok,
        },
    }

    encoded = json.dumps(report, indent=2)
    print(encoded)
    if args.output_json:
        with open(args.output_json, "w", encoding="utf-8") as fh:
            fh.write(encoded + "\n")

    passed = (
        report["gate_thresholds"]["steady_passed"]
        and report["gate_thresholds"]["burst_passed"]
        and report["gate_thresholds"]["recovery_passed"]
    )
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
