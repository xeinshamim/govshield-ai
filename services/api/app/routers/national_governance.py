"""Phase 4 National Operating Model Governance, Incident & Assurance FastAPI Router.

Registers CCR-03 (Cross-Agency Grants), CCR-04 (Forensic Legal Holds),
CCR-06 (National SEV-1 & Agency Incident Command), and CCR-07 (Assurance Vault
Migration 019 Parity + Governance Policies & Risk Acceptance) routes while
keeping services/api/app/main.py modular and concise.
"""
from __future__ import annotations

from typing import Any, Callable

from fastapi import APIRouter, Depends, Query, status

from app.core.security import ActorPrincipal
from app.handlers.assurance import (
    handle_create_assessor_grant,
    handle_create_vapt_finding,
    handle_list_assessor_grants,
    handle_list_vapt_findings,
    handle_revoke_assessor_grant,
    handle_update_vapt_finding,
)
from app.handlers.governance_workflows import (
    handle_accept_governance_risk,
    handle_approve_cross_agency_grant,
    handle_check_retention_purge,
    handle_lift_legal_hold,
    handle_list_cross_agency_grants,
    handle_list_governance_policies,
    handle_list_governance_risks,
    handle_list_legal_holds,
    handle_place_legal_hold,
    handle_publish_governance_policy,
    handle_request_cross_agency_grant,
    handle_revoke_cross_agency_grant,
)
from app.handlers.incidents import (
    handle_declare_incident,
    handle_list_incidents,
    handle_transition_incident,
)
from app.handlers.board_governance import (
    handle_create_board_committee,
    handle_list_board_committees,
    handle_list_board_resolutions,
    handle_list_doa_thresholds,
    handle_list_executive_decisions,
    handle_log_executive_decision,
    handle_propose_board_resolution,
    handle_ratify_board_resolution,
    handle_record_doa_threshold,
)
from app.handlers.obligations_claims import (
    handle_list_legal_obligations,
    handle_list_public_claims,
    handle_list_regulatory_changes,
    handle_log_regulatory_change,
    handle_record_legal_obligation,
    handle_submit_public_claim,
    handle_verify_public_claim,
)
from app.handlers.privacy_governance import (
    handle_approve_disposal,
    handle_create_dsar,
    handle_create_tia,
    handle_list_breach_clocks,
    handle_list_dsars,
    handle_list_tias,
    handle_start_breach_clock,
)
from app.handlers.crypto_pqc import (
    handle_create_pqc_wave,
    handle_list_crypto_inventory,
    handle_record_crypto_asset,
    handle_trigger_crypto_scan,
)
from app.handlers.continuity_escrow import (
    handle_list_escrow_deposits,
    handle_record_escrow_deposit,
    handle_record_restore_drill,
    handle_verify_escrow_deposit,
)
from app.handlers.assurance_cert_vault import (
    handle_create_assurance_capa,
    handle_get_standard_coverage,
    handle_upsert_standard_mapping,
)
from app.handlers.erp_hr_adapter import (
    handle_list_erp_hr_summary,
    handle_record_budget_variance,
    handle_record_insurance_policy,
    handle_sync_workforce_clearance,
)
from app.schemas.requests import (
    AcceptRiskRequest,
    ApproveCrossAgencyGrantRequest,
    ApproveDisposalRequest,
    CreateAssessorGrantRequest,
    CreateAssuranceCapaRequest,
    CreateBoardCommitteeRequest,
    CreateCrossAgencyGrantRequest,
    CreateDoaThresholdRequest,
    CreateDsarRequest,
    CreatePqcMigrationWaveRequest,
    CreateTiaRequest,
    CreateVaptFindingRequest,
    DeclareIncidentRequest,
    LiftLegalHoldRequest,
    LogExecutiveDecisionRequest,
    LogRegulatoryChangeRequest,
    PlaceLegalHoldRequest,
    ProposeBoardResolutionRequest,
    PublishGovernancePolicyRequest,
    RatifyBoardResolutionRequest,
    RecordBudgetVarianceRequest,
    RecordCryptoAssetRequest,
    RecordEscrowDepositRequest,
    RecordInsurancePolicyRequest,
    RecordLegalObligationRequest,
    RecordRestoreDrillRequest,
    RetentionPurgeCheckRequest,
    RevokeAssessorGrantRequest,
    RevokeCrossAgencyGrantRequest,
    StartBreachClockRequest,
    SubmitPublicClaimRequest,
    SyncWorkforceClearanceRequest,
    TransitionIncidentRequest,
    TriggerCryptoScanRequest,
    UpdateVaptFindingRequest,
    UpsertStandardMappingRequest,
    VerifyEscrowDepositRequest,
    VerifyPublicClaimRequest,
)


