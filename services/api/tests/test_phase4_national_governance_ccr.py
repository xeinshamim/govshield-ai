"""Phase 4 National Operating Model CCR-01..CCR-08 & Authorization Test Suite (ATEST-01..ATEST-14).

Executes natively in both pure-stdlib Python 3.11 and full FastAPI environments (zero skipped tests):
- CCR-01: Complete 41-role National Governance Taxonomy + backward compatibility with 6 Track A roles
- CCR-02: ABAC claims (`org_type`, `clearance_tier`, `sovereign_enclave`, `governance_role`),
          fail-closed vendor prohibition on standing platform_superadmin and sovereign actions,
          independent assessor read-only lock, MFA enforcement
- CCR-03: Warrant/crisis-order Cross-Agency Temporary Read Grants (4-eyes, TTL, WORM fan-out)
- CCR-04: Forensic Legal Holds (`legal_hold_active` retention purge block + 4-eyes lift)
- CCR-05: Government ITSM / CAB Ticket Validation Webhook (format, HMAC, SSRF block, fail-closed)
- CCR-06: Formal National SEV-1 Declaration vs Agency SEV-2..SEV-4 separation
- CCR-07: Track A Assurance Vault Parity (Migration 019 assessor grants & VAPT findings) +
          Governance Policies & Risk Acceptance endpoints
- ATEST-01 through ATEST-14 authorization matrix test cases
"""
from __future__ import annotations

import os
import time
import unittest
from types import SimpleNamespace

os.environ["GOVSHIELD_TESTING"] = "1"
os.environ["GOVSHIELD_JWT_ALLOW_HS256"] = "true"
os.environ["GOVSHIELD_OIDC_HS256_SECRET"] = "test-govshield-phase4-ccr-secret-key-32bytes"
os.environ["GOVSHIELD_OIDC_ISSUER"] = "https://auth.govshield.local/realms/govshield"
os.environ["GOVSHIELD_OIDC_AUDIENCE"] = "govshield-api"

from app.core.governance_rbac import (
    GOVERNANCE_ROLE_SPECS,
    resolve_governance_role,
)
from app.core.itsm import ItsmValidationError, validate_itsm_ticket, validate_itsm_webhook_url
from app.core.oidc import TokenVerificationError, sign_hs256_test_jwt, verify_oidc_jwt
from app.core.security import ActorPrincipal, AuthorizationError, authorize_action
from app.handlers.assurance import (
    HTTPException as AssuranceHTTPException,
    assurance_vault_registry,
    handle_create_assessor_grant,
    handle_create_vapt_finding,
    handle_list_vapt_findings,
    handle_update_vapt_finding,
)
from app.handlers.governance_workflows import (
    HTTPException as GovernanceHTTPException,
    cross_agency_grant_registry,
    forensic_legal_hold_registry,
    governance_policy_registry,
    handle_accept_governance_risk,
    handle_approve_cross_agency_grant,
    handle_check_retention_purge,
    handle_lift_legal_hold,
    handle_place_legal_hold,
    handle_publish_governance_policy,
    handle_request_cross_agency_grant,
    handle_revoke_cross_agency_grant,
)
from app.handlers.incidents import (
    HTTPException as IncidentsHTTPException,
    handle_declare_incident,
    handle_list_incidents,
    handle_transition_incident,
    incident_command_registry,
)

TEST_SECRET = os.environ["GOVSHIELD_OIDC_HS256_SECRET"]
TEST_ISSUER = os.environ["GOVSHIELD_OIDC_ISSUER"]
TEST_AUDIENCE = os.environ["GOVSHIELD_OIDC_AUDIENCE"]


