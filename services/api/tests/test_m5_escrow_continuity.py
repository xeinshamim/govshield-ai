"""Unit & security tests for Module M5 — Source/IP Escrow Verification & Continuity Vault."""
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
from app.handlers.continuity_escrow import (  # noqa: E402
    continuity_escrow_registry,
    handle_list_escrow_deposits,
    handle_record_escrow_deposit,
    handle_record_restore_drill,
    handle_verify_escrow_deposit,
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


class TestModuleM5EscrowContinuity(unittest.TestCase):
    def setUp(self) -> None:
        continuity_escrow_registry.reset()

    def test_escrow_deposit_four_eyes_and_drill_evidence_gate(self) -> None:
        depositor = _actor("gov-rel-01")
        verifier = _actor("gov-cont-02")

        dep = handle_record_escrow_deposit(
            actor=depositor,
            body=SimpleNamespace(
                tenant_id="gov-central",
                deposit_ref="ESC-2027-001",
                custodian_org="Sovereign Escrow Custodian (TBC)",
                release_git_sha="1" * 40,
                manifest_sha256="b" * 64,
                receipt_ref=None,
            ),
        )["escrow_deposit"]
        self.assertEqual(dep["status"], "PENDING_VERIFICATION")

        # Self-verification blocked (four-eyes)
        with self.assertRaises(HTTPException) as ctx1:
            handle_verify_escrow_deposit(
                actor=depositor,
                deposit_id=dep["id"],
                body=SimpleNamespace(decision="VERIFY", receipt_ref="RCPT-001", note="Self check blocked."),
            )
        self.assertEqual(ctx1.exception.status_code, 409)

        # Missing receipt blocked
        with self.assertRaises(HTTPException) as ctx2:
            handle_verify_escrow_deposit(
                actor=verifier,
                deposit_id=dep["id"],
                body=SimpleNamespace(decision="VERIFY", receipt_ref=None, note="Missing receipt test."),
            )
        self.assertEqual(ctx2.exception.status_code, 409)

        # Independent verifier with receipt succeeds
        verified = handle_verify_escrow_deposit(
            actor=verifier,
            deposit_id=dep["id"],
            body=SimpleNamespace(decision="VERIFY", receipt_ref="RCPT-2027-88", note="Receipt & SHA-256 verified."),
        )["escrow_deposit"]
        self.assertEqual(verified["status"], "VERIFIED")

        # PASSED drill without evidence rejected
        with self.assertRaises(HTTPException) as ctx3:
            handle_record_restore_drill(
                actor=verifier,
                body=SimpleNamespace(
                    tenant_id="gov-central",
                    drill_ref="DRL-FAIL-01",
                    escrow_deposit_id=dep["id"],
                    drill_scope="ESCROW_REBUILD",
                    outcome="PASSED",
                    observed_rto_minutes=45,
                    observed_rpo_minutes=5,
                    evidence_artifact_ref=None,
                    evidence_sha256=None,
                    summary="Should be rejected without signed evidence.",
                ),
            )
        self.assertEqual(ctx3.exception.status_code, 400)

        # PASSED drill with evidence accepted
        drill = handle_record_restore_drill(
            actor=verifier,
            body=SimpleNamespace(
                tenant_id="gov-central",
                drill_ref="DRL-2027-01",
                escrow_deposit_id=dep["id"],
                drill_scope="ESCROW_REBUILD",
                outcome="PASSED",
                observed_rto_minutes=45,
                observed_rpo_minutes=5,
                evidence_artifact_ref="worm://continuity/drl-2027-01.pdf",
                evidence_sha256="c" * 64,
                summary="Isolated escrow rebuild drill completed and hashed.",
            ),
        )["restore_drill"]
        self.assertEqual(drill["outcome"], "PASSED")

        # Verify WORM SHA-256 chain
        audit = continuity_escrow_registry.get_audit_log(tenant_id="gov-central")
        self.assertEqual(len(audit), 3)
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
        for bad in (vendor, auditor):
            with self.assertRaises(HTTPException) as ctx:
                handle_record_escrow_deposit(
                    actor=bad,
                    body=SimpleNamespace(
                        tenant_id="gov-central",
                        deposit_ref="ESC-NO",
                        custodian_org="Custodian",
                        release_git_sha="2" * 40,
                        manifest_sha256="d" * 64,
                        receipt_ref=None,
                    ),
                )
            self.assertEqual(ctx.exception.status_code, 403)
        self.assertEqual(handle_list_escrow_deposits(actor=auditor, tenant_id="gov-central")["escrow_deposits"], [])


if __name__ == "__main__":
    unittest.main()
