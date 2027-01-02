from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.core.security import PortalId


# ---------------------------------------------------------------------------
# Strict Pydantic v2 Request Models (extra="forbid" blocks mass assignment)
# ---------------------------------------------------------------------------
class TriageAlertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    status: str = Field(..., min_length=1, max_length=40)
    note: str = Field(default="", max_length=500)


class AnalyzeAlertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)


class VerifyLicenseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    license_token: str = Field(..., min_length=16, max_length=8192)
    region: str | None = Field(default=None, min_length=2, max_length=40)


class CreateApprovalRequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    category: str = Field(..., min_length=1, max_length=64)
    action_name: str = Field(..., min_length=1, max_length=80)
    target_resource: str = Field(..., min_length=1, max_length=160)
    justification: str = Field(..., min_length=8, max_length=500)
    ttl_minutes: int = Field(default=120, ge=5, le=1440)
    change_ticket_ref: str | None = Field(default=None, max_length=80)


class DecideApprovalRequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    decision: str = Field(..., min_length=1, max_length=32)
    note: str = Field(default="", max_length=500)


class ExecuteApprovalRequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    expected_category: str = Field(..., min_length=1, max_length=64)


class RevokeTokenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    jti: str = Field(..., min_length=4, max_length=256)
    ttl_seconds: int = Field(default=3600, ge=60, le=604800)


class MerkleProofStep(BaseModel):
    model_config = ConfigDict(extra="forbid")
    position: Literal["left", "right"]
    hash: str = Field(..., pattern=r"^[0-9a-f]{64}$")


class VerifyMerkleProofRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    merkle_root: str = Field(..., pattern=r"^[0-9a-f]{64}$")
    leaf_record: dict[str, Any]
    proof: list[MerkleProofStep] = Field(default_factory=list, max_length=64)


class PortalAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_sub: str = Field(..., min_length=2, max_length=128)
    tenant_id: str = Field(..., min_length=1, max_length=128)
    portal_id: PortalId
    authorized_modules: list[str] = Field(..., min_length=1, max_length=20)
    scope_type: Literal["STANDARD", "TEMPORARY", "EMERGENCY"] = "STANDARD"
    reason: str = Field(..., min_length=6, max_length=400)
    ttl_minutes: int | None = Field(default=None, ge=15, le=43200)
    incident_ticket_ref: str | None = Field(default=None, max_length=80)


class RevokePortalAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(..., min_length=6, max_length=300)


class RenewPortalAssignmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ttl_minutes: int = Field(..., ge=15, le=43200)
    reason: str = Field(..., min_length=6, max_length=300)


class AiKillSwitchGlobalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    disabled: bool
    reason: str = Field(..., min_length=8, max_length=500)
    approval_id: str | None = Field(default=None, max_length=128)
    break_glass: bool = False


class AiKillSwitchScopedRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scope: Literal["EXTERNAL_EGRESS", "MODEL", "FEATURE", "AGENCY"]
    target: str = Field(..., min_length=1, max_length=128)
    disabled: bool
    reason: str = Field(..., min_length=8, max_length=500)
    approved_alternative_model: str | None = Field(default=None, max_length=128)


class PromoteRolloutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    model_id: str = Field(..., min_length=1, max_length=128)
    target_stage: Literal["canary_5", "canary_25", "canary_100"]
    deterministic_eval_pass_rate: float = Field(..., ge=0.0, le=1.0)


class RollbackRolloutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    model_id: str = Field(..., min_length=1, max_length=128)
    reason: str = Field(..., min_length=4, max_length=300)


class CreateExportWatermarkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=1, max_length=128)
    artifact_label: str = Field(..., min_length=2, max_length=128)
    artifact_content_utf8: str = Field(..., min_length=1, max_length=65536)
    build_id: str = Field(default="build-local", min_length=2, max_length=128)


# ---------------------------------------------------------------------------
# Phase 4 National Operating Model CCR Request Schemas (CCR-03..CCR-07)
# ---------------------------------------------------------------------------
class CreateCrossAgencyGrantRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_tenant_id: str = Field(..., min_length=3, max_length=128)
    grantee_sub: str = Field(..., min_length=2, max_length=128)
    legal_authority_ref: str = Field(..., min_length=4, max_length=160)
    crisis_incident_id: str | None = Field(default=None, min_length=4, max_length=128)
    justification: str = Field(..., min_length=12, max_length=500)
    ttl_minutes: int = Field(default=240, ge=15, le=1440)


class ApproveCrossAgencyGrantRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    note: str = Field(default="Verified legal authority and approved temporary read grant.", min_length=4, max_length=400)


class RevokeCrossAgencyGrantRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(..., min_length=6, max_length=400)


class PlaceLegalHoldRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    resource_type: Literal["FORENSIC_CASE", "EVIDENCE_ITEM", "AUDIT_LOG_WINDOW", "INCIDENT"]
    resource_id: str = Field(..., min_length=2, max_length=160)
    legal_authority_ref: str = Field(..., min_length=4, max_length=160)
    reason: str = Field(..., min_length=12, max_length=500)


class LiftLegalHoldRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    legal_authority_ref: str = Field(..., min_length=4, max_length=160)
    lift_reason: str = Field(..., min_length=12, max_length=500)


class RetentionPurgeCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    resource_type: Literal["FORENSIC_CASE", "EVIDENCE_ITEM", "AUDIT_LOG_WINDOW", "INCIDENT"]
    resource_id: str = Field(..., min_length=2, max_length=160)


class DeclareIncidentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    title: str = Field(..., min_length=6, max_length=200)
    severity: Literal["SEV-1", "SEV-2", "SEV-3", "SEV-4"]
    summary: str = Field(..., min_length=12, max_length=1000)
    affected_assets: list[str] = Field(default_factory=list, max_length=50)
    commander_sub: str | None = Field(default=None, min_length=2, max_length=128)
    legal_authority_ref: str | None = Field(default=None, min_length=4, max_length=160)


class TransitionIncidentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    target_status: Literal["CONTAINING", "ERADICATING", "RECOVERING", "CLOSED"]
    note: str = Field(..., min_length=6, max_length=500)


class CreateAssessorGrantRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    assessor_uid: str = Field(..., min_length=2, max_length=128)
    assessor_email: str = Field(..., min_length=5, max_length=200)
    assessor_org: str = Field(..., min_length=2, max_length=160)
    allowed_frameworks: list[Literal["ISO27001_2022", "SOC2_TYPE_II", "VAPT"]] = Field(..., min_length=1, max_length=3)
    reason: str = Field(..., min_length=6, max_length=400)
    ttl_hours: int = Field(default=168, ge=1, le=720)


class RevokeAssessorGrantRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(..., min_length=6, max_length=400)


class CreateVaptFindingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    assessor_reference: str = Field(..., min_length=3, max_length=128)
    title: str = Field(..., min_length=4, max_length=220)
    severity: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFORMATIONAL"]
    affected_scope: str = Field(..., min_length=3, max_length=240)
    remediation_notes: str = Field(default="", max_length=1000)


class UpdateVaptFindingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    status: Literal["OPEN", "IN_REMEDIATION", "READY_FOR_RETEST", "VERIFIED_CLOSED", "RISK_ACCEPTED"]
    remediation_notes: str = Field(default="", max_length=1000)
    remediation_evidence_id: str | None = Field(default=None, min_length=4, max_length=128)
    retest_verified_by: str | None = Field(default=None, min_length=2, max_length=128)


class PublishGovernancePolicyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    policy_key: str = Field(..., min_length=3, max_length=128, pattern=r"^[a-zA-Z0-9._:-]+$")
    title: str = Field(..., min_length=6, max_length=200)
    version: str = Field(..., min_length=1, max_length=40)
    scope: Literal["NATIONAL", "SECTOR", "AGENCY"] = "NATIONAL"
    summary: str = Field(..., min_length=12, max_length=1000)
    content_sha256: str = Field(..., pattern=r"^[0-9a-f]{64}$")
    approval_id: str | None = Field(default=None, max_length=128)


class AcceptRiskRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    risk_title: str = Field(..., min_length=6, max_length=200)
    severity: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
    justification: str = Field(..., min_length=12, max_length=1000)
    compensating_controls: list[str] = Field(..., min_length=1, max_length=20)
    expires_days: int = Field(default=90, ge=1, le=365)


# ---------------------------------------------------------------------------
# Module M1 Request Schemas (DOC-089, DOC-090, DOC-091, DOC-263)
# ---------------------------------------------------------------------------
class CreateBoardCommitteeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    committee_code: str = Field(..., min_length=2, max_length=40, pattern=r"^[A-Za-z0-9_-]+$")
    name: str = Field(..., min_length=4, max_length=160)
    mandate_summary: str = Field(..., min_length=12, max_length=1000)
    quorum_required: int = Field(default=3, ge=1, le=25)
    chair_role_ref: str = Field(..., min_length=2, max_length=128)
    independent_majority_required: bool = True


class ProposeBoardResolutionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    committee_id: str | None = Field(default=None, min_length=4, max_length=128)
    resolution_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    title: str = Field(..., min_length=6, max_length=220)
    summary: str = Field(..., min_length=12, max_length=1500)
    document_sha256: str = Field(..., pattern=r"^[0-9a-fA-F]{64}$")


class RatifyBoardResolutionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["RATIFY", "REJECT"]
    note: str = Field(..., min_length=6, max_length=500)


class CreateDoaThresholdRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    domain_key: Literal[
        "FINANCIAL",
        "PROCUREMENT",
        "TECHNOLOGY",
        "SECURITY_EXCEPTION",
        "LEGAL_SETTLEMENT",
        "PUBLIC_COMMITMENT",
    ]
    action_label: str = Field(..., min_length=4, max_length=160)
    currency: str = Field(default="BDT", pattern=r"^[A-Za-z]{3}$")
    min_amount: float = Field(default=0.0, ge=0.0)
    max_amount: float | None = Field(default=None, ge=0.0)
    approving_authority_ref: str = Field(..., min_length=2, max_length=128)
    dual_control_required: bool = True
    non_delegable_sovereign: bool = False


class LogExecutiveDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    decision_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    doc_reference: str = Field(..., pattern=r"^DOC-[0-9]{3}$")
    title: str = Field(..., min_length=6, max_length=220)
    rationale: str = Field(..., min_length=12, max_length=1500)
    accountable_owner_ref: str = Field(..., min_length=2, max_length=128)
    status: Literal["OPEN", "APPROVED", "DEFERRED", "REJECTED", "CLOSED"] = "OPEN"
    resolution_id: str | None = Field(default=None, min_length=4, max_length=128)
    review_due_at: str | None = Field(default=None, max_length=64)


# ---------------------------------------------------------------------------
# Module M2 Request Schemas (DOC-096, DOC-101, DOC-227, DOC-259)
# ---------------------------------------------------------------------------
class RecordLegalObligationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    obligation_code: str = Field(..., min_length=4, max_length=64, pattern=r"^[A-Za-z0-9._-]+$")
    jurisdiction: str = Field(..., min_length=2, max_length=80)
    source_authority: str = Field(..., min_length=2, max_length=160)
    title: str = Field(..., min_length=6, max_length=220)
    obligation_type: Literal["STATUTORY", "REGULATORY", "CONTRACTUAL", "VOLUNTARY_STANDARD", "INTERNAL_POLICY"]
    owner_role_ref: str = Field(..., min_length=2, max_length=128)
    evidence_status: Literal[
        "VERIFIED",
        "PARTIALLY VERIFIED",
        "PROPOSED",
        "UNVERIFIED",
        "NOT IMPLEMENTED",
        "BLOCKED",
        "TBC",
        "NOT APPLICABLE",
    ] = "TBC"
    legal_counsel_verified: bool = False
    review_due_at: str | None = Field(default=None, max_length=64)


class LogRegulatoryChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    obligation_id: str | None = Field(default=None, min_length=4, max_length=128)
    change_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    summary: str = Field(..., min_length=12, max_length=1500)
    impact_level: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
    status: Literal["ASSESSING", "PLANNED", "IMPLEMENTED", "NOT_APPLICABLE"] = "ASSESSING"
    effective_date: str | None = Field(default=None, max_length=64)


class SubmitPublicClaimRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    claim_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    channel: Literal["WEBSITE", "TENDER_PROPOSAL", "PRESS_RELEASE", "EXECUTIVE_DECK", "TECHNICAL_DOC", "PARTNER_BRIEF"]
    claim_statement: str = Field(..., min_length=12, max_length=1000)
    evidence_artifact_ref: str | None = Field(default=None, min_length=4, max_length=300)
    evidence_sha256: str | None = Field(default=None, pattern=r"^[0-9a-fA-F]{64}$")


class VerifyPublicClaimRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["VERIFY", "REJECT", "RETRACT"]
    evidence_artifact_ref: str | None = Field(default=None, min_length=4, max_length=300)
    evidence_sha256: str | None = Field(default=None, pattern=r"^[0-9a-fA-F]{64}$")
    note: str = Field(..., min_length=6, max_length=500)


# ---------------------------------------------------------------------------
# Module M3 Request Schemas (DOC-166, DOC-201..DOC-205)
# ---------------------------------------------------------------------------
class CreateDsarRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    dsar_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    requester_ref: str = Field(..., min_length=4, max_length=128)
    request_type: Literal["ACCESS", "RECTIFICATION", "ERASURE", "RESTRICTION", "PORTABILITY", "OBJECTION"]
    due_at: str | None = Field(default=None, max_length=64)
    legal_basis_note: str = Field(..., min_length=6, max_length=500)


class CreateTiaRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    tia_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    source_jurisdiction: str = Field(..., min_length=2, max_length=80)
    destination_jurisdiction: str = Field(..., min_length=2, max_length=80)
    data_classification: Literal["PUBLIC", "RESTRICTED", "CONFIDENTIAL", "SECRET", "TOP_SECRET"]
    safeguard_summary: str = Field(..., min_length=12, max_length=1500)


class StartBreachClockRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    notice_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    incident_id: str | None = Field(default=None, min_length=4, max_length=128)
    authority_target: str = Field(..., min_length=2, max_length=160)
    summary: str = Field(..., min_length=12, max_length=1200)
    deadline_hours: int = Field(default=72, ge=1, le=720)


class ApproveDisposalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    resource_type: Literal["FORENSIC_CASE", "EVIDENCE_ITEM", "AUDIT_LOG_WINDOW", "INCIDENT"]
    resource_id: str = Field(..., min_length=2, max_length=160)
    retention_rule_ref: str = Field(..., min_length=4, max_length=128)
    requested_by_sub: str = Field(..., min_length=2, max_length=128)


# ---------------------------------------------------------------------------
# Module M4 Request Schemas (DOC-158, DOC-207, DOC-235)
# ---------------------------------------------------------------------------
class RecordCryptoAssetRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    asset_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    service_name: str = Field(..., min_length=2, max_length=160)
    usage_purpose: Literal[
        "TLS_SERVER",
        "MTLS_INTERNAL",
        "CODE_SIGNING",
        "AUDIT_HASHING",
        "DB_ENCRYPTION",
        "JWT_SIGNING",
        "ESCROW_MANIFEST",
    ]
    algorithm: str = Field(..., min_length=2, max_length=80)
    key_length_bits: int = Field(..., ge=128, le=16384)
    quantum_risk_class: Literal["LOW", "MODERATE", "HIGH", "CRITICAL", "TBC"]
    pqc_readiness: Literal[
        "INVENTORIED",
        "ASSESSED",
        "HYBRID_PLANNED",
        "HYBRID_DEPLOYED",
        "PQC_MIGRATED",
        "DECOMMISSIONED",
    ] = "INVENTORIED"
    fingerprint_sha256: str | None = Field(default=None, pattern=r"^[0-9a-fA-F]{64}$")
    expires_at: str | None = Field(default=None, max_length=64)
    notes: str = Field(default="", max_length=500)


class TriggerCryptoScanRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    scope_label: str = Field(..., min_length=2, max_length=128)
    expiry_threshold_days: int = Field(default=60, ge=1, le=365)
    owner_role_ref: str = Field(..., min_length=2, max_length=128)


class CreatePqcMigrationWaveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    wave_code: str = Field(..., min_length=3, max_length=64, pattern=r"^[A-Za-z0-9._-]+$")
    title: str = Field(..., min_length=6, max_length=200)
    target_algorithm: str = Field(..., min_length=2, max_length=100)
    target_quarter: str = Field(..., min_length=4, max_length=24)
    owner_role_ref: str = Field(..., min_length=2, max_length=128)
    hsm_dependency_note: str | None = Field(default=None, max_length=400)


# ---------------------------------------------------------------------------
# Module M5 Request Schemas (DOC-162, DOC-271, DOC-273)
# ---------------------------------------------------------------------------
class RecordEscrowDepositRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    deposit_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    custodian_org: str = Field(..., min_length=2, max_length=160)
    release_git_sha: str = Field(..., pattern=r"^[0-9a-fA-F]{40}$")
    manifest_sha256: str = Field(..., pattern=r"^[0-9a-fA-F]{64}$")
    receipt_ref: str | None = Field(default=None, min_length=4, max_length=160)


class VerifyEscrowDepositRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["VERIFY", "REJECT"]
    receipt_ref: str | None = Field(default=None, min_length=4, max_length=160)
    note: str = Field(..., min_length=6, max_length=500)


class RecordRestoreDrillRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    drill_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    escrow_deposit_id: str | None = Field(default=None, min_length=4, max_length=128)
    drill_scope: Literal["ESCROW_REBUILD", "DB_RESTORE", "FAILOVER_TABLETOP", "FULL_DR_EXERCISE"]
    outcome: Literal["PLANNED", "PASSED", "PARTIAL", "FAILED"]
    observed_rto_minutes: int | None = Field(default=None, ge=0, le=100000)
    observed_rpo_minutes: int | None = Field(default=None, ge=0, le=100000)
    evidence_artifact_ref: str | None = Field(default=None, min_length=4, max_length=300)
    evidence_sha256: str | None = Field(default=None, pattern=r"^[0-9a-fA-F]{64}$")
    summary: str = Field(..., min_length=12, max_length=1200)


