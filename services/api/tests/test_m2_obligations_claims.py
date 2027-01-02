"""Unit & security tests for Module M2 — Legal Obligations, Regulatory Changes &
DOC-259 Public Claims No-Overclaim Evidence Gate.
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
from app.handlers.obligations_claims import (  # noqa: E402
    HTTPException,
    handle_list_legal_obligations,
    handle_log_regulatory_change,
    handle_record_legal_obligation,
    handle_submit_public_claim,
    handle_verify_public_claim,
    obligations_claims_registry,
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


class TestModuleM2ObligationsAndClaims(unittest.TestCase):
    def setUp(self) -> None:
        obligations_claims_registry.reset()

    def test_no_overclaim_gate_and_four_eyes_verification(self) -> None:
        submitter = _actor("gov-comms-01")
        reviewer = _actor("gov-legal-02")

        obl = handle_record_legal_obligation(
            actor=submitter,
            body=SimpleNamespace(
                tenant_id="gov-central",
                obligation_code="OBL-BD-001",
                jurisdiction="Bangladesh",
                source_authority="Competent Ministry (TBC)",
                title="National Cybersecurity Evidence Preservation Requirement",
                obligation_type="STATUTORY",
                owner_role_ref="G-02",
                evidence_status="TBC",
                legal_counsel_verified=False,
                review_due_at="2027-06-30T00:00:00Z",
            ),
        )["obligation"]
        self.assertEqual(obl["obligation_code"], "OBL-BD-001")

        regc = handle_log_regulatory_change(
            actor=reviewer,
            body=SimpleNamespace(
                tenant_id="gov-central",
                obligation_id=obl["id"],
                change_ref="REGC-2027-01",
                summary="Updated draft guidance reviewed for legal hold alignment.",
                impact_level="HIGH",
                status="ASSESSING",
                effective_date=None,
            ),
        )["regulatory_change"]
        self.assertEqual(regc["impact_level"], "HIGH")

        # Submit claim WITHOUT evidence
        claim = handle_submit_public_claim(
            actor=submitter,
            body=SimpleNamespace(
                tenant_id="gov-central",
                claim_ref="CLM-2027-001",
                channel="WEBSITE",
                claim_statement="All 25 database migration checksums are cryptographically verified.",
                evidence_artifact_ref=None,
                evidence_sha256=None,
            ),
        )["public_claim"]
        self.assertEqual(claim["status"], "PROPOSED")

        # Self-verification blocked (four-eyes)
        ev_sha = hashlib.sha256(b"verify_migration_checksums_output").hexdigest()
        with self.assertRaises(HTTPException) as ctx:
            handle_verify_public_claim(
                actor=submitter,
                claim_id=claim["id"],
                body=SimpleNamespace(
                    decision="VERIFY",
                    evidence_artifact_ref="evidence://migrations/checksum-run-2027-01",
                    evidence_sha256=ev_sha,
                    note="Attempt self-verify",
                ),
            )
        self.assertEqual(ctx.exception.status_code, 409)

        # Verification WITHOUT evidence blocked (DOC-259 No-Overclaim Gate)
        with self.assertRaises(HTTPException) as ctx2:
            handle_verify_public_claim(
                actor=reviewer,
                claim_id=claim["id"],
                body=SimpleNamespace(
                    decision="VERIFY",
                    evidence_artifact_ref=None,
                    evidence_sha256=None,
                    note="Trying to mark VERIFIED with no proof.",
                ),
            )
        self.assertEqual(ctx2.exception.status_code, 400)

        # Verification WITH evidence + distinct actor succeeds
        verified = handle_verify_public_claim(
            actor=reviewer,
            claim_id=claim["id"],
            body=SimpleNamespace(
                decision="VERIFY",
                evidence_artifact_ref="evidence://migrations/checksum-run-2027-01",
                evidence_sha256=ev_sha,
                note="Verified against checksum script output.",
            ),
        )["public_claim"]
        self.assertEqual(verified["status"], "VERIFIED")
        self.assertEqual(verified["verified_by_sub"], "gov-legal-02")

        # Retract works via distinct actor
        retracted = handle_verify_public_claim(
            actor=reviewer,
            claim_id=claim["id"],
            body=SimpleNamespace(
                decision="RETRACT",
                evidence_artifact_ref=None,
                evidence_sha256=None,
                note="Withdrawn pending updated annual attestation.",
            ),
        )["public_claim"]
        self.assertEqual(retracted["status"], "RETRACTED")

        # Verify WORM SHA-256 chain
        audit = obligations_claims_registry.get_audit_log(tenant_id="gov-central")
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

    def test_vendor_and_auditor_locked_out_of_mutations(self) -> None:
        vendor = _actor("vendor-1", org_type="vendor")
        auditor = _actor("aud-1", role="auditor_readonly", org_type="independent")
        body = SimpleNamespace(
            tenant_id="gov-central",
            claim_ref="CLM-2027-002",
            channel="TENDER_PROPOSAL",
            claim_statement="Platform holds accredited certification.",
            evidence_artifact_ref=None,
            evidence_sha256=None,
        )
        for bad in (vendor, auditor):
            with self.assertRaises(HTTPException) as ctx:
                handle_submit_public_claim(actor=bad, body=body)
            self.assertEqual(ctx.exception.status_code, 403)
        self.assertEqual(handle_list_legal_obligations(actor=auditor, tenant_id="gov-central")["obligations"], [])


if __name__ == "__main__":
    unittest.main()
