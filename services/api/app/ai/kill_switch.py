"""
GovShield AI — Track A Sovereign FastAPI Runtime AI Kill Switch
Provides fail-closed, multi-level emergency AI controls synchronized across
workers via Redis (when REDIS_URL is configured) plus environment hard overrides,
with explicit deterministic-rule fallback signaling.
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import threading
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

logger = logging.getLogger("govshield.ai.kill_switch")


VALID_FEATURES = frozenset(
    {
        "forensic_summarization",
        "sigma_rule_drafting",
        "threat_triage_assist",
        "vuln_exploit_assess",
        "deepfake_triage",
        "rag_retrieval",
    }
)

FALLBACK_DISCLOSURE = (
    "Deterministic rule matching, alert ingestion, and forensic evidence preservation remain active. "
    "Deterministic fallback does NOT provide equivalent AI synthesis."
)


@dataclass
class KillSwitchDecision:
    allowed: bool
    blocked_by_scope: str | None = None
    blocked_target: str | None = None
    reason: str | None = None
    approved_alternative_model: str | None = None
    deterministic_fallback_active: bool = False
    disclosure: str = FALLBACK_DISCLOSURE
    config_version: int = 1


@dataclass
class AiKillSwitchRegistry:
    """Thread-safe / Redis-synced multi-level AI Kill Switch for Track A FastAPI."""

    redis_url: str | None = None
    _redis_key: str = "gs:ai:kill_switch:state:v1"
    _state: dict[str, Any] = field(
        default_factory=lambda: {
            "version": 1,
            "config_version": 1,
            "global": {"disabled": False, "reason": "Nominal operation", "updated_by": "system"},
            "external_egress": {"disabled": False, "reason": "Nominal operation", "updated_by": "system"},
            "models": {},
            "features": {},
            "agencies": {},
            "audit_log": [],
        }
    )

    _redis_client: Any | None = field(default=None, init=False, repr=False)
    _redis_client_url: str = field(default="", init=False, repr=False)
    _redis_lock: threading.Lock = field(default_factory=threading.Lock, init=False, repr=False)
    _redis_degraded: bool = field(default=False, init=False, repr=False)

    def _get_redis(self) -> Any | None:
        url = (self.redis_url or os.getenv("REDIS_URL") or "").strip()
        if not url:
            return None
        with self._redis_lock:
            if self._redis_client is not None and self._redis_client_url == url:
                return self._redis_client
            try:
                import redis  # type: ignore

                self._redis_client = redis.Redis.from_url(
                    url,
                    socket_connect_timeout=1.5,
                    socket_timeout=1.5,
                    health_check_interval=30,
                )
                self._redis_client_url = url
                return self._redis_client
            except Exception as exc:
                self._redis_degraded = True
                logger.warning("Failed to initialize pooled Redis client for AI kill switch: %s", exc)
                return None

    def _sync_from_redis(self) -> None:
        client = self._get_redis()
        if client is None:
            return
        try:
            raw = client.get(self._redis_key)
            self._redis_degraded = False
            if not raw:
                return
            parsed = json.loads(raw.decode("utf-8") if isinstance(raw, bytes) else str(raw))
            if isinstance(parsed, dict) and int(parsed.get("config_version", 0)) > int(
                self._state.get("config_version", 0)
            ):
                self._state = parsed
        except Exception as exc:
            self._redis_degraded = True
            logger.warning("AI kill switch Redis sync failed (degraded=true): %s", exc)

    def _push_to_redis(self) -> None:
        client = self._get_redis()
        if client is None:
            return
        try:
            client.set(self._redis_key, json.dumps(self._state))
            self._redis_degraded = False
        except Exception as exc:
            self._redis_degraded = True
            logger.error("AI kill switch Redis push failed (replica split-brain risk): %s", exc)

    def _append_audit(
        self,
        *,
        scope: str,
        target: str,
        action: str,
        actor_sub: str,
        reason: str,
        approval_id: str | None = None,
    ) -> dict[str, Any]:
        audit_log: list[dict[str, Any]] = self._state.setdefault("audit_log", [])
        prev_hash = audit_log[-1]["entry_hash"] if audit_log else ("0" * 64)
        timestamp = datetime.now(timezone.utc).isoformat()
        canonical = json.dumps(
            {
                "timestamp": timestamp,
                "scope": scope,
                "target": target,
                "action": action,
                "actor_sub": actor_sub,
                "approval_id": approval_id or "",
                "reason": reason,
                "prev_hash": prev_hash,
            },
            sort_keys=True,
        )
        entry_hash = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        entry = {
            "timestamp": timestamp,
            "scope": scope,
            "target": target,
            "action": action,
            "actor_sub": actor_sub,
            "approval_id": approval_id,
            "reason": reason,
            "prev_hash": prev_hash,
            "entry_hash": entry_hash,
        }
        audit_log.append(entry)
        # Preserve cryptographic anchor hash before bounding in-memory buffer (F-06)
        if len(audit_log) > 1000:
            archived_head = audit_log[-501]["entry_hash"]
            self._state["audit_checkpoint_hash"] = archived_head
            self._state["audit_archived_count"] = int(self._state.get("audit_archived_count", 0)) + (
                len(audit_log) - 500
            )
            del audit_log[:-500]
        return entry

    def evaluate(
        self,
        *,
        tenant_id: str | None,
        model: str,
        feature: str = "forensic_summarization",
        is_external_provider: bool = False,
        actor_sub: str = "system",
    ) -> KillSwitchDecision:
        self._sync_from_redis()
        cfg_ver = int(self._state.get("config_version", 1))

        # Fail closed in production when distributed Redis sync is unavailable (prevents split-brain)
        is_prod = os.getenv("GOVSHIELD_ENV", "").strip().lower() == "production"
        if self._redis_degraded and is_prod and (self.redis_url or os.getenv("REDIS_URL", "").strip()):
            return KillSwitchDecision(
                allowed=False,
                blocked_by_scope="GLOBAL",
                blocked_target="redis_sync_degraded",
                reason="AI Kill Switch distributed sync unavailable in production; fail-closed enforced.",
                deterministic_fallback_active=True,
                config_version=cfg_ver,
            )

        if os.getenv("GOVSHIELD_AI_KILL_SWITCH", "").strip().lower() == "true":
            return KillSwitchDecision(
                allowed=False,
                blocked_by_scope="GLOBAL",
                blocked_target="all",
                reason="Global AI Emergency Kill Switch enforced by GOVSHIELD_AI_KILL_SWITCH=true.",
                deterministic_fallback_active=True,
                config_version=cfg_ver,
            )

        global_ctrl = self._state.get("global") or {}
        if global_ctrl.get("disabled"):
            return KillSwitchDecision(
                allowed=False,
                blocked_by_scope="GLOBAL",
                blocked_target="all",
                reason=f"Global AI Emergency Kill Switch active: {global_ctrl.get('reason', '')}",
                deterministic_fallback_active=True,
                config_version=cfg_ver,
            )

        egress_ctrl = self._state.get("external_egress") or {}
        if is_external_provider and (
            os.getenv("GOVSHIELD_AI_BLOCK_EXTERNAL_EGRESS", "").strip().lower() == "true"
            or egress_ctrl.get("disabled")
        ):
            return KillSwitchDecision(
                allowed=False,
                blocked_by_scope="EXTERNAL_EGRESS",
                blocked_target="external-providers",
                reason=f"External AI egress blocked: {egress_ctrl.get('reason', 'env policy')}",
                deterministic_fallback_active=True,
                config_version=cfg_ver,
            )

        model_key = model.strip().lower()
        model_ctrl = (self._state.get("models") or {}).get(model_key)
        if isinstance(model_ctrl, dict) and model_ctrl.get("disabled"):
            return KillSwitchDecision(
                allowed=False,
                blocked_by_scope="MODEL",
                blocked_target=model,
                reason=f"Model '{model}' isolated: {model_ctrl.get('reason', '')}",
                approved_alternative_model=model_ctrl.get("approved_alternative_model"),
                deterministic_fallback_active=True,
                config_version=cfg_ver,
            )

        feature_key = feature.strip().lower()
        feature_ctrl = (self._state.get("features") or {}).get(feature_key)
        if isinstance(feature_ctrl, dict) and feature_ctrl.get("disabled"):
            return KillSwitchDecision(
                allowed=False,
                blocked_by_scope="FEATURE",
                blocked_target=feature,
                reason=f"AI capability '{feature}' isolated: {feature_ctrl.get('reason', '')}",
                deterministic_fallback_active=True,
                config_version=cfg_ver,
            )

        if tenant_id:
            agency_ctrl = (self._state.get("agencies") or {}).get(tenant_id.strip())
            if isinstance(agency_ctrl, dict) and agency_ctrl.get("disabled"):
                return KillSwitchDecision(
                    allowed=False,
                    blocked_by_scope="AGENCY",
                    blocked_target=tenant_id.strip(),
                    reason=f"Agency '{tenant_id}' AI access suspended: {agency_ctrl.get('reason', '')}",
                    deterministic_fallback_active=True,
                    config_version=cfg_ver,
                )

        return KillSwitchDecision(allowed=True, config_version=cfg_ver)

    def set_global_shutdown(
        self,
        *,
        disabled: bool,
        actor_sub: str,
        reason: str,
        approval_id: str | None = None,
        break_glass: bool = False,
    ) -> dict[str, Any]:
        self._sync_from_redis()
        clean_reason = reason.strip()
        if len(clean_reason) < 8:
            raise ValueError("Justification must be at least 8 characters.")
        if not disabled and self._state["global"].get("disabled") and not approval_id:
            raise PermissionError("Global AI reactivation requires a verified dual-control approval_id.")
        self._state["global"] = {
            "disabled": bool(disabled),
            "reason": clean_reason,
            "updated_by": actor_sub,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "approval_id": approval_id,
            "break_glass_used": bool(disabled and break_glass),
        }
        self._state["config_version"] = int(self._state.get("config_version", 1)) + 1
        self._append_audit(
            scope="GLOBAL",
            target="all",
            action="BREAK_GLASS_ACTIVATED" if (disabled and break_glass) else ("ACTIVATED" if disabled else "DEACTIVATED"),
            actor_sub=actor_sub,
            reason=clean_reason,
            approval_id=approval_id,
        )
        self._push_to_redis()
        return self.snapshot()

    def set_scoped_control(
        self,
        *,
        scope: str,
        target: str,
        disabled: bool,
        actor_sub: str,
        reason: str,
        is_national_admin: bool = False,
        approved_alternative_model: str | None = None,
    ) -> dict[str, Any]:
        self._sync_from_redis()
        clean_reason = reason.strip()
        if len(clean_reason) < 8:
            raise ValueError("Justification must be at least 8 characters.")
        norm_scope = scope.strip().upper()
        norm_target = target.strip().lower() if norm_scope in ("MODEL", "FEATURE") else target.strip()

        if norm_scope == "EXTERNAL_EGRESS":
            if not is_national_admin:
                raise PermissionError("External AI egress controls require national platform_superadmin.")
            self._state["external_egress"] = {
                "disabled": bool(disabled),
                "reason": clean_reason,
                "updated_by": actor_sub,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        elif norm_scope == "MODEL":
            self._state.setdefault("models", {})[norm_target] = {
                "disabled": bool(disabled),
                "reason": clean_reason,
                "updated_by": actor_sub,
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "approved_alternative_model": approved_alternative_model,
            }
        elif norm_scope == "FEATURE":
            if norm_target not in VALID_FEATURES:
                raise ValueError(f"Unsupported AI feature '{target}'.")
            self._state.setdefault("features", {})[norm_target] = {
                "disabled": bool(disabled),
                "reason": clean_reason,
                "updated_by": actor_sub,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        elif norm_scope == "AGENCY":
            if not disabled and not is_national_admin and self._state["global"].get("disabled"):
                raise PermissionError(
                    "Hierarchy safeguard: agency administrator cannot override national Global AI shutdown."
                )
            self._state.setdefault("agencies", {})[norm_target] = {
                "disabled": bool(disabled),
                "reason": clean_reason,
                "updated_by": actor_sub,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        else:
            raise ValueError(f"Unsupported kill-switch scope '{scope}'.")

        self._state["config_version"] = int(self._state.get("config_version", 1)) + 1
        self._append_audit(
            scope=norm_scope,
            target=norm_target,
            action="ACTIVATED" if disabled else "DEACTIVATED",
            actor_sub=actor_sub,
            reason=clean_reason,
        )
        self._push_to_redis()
        return self.snapshot()

    def snapshot(self) -> dict[str, Any]:
        self._sync_from_redis()
        return json.loads(json.dumps(self._state))


ai_kill_switch_registry = AiKillSwitchRegistry()
