"""Sovereign local AI intelligence package (vLLM / Ollama + deterministic Sigma fallback)."""

from app.ai.artifact_integrity import (
    ArtifactCryptoUnavailableError,
    ArtifactIntegrityError,
    EnvelopeKeyProvider,
    ModelManifestVerificationResult,
    UnconfiguredEnvelopeKeyProvider,
    verify_model_artifact_integrity,
)
from app.ai.audit_chain import HashChainedAiAuditLog, verify_ai_audit_chain
from app.ai.cache import (
    InMemoryTenantCacheBackend,
    RedisTenantCacheBackend,
    TenantIsolatedAiCache,
    build_tenant_ai_cache,
    build_tenant_cache_key,
)
from app.ai.finops import AiFinOpsMeteringService
from app.ai.guardrails import (
    GUARDRAIL_POLICY_VERSION,
    PromptGuardrailReport,
    RedactionResult,
    redact_sensitive_pii,
    resolve_safe_ai_endpoint,
    sanitize_telemetry_for_prompt,
    sanitize_untrusted_rag_or_tool_output,
    validate_and_ground_brief,
)
from app.ai.model_cards import ModelCard, default_platform_model_cards
from app.ai.output_schema import (
    StructuredOutputValidationError,
    build_ocsf_forensic_brief,
    validate_ocsf_forensic_brief,
)
from app.ai.providers import (
    DeterministicRuleAdvisor,
    LocalInferenceProvider,
    OllamaProvider,
    VllmProvider,
)
from app.ai.reliability import (
    BackpressureRejectedError,
    GpuHealthStatus,
    InferenceBackpressureController,
)
from app.ai.rollout import FALLBACK_DISCLOSURE_TEXT, ModelRolloutState
from app.ai.service import SovereignAiAdvisor

__all__ = [
    "AiFinOpsMeteringService",
    "ArtifactCryptoUnavailableError",
    "ArtifactIntegrityError",
    "BackpressureRejectedError",
    "DeterministicRuleAdvisor",
    "EnvelopeKeyProvider",
    "FALLBACK_DISCLOSURE_TEXT",
    "GUARDRAIL_POLICY_VERSION",
    "GpuHealthStatus",
    "HashChainedAiAuditLog",
    "InMemoryTenantCacheBackend",
    "InferenceBackpressureController",
    "LocalInferenceProvider",
    "ModelCard",
    "ModelManifestVerificationResult",
    "ModelRolloutState",
    "OllamaProvider",
    "PromptGuardrailReport",
    "RedactionResult",
    "RedisTenantCacheBackend",
    "SovereignAiAdvisor",
    "StructuredOutputValidationError",
    "TenantIsolatedAiCache",
    "UnconfiguredEnvelopeKeyProvider",
    "VllmProvider",
    "build_ocsf_forensic_brief",
    "build_tenant_ai_cache",
    "build_tenant_cache_key",
    "default_platform_model_cards",
    "redact_sensitive_pii",
    "resolve_safe_ai_endpoint",
    "sanitize_telemetry_for_prompt",
    "sanitize_untrusted_rag_or_tool_output",
    "validate_and_ground_brief",
    "validate_ocsf_forensic_brief",
    "verify_ai_audit_chain",
    "verify_model_artifact_integrity",
]
