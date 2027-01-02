"""Unit & security tests for Module M3 — DPO Privacy, DSAR, Shared TIA,
Breach Notification Clocks & Legal-Hold-Protected Disposal Approvals.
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
from app.handlers.board_governance import HTTPException  # noqa: E402
from app.handlers.governance_workflows import forensic_legal_hold_registry  # noqa: E402
from app.handlers.privacy_governance import (  # noqa: E402
    handle_approve_disposal,
    handle_create_dsar,
    handle_create_tia,
    handle_list_dsars,
    handle_start_breach_clock,
    privacy_governance_registry,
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


class TestModuleM3PrivacyDsarBreach(unittest.TestCase):
    def setUp(self) -> None:
        privacy_governance_registry.reset()
        forensic_legal_hold_registry.reset()

    def test_dsar_tia_breach_and_legal_hold_disposal_block(self) -> None:
        dpo = _actor("gov-dpo-01")
        legal = _actor("gov-legal-02")

        dsar = handle_create_dsar(
            actor=dpo,
            body=SimpleNamespace(
                tenant_id="gov-central",
                dsar_ref="DSAR-2027-001",
                requester_ref="PSEUDO-SUBJECT-9A12",
                request_type="ERASURE",
                due_at="2027-02-01T00:00:00Z",
                legal_basis_note="Assessed under applicable retention schedule (TBC).",
            ),
        )["dsar"]
        self.assertEqual(dsar["status"], "RECEIVED")

        tia = handle_create_tia(
            actor=dpo,
            body=SimpleNamespace(
                tenant_id="gov-central",
                tia_ref="TIA-2027-001",
                source_jurisdiction="Bangladesh",
                destination_jurisdiction="Singapore (Hypothetical Review)",
                data_classification="RESTRICTED",
                safeguard_summary="End-to-end encryption, contractual clauses, and sovereign key ownership.",
            ),
        )["tia"]
        self.assertEqual(tia["decision"], "PROPOSED")

        notice = handle_start_breach_clock(
            actor=dpo,
            body=SimpleNamespace(
                tenant_id="gov-central",
                notice_ref="BRN-2027-001",
                incident_id="INC-2027-01",
                authority_target="Data Protection / NCA Office (TBC)",
                summary="Preliminary breach clock initiated pending forensic triage.",
                deadline_hours=72,
            ),
        )["breach_notification"]
        self.assertEqual(notice["deadline_hours"], 72)

        # Place active legal hold on CASE-999 via Migration 024 registry
        forensic_legal_hold_registry.place_hold(
            actor=legal,
            tenant_id="gov-central",
            body=SimpleNamespace(
                resource_type="FORENSIC_CASE",
                resource_id="CASE-999",
                legal_authority_ref="COURT-ORDER-2027-09",
                reason="Preserve evidence pending active statutory investigation.",
            ),
        )

        # Disposal approval for held resource MUST fail with 409 LEGAL_HOLD_ACTIVE
        with self.assertRaises(HTTPException) as ctx:
            handle_approve_disposal(
                actor=legal,
                body=SimpleNamespace(
                    tenant_id="gov-central",
                    resource_type="FORENSIC_CASE",
                    resource_id="CASE-999",
                    retention_rule_ref="RET-FORENSIC-5Y",
                    requested_by_sub="gov-dpo-01",
                ),
            )
        self.assertEqual(ctx.exception.status_code, 409)

        # Self-approval MUST fail (four-eyes)
        with self.assertRaises(HTTPException) as ctx2:
            handle_approve_disposal(
                actor=dpo,
                body=SimpleNamespace(
                    tenant_id="gov-central",
                    resource_type="FORENSIC_CASE",
                    resource_id="CASE-CLEAN-01",
                    retention_rule_ref="RET-FORENSIC-5Y",
                    requested_by_sub="gov-dpo-01",
                ),
            )
        self.assertEqual(ctx2.exception.status_code, 409)

        # Unheld resource with distinct approver succeeds
        disp = handle_approve_disposal(
            actor=legal,
            body=SimpleNamespace(
                tenant_id="gov-central",
                resource_type="FORENSIC_CASE",
                resource_id="CASE-CLEAN-01",
                retention_rule_ref="RET-FORENSIC-5Y",
                requested_by_sub="gov-dpo-01",
            ),
        )["disposal_approval"]
        self.assertEqual(disp["status"], "APPROVED")

        # Verify WORM SHA-256 chain
        audit = privacy_governance_registry.get_audit_log(tenant_id="gov-central")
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

    def test_vendor_and_auditor_locked_out(self) -> None:
        vendor = _actor("vendor-1", org_type="vendor")
        auditor = _actor("aud-1", role="auditor_readonly", org_type="independent")
        body = SimpleNamespace(
            tenant_id="gov-central",
            dsar_ref="DSAR-BLOCK-1",
            requester_ref="PSEUDO-001",
            request_type="ACCESS",
            due_at=None,
            legal_basis_note="Unauthorized attempt test.",
        )
        for bad in (vendor, auditor):
            with self.assertRaises(HTTPException) as ctx:
                handle_create_dsar(actor=bad, body=body)
            self.assertEqual(ctx.exception.status_code, 403)
        self.assertEqual(handle_list_dsars(actor=auditor, tenant_id="gov-central")["dsars"], [])


if __name__ == "__main__":
    unittest.main()