def _verify_minted_actor(
    *,
    sub: str,
    roles: list[str],
    tenant_id: str | None = "tenant-ministry-finance",
    mfa_verified: bool = True,
    org_type: str | None = "government",
    clearance_tier: str | None = "SECRET",
    sovereign_enclave: str | None = "BD-NDC-PRIMARY",
    governance_role: str | None = None,
    exp_offset_seconds: int = 1800,
) -> ActorPrincipal:
    now = int(time.time())
    payload: dict[str, object] = {
        "iss": TEST_ISSUER,
        "aud": TEST_AUDIENCE,
        "sub": sub,
        "iat": now - 5,
        "exp": now + exp_offset_seconds,
        "jti": f"jti-{sub}-{now}-{os.urandom(3).hex()}",
        "realm_access": {"roles": roles},
        "amr": ["pwd", "totp"] if mfa_verified else ["pwd"],
        "acr": "aal2" if mfa_verified else "aal1",
        "mfa_verified": mfa_verified,
    }
    if tenant_id is not None:
        payload["tenant_id"] = tenant_id
    if org_type is not None:
        payload["org_type"] = org_type
    if clearance_tier is not None:
        payload["clearance_tier"] = clearance_tier
    if sovereign_enclave is not None:
        payload["sovereign_enclave"] = sovereign_enclave
    if governance_role is not None:
        payload["governance_role"] = governance_role

    token = sign_hs256_test_jwt(payload, TEST_SECRET)
    return verify_oidc_jwt(
        token=token,
        expected_issuer=TEST_ISSUER,
        expected_audience=TEST_AUDIENCE,
        hs256_secret=TEST_SECRET,
        allow_hs256=True,
    )


