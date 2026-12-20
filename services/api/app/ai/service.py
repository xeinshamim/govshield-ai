from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.ai.guardrails import sanitize_telemetry_for_prompt, validate_and_ground_brief
from app.ai.kill_switch import AiKillSwitchRegistry, ai_kill_switch_registry
from app.ai.providers import (
    DeterministicRuleAdvisor,
    InferenceProviderError,
    LocalInferenceProvider,
    OllamaProvider,
    VllmProvider,
)


class SovereignAiAdvisor:
    """
    Orchestrates local sovereign AI forensic brief generation:
      1. Centralized AI Emergency Kill Switch enforcement (global/egress/model/feature/agency).
      2. Prompt-injection sanitization of untrusted endpoint telemetry.
      3. Primary local LLM inference (vLLM or Ollama) when configured and permitted.
      4. Strict JSON schema, safety-policy, and evidence-citation grounding.
      5. Automatic deterministic fallback whenever AI is killed or inference fails,
         never silently claiming equivalence to AI synthesis.
    """

    def __init__(
        self,
        primary_provider: LocalInferenceProvider | None = None,
        fallback_provider: DeterministicRuleAdvisor | None = None,
        kill_switch: AiKillSwitchRegistry | None = None,
    ) -> None:
        self._primary = primary_provider
        self._fallback = fallback_provider or DeterministicRuleAdvisor()
        self._kill_switch = kill_switch or ai_kill_switch_registry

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
            )
        if mode == "deterministic":
            return cls(primary_provider=None, kill_switch=kill_switch)
        raise ValueError(
            f"Unsupported GOVSHIELD_AI_PROVIDER '{provider}'. Expected: deterministic, ollama, vllm."
        )

    def analyze_alert(
        self,
        alert: dict[str, Any],
        source_events: list[dict[str, Any]],
        feature: str = "forensic_summarization",
    ) -> dict[str, Any]:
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

        raw_brief: dict[str, Any] | None = None
        grounded: dict[str, Any] | None = None

        if self._primary is not None:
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
                    raw_brief = self._primary.generate_forensic_brief(
                        alert=alert,
                        sanitized_events=guardrail.sanitized_events,
                        injection_detected=guardrail.injection_detected,
                    )
                    grounded = validate_and_ground_brief(raw_brief, allowed_event_ids)
                    inference_mode = "local_llm"
                    provider_used = self._primary.provider_name
                    model_used = self._primary.model_name
                except (InferenceProviderError, ValueError) as exc:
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

        return {
            "alert_id": str(alert.get("alert_id", "")),
            "tenant_id": tenant_id,
            "inference_mode": inference_mode,
            "provider": provider_used,
            "model": model_used,
            "fallback_used": fallback_used,
            "fallback_reason": fallback_reason,
            "kill_switch": {
                "blocked": kill_switch_blocked,
                "scope": kill_switch_scope,
                "disclosure": fallback_disclosure,
            },
            "guardrails": {
                "prompt_injection_detected": guardrail.injection_detected,
                "matched_patterns": list(guardrail.matched_patterns),
                "truncated_fields": guardrail.truncated_fields,
                "evidence_grounded": True,
            },
            "generated_at": datetime.now(timezone.utc).isoformat(),
            **grounded,
        }