# ---------------------------------------------------------------------------
# Module M6 Request Schemas (DOC-005, DOC-217..DOC-225)
# ---------------------------------------------------------------------------
class UpsertStandardMappingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    framework: Literal["ISO27001_2022", "SOC2_TYPE_II", "ISO22301_2019", "ISO42001_2023", "NIST_CSF_2"]
    clause_ref: str = Field(..., min_length=2, max_length=64)
    doc_reference: str = Field(..., pattern=r"^DOC-[0-9]{3}$")
    readiness_status: Literal[
        "VERIFIED",
        "PARTIALLY VERIFIED",
        "PROPOSED",
        "UNVERIFIED",
        "NOT IMPLEMENTED",
        "BLOCKED",
        "TBC",
        "NOT APPLICABLE",
    ] = "NOT IMPLEMENTED"
    linked_evidence_id: str | None = Field(default=None, min_length=4, max_length=128)
    notes: str = Field(default="", max_length=600)


class CreateAssuranceCapaRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    capa_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    nonconformity_id: str | None = Field(default=None, min_length=4, max_length=128)
    framework: Literal["ISO27001_2022", "SOC2_TYPE_II", "ISO22301_2019", "ISO42001_2023", "NIST_CSF_2"]
    title: str = Field(..., min_length=6, max_length=220)
    action_plan: str = Field(..., min_length=12, max_length=1500)
    owner_role_ref: str = Field(..., min_length=2, max_length=128)
    due_at: str | None = Field(default=None, max_length=64)


# ---------------------------------------------------------------------------
# Module M7 Request Schemas (DOC-111..133, DOC-187..192)
# ---------------------------------------------------------------------------
class RecordBudgetVarianceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    snapshot_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    fiscal_period: str = Field(..., pattern=r"^[0-9]{4}(-Q[1-4]|-[0-1][0-9])?$")
    cost_center_code: str = Field(..., min_length=2, max_length=64, pattern=r"^[A-Za-z0-9._-]+$")
    currency: str = Field(default="BDT", pattern=r"^[A-Za-z]{3}$")
    budgeted_amount: float = Field(..., ge=0.0)
    actual_amount: float = Field(..., ge=0.0)
    source_erp_ref: str | None = Field(default=None, max_length=128)


class RecordInsurancePolicyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    policy_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:/-]+$")
    policy_type: Literal["CYBER_LIABILITY", "TECH_EO", "D_AND_O", "PROPERTY_CONTINUITY", "OTHER"]
    insurer_name: str = Field(..., min_length=2, max_length=160)
    coverage_currency: str = Field(default="BDT", pattern=r"^[A-Za-z]{3}$")
    coverage_limit_amount: float | None = Field(default=None, ge=0.0)
    valid_until: str | None = Field(default=None, max_length=64)


class SyncWorkforceClearanceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    person_ref: str = Field(..., min_length=4, max_length=80, pattern=r"^[A-Za-z0-9._:-]+$")
    clearance_active: bool
    clearance_tier: Literal["NONE", "BASELINE", "RESTRICTED", "CONFIDENTIAL", "SECRET", "TOP_SECRET"]
    vetting_expires_at: str | None = Field(default=None, max_length=64)
    source_hris_ref: str | None = Field(default=None, max_length=128)


# ---------------------------------------------------------------------------
# Phase 1 Core Hardening Schemas (Shift Handover, Rule Validation, Custody)
# ---------------------------------------------------------------------------
class CreateShiftHandoverRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    shift_code: str = Field(..., min_length=2, max_length=32, pattern=r"^[A-Za-z0-9._:-]+$")
    incoming_analyst: str = Field(..., min_length=2, max_length=128)
    open_critical_count: int = Field(default=0, ge=0, le=100000)
    open_high_count: int = Field(default=0, ge=0, le=100000)
    handover_notes: str = Field(..., min_length=5, max_length=1000)


class ValidateRuleFixturesRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    positive_event: dict[str, Any]
    negative_event: dict[str, Any] | None = None


class VerifyCustodyHashRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tenant_id: str | None = Field(default=None, min_length=3, max_length=128)
    evidence_id: str = Field(..., min_length=2, max_length=128, pattern=r"^[A-Za-z0-9._:-]+$")
    payload_utf8: str = Field(..., min_length=1, max_length=65536)
    expected_sha256: str = Field(..., pattern=r"^[0-9a-f]{64}$")
    prev_custody_hash: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")





