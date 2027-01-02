"""Unit & security tests for Module M1 — Board Registry, DoA Thresholds & Executive Decision Log
(GOVSHIELD-DOC-089, DOC-090, DOC-091, DOC-263).
"""
from __future__ import annotations

import hashlib
import json
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.core.security import ActorPrincipal  # noqa: E402
from app.handlers.board_governance import (  # noqa: E402
    HTTPException,
    board_governance_registry,
    handle_create_board_committee,
    handle_list_board_committees,
    handle_list_doa_thresholds,
    handle_log_executive_decision,
    handle_propose_board_resolution,
    handle_ratify_board_resolution,
    handle_record_doa_threshold,
)


def _actor(
    sub: str,
    role: str = "platform_superadmin",
    org_type: str = "government",
    tenant_id: str = "gov-central",
    mfa: bool = True,
) -> ActorPrincipal:
    return ActorPrincipal(
        sub=sub,
        role=role,
        tenant_id=tenant_id,
        mfa_verified=mfa,
        org_type=org_type,
        governance_role="RL-N03" if org_type == "government" else "RL-I01" if org_type == "independent" else "RL-V01",
    )


class TestModuleM1BoardDoaDecisions(unittest.TestCase):
    def setUp(self) -> None:
        board_governance_registry.reset()

    def test_committee_resolution_four_eyes_and_worm_chain(self) -> None:
        proposer = _actor("gov-chair-01")
        ratifier = _actor("gov-sec-02")

        com = handle_create_board_committee(
            actor=proposer,
            body=SimpleNamespace(
                tenant_id="gov-central",
                committee_code="AUDIT_RISK",
                name="Audit and Risk Oversight Committee",
                mandate_summary="Oversees internal controls, audit findings, and sovereign risk governance.",
                quorum_required=3,
                chair_role_ref="RL-N01",
                independent_majority_required=True,
            ),
        )["committee"]
        self.assertEqual(com["committee_code"], "AUDIT_RISK")

        doc_hash = hashlib.sha256(b"Board Charter v1.0").hexdigest()
        res = handle_propose_board_resolution(
            actor=proposer,
            body=SimpleNamespace(
                tenant_id="gov-central",
                committee_id=com["id"],
                resolution_ref="RES-2027-001",
                title="Adopt National Governance Charter Baseline",
                summary="Formally tables the read-only governance charter baseline for ratification.",
                document_sha256=doc_hash,
            ),
        )["resolution"]
        self.assertEqual(res["status"], "PROPOSED")

        # Self-ratification must fail (four-eyes violation)
        with self.assertRaises(HTTPException) as ctx:
            handle_ratify_board_resolution(
                actor=proposer,
                resolution_id=res["id"],
                body=SimpleNamespace(decision="RATIFY", note="Attempting self approval should fail."),
            )
        self.assertEqual(ctx.exception.status_code, 409)

        # Distinct authorized government actor ratifies
        ratified = handle_ratify_board_resolution(
            actor=ratifier,
            resolution_id=res["id"],
            body=SimpleNamespace(decision="RATIFY", note="Verified quorum and signed off."),
        )["resolution"]
        self.assertEqual(ratified["status"], "RATIFIED")
        self.assertEqual(ratified["ratified_by_sub"], "gov-sec-02")

        # DoA threshold + executive decision log
        doa = handle_record_doa_threshold(
            actor=proposer,
            body=SimpleNamespace(
                tenant_id="gov-central",
                domain_key="PROCUREMENT",
                action_label="Sovereign Infrastructure Tender Approval",
                currency="BDT",
                min_amount=0.0,
                max_amount=10000000.0,
                approving_authority_ref="G-01",
                dual_control_required=True,
                non_delegable_sovereign=True,
            ),
        )["doa_threshold"]
        self.assertEqual(doa["evidence_status"], "TBC")

        dec = handle_log_executive_decision(
            actor=ratifier,
            body=SimpleNamespace(
                tenant_id="gov-central",
                decision_ref="DEC-2027-001",
                doc_reference="DOC-089",
                title="Approve Phase 1 Legal Review Initiation",
                rationale="Initiates Bangladesh counsel review before any production schema rollout.",
                accountable_owner_ref="G-01",
                status="APPROVED",
                resolution_id=res["id"],
                review_due_at="2027-03-31T00:00:00Z",
            ),
        )["decision"]
        self.assertEqual(dec["doc_reference"], "DOC-089")

        # Verify WORM SHA-256 chain integrity end-to-end
        audit = board_governance_registry.get_audit_log(tenant_id="gov-central")
        self.assertEqual(len(audit), 5)
        prev = "0" * 64
        for entry in audit:
            self.assertEqual(entry["prev_hash"], prev)
            check = {k: v for k, v in entry.items() if k != "entry_hash"}
            expected = hashlib.sha256(
                json.dumps(check, sort_keys=True, separators=(",", ":")).encode("utf-8")
            ).hexdigest()
            self.assertEqual(entry["entry_hash"], expected)
            prev = entry["entry_hash"]

    def test_vendor_and_independent_auditor_cannot_mutate(self) -> None:
        vendor = _actor("vendor-ops-1", role="platform_superadmin", org_type="vendor")
        auditor = _actor("indep-aud-1", role="auditor_readonly", org_type="independent")

        payload = SimpleNamespace(
            tenant_id="gov-central",
            committee_code="TECH_SEC",
            name="Tech and Security Committee",
            mandate_summary="Reviews architecture, risk posture, and sovereign compliance.",
            quorum_required=3,
            chair_role_ref="RL-N05",
            independent_majority_required=True,
        )
        for bad_actor in (vendor, auditor):
            with self.assertRaises(HTTPException) as ctx:
                handle_create_board_committee(actor=bad_actor, body=payload)
            self.assertEqual(ctx.exception.status_code, 403)

        # Read-only auditor CAN read
        self.assertEqual(handle_list_board_committees(actor=auditor, tenant_id="gov-central")["committees"], [])
        self.assertEqual(handle_list_doa_thresholds(actor=auditor, tenant_id="gov-central")["doa_thresholds"], [])

    def test_mfa_required_for_mutations(self) -> None:
        no_mfa = _actor("gov-no-mfa", mfa=False)
        with self.assertRaises(HTTPException) as ctx:
            handle_record_doa_threshold(
                actor=no_mfa,
                body=SimpleNamespace(
                    tenant_id="gov-central",
                    domain_key="FINANCIAL",
                    action_label="Emergency OpEx Release",
                    currency="BDT",
                    min_amount=0.0,
                    max_amount=50000.0,
                    approving_authority_ref="G-05",
                    dual_control_required=True,
                    non_delegable_sovereign=False,
                ),
            )
        self.assertEqual(ctx.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
