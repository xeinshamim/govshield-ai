"""
GovShield AI Technologies — Tamper-Evident Hash-Chained AI Inference Audit Log.

Reuses RFC 6962 `app.core.merkle` canonicalization & Merkle root helpers.
SECURITY RULE: Records store ONLY cryptographic SHA-256 digests and structured metadata —
NEVER raw prompts, raw endpoint telemetry, or unredacted PII.
"""
from __future__ import annotations

import hashlib
import hmac
import threading
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from app.core.merkle import canonicalize_record, compute_merkle_root

GENESIS_HASH = "0" * 64


@dataclass(frozen=True)
class AiInferenceAuditEvent:
    event_id: str
    tenant_id: str
    actor_sub: str
    model_id: str
    model_version: str
    prompt_version: str
    policy_version: str
    inference_mode: str
    rollout_stage: str
    input_sha256: str
    output_sha256: str
    injection_detected: bool
    redacted_entities_count: int
    fallback_used: bool
    cache_hit: bool
    prev_hash: str
    entry_hash: str
    recorded_at: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "event_id": self.event_id,
            "tenant_id": self.tenant_id,
            "actor_sub": self.actor_sub,
            "model_id": self.model_id,
            "model_version": self.model_version,
            "prompt_version": self.prompt_version,
            "policy_version": self.policy_version,
            "inference_mode": self.inference_mode,
            "rollout_stage": self.rollout_stage,
            "input_sha256": self.input_sha256,
            "output_sha256": self.output_sha256,
            "injection_detected": self.injection_detected,
            "redacted_entities_count": self.redacted_entities_count,
            "fallback_used": self.fallback_used,
            "cache_hit": self.cache_hit,
            "prev_hash": self.prev_hash,
            "entry_hash": self.entry_hash,
            "recorded_at": self.recorded_at,
        }


def compute_audit_entry_hash(unsigned_event: dict[str, Any]) -> str:
    payload = {k: v for k, v in unsigned_event.items() if k != "entry_hash"}
    return hashlib.sha256(b"govshield-ai-audit-v1:" + canonicalize_record(payload)).hexdigest()


class HashChainedAiAuditLog:
    """Tenant-partitioned hash-chained audit ledger with RFC 6962 Merkle batch roots."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._chains: dict[str, list[AiInferenceAuditEvent]] = {}

    def append(
        self,
        *,
        tenant_id: str,
        actor_sub: str,
        model_id: str,
        model_version: str,
        prompt_version: str,
        policy_version: str,
        inference_mode: str,
        input_sha256: str,
        output_sha256: str,
        injection_detected: bool,
        redacted_entities_count: int,
        fallback_used: bool,
        cache_hit: bool = False,
        rollout_stage: str = "primary",
        recorded_at: datetime | None = None,
    ) -> AiInferenceAuditEvent:
        tid = tenant_id.strip()
        if not tid:
            raise ValueError("tenant_id is required for AI inference audit logging.")
        ts = (recorded_at or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()
        with self._lock:
            chain = self._chains.setdefault(tid, [])
            prev_hash = chain[-1].entry_hash if chain else GENESIS_HASH
            unsigned = {
                "event_id": f"aiaud-{uuid.uuid4().hex}",
                "tenant_id": tid,
                "actor_sub": actor_sub or "system",
                "model_id": model_id,
                "model_version": model_version,
                "prompt_version": prompt_version,
                "policy_version": policy_version,
                "inference_mode": inference_mode,
                "rollout_stage": rollout_stage,
                "input_sha256": input_sha256,
                "output_sha256": output_sha256,
                "injection_detected": bool(injection_detected),
                "redacted_entities_count": max(0, int(redacted_entities_count)),
                "fallback_used": bool(fallback_used),
                "cache_hit": bool(cache_hit),
                "prev_hash": prev_hash,
                "recorded_at": ts,
            }
            entry_hash = compute_audit_entry_hash(unsigned)
            ev = AiInferenceAuditEvent(**unsigned, entry_hash=entry_hash)
            chain.append(ev)
            return ev

    def list_for_tenant(self, tenant_id: str) -> list[dict[str, Any]]:
        with self._lock:
            return [ev.to_dict() for ev in self._chains.get(tenant_id.strip(), [])]

    def verify_tenant_chain(self, tenant_id: str) -> bool:
        with self._lock:
            entries = [ev.to_dict() for ev in self._chains.get(tenant_id.strip(), [])]
        return verify_ai_audit_chain(entries)

    def merkle_root_for_tenant(self, tenant_id: str) -> str | None:
        entries = self.list_for_tenant(tenant_id)
        if not entries:
            return None
        root, _ = compute_merkle_root(entries)
        return root


def verify_ai_audit_chain(entries: list[dict[str, Any]]) -> bool:
    expected_prev = GENESIS_HASH
    for entry in entries:
        if not isinstance(entry, dict):
            return False
        if not hmac.compare_digest(str(entry.get("prev_hash", "")), expected_prev):
            return False
        recomputed = compute_audit_entry_hash(entry)
        if not hmac.compare_digest(str(entry.get("entry_hash", "")), recomputed):
            return False
        expected_prev = recomputed
    return True
