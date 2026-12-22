"""
GovShield AI Technologies — GPU Inference Reliability, Bounded Queue & Backpressure.

Provides:
  - Bounded in-flight concurrency control (protects local GPU VRAM from saturation/OOM)
  - Bounded wait queue with fail-fast admission control (`BackpressureRejectedError`)
  - Bounded retries with exponential backoff for transient errors only
  - Timeout / cancellation token awareness
  - Pluggable GPU memory pressure / OOM health probe interface
  - Lightweight runtime counters (in_flight, rejected, timeouts, retries, latency_ms)
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Callable, Protocol, TypeVar

T = TypeVar("T")


class BackpressureRejectedError(RuntimeError):
    """Raised when the inference queue is saturated or GPU memory pressure exceeds threshold."""


@dataclass(frozen=True)
class GpuHealthStatus:
    healthy: bool
    vram_utilization_ratio: float
    oom_detected: bool
    detail: str = "ok"


class GpuHealthProbe(Protocol):
    def check(self) -> GpuHealthStatus: ...


class DefaultCpuSafeHealthProbe:
    """Default probe when no live NVIDIA/ROCm GPU runtime is attached in the host."""

    def check(self) -> GpuHealthStatus:
        return GpuHealthStatus(
            healthy=True,
            vram_utilization_ratio=0.0,
            oom_detected=False,
            detail="no_gpu_probe_attached",
        )


@dataclass
class ReliabilityMetrics:
    accepted_total: int = 0
    rejected_queue_full_total: int = 0
    rejected_gpu_pressure_total: int = 0
    retries_total: int = 0
    timeouts_total: int = 0
    errors_total: int = 0
    last_latency_ms: float = 0.0
    in_flight: int = 0
    queued: int = 0

    def snapshot(self) -> dict[str, int | float]:
        return {
            "accepted_total": self.accepted_total,
            "rejected_queue_full_total": self.rejected_queue_full_total,
            "rejected_gpu_pressure_total": self.rejected_gpu_pressure_total,
            "retries_total": self.retries_total,
            "timeouts_total": self.timeouts_total,
            "errors_total": self.errors_total,
            "last_latency_ms": round(self.last_latency_ms, 2),
            "in_flight": self.in_flight,
            "queued": self.queued,
        }


class InferenceBackpressureController:
    """Bounded concurrency + bounded queue + retry/timeout admission controller."""

    def __init__(
        self,
        *,
        max_concurrency: int = 4,
        max_queue_depth: int = 16,
        max_retries: int = 1,
        max_vram_ratio: float = 0.92,
        acquire_timeout_seconds: float = 2.0,
        gpu_probe: GpuHealthProbe | None = None,
    ) -> None:
        self._max_concurrency = max(1, max_concurrency)
        self._max_queue_depth = max(0, max_queue_depth)
        self._max_retries = max(0, min(max_retries, 3))
        self._max_vram_ratio = max(0.5, min(max_vram_ratio, 0.99))
        self._acquire_timeout = max(0.05, acquire_timeout_seconds)
        self._gpu_probe = gpu_probe or DefaultCpuSafeHealthProbe()

        self._lock = threading.Lock()
        self._semaphore = threading.BoundedSemaphore(self._max_concurrency)
        self._metrics = ReliabilityMetrics()

    def metrics_snapshot(self) -> dict[str, int | float]:
        with self._lock:
            return self._metrics.snapshot()

    def execute(
        self,
        fn: Callable[[], T],
        *,
        cancelled: threading.Event | None = None,
        retryable_exceptions: tuple[type[BaseException], ...] = (TimeoutError, ConnectionError),
    ) -> T:
        if cancelled is not None and cancelled.is_set():
            raise BackpressureRejectedError("Inference request was cancelled before admission.")

        gpu_status = self._gpu_probe.check()
        if gpu_status.oom_detected or not gpu_status.healthy or gpu_status.vram_utilization_ratio >= self._max_vram_ratio:
            with self._lock:
                self._metrics.rejected_gpu_pressure_total += 1
            raise BackpressureRejectedError(
                f"GPU pressure admission limit reached ({gpu_status.detail}, vram={gpu_status.vram_utilization_ratio:.2f})."
            )

        with self._lock:
            if self._metrics.queued >= self._max_queue_depth:
                self._metrics.rejected_queue_full_total += 1
                raise BackpressureRejectedError(
                    f"AI inference queue saturated (max_queue_depth={self._max_queue_depth})."
                )
            self._metrics.queued += 1

        acquired = False
        try:
            acquired = self._semaphore.acquire(timeout=self._acquire_timeout)
            if not acquired:
                with self._lock:
                    self._metrics.timeouts_total += 1
                raise BackpressureRejectedError("Timed out waiting for inference execution slot.")
        finally:
            with self._lock:
                self._metrics.queued = max(0, self._metrics.queued - 1)

        with self._lock:
            self._metrics.in_flight += 1
            self._metrics.accepted_total += 1

        start = time.perf_counter()
        try:
            attempt = 0
            while True:
                if cancelled is not None and cancelled.is_set():
                    raise BackpressureRejectedError("Inference request was cancelled during execution.")
                try:
                    return fn()
                except retryable_exceptions:
                    if attempt >= self._max_retries:
                        with self._lock:
                            self._metrics.errors_total += 1
                        raise
                    attempt += 1
                    with self._lock:
                        self._metrics.retries_total += 1
                    time.sleep(0.05 * (2 ** (attempt - 1)))
        except BackpressureRejectedError:
            raise
        except Exception:
            with self._lock:
                self._metrics.errors_total += 1
            raise
        finally:
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            with self._lock:
                self._metrics.in_flight = max(0, self._metrics.in_flight - 1)
                self._metrics.last_latency_ms = elapsed_ms
            if acquired:
                self._semaphore.release()
