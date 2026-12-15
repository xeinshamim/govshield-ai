from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.ai.guardrails import sanitize_telemetry_for_prompt, validate_and_ground_brief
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
      1. Prompt-injection sanitization of untrusted endpoint telemetry.
      2. Primary local LLM inference (vLLM or Ollama) when configured.
      3. Strict JSON schema, safety-policy, and evidence-citation grounding.
      4. Automatic deterministic fallback whenever local inference fails or violates guardrails.
    """

    def __init__(
        self,
        primary_provider: LocalInferenceProvider | None = None,
        fallback_provider: DeterministicRuleAdvisor | None = None,
    ) -> None:
        self._primary = primary_provider
        self._fallback = fallback_provider or DeterministicRuleAdvisor()

    @classmethod
    def from_settings(
        cls,
        provider: str,
        base_url: str,
        model_name: str,
        allowed_hosts: frozenset[str],
        timeout_seconds: float = 8.0,
        api_key: str | None = None,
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
                )
            )
        if mode == "ollama":
            return cls(
                primary_provider=OllamaProvider(
                    base_url=base_url,
                    model_name=model_name,
                    allowed_hosts=allowed_hosts,
                    timeout_seconds=timeout_seconds,
                )
            )
        if mode == "deterministic":
            return cls(primary_provider=None)
        raise ValueError(
            f"Unsupported GOVSHIELD_AI_PROVIDER '{provider}'. Expected: deterministic, ollama, vllm."
        )

    def analyze_alert(
        self,
        alert: dict[str, Any],
        source_events: list[dict[str, Any]],
    ) -> dict[str, Any]:
        guardrail = sanitize_telemetry_for_prompt(source_events)
        allowed_event_ids = [str(eid) for eid in (alert.get("source_event_ids") or [])]

        inference_mode = "deterministic_only"
        provider_used = self._fallback.provider_name
        model_used = self._fallback.model_name
        fallback_used = False
        fallback_reason: str | None = None

        raw_brief: dict[str, Any] | None = None
        grounded: dict[str, Any] | None = None

        if self._primary is not None:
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
            "tenant_id": str(alert.get("tenant_id", "")),
            "inference_mode": inference_mode,
            "provider": provider_used,
            "model": model_used,
            "fallback_used": fallback_used,
            "fallback_reason": fallback_reason,
            "guardrails": {
                "prompt_injection_detected": guardrail.injection_detected,
                "matched_patterns": list(guardrail.matched_patterns),
                "truncated_fields": guardrail.truncated_fields,
                "evidence_grounded": True,
            },
            "generated_at": datetime.now(timezone.utc).isoformat(),
            **grounded,
        }
