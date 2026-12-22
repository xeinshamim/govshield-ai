"""
GovShield AI Technologies — AI Model Card Registry & Governance Validation.

Aligned with `packages/contracts/schemas/model_card_v1.schema.json`.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

ALLOWED_PROVIDERS = frozenset({"ollama", "vllm", "deterministic", "gemini"})
ALLOWED_APPROVAL_STATES = frozenset({"draft", "pending_review", "approved", "deprecated", "revoked"})
ALLOWED_SAFETY_CLASSES = frozenset({"advisory_only", "restricted_draft_only"})


@dataclass(frozen=True)
class ModelCard:
    model_id: str
    model_version: str
    provider: str
    intended_use: tuple[str, ...]
    out_of_scope_use: tuple[str, ...]
    supported_languages: tuple[str, ...]
    safety_classification: str
    limitations: tuple[str, ...]
    eval_dataset_version: str
    deterministic_eval_pass_rate: float
    live_llm_eval_status: str
    fallback_engine: str
    approval_status: str
    owner: str
    card_version: str = "1.0"

    def validate(self) -> None:
        if self.card_version != "1.0":
            raise ValueError("Unsupported model card version.")
        if self.provider not in ALLOWED_PROVIDERS:
            raise ValueError(f"Unsupported provider '{self.provider}'.")
        if self.safety_classification not in ALLOWED_SAFETY_CLASSES:
            raise ValueError(f"Unsupported safety_classification '{self.safety_classification}'.")
        if self.approval_status not in ALLOWED_APPROVAL_STATES:
            raise ValueError(f"Unsupported approval_status '{self.approval_status}'.")
        if not (0.0 <= self.deterministic_eval_pass_rate <= 1.0):
            raise ValueError("deterministic_eval_pass_rate must be between 0.0 and 1.0.")
        if self.live_llm_eval_status not in {"VERIFIED", "BLOCKED", "NOT_RUN"}:
            raise ValueError("live_llm_eval_status must be VERIFIED, BLOCKED, or NOT_RUN.")
        if not self.intended_use or not self.out_of_scope_use or not self.limitations:
            raise ValueError("Model card must define intended_use, out_of_scope_use, and limitations.")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        return {
            "card_version": self.card_version,
            "model_id": self.model_id,
            "model_version": self.model_version,
            "provider": self.provider,
            "intended_use": list(self.intended_use),
            "out_of_scope_use": list(self.out_of_scope_use),
            "supported_languages": list(self.supported_languages),
            "safety_classification": self.safety_classification,
            "limitations": list(self.limitations),
            "eval_summary": {
                "dataset_version": self.eval_dataset_version,
                "deterministic_pass_rate": round(self.deterministic_eval_pass_rate, 4),
                "live_llm_status": self.live_llm_eval_status,
            },
            "fallback_engine": self.fallback_engine,
            "approval_status": self.approval_status,
            "owner": self.owner,
        }


def default_platform_model_cards() -> dict[str, ModelCard]:
    """Canonical baseline model cards for GovShield AI's declared engines."""
    cards = [
        ModelCard(
            model_id="govshield-rule-playbook-v1",
            model_version="1.0.0",
            provider="deterministic",
            intended_use=(
                "Air-gapped deterministic forensic brief generation backed by Sigma-compatible rules.",
                "Automatic safe fallback when local GPU/LLM runtimes are offline or killed.",
            ),
            out_of_scope_use=(
                "Autonomous host isolation or firewall modification.",
                "YARA binary malware scanning (not implemented in this repository).",
            ),
            supported_languages=("en", "bn"),
            safety_classification="advisory_only",
            limitations=(
                "Rule-template guidance only; does not synthesize novel semantic correlations.",
                "No YARA engine exists in the current codebase.",
            ),
            eval_dataset_version="1.0.0",
            deterministic_eval_pass_rate=1.0,
            live_llm_eval_status="NOT_RUN",
            fallback_engine="sigma_deterministic_only",
            approval_status="approved",
            owner="GovShield AI Technologies",
        ),
        ModelCard(
            model_id="llama3.1:8b-instruct-q4_K_M",
            model_version="q4_K_M",
            provider="ollama",
            intended_use=(
                "On-premises bilingual SOC alert summarization and draft investigation guidance.",
            ),
            out_of_scope_use=(
                "Unattended remediation or privileged tool execution.",
                "External cloud transmission of classified CII data.",
            ),
            supported_languages=("en", "bn"),
            safety_classification="advisory_only",
            limitations=(
                "Local GPU runtime required for live accuracy benchmarking.",
                "May hallucinate hypotheses unless grounded strictly to source_event_ids.",
            ),
            eval_dataset_version="1.0.0",
            deterministic_eval_pass_rate=1.0,
            live_llm_eval_status="BLOCKED",
            fallback_engine="govshield-rule-playbook-v1",
            approval_status="pending_review",
            owner="GovShield AI Technologies",
        ),
    ]
    return {c.model_id: c for c in cards}


def serialize_model_card_snapshot(card: ModelCard) -> dict[str, Any]:
    card.validate()
    return asdict(card)
