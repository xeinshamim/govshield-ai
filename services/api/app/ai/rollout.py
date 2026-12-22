"""
GovShield AI Technologies — Model Rollout Lifecycle (Shadow Mode, Canary & Rollback).

Features:
  - Isolated shadow mode evaluation (never triggers privileged actions or mutates responses)
  - Deterministic tenant/request-scoped canary traffic bucketing (`5%`, `25%`, `100%`)
  - Human-approved stage promotion gates requiring passing deterministic eval score
  - Immediate rollback to baseline version on error/regression
  - Explicit deterministic fallback disclosure (Sigma-compatible rules ONLY — NO YARA engine exists)
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass
from typing import Any

VALID_ROLLOUT_STAGES = ("shadow", "canary_5", "canary_25", "canary_100", "rolled_back")
STAGE_PERCENTAGES = {
    "shadow": 0,
    "canary_5": 5,
    "canary_25": 25,
    "canary_100": 100,
    "rolled_back": 0,
}

FALLBACK_DISCLOSURE_TEXT = (
    "Deterministic fallback uses Sigma-compatible JSON rules in services/api/rules/. "
    "No YARA binary malware scanning engine is implemented in this repository."
)


@dataclass
class ModelRolloutState:
    model_id: str
    baseline_version: str
    candidate_version: str
    stage: str = "shadow"
    shadow_isolated: bool = True
    rollback_reason: str | None = None
    approved_by: str | None = None
    fallback_engine: str = "sigma_deterministic_only"
    yara_implemented: bool = False

    def __post_init__(self) -> None:
        if self.stage not in VALID_ROLLOUT_STAGES:
            raise ValueError(f"Unsupported rollout stage '{self.stage}'.")

    @property
    def canary_percentage(self) -> int:
        return STAGE_PERCENTAGES[self.stage]

    def select_version(self, *, tenant_id: str, request_key: str) -> tuple[str, str]:
        """
        Deterministically selects `(active_version, rollout_stage_label)` for the caller.
        In `shadow` mode, ALWAYS returns `baseline_version` for user-facing output so
        shadow inference stays strictly isolated from live decisions.
        """
        if self.stage in ("shadow", "rolled_back"):
            return self.baseline_version, self.stage
        if self.stage == "canary_100":
            return self.candidate_version, self.stage
        bucket_seed = f"{self.model_id}|{self.candidate_version}|{tenant_id}|{request_key}".encode("utf-8")
        bucket = int.from_bytes(hashlib.sha256(bucket_seed).digest()[:4], "big") % 100
        if bucket < self.canary_percentage:
            return self.candidate_version, self.stage
        return self.baseline_version, "primary"

    def promote(
        self,
        *,
        target_stage: str,
        approver_sub: str,
        deterministic_eval_pass_rate: float,
        min_required_pass_rate: float = 0.95,
    ) -> None:
        if target_stage not in ("canary_5", "canary_25", "canary_100"):
            raise ValueError(f"Invalid promotion target '{target_stage}'.")
        if not approver_sub or not approver_sub.strip():
            raise ValueError("Human approver identifier is required to promote a model rollout.")
        if deterministic_eval_pass_rate < min_required_pass_rate:
            raise ValueError(
                f"Promotion blocked: eval pass rate {deterministic_eval_pass_rate:.2%} "
                f"below required {min_required_pass_rate:.2%}."
            )
        order = {"shadow": 0, "canary_5": 1, "canary_25": 2, "canary_100": 3, "rolled_back": -1}
        if order[target_stage] <= order[self.stage]:
            raise ValueError(f"Cannot promote from '{self.stage}' to '{target_stage}'.")
        self.stage = target_stage
        self.approved_by = approver_sub.strip()
        self.rollback_reason = None

    def rollback(self, *, reason: str, actor_sub: str) -> None:
        self.stage = "rolled_back"
        self.rollback_reason = (reason or "manual_rollback").strip()[:300]
        self.approved_by = actor_sub.strip()

    def to_dict(self) -> dict[str, Any]:
        return {
            "model_id": self.model_id,
            "baseline_version": self.baseline_version,
            "candidate_version": self.candidate_version,
            "stage": self.stage,
            "canary_percentage": self.canary_percentage,
            "shadow_isolated": self.shadow_isolated,
            "rollback_reason": self.rollback_reason,
            "approved_by": self.approved_by,
            "fallback_engine": self.fallback_engine,
            "yara_implemented": False,
            "fallback_disclosure": FALLBACK_DISCLOSURE_TEXT,
        }
