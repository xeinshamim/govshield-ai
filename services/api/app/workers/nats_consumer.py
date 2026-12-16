from __future__ import annotations

import asyncio
import json
import logging
import os
import ssl
import uuid
from dataclasses import dataclass
from typing import Any

from app.core.security import ActorPrincipal, AuthorizationError
from app.schemas.events import validate_event_v0
from app.services.pipeline import EventValidationError, SovereignDefensePipeline

logger = logging.getLogger("govshield.nats_consumer")


@dataclass
class ConsumerMetrics:
    processed_total: int = 0
    duplicates_total: int = 0
    alerts_generated_total: int = 0
    terminated_invalid_total: int = 0
    retried_transient_total: int = 0


class NATSTelemetryConsumer:
    """
    Durable NATS JetStream pull-consumer closing the Track A telemetry pipeline
    (CRIT-04): subscribes to `events.>` on stream `GOVSHIELD_TELEMETRY` with
    durable consumer `govshield-api-correlator` and feeds validated events into
    SovereignDefensePipeline.ingest_event().

    Delivery semantics:
      - Valid event persisted & correlated -> msg.ack()
      - Permanent schema / JSON / tenant-claim error -> msg.term() (dead-lettered, never poisons queue)
      - Transient storage / DB error -> msg.nak(delay=5) for bounded retry
    """

    def __init__(
        self,
        pipeline: SovereignDefensePipeline,
        *,
        nats_url: str,
        stream_name: str = "GOVSHIELD_TELEMETRY",
        durable_name: str = "govshield-api-correlator",
        filter_subject: str = "events.>",
        batch_size: int = 64,
        fetch_timeout_seconds: float = 2.0,
        max_concurrency: int | None = None,
        stream_replicas: int | None = None,
        auth_token: str | None = None,
        creds_file: str | None = None,
        tls_ca_file: str | None = None,
        tls_cert_file: str | None = None,
        tls_key_file: str | None = None,
    ) -> None:
        self._pipeline = pipeline
        self._nats_url = nats_url
        self._stream_name = stream_name
        self._durable_name = durable_name
        self._filter_subject = filter_subject
        self._batch_size = max(1, min(batch_size, 500))
        self._fetch_timeout = max(0.5, fetch_timeout_seconds)
        env_conc = int(os.environ.get("GOVSHIELD_NATS_CONSUMER_CONCURRENCY", "8") or "8")
        self._max_concurrency = max(1, min(max_concurrency if max_concurrency is not None else env_conc, 64))
        env_rep = int(os.environ.get("GOVSHIELD_NATS_STREAM_REPLICAS", "1") or "1")
        self._stream_replicas = max(1, stream_replicas if stream_replicas is not None else env_rep)
        self._auth_token = auth_token or os.environ.get("GOVSHIELD_NATS_TOKEN") or None
        self._creds_file = creds_file or os.environ.get("GOVSHIELD_NATS_CREDS_FILE") or None
        self._tls_ca_file = (
            tls_ca_file
            or os.environ.get("GOVSHIELD_NATS_TLS_CA_FILE")
            or os.environ.get("GOVSHIELD_NATS_TLS_CA")
            or None
        )
        self._tls_cert_file = (
            tls_cert_file
            or os.environ.get("GOVSHIELD_NATS_TLS_CERT_FILE")
            or os.environ.get("GOVSHIELD_NATS_TLS_CERT")
            or None
        )
        self._tls_key_file = (
            tls_key_file
            or os.environ.get("GOVSHIELD_NATS_TLS_KEY_FILE")
            or os.environ.get("GOVSHIELD_NATS_TLS_KEY")
            or None
        )

        self._nc: Any = None
        self._psub: Any = None
        self._task: asyncio.Task[None] | None = None
        self._stop_event = asyncio.Event()
        self._connected = False
        self.metrics = ConsumerMetrics()

    def is_connected(self) -> bool:
        if self._nc is None:
            return False
        return bool(self._connected and getattr(self._nc, "is_connected", False))

    async def process_message(self, msg: Any) -> str:
        """
        Process a single NATS JetStream message synchronously inside a worker thread
        so blocking DB I/O never stalls the asyncio event loop.
        Returns one of: 'acked', 'terminated', 'naked'.
        """
        raw_bytes = getattr(msg, "data", b"")
        try:
            payload = json.loads(raw_bytes.decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("Telemetry message body must be a JSON object.")
        except Exception as exc:
            self.metrics.terminated_invalid_total += 1
            logger.warning("Terminating malformed NATS telemetry message: %s", exc)
            await msg.term()
            return "terminated"

        tenant_id = str(payload.get("tenant_id") or "").strip()
        if not tenant_id:
            self.metrics.terminated_invalid_total += 1
            logger.warning("Terminating telemetry message missing tenant_id.")
            await msg.term()
            return "terminated"

        service_actor = ActorPrincipal(
            sub="nats-jetstream-consumer",
            role="agent_ingestor",
            tenant_id=tenant_id,
            mfa_verified=True,
        )
        headers = getattr(msg, "headers", None) or {}
        traceparent = str(headers.get("traceparent") or headers.get("Traceparent") or "").strip()
        req_id = (
            headers.get("X-Request-Id")
            or headers.get("Nats-Msg-Id")
            or str(payload.get("event_id") or uuid.uuid4())
        )
        if traceparent and isinstance(payload, dict):
            event_payload = payload.get("payload")
            if isinstance(event_payload, dict) and "traceparent" not in event_payload:
                event_payload["traceparent"] = traceparent

        try:
            outcome = await asyncio.to_thread(
                self._pipeline.ingest_event,
                service_actor,
                payload,
                req_id,
            )
            self.metrics.processed_total += 1
            if outcome.get("duplicate"):
                self.metrics.duplicates_total += 1
            self.metrics.alerts_generated_total += len(outcome.get("alerts_generated") or [])
            await msg.ack()
            return "acked"
        except (EventValidationError, AuthorizationError, ValueError) as exc:
            self.metrics.terminated_invalid_total += 1
            logger.warning(
                "Terminating unprocessable telemetry event (req=%s, traceparent=%s): %s",
                req_id,
                traceparent or "none",
                exc,
            )
            await msg.term()
            return "terminated"
        except Exception as exc:
            self.metrics.retried_transient_total += 1
            logger.error(
                "Transient failure ingesting telemetry event (req=%s, traceparent=%s), scheduling nak: %s",
                req_id,
                traceparent or "none",
                exc,
            )
            try:
                await msg.nak(delay=5)
            except TypeError:
                await msg.nak()
            return "naked"

    def _build_tls_context(self) -> ssl.SSLContext | None:
        if not self._tls_ca_file and not self._tls_cert_file:
            return None
        ctx = ssl.create_default_context(
            purpose=ssl.Purpose.SERVER_AUTH,
            cafile=self._tls_ca_file,
        )
        ctx.minimum_version = ssl.TLSVersion.TLSv1_2
        if self._tls_cert_file and self._tls_key_file:
            ctx.load_cert_chain(certfile=self._tls_cert_file, keyfile=self._tls_key_file)
        return ctx

    async def start(self) -> None:
        """Connect to NATS JetStream and start background durable pull loop."""
        import nats  # type: ignore
        from nats.js.api import AckPolicy, ConsumerConfig, RetentionPolicy, StorageType, StreamConfig  # type: ignore

        connect_opts: dict[str, Any] = {
            "servers": [self._nats_url],
            "name": "govshield-api-correlator",
            "connect_timeout": 5,
            "reconnect_time_wait": 2,
            "max_reconnect_attempts": -1,
        }
        if self._creds_file:
            connect_opts["user_credentials"] = self._creds_file
        elif self._auth_token:
            connect_opts["token"] = self._auth_token

        tls_ctx = self._build_tls_context()
        if tls_ctx is not None:
            connect_opts["tls"] = tls_ctx

        self._nc = await nats.connect(**connect_opts)
        js = self._nc.jetstream()

        # Ensure GOVSHIELD_TELEMETRY stream exists idempotently (MED-02: aligned replicas & 10m dedup)
        try:
            await js.stream_info(self._stream_name)
        except Exception:
            await js.add_stream(
                StreamConfig(
                    name=self._stream_name,
                    subjects=["events.>"],
                    storage=StorageType.FILE,
                    retention=RetentionPolicy.LIMITS,
                    max_age=7 * 24 * 3600,
                    duplicate_window=600,
                    num_replicas=self._stream_replicas,
                )
            )

        self._psub = await js.pull_subscribe(
            subject=self._filter_subject,
            durable=self._durable_name,
            stream=self._stream_name,
            config=ConsumerConfig(
                durable_name=self._durable_name,
                ack_policy=AckPolicy.EXPLICIT,
                ack_wait=30,
                max_deliver=5,
                filter_subject=self._filter_subject,
            ),
        )
        self._connected = True
        self._stop_event.clear()
        self._task = asyncio.create_task(self._consume_loop(), name="govshield-nats-consumer")
        logger.info(
            "Started durable NATS JetStream consumer '%s' on stream '%s' (%s, concurrency=%d, replicas=%d)",
            self._durable_name,
            self._stream_name,
            self._filter_subject,
            self._max_concurrency,
            self._stream_replicas,
        )

    async def process_batch(self, msgs: list[Any]) -> list[str]:
        """
        Process a pulled JetStream batch concurrently with per-tenant bulk DB
        persistence (MED-03):
          1. Malformed JSON or schema-invalid events are terminated (`msg.term()`)
             individually without poisoning healthy sibling messages.
          2. Valid events are grouped by `tenant_id` and persisted in a single
             RLS-scoped batch transaction per tenant via `pipeline.ingest_events_batch()`.
          3. Transient storage errors `nak(delay=5)` only the affected tenant group.
        """
        if not msgs:
            return []

        results: list[str] = ["terminated"] * len(msgs)
        grouped: dict[str, list[tuple[int, Any, dict[str, Any], str]]] = {}

        for idx, msg in enumerate(msgs):
            raw_bytes = getattr(msg, "data", b"")
            try:
                payload = json.loads(raw_bytes.decode("utf-8"))
                if not isinstance(payload, dict):
                    raise ValueError("Telemetry message body must be a JSON object.")
            except Exception as exc:
                self.metrics.terminated_invalid_total += 1
                logger.warning("Terminating malformed NATS telemetry message: %s", exc)
                await msg.term()
                results[idx] = "terminated"
                continue

            tenant_id = str(payload.get("tenant_id") or "").strip()
            validation_errors = validate_event_v0(payload) if tenant_id else ["Missing tenant_id."]
            if validation_errors:
                self.metrics.terminated_invalid_total += 1
                logger.warning(
                    "Terminating unprocessable telemetry event in batch: %s",
                    "; ".join(validation_errors),
                )
                await msg.term()
                results[idx] = "terminated"
                continue

            headers = getattr(msg, "headers", None) or {}
            traceparent = str(headers.get("traceparent") or headers.get("Traceparent") or "").strip()
            req_id = str(
                headers.get("X-Request-Id")
                or headers.get("Nats-Msg-Id")
                or payload.get("event_id")
                or uuid.uuid4()
            )
            if traceparent:
                event_payload = payload.get("payload")
                if isinstance(event_payload, dict) and "traceparent" not in event_payload:
                    event_payload["traceparent"] = traceparent

            grouped.setdefault(tenant_id, []).append((idx, msg, payload, req_id))

        if not grouped:
            return results

        sem = asyncio.Semaphore(self._max_concurrency)

        async def _process_tenant_group(
            tenant_id: str,
            items: list[tuple[int, Any, dict[str, Any], str]],
        ) -> None:
            async with sem:
                service_actor = ActorPrincipal(
                    sub="nats-jetstream-consumer",
                    role="agent_ingestor",
                    tenant_id=tenant_id,
                    mfa_verified=True,
                )
                payloads = [item[2] for item in items]
                batch_req_id = items[0][3]
                try:
                    outcome = await asyncio.to_thread(
                        self._pipeline.ingest_events_batch,
                        service_actor,
                        tenant_id,
                        payloads,
                        batch_req_id,
                    )
                    self.metrics.processed_total += len(items)
                    self.metrics.duplicates_total += int(outcome.get("duplicates", 0))
                    self.metrics.alerts_generated_total += len(
                        outcome.get("alerts_generated") or []
                    )
                    for idx, msg, _, _ in items:
                        await msg.ack()
                        results[idx] = "acked"
                except (EventValidationError, AuthorizationError, ValueError) as exc:
                    self.metrics.terminated_invalid_total += len(items)
                    logger.warning(
                        "Terminating rejected tenant batch (tenant=%s, count=%d): %s",
                        tenant_id,
                        len(items),
                        exc,
                    )
                    for idx, msg, _, _ in items:
                        await msg.term()
                        results[idx] = "terminated"
                except Exception as exc:
                    self.metrics.retried_transient_total += len(items)
                    logger.error(
                        "Transient failure ingesting tenant batch (tenant=%s, count=%d), scheduling nak: %s",
                        tenant_id,
                        len(items),
                        exc,
                    )
                    for idx, msg, _, _ in items:
                        try:
                            await msg.nak(delay=5)
                        except TypeError:
                            await msg.nak()
                        results[idx] = "naked"

        await asyncio.gather(
            *(_process_tenant_group(tid, items) for tid, items in grouped.items())
        )
        return results

    async def _consume_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                msgs = await self._psub.fetch(
                    batch=self._batch_size,
                    timeout=self._fetch_timeout,
                )
                if msgs:
                    await self.process_batch(list(msgs))
            except asyncio.TimeoutError:
                continue
            except Exception as exc:
                if self._stop_event.is_set():
                    break
                logger.warning("NATS JetStream pull batch error (retrying in 2s): %s", exc)
                await asyncio.sleep(2.0)

    async def stop(self) -> None:
        self._stop_event.set()
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        if self._nc is not None:
            try:
                await self._nc.drain()
            except Exception:
                try:
                    await self._nc.close()
                except Exception:
                    pass
            self._nc = None
        self._connected = False
