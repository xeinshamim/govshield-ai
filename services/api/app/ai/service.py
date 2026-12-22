from __future__ import annotations

import hashlib
import json
import time
import uuid
from datetime import datetime, timezone
from typing import Any

from app.ai.audit_chain import HashChainedAiAuditLog
from app.ai.cache import TenantIsolatedAiCache, build_tenant_cache_key
from app.ai.finops import AiFinOpsMeteringService
from app.ai.guardrails import (
    GUARDRAIL_POLICY_VERSION,
    sanitize_telemetry_for_prompt,
    validate_and_ground_brief,
)
from app.ai.kill_switch import AiKillSwitchRegistry, ai_kill_switch_registry
from app.ai.output_schema import build_ocsf_forensic_brief
from app.ai.providers import (
    DeterministicRuleAdvisor,
    InferenceProviderError,
    LocalInferenceProvider,
    OllamaProvider,
    VllmProvider,
)
from app.ai.reliability import BackpressureRejectedError, InferenceBackpressureController
from app.ai.rollout import FALLBACK_DISCLOSURE_TEXT

PROMPT_VERSION = "v2.0-sovereign-bilingual"


class SovereignAiAdvisor:
    """
    Orchestrates local sovereign AI forensic brief generation:
      1. Centralized AI Emergency Kill Switch enforcement (global/egress/model/feature/agency).
      2. Unified bilingual PII redaction + EN/BN/mixed prompt-injection sanitization.
      3. Tenant-isolated inference caching (with poisoning guard).
      4. GPU reliability, bounded queue & backpressure admission control.
      5. Primary local LLM inference (vLLM or Ollama) when configured and permitted.
      6. Strict JSON Schema / OCSF v1 validation and evidence-citation grounding.
      7. Tamper-evident hash-chained AI audit event (digests only, never raw prompts/PII).
      8. Idempotent tenant AI FinOps metering.
      9. Automatic deterministic Sigma-playbook fallback disclosing absence of YARA engine.
    """

    def __init__(
        self,
        primary_provider: LocalInferenceProvider | None = None,
        fallback_provider: DeterministicRuleAdvisor | None = None,
        kill_switch: AiKillSwitchRegistry | None = None,
        cache: TenantIsolatedAiCache | None = None,
        backpressure: InferenceBackpressureController | None = None,
        audit_log: HashChainedAiAuditLog | None = None,
        metering: AiFinOpsMeteringService | None = None,
    ) -> None:
        self._primary = primary_provider
        self._fallback = fallback_provider or DeterministicRuleAdvisor()
        self._kill_switch = kill_switch or ai_kill_switch_registry
        self._cache = cache
        self._backpressure = backpressure or InferenceBackpressureController()
        self._audit_log = audit_log
        self._metering = metering

    @property
    def cache(self) -> TenantIsolatedAiCache | None:
        return self._cache

    @property
    def backpressure(self) -> InferenceBackpressureController:
        return self._backpressure

    @property
    def audit_log(self) -> HashChainedAiAuditLog | None:
        return self._audit_log

    @property
    def metering(self) -> AiFinOpsMeteringService | None:
        return self._metering

    @classmethod
    def from_settings(
        cls,
        provider: str,
        base_url: str,
        model_name: str,
        allowed_hosts: frozenset[str],
        timeout_seconds: float = 8.0,
        api_key: str | None = None,
        kill_switch: AiKillSwitchRegistry | None = None,
        cache: TenantIsolatedAiCache | None = None,
        backpressure: InferenceBackpressureController | None = None,
        audit_log: HashChainedAiAuditLog | None = None,
        metering: AiFinOpsMeteringService | None = None,
    ) -> "SovereignAiAdvisor":
        mode = (provider or "deterministic").strip().lower()
        if mode == "vllm":
            return cls(
                primary_provider=VllmProvider(
                    base_url=base_url,
                    model_name=model_name,
                    allowed_hosts=allowed_hosts,
                    timeout_seconds=timeout_seconds,
                    api_key=api_key,
                ),
                kill_switch=kill_switch,
                cache=cache,
                backpressure=backpressure,
                audit_log=audit_log,
                metering=metering,
            )
        if mode == "ollama":
            return cls(
                primary_provider=OllamaProvider(
                    base_url=base_url,
                    model_name=model_name,
                    allowed_hosts=allowed_hosts,
                    timeout_seconds=timeout_seconds,
                ),
                kill_switch=kill_switch,
                cache=cache,
                backpressure=backpressure,
                audit_log=audit_log,
                metering=metering,
            )
        if mode == "deterministic":
            return cls(
                primary_provider=None,
                kill_switch=kill_switch,
                cache=cache,
                backpressure=backpressure,
                audit_log=audit_log,
                metering=metering,
            )
        raise ValueError(
            f"Unsupported GOVSHIELD_AI_PROVIDER '{provider}'. Expected: deterministic, ollama, vllm."
        )

    def analyze_alert(
        self,
        alert: dict[str, Any],
        source_events: list[dict[str, Any]],
        feature: str = "forensic_summarization",
        actor_sub: str = "system",
        idempotency_key: str | None = None,
    ) -> dict[str, Any]:
        started = time.perf_counter()
        guardrail = sanitize_telemetry_for_prompt(source_events)
        allowed_event_ids = [str(eid) for eid in (alert.get("source_event_ids") or [])]
        tenant_id = str(alert.get("tenant_id", ""))

        inference_mode = "deterministic_only"
        provider_used = self._fallback.provider_name
        model_used = self._fallback.model_name
        fallback_used = False
        fallback_reason: str | None = None
        kill_switch_blocked = False
        kill_switch_scope: str | None = None
        fallback_disclosure: str | None = None
        cache_hit = False
        evidence_classification = "deterministic_rule_fallback"

        raw_brief: dict[str, Any] | None = None
        grounded: dict[str, Any] | None = None

        cache_key: str | None = None
        if self._cache is not None and tenant_id and self._primary is not None and not guardrail.injection_detected:
            cache_key = build_tenant_cache_key(
                tenant_id=tenant_id,
                model_id=self._primary.model_name,
                model_version="v1",
                prompt_version=PROMPT_VERSION,
                policy_version=GUARDRAIL_POLICY_VERSION,
                normalized_input={"alert_id": alert.get("alert_id"), "rule_id": alert.get("rule_id"), "events": guardrail.sanitized_events},
            )
            cached = self._cache.get(cache_key, expected_tenant_id=tenant_id)
            if cached is not None:
                grounded = validate_and_ground_brief(cached, allowed_event_ids)
                inference_mode = "local_llm_cached"
                provider_used = self._primary.provider_name
                model_used = self._primary.model_name
                cache_hit = True
                evidence_classification = "model_hypothesis"

        if grounded is None and self._primary is not None:
            gate = self._kill_switch.evaluate(
                tenant_id=tenant_id or None,
                model=self._primary.model_name,
                feature=feature,
                is_external_provider=False,
            )
            if not gate.allowed:
                kill_switch_blocked = True
                kill_switch_scope = gate.blocked_by_scope
                fallback_used = True
                fallback_reason = gate.reason
                fallback_disclosure = gate.disclosure
                inference_mode = "deterministic_kill_switch_fallback"
            else:
                try:
                    raw_brief = self._backpressure.execute(
                        lambda: self._primary.generate_forensic_brief(  # type: ignore[union-attr]
                            alert=alert,
                            sanitized_events=guardrail.sanitized_events,
                            injection_detected=guardrail.injection_detected,
                        )
                    )
                    grounded = validate_and_ground_brief(raw_brief, allowed_event_ids)
                    inference_mode = "local_llm"
                    provider_used = self._primary.provider_name
                    model_used = self._primary.model_name
                    evidence_classification = "model_hypothesis"
                    if self._cache is not None and cache_key is not None:
                        self._cache.put(
                            cache_key,
                            tenant_id=tenant_id,
                            payload=grounded,
                            injection_detected=guardrail.injection_detected,
                            fallback_used=False,
                        )
                except (InferenceProviderError, BackpressureRejectedError, ValueError) as exc:
                    fallback_used = True
                    fallback_reason = str(exc)
                    inference_mode = "deterministic_fallback"

        if grounded is None:
            deterministic_raw = self._fallback.generate_forensic_brief(
                alert=alert,
                sanitized_events=guardrail.sanitized_events,
                injection_detected=guardrail.injection_detected,
            )
            grounded = validate_and_ground_brief(deterministic_raw, allowed_event_ids)
            provider_used = self._fallback.provider_name
            model_used = self._fallback.model_name
            evidence_classification = "deterministic_rule_fallback"
            if fallback_disclosure is None:
                fallback_disclosure = FALLBACK_DISCLOSURE_TEXT

        ocsf_brief = build_ocsf_forensic_brief(grounded, evidence_classification=evidence_classification)
        latency_ms = (time.perf_counter() - started) * 1000.0

        input_sha256 = hashlib.sha256(
            json.dumps(
                {"alert_id": alert.get("alert_id"), "events": guardrail.sanitized_events},
                sort_keys=True,
                separators=(",", ":"),
                ensure_ascii=False,
            ).encode("utf-8")
        ).hexdigest()
        output_sha256 = hashlib.sha256(
            json.dumps(ocsf_brief, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
        ).hexdigest()

        if self._audit_log is not None and tenant_id:
            self._audit_log.append(
                tenant_id=tenant_id,
                actor_sub=actor_sub,
                model_id=model_used,
                model_version="v1",
                prompt_version=PROMPT_VERSION,
                policy_version=GUARDRAIL_POLICY_VERSION,
                inference_mode=inference_mode,
                input_sha256=input_sha256,
                output_sha256=output_sha256,
                injection_detected=guardrail.injection_detected,
                redacted_entities_count=guardrail.redacted_entities_count,
                fallback_used=fallback_used,
                cache_hit=cache_hit,
            )

        if self._metering is not None and tenant_id:
            idem = idempotency_key or f"ai-{alert.get('alert_id', 'na')}-{uuid.uuid4().hex[:12]}"
            self._metering.record(
                idempotency_key=idem,
                tenant_id=tenant_id,
                model_id=model_used,
                provider=provider_used,
                feature=feature,
                latency_ms=latency_ms,
                cache_hit=cache_hit,
                fallback_used=fallback_used,
                cost_basis="zero_local_rule" if provider_used == "deterministic" else "estimated",
                measured_cost_usd=None,
                estimated_cost_usd=0.0 if provider_used == "deterministic" else None,
            )

        return {
            "alert_id": str(alert.get("alert_id", "")),
            "tenant_id": tenant_id,
            "inference_mode": inference_mode,
            "provider": provider_used,
            "model": model_used,
            "fallback_used": fallback_used,
            "fallback_reason": fallback_reason,
            "cache_hit": cache_hit,
            "kill_switch": {
                "blocked": kill_switch_blocked,
                "scope": kill_switch_scope,
                "disclosure": fallback_disclosure,
            },
            "guardrails": {
                "policy_version": GUARDRAIL_POLICY_VERSION,
                "prompt_injection_detected": guardrail.injection_detected,
                "matched_patterns": list(guardrail.matched_patterns),
                "redacted_entities_count": guardrail.redacted_entities_count,
                "redacted_types": list(guardrail.redacted_types),
                "truncated_fields": guardrail.truncated_fields,
                "evidence_grounded": True,
            },
            "provenance": {
                "prompt_version": PROMPT_VERSION,
                "input_sha256": input_sha256,
                "output_sha256": output_sha256,
                "evidence_classification": evidence_classification,
                "yara_implemented": False,
            },
            "generated_at": datetime.now(timezone.utc).isoformat(),
            **grounded,
        }
