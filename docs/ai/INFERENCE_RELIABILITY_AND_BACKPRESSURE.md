# Inference Reliability, Caching & Backpressure

- **Tenant-Isolated Cache:** `services/api/app/ai/cache.py`
  - Keyed by SHA-256 of `(tenant_id, model_id, model_version, prompt_version, policy_version, retrieval_context_hash, input_hash)`.
  - Poisoning guard refuses to cache injection-flagged, fallback, or non-advisory payloads.
  - Redis/backend outages degrade gracefully to cache misses.
- **GPU Backpressure Controller:** `services/api/app/ai/reliability.py`
  - Bounded concurrency (`max_concurrency`), bounded queue (`max_queue_depth`), fail-fast admission control (`BackpressureRejectedError`).
  - Bounded exponential retries for transient errors (`TimeoutError`, `ConnectionError`), cancellation events, and pluggable GPU VRAM/OOM health probe.
  - **Verification Note:** Unit-tested with simulated OOM/timeout probes; live GPU saturation tests are `BLOCKED` pending NVIDIA/ROCm hardware.