def create_national_governance_router(
    require_authenticated_actor: Callable[..., ActorPrincipal],
) -> APIRouter:
    router = APIRouter()

    @router.get("/api/v1/governance/cross-agency-grants")
    def list_cross_agency_grants(
        target_tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_cross_agency_grants(actor=actor, target_tenant_id=target_tenant_id)

    @router.post("/api/v1/governance/cross-agency-grants", status_code=status.HTTP_201_CREATED)
    def request_cross_agency_grant(
        body: CreateCrossAgencyGrantRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_request_cross_agency_grant(actor=actor, body=body)

    @router.post("/api/v1/governance/cross-agency-grants/{grant_id}/approve")
    def approve_cross_agency_grant(
        grant_id: str,
        body: ApproveCrossAgencyGrantRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_approve_cross_agency_grant(actor=actor, grant_id=grant_id, body=body)

    @router.post("/api/v1/governance/cross-agency-grants/{grant_id}/revoke")
    def revoke_cross_agency_grant(
        grant_id: str,
        body: RevokeCrossAgencyGrantRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_revoke_cross_agency_grant(actor=actor, grant_id=grant_id, body=body)

    @router.get("/api/v1/forensics/legal-holds")
    def list_forensic_legal_holds(
        tenant_id: str | None = Query(default=None),
        active_only: bool = Query(default=False),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_legal_holds(actor=actor, tenant_id=tenant_id, active_only=active_only)

    @router.post("/api/v1/forensics/legal-holds", status_code=status.HTTP_201_CREATED)
    def place_forensic_legal_hold(
        body: PlaceLegalHoldRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_place_legal_hold(actor=actor, body=body)

    @router.post("/api/v1/forensics/legal-holds/{hold_id}/lift")
    def lift_forensic_legal_hold(
        hold_id: str,
        body: LiftLegalHoldRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_lift_legal_hold(actor=actor, hold_id=hold_id, body=body)

    @router.post("/api/v1/forensics/legal-holds/retention-check")
    def check_forensic_retention_purge(
        body: RetentionPurgeCheckRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_check_retention_purge(actor=actor, body=body)

    @router.get("/api/v1/incidents")
    def list_incidents(
        tenant_id: str | None = Query(default=None),
        severity: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_incidents(actor=actor, tenant_id=tenant_id, severity=severity)

    @router.post("/api/v1/incidents", status_code=status.HTTP_201_CREATED)
    def declare_incident(
        body: DeclareIncidentRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_declare_incident(actor=actor, body=body)

    @router.post("/api/v1/incidents/{incident_id}/transition")
    def transition_incident(
        incident_id: str,
        body: TransitionIncidentRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_transition_incident(actor=actor, incident_id=incident_id, body=body)

    @router.get("/api/v1/assurance/assessor-grants")
    def list_assurance_assessor_grants(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_assessor_grants(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/assurance/assessor-grants", status_code=status.HTTP_201_CREATED)
    def create_assurance_assessor_grant(
        body: CreateAssessorGrantRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_create_assessor_grant(actor=actor, body=body)

    @router.post("/api/v1/assurance/assessor-grants/{grant_id}/revoke")
    def revoke_assurance_assessor_grant(
        grant_id: str,
        body: RevokeAssessorGrantRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_revoke_assessor_grant(actor=actor, grant_id=grant_id, body=body)

    @router.get("/api/v1/assurance/vapt-findings")
    def list_assurance_vapt_findings(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_vapt_findings(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/assurance/vapt-findings", status_code=status.HTTP_201_CREATED)
    def create_assurance_vapt_finding(
        body: CreateVaptFindingRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_create_vapt_finding(actor=actor, body=body)

    @router.patch("/api/v1/assurance/vapt-findings/{finding_id}")
    def update_assurance_vapt_finding(
        finding_id: str,
        body: UpdateVaptFindingRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_update_vapt_finding(actor=actor, finding_id=finding_id, body=body)

    @router.get("/api/v1/governance/policies")
    def list_governance_policies(
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_governance_policies(actor=actor)

    @router.post("/api/v1/governance/policies", status_code=status.HTTP_201_CREATED)
    def publish_governance_policy(
        body: PublishGovernancePolicyRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_publish_governance_policy(actor=actor, body=body)

    @router.get("/api/v1/governance/risks")
    def list_governance_risks(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_governance_risks(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/governance/risks/{risk_id}/accept", status_code=status.HTTP_201_CREATED)
    def accept_governance_risk(
        risk_id: str,
        body: AcceptRiskRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_accept_governance_risk(actor=actor, risk_id=risk_id, body=body)

    # --- Module M1: Board Registry, DoA Thresholds & Executive Decision Log ---
    @router.get("/api/v1/governance/board/committees")
    def list_board_committees(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_board_committees(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/governance/board/committees", status_code=status.HTTP_201_CREATED)
    def create_board_committee(
        body: CreateBoardCommitteeRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_create_board_committee(actor=actor, body=body)

    @router.get("/api/v1/governance/board/resolutions")
    def list_board_resolutions(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_board_resolutions(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/governance/board/resolutions", status_code=status.HTTP_201_CREATED)
    def propose_board_resolution(
        body: ProposeBoardResolutionRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_propose_board_resolution(actor=actor, body=body)

    @router.post("/api/v1/governance/board/resolutions/{resolution_id}/ratify")
    def ratify_board_resolution(
        resolution_id: str,
        body: RatifyBoardResolutionRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_ratify_board_resolution(actor=actor, resolution_id=resolution_id, body=body)

    @router.get("/api/v1/governance/doa-thresholds")
    def list_doa_thresholds(
        tenant_id: str | None = Query(default=None),
        domain_key: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_doa_thresholds(actor=actor, tenant_id=tenant_id, domain_key=domain_key)

    @router.post("/api/v1/governance/doa-thresholds", status_code=status.HTTP_201_CREATED)
    def record_doa_threshold(
        body: CreateDoaThresholdRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_record_doa_threshold(actor=actor, body=body)

    @router.get("/api/v1/governance/decisions")
    def list_executive_decisions(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_executive_decisions(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/governance/decisions", status_code=status.HTTP_201_CREATED)
    def log_executive_decision(
        body: LogExecutiveDecisionRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_log_executive_decision(actor=actor, body=body)

    # --- Module M2: Legal Obligations, Regulatory Changes & DOC-259 Public Claims ---
    @router.get("/api/v1/governance/obligations")
    def list_legal_obligations(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_legal_obligations(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/governance/obligations", status_code=status.HTTP_201_CREATED)
    def record_legal_obligation(
        body: RecordLegalObligationRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_record_legal_obligation(actor=actor, body=body)

    @router.get("/api/v1/governance/regulatory-changes")
    def list_regulatory_changes(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_regulatory_changes(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/governance/regulatory-changes", status_code=status.HTTP_201_CREATED)
    def log_regulatory_change(
        body: LogRegulatoryChangeRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_log_regulatory_change(actor=actor, body=body)

    @router.get("/api/v1/governance/public-claims")
    def list_public_claims(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_public_claims(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/governance/public-claims", status_code=status.HTTP_201_CREATED)
    def submit_public_claim(
        body: SubmitPublicClaimRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_submit_public_claim(actor=actor, body=body)

    @router.post("/api/v1/governance/public-claims/{claim_id}/verify")
    def verify_public_claim(
        claim_id: str,
        body: VerifyPublicClaimRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_verify_public_claim(actor=actor, claim_id=claim_id, body=body)

    # --- Module M3: DPO Privacy, DSAR, Shared TIA, Breach Clock & Disposal Gate ---
    @router.get("/api/v1/privacy/dsar")
    def list_privacy_dsars(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_dsars(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/privacy/dsar", status_code=status.HTTP_201_CREATED)
    def create_privacy_dsar(
        body: CreateDsarRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_create_dsar(actor=actor, body=body)

    @router.get("/api/v1/privacy/tia")
    def list_privacy_tias(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_tias(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/privacy/tia", status_code=status.HTTP_201_CREATED)
    def create_privacy_tia(
        body: CreateTiaRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_create_tia(actor=actor, body=body)

    @router.get("/api/v1/privacy/breach-clocks")
    def list_privacy_breach_clocks(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_breach_clocks(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/privacy/breach-clocks", status_code=status.HTTP_201_CREATED)
    def start_privacy_breach_clock(
        body: StartBreachClockRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_start_breach_clock(actor=actor, body=body)

    @router.post("/api/v1/privacy/disposal-approvals", status_code=status.HTTP_201_CREATED)
    def approve_privacy_disposal(
        body: ApproveDisposalRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_approve_disposal(actor=actor, body=body)

    # --- Module M4: Cryptographic Inventory & PQC Transition Tracker ---
    @router.get("/api/v1/security/crypto-inventory")
    def list_crypto_inventory(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_crypto_inventory(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/security/crypto-inventory/assets", status_code=status.HTTP_201_CREATED)
    def record_crypto_asset(
        body: RecordCryptoAssetRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_record_crypto_asset(actor=actor, body=body)

    @router.post("/api/v1/security/crypto-inventory/scan")
    def trigger_crypto_inventory_scan(
        body: TriggerCryptoScanRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_trigger_crypto_scan(actor=actor, body=body)

    @router.post("/api/v1/security/pqc-waves", status_code=status.HTTP_201_CREATED)
    def create_pqc_migration_wave(
        body: CreatePqcMigrationWaveRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_create_pqc_wave(actor=actor, body=body)

    # --- Module M5: Source/IP Escrow Verification & Continuity Vault ---
    @router.get("/api/v1/continuity/escrow-deposits")
    def list_escrow_deposits(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_escrow_deposits(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/continuity/escrow-deposits", status_code=status.HTTP_201_CREATED)
    def record_escrow_deposit(
        body: RecordEscrowDepositRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_record_escrow_deposit(actor=actor, body=body)

    @router.post("/api/v1/continuity/escrow-deposits/{deposit_id}/verify")
    def verify_escrow_deposit(
        deposit_id: str,
        body: VerifyEscrowDepositRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_verify_escrow_deposit(actor=actor, deposit_id=deposit_id, body=body)

    @router.post("/api/v1/continuity/restore-drills", status_code=status.HTTP_201_CREATED)
    def record_restore_drill(
        body: RecordRestoreDrillRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_record_restore_drill(actor=actor, body=body)

    # --- Module M6: External Certification & Assurance Evidence Vault ---
    @router.get("/api/v1/assurance/standards/{framework}/coverage")
    def get_standard_coverage(
        framework: str,
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_get_standard_coverage(actor=actor, framework=framework, tenant_id=tenant_id)

    @router.post("/api/v1/assurance/standard-mappings", status_code=status.HTTP_201_CREATED)
    def upsert_standard_mapping(
        body: UpsertStandardMappingRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_upsert_standard_mapping(actor=actor, body=body)

    @router.post("/api/v1/assurance/capa", status_code=status.HTTP_201_CREATED)
    def create_assurance_capa(
        body: CreateAssuranceCapaRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_create_assurance_capa(actor=actor, body=body)

    # --- Module M7: ERP / Finance / HRIS Read-Only Integration Adapters ---
    @router.get("/api/v1/integrations/erp-hr/summary")
    def list_erp_hr_summary(
        tenant_id: str | None = Query(default=None),
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_list_erp_hr_summary(actor=actor, tenant_id=tenant_id)

    @router.post("/api/v1/integrations/erp/budget-variances", status_code=status.HTTP_201_CREATED)
    def record_budget_variance(
        body: RecordBudgetVarianceRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_record_budget_variance(actor=actor, body=body)

    @router.post("/api/v1/integrations/erp/insurance-policies", status_code=status.HTTP_201_CREATED)
    def record_insurance_policy(
        body: RecordInsurancePolicyRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_record_insurance_policy(actor=actor, body=body)

    @router.post("/api/v1/integrations/hris/workforce-clearances", status_code=status.HTTP_201_CREATED)
    def sync_workforce_clearance(
        body: SyncWorkforceClearanceRequest,
        actor: ActorPrincipal = Depends(require_authenticated_actor),
    ) -> dict[str, Any]:
        return handle_sync_workforce_clearance(actor=actor, body=body)

    return router