class TestPhase4NationalGovernanceCCR(unittest.TestCase):
    def setUp(self) -> None:
        cross_agency_grant_registry.reset()
        forensic_legal_hold_registry.reset()
        governance_policy_registry.reset()
        incident_command_registry.reset()
        assurance_vault_registry.reset()

    # ------------------------------------------------------------------
    # CCR-01: Complete 41-role taxonomy & backward compatibility
    # ------------------------------------------------------------------
    def test_ccr01_all_41_governance_roles_registered_and_resolvable(self) -> None:
        self.assertEqual(len(GOVERNANCE_ROLE_SPECS), 41)
        role_ids = {s.role_id for s in GOVERNANCE_ROLE_SPECS}
        self.assertIn("RL-N01", role_ids)
        self.assertIn("RL-A01", role_ids)
        self.assertIn("RL-S01", role_ids)
        self.assertIn("RL-V01", role_ids)
        self.assertIn("RL-I03", role_ids)

        spec_by_slug = resolve_governance_role("gov_nca_commander")
        spec_by_id = resolve_governance_role("RL-N02")
        self.assertIsNotNone(spec_by_slug)
        self.assertEqual(spec_by_slug, spec_by_id)
        assert spec_by_slug is not None
        self.assertEqual(spec_by_slug.canonical_role, "platform_superadmin")
        self.assertEqual(spec_by_slug.org_type, "government")

        actor = _verify_minted_actor(
            sub="nca-giso-1",
            roles=["gov_giso"],
            tenant_id="national-command",
            org_type="government",
            clearance_tier="TOP_SECRET",
            sovereign_enclave="BD-NDC-PRIMARY",
            mfa_verified=True,
        )
        self.assertEqual(actor.role, "platform_superadmin")
        self.assertEqual(actor.governance_role, "RL-N05")
        resolved_actor_spec = resolve_governance_role(actor.governance_role)
        self.assertIsNotNone(resolved_actor_spec)
        assert resolved_actor_spec is not None
        self.assertEqual(resolved_actor_spec.slug, "gov_giso")
        self.assertEqual(actor.org_type, "government")
        self.assertEqual(actor.clearance_tier, "TOP_SECRET")
        self.assertEqual(actor.sovereign_enclave, "BD-NDC-PRIMARY")

    # ------------------------------------------------------------------
    # ATEST-01: Missing / invalid / expired OIDC token fails closed
    # ------------------------------------------------------------------
    def test_atest01_unauthenticated_and_expired_token_denied(self) -> None:
        with self.assertRaises(TokenVerificationError):
            verify_oidc_jwt(
                token="not.a.valid.jwt",
                expected_issuer=TEST_ISSUER,
                expected_audience=TEST_AUDIENCE,
                hs256_secret=TEST_SECRET,
                allow_hs256=True,
            )
        with self.assertRaises(TokenVerificationError):
            _verify_minted_actor(
                sub="expired-user",
                roles=["gov_nca_commander"],
                exp_offset_seconds=-120,
            )

    # ------------------------------------------------------------------
    # ATEST-02: Vendor principal attempting standing platform_superadmin fails closed (CCR-02)
    # ------------------------------------------------------------------
    def test_atest02_vendor_standing_superadmin_rejected_at_oidc_layer(self) -> None:
        with self.assertRaises(TokenVerificationError):
            _verify_minted_actor(
                sub="vendor-ops-1",
                roles=["platform_superadmin", "vendor_devsecops"],
                org_type="vendor",
                clearance_tier="SECRET",
            )

    # ------------------------------------------------------------------
    # ATEST-03: Vendor principal blocked from sovereign governance actions (CCR-02)
    # ------------------------------------------------------------------
    def test_atest03_vendor_blocked_from_sovereign_policy_and_risk_acceptance(self) -> None:
        vendor_actor = _verify_minted_actor(
            sub="vendor-eng-2",
            roles=["vendor_devsecops"],
            tenant_id="tenant-ministry-finance",
            org_type="vendor",
            clearance_tier="RESTRICTED",
            mfa_verified=True,
        )
        with self.assertRaises(GovernanceHTTPException) as ctx_pol:
            handle_publish_governance_policy(
                actor=vendor_actor,
                body=SimpleNamespace(
                    policy_key="gov.sovereign.ai",
                    title="National AI Policy v1",
                    version="1.0.0",
                    scope="NATIONAL",
                    summary="Attempted vendor policy publish must fail closed.",
                    content_sha256="a" * 64,
                    approval_id=None,
                ),
            )
        self.assertEqual(ctx_pol.exception.status_code, 403)

        with self.assertRaises(GovernanceHTTPException) as ctx_risk:
            handle_accept_governance_risk(
                actor=vendor_actor,
                risk_id="RISK-2027-01",
                body=SimpleNamespace(
                    tenant_id="tenant-ministry-finance",
                    risk_title="Residual risk acceptance by vendor",
                    severity="HIGH",
                    justification="Vendor must never accept sovereign government risk.",
                    compensating_controls=["WAF"],
                    expires_days=30,
                ),
            )
        self.assertEqual(ctx_risk.exception.status_code, 403)

    # ------------------------------------------------------------------
    # ATEST-04: Independent external assessor strictly read-only (CCR-02 & CCR-07)
    # ------------------------------------------------------------------
    def test_atest04_independent_assessor_read_only_lock(self) -> None:
        assessor = _verify_minted_actor(
            sub="ext-vapt-assessor-1",
            roles=["ind_vapt_assessor"],
            tenant_id="tenant-ministry-finance",
            org_type="independent",
            clearance_tier="CONFIDENTIAL",
            mfa_verified=True,
        )
        res_read = handle_list_vapt_findings(actor=assessor, tenant_id="tenant-ministry-finance")
        self.assertEqual(res_read["findings"], [])

        with self.assertRaises(AssuranceHTTPException) as ctx_write:
            handle_create_vapt_finding(
                actor=assessor,
                body=SimpleNamespace(
                    tenant_id="tenant-ministry-finance",
                    assessor_reference="VAPT-2027-001",
                    title="Unauthorized write by independent assessor",
                    severity="HIGH",
                    affected_scope="api-gateway",
                    remediation_notes="",
                ),
            )
        self.assertEqual(ctx_write.exception.status_code, 403)

    # ------------------------------------------------------------------
    # ATEST-05: Missing MFA blocked on privileged sovereign endpoints
    # ------------------------------------------------------------------
    def test_atest05_missing_mfa_blocked_on_privileged_actions(self) -> None:
        no_mfa_nca = _verify_minted_actor(
            sub="nca-cmd-nomfa",
            roles=["gov_nca_commander"],
            tenant_id="national-command",
            org_type="government",
            clearance_tier="TOP_SECRET",
            mfa_verified=False,
        )
        with self.assertRaises(IncidentsHTTPException) as ctx:
            handle_declare_incident(
                actor=no_mfa_nca,
                body=SimpleNamespace(
                    tenant_id="tenant-ministry-finance",
                    title="National SEV-1 Without MFA",
                    severity="SEV-1",
                    summary="Must be denied because MFA is not verified.",
                    affected_assets=[],
                    commander_sub=None,
                    legal_authority_ref=None,
                ),
            )
        self.assertEqual(ctx.exception.status_code, 403)

    # ------------------------------------------------------------------
    # ATEST-06: Formal National SEV-1 restricted to National Command (CCR-06 / AUTH-06)
    # ------------------------------------------------------------------
    def test_atest06_sev1_restricted_to_national_command_and_clearance(self) -> None:
        agency_lead = _verify_minted_actor(
            sub="agency-soc-lead-1",
            roles=["agency_incident_commander"],
            tenant_id="tenant-ministry-finance",
            org_type="agency",
            clearance_tier="SECRET",
            mfa_verified=True,
        )
        with self.assertRaises(IncidentsHTTPException) as ctx_agency:
            handle_declare_incident(
                actor=agency_lead,
                body=SimpleNamespace(
                    tenant_id="tenant-ministry-finance",
                    title="Agency Attempting National SEV-1",
                    severity="SEV-1",
                    summary="Agency IC must not declare National SEV-1.",
                    affected_assets=[],
                    commander_sub=None,
                    legal_authority_ref=None,
                ),
            )
        self.assertEqual(ctx_agency.exception.status_code, 403)

        low_clearance_nca = _verify_minted_actor(
            sub="nca-low-clr",
            roles=["gov_nca_commander"],
            tenant_id="national-command",
            org_type="government",
            clearance_tier="RESTRICTED",
            mfa_verified=True,
        )
        with self.assertRaises(IncidentsHTTPException) as ctx_clr:
            handle_declare_incident(
                actor=low_clearance_nca,
                body=SimpleNamespace(
                    tenant_id="tenant-ministry-finance",
                    title="Low Clearance SEV-1 Attempt",
                    severity="SEV-1",
                    summary="SEV-1 requires SECRET or TOP_SECRET clearance.",
                    affected_assets=[],
                    commander_sub=None,
                    legal_authority_ref=None,
                ),
            )
        self.assertEqual(ctx_clr.exception.status_code, 403)

        nca_ic = _verify_minted_actor(
            sub="nca-cmd-1",
            roles=["gov_nca_commander"],
            tenant_id="national-command",
            org_type="government",
            clearance_tier="TOP_SECRET",
            mfa_verified=True,
        )
        created = handle_declare_incident(
            actor=nca_ic,
            body=SimpleNamespace(
                tenant_id="tenant-ministry-finance",
                title="National Critical Infrastructure Ransomware",
                severity="SEV-1",
                summary="Coordinated national crisis response declared under AUTH-06.",
                affected_assets=["fin-core-01"],
                commander_sub="nca-cmd-1",
                legal_authority_ref="NCA-CRISIS-2027-01",
            ),
        )["incident"]
        self.assertEqual(created["severity"], "SEV-1")
        self.assertEqual(created["command_tier"], "NATIONAL_CRISIS_COMMAND")

    # ------------------------------------------------------------------
    # ATEST-07: Agency SEV-2..SEV-4 strictly tenant-scoped (CCR-06 / AUTH-07)
    # ------------------------------------------------------------------
    def test_atest07_agency_sev2_tenant_isolation(self) -> None:
        agency_ic = _verify_minted_actor(
            sub="fin-ic-1",
            roles=["agency_incident_commander"],
            tenant_id="tenant-ministry-finance",
            org_type="agency",
            clearance_tier="SECRET",
            mfa_verified=True,
        )
        own = handle_declare_incident(
            actor=agency_ic,
            body=SimpleNamespace(
                tenant_id="tenant-ministry-finance",
                title="Finance Portal Credential Stuffing",
                severity="SEV-2",
                summary="Agency-scoped incident declaration within own tenant.",
                affected_assets=[],
                commander_sub=None,
                legal_authority_ref=None,
            ),
        )["incident"]
        self.assertEqual(own["status"], "DECLARED")

        with self.assertRaises(IncidentsHTTPException) as ctx_other:
            handle_declare_incident(
                actor=agency_ic,
                body=SimpleNamespace(
                    tenant_id="tenant-ministry-health",
                    title="Cross-Tenant Incident Declaration Attempt",
                    severity="SEV-2",
                    summary="Must fail closed across tenant boundary.",
                    affected_assets=[],
                    commander_sub=None,
                    legal_authority_ref=None,
                ),
            )
        self.assertEqual(ctx_other.exception.status_code, 403)

        updated = handle_transition_incident(
            actor=agency_ic,
            incident_id=own["id"],
            body=SimpleNamespace(
                tenant_id="tenant-ministry-finance",
                target_status="CONTAINING",
                note="Blocked source ASN and rotated session keys.",
            ),
        )["incident"]
        self.assertEqual(updated["status"], "CONTAINING")

    # ------------------------------------------------------------------
    # ATEST-08 & ATEST-09: Cross-agency grant 4-eyes, WORM fan-out & revocation (CCR-03 / AUTH-05)
    # ------------------------------------------------------------------
    def test_atest08_and_09_cross_agency_grant_four_eyes_fanout_and_revocation(self) -> None:
        health_ic = _verify_minted_actor(
            sub="health-ic-1",
            roles=["agency_incident_commander"],
            tenant_id="tenant-ministry-health",
            org_type="agency",
            mfa_verified=True,
        )
        handle_declare_incident(
            actor=health_ic,
            body=SimpleNamespace(
                tenant_id="tenant-ministry-health",
                title="Health Registry Intrusion",
                severity="SEV-2",
                summary="Suspicious lateral movement detected in health enclave.",
                affected_assets=[],
                commander_sub=None,
                legal_authority_ref=None,
            ),
        )

        nsoc_director = _verify_minted_actor(
            sub="nsoc-director-1",
            roles=["nsoc_director"],
            tenant_id="tenant-ministry-finance",
            org_type="nsoc",
            clearance_tier="TOP_SECRET",
            mfa_verified=True,
        )
        # Blocked before grant
        with self.assertRaises(IncidentsHTTPException) as ctx_pre:
            handle_list_incidents(actor=nsoc_director, tenant_id="tenant-ministry-health")
        self.assertEqual(ctx_pre.exception.status_code, 403)

        # Request grant
        grant = handle_request_cross_agency_grant(
            actor=nsoc_director,
            body=SimpleNamespace(
                target_tenant_id="tenant-ministry-health",
                grantee_sub="nsoc-director-1",
                legal_authority_ref="WARRANT-BD-2027-044",
                crisis_incident_id=None,
                justification="Joint inter-agency threat correlation under NCA warrant.",
                ttl_minutes=60,
            ),
        )["grant"]

        # Self-approval blocked (4-eyes)
        nca_same_sub = _verify_minted_actor(
            sub="nsoc-director-1",
            roles=["gov_giso"],
            tenant_id="national-command",
            org_type="government",
            clearance_tier="TOP_SECRET",
            mfa_verified=True,
        )
        with self.assertRaises(GovernanceHTTPException) as ctx_self:
            handle_approve_cross_agency_grant(
                actor=nca_same_sub,
                grant_id=grant["id"],
                body=SimpleNamespace(note="Attempting self approval"),
            )
        self.assertEqual(ctx_self.exception.status_code, 400)

        # Independent GISO approves grant
        giso_approver = _verify_minted_actor(
            sub="gov-giso-approver",
            roles=["gov_giso"],
            tenant_id="national-command",
            org_type="government",
            clearance_tier="TOP_SECRET",
            mfa_verified=True,
        )
        approved = handle_approve_cross_agency_grant(
            actor=giso_approver,
            grant_id=grant["id"],
            body=SimpleNamespace(note="Warrant verified by legal officer."),
        )["grant"]
        self.assertEqual(approved["status"], "APPROVED")

        # Cross-agency read succeeds AND logs GLOBAL_CROSS_TENANT_FANOUT WORM event
        allowed = handle_list_incidents(actor=nsoc_director, tenant_id="tenant-ministry-health")
        self.assertEqual(allowed["cross_agency_grant_id"], grant["id"])
        self.assertEqual(len(allowed["incidents"]), 1)
        fanout_events = [
            e for e in cross_agency_grant_registry.list_audit_events()
            if e["event_type"] == "GLOBAL_CROSS_TENANT_FANOUT"
        ]
        self.assertEqual(len(fanout_events), 1)
        self.assertEqual(fanout_events[0]["payload"]["legal_authority_ref"], "WARRANT-BD-2027-044")

        # Revocation immediately re-blocks cross-agency read (ATEST-09)
        handle_revoke_cross_agency_grant(
            actor=giso_approver,
            grant_id=grant["id"],
            body=SimpleNamespace(reason="Correlation complete; closing temporary cross-agency read window."),
        )
        with self.assertRaises(IncidentsHTTPException) as ctx_post:
            handle_list_incidents(actor=nsoc_director, tenant_id="tenant-ministry-health")
        self.assertEqual(ctx_post.exception.status_code, 403)

    # ------------------------------------------------------------------
    # ATEST-10 & ATEST-11: Forensic Legal Hold blocks purge & enforces 4-eyes lift (CCR-04 / AUTH-18)
    # ------------------------------------------------------------------
    def test_atest10_and_11_legal_hold_blocks_purge_and_requires_four_eyes_lift(self) -> None:
        custodian_1 = _verify_minted_actor(
            sub="evidence-custodian-1",
            roles=["agency_evidence_custodian"],
            tenant_id="tenant-ministry-finance",
            org_type="agency",
            clearance_tier="SECRET",
            mfa_verified=True,
        )
        data_gov_2 = _verify_minted_actor(
            sub="gov-data-gov-2",
            roles=["gov_data_governance"],
            tenant_id="tenant-ministry-finance",
            org_type="government",
            clearance_tier="SECRET",
            mfa_verified=True,
        )

        hold = handle_place_legal_hold(
            actor=custodian_1,
            body=SimpleNamespace(
                tenant_id="tenant-ministry-finance",
                resource_type="EVIDENCE_ITEM",
                resource_id="ev-pcap-2027-001",
                legal_authority_ref="COURT-ORDER-DHAKA-2027-88",
                reason="Preserve forensic disk and PCAP chain of custody for judicial review.",
            ),
        )["legal_hold"]
        self.assertTrue(hold["legal_hold_active"])

        # Purge check fails closed with 409 LEGAL_HOLD_ACTIVE
        with self.assertRaises(GovernanceHTTPException) as ctx_purge:
            handle_check_retention_purge(
                actor=custodian_1,
                body=SimpleNamespace(
                    tenant_id="tenant-ministry-finance",
                    resource_type="EVIDENCE_ITEM",
                    resource_id="ev-pcap-2027-001",
                ),
            )
        self.assertEqual(ctx_purge.exception.status_code, 409)
        self.assertEqual(ctx_purge.exception.detail["error"], "LEGAL_HOLD_ACTIVE")

        # Self-lift blocked (4-eyes)
        with self.assertRaises(GovernanceHTTPException) as ctx_self:
            handle_lift_legal_hold(
                actor=custodian_1,
                hold_id=hold["id"],
                body=SimpleNamespace(
                    legal_authority_ref="COURT-RELEASE-2027-99",
                    lift_reason="Attempting self-lift must be blocked.",
                ),
            )
        self.assertEqual(ctx_self.exception.status_code, 400)

        # Second authorized officer lifts hold -> purge check passes
        lifted = handle_lift_legal_hold(
            actor=data_gov_2,
            hold_id=hold["id"],
            body=SimpleNamespace(
                legal_authority_ref="COURT-RELEASE-2027-99",
                lift_reason="Judicial proceedings concluded; authorized archive retention release.",
            ),
        )["legal_hold"]
        self.assertFalse(lifted["legal_hold_active"])

        purge_ok = handle_check_retention_purge(
            actor=data_gov_2,
            body=SimpleNamespace(
                tenant_id="tenant-ministry-finance",
                resource_type="EVIDENCE_ITEM",
                resource_id="ev-pcap-2027-001",
            ),
        )
        self.assertTrue(purge_ok["purge_allowed"])

    # ------------------------------------------------------------------
    # ATEST-12: WORM Audit & Forensic Evidence Delete Prohibited for ALL Roles
    # ------------------------------------------------------------------
    def test_atest12_worm_evidence_delete_prohibited_even_for_superadmin(self) -> None:
        superadmin = ActorPrincipal(
            sub="nca-superadmin",
            role="platform_superadmin",
            tenant_id="national-command",
            mfa_verified=True,
            governance_role="gov_nca_commander",
            org_type="government",
            clearance_tier="TOP_SECRET",
            sovereign_enclave="BD-NDC-PRIMARY",
        )
        for prohibited in ("audit_logs:delete", "audit_logs:update", "forensics:evidence:delete"):
            with self.assertRaises(AuthorizationError):
                authorize_action(superadmin, prohibited)

    # ------------------------------------------------------------------
    # ATEST-13: Sovereign Enclave mismatch blocked (ABAC) & Assurance Vault Migration 019 parity (CCR-07)
    # ------------------------------------------------------------------
    def test_atest13_enclave_mismatch_and_assurance_vault_parity(self) -> None:
        actor_wrong_enclave = ActorPrincipal(
            sub="enclave-user-1",
            role="soc_lead",
            tenant_id="tenant-ministry-finance",
            mfa_verified=True,
            org_type="agency",
            clearance_tier="SECRET",
            sovereign_enclave="BD-NDC-DR",
        )
        with self.assertRaises(AuthorizationError):
            authorize_action(
                actor_wrong_enclave,
                "alerts:read",
                target_tenant_id="tenant-ministry-finance",
                required_enclave="BD-NDC-PRIMARY",
            )

        giso = _verify_minted_actor(
            sub="gov-giso-1",
            roles=["gov_giso"],
            tenant_id="tenant-ministry-finance",
            org_type="government",
            clearance_tier="TOP_SECRET",
            mfa_verified=True,
        )
        grant = handle_create_assessor_grant(
            actor=giso,
            body=SimpleNamespace(
                tenant_id="tenant-ministry-finance",
                assessor_uid="ext-iso-auditor-1",
                assessor_email="auditor@independent-assurance.bd",
                assessor_org="Bangladesh Independent Cyber Assurance Board",
                allowed_frameworks=["ISO27001_2022", "VAPT"],
                reason="Annual ISO 27001 surveillance observation window.",
                ttl_hours=72,
            ),
        )["assessor_grant"]
        self.assertTrue(grant["read_only"])

        agency_ciso = _verify_minted_actor(
            sub="fin-agency-ciso",
            roles=["agency_ciso"],
            tenant_id="tenant-ministry-finance",
            org_type="agency",
            clearance_tier="SECRET",
            mfa_verified=True,
        )
        finding = handle_create_vapt_finding(
            actor=agency_ciso,
            body=SimpleNamespace(
                tenant_id="tenant-ministry-finance",
                assessor_reference="VAPT-BD-2027-019",
                title="TLS Cipher Suite Hardening Required on Legacy Edge",
                severity="MEDIUM",
                affected_scope="edge-ingress-fin",
                remediation_notes="",
            ),
        )["finding"]

        # Closing without remediation_evidence_id MUST fail closed (Migration 019 invariant)
        with self.assertRaises(AssuranceHTTPException) as ctx_bad:
            handle_update_vapt_finding(
                actor=agency_ciso,
                finding_id=finding["id"],
                body=SimpleNamespace(
                    tenant_id="tenant-ministry-finance",
                    status="VERIFIED_CLOSED",
                    remediation_notes="Claimed fixed without evidence.",
                    remediation_evidence_id=None,
                    retest_verified_by=None,
                ),
            )
        self.assertEqual(ctx_bad.exception.status_code, 400)

        closed = handle_update_vapt_finding(
            actor=agency_ciso,
            finding_id=finding["id"],
            body=SimpleNamespace(
                tenant_id="tenant-ministry-finance",
                status="VERIFIED_CLOSED",
                remediation_notes="Upgraded TLS policy to TLS 1.3 only.",
                remediation_evidence_id="ev-retest-2027-019",
                retest_verified_by="ext-vapt-assessor-1",
            ),
        )["finding"]
        self.assertEqual(closed["status"], "VERIFIED_CLOSED")

    # ------------------------------------------------------------------
    # ATEST-14: Government ITSM / CAB Webhook SSRF Defense, HMAC Signature & Fail-Closed (CCR-05)
    # ------------------------------------------------------------------
    def test_atest14_itsm_webhook_ssrf_hmac_and_fail_closed(self) -> None:
        for unsafe_url in [
            "http://itsm.gov.bd/verify",
            "https://127.0.0.1/verify",
            "https://169.254.169.254/latest/meta-data/",
            "https://10.0.0.5/verify",
            "https://localhost/verify",
            "https://user:pass@itsm.gov.bd/verify",
        ]:
            with self.assertRaises(ItsmValidationError, msg=f"Unsafe URL should be rejected: {unsafe_url}"):
                validate_itsm_webhook_url(unsafe_url, resolve_dns=False)

        with self.assertRaises(ItsmValidationError):
            validate_itsm_ticket(
                ticket_ref="bad-ticket",
                workflow_type="cab_production_deploy",
                actor_sub="nca-cab-1",
                tenant_id="national-command",
            )

        captured_headers: dict[str, str] = {}

        def _mock_approved_transport(url, payload_bytes, headers, timeout):
            captured_headers.update(headers)
            return 200, {"valid": True, "status": "APPROVED"}

        res = validate_itsm_ticket(
            ticket_ref="CAB-2027-0101",
            workflow_type="cab_production_deploy",
            actor_sub="nca-cab-1",
            tenant_id="national-command",
            webhook_url="https://itsm.gov.bd/api/v1/tickets/verify",
            webhook_secret="test-webhook-hmac-secret",
            transport=_mock_approved_transport,
            resolve_dns=False,
        )
        self.assertIsNotNone(res)
        self.assertEqual(res.verified_via, "webhook")
        self.assertEqual(res.status, "APPROVED")
        self.assertTrue(captured_headers.get("X-GovShield-ITSM-Signature", "").startswith("sha256="))

        def _mock_rejected_transport(url, payload_bytes, headers, timeout):
            return 200, {"valid": False, "status": "REJECTED", "reason": "CAB denied change window"}

        with self.assertRaises(ItsmValidationError):
            validate_itsm_ticket(
                ticket_ref="CAB-2027-0102",
                workflow_type="cab_production_deploy",
                actor_sub="nca-cab-1",
                tenant_id="national-command",
                webhook_url="https://itsm.gov.bd/api/v1/tickets/verify",
                transport=_mock_rejected_transport,
                resolve_dns=False,
            )


if __name__ == "__main__":
    unittest.main()
