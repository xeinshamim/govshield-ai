"""Unit & security tests for Module M7 — ERP / Finance / HRIS Integration Adapter."""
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
from app.handlers.erp_hr_adapter import (  # noqa: E402
    erp_hr_adapter_registry,
    handle_list_erp_hr_summary,
    handle_record_budget_variance,
    handle_record_insurance_policy,
    handle_sync_workforce_clearance,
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


class TestModuleM7ErpHrAdapter(unittest.TestCase):
    def setUp(self) -> None:
        erp_hr_adapter_registry.reset()

    def test_budget_insurance_minimal_clearance_and_worm_chain(self) -> None:
        admin = _actor("gov-ops-01")
        bvar = handle_record_budget_variance(
            actor=admin,
            body=SimpleNamespace(
                tenant_id="gov-central",
                snapshot_ref="BVAR-2027-Q1",
                fiscal_period="2027-Q1",
                cost_center_code="SOC-OPS",
                currency="BDT",
                budgeted_amount=100000.0,
                actual_amount=95000.0,
                source_erp_ref="UNVERIFIED_EXTERNAL_ERP",
            ),
        )["budget_snapshot"]
        self.assertEqual(bvar["variance_amount"], -5000.0)
        self.assertEqual(bvar["evidence_status"], "UNVERIFIED")

        pol = handle_record_insurance_policy(
            actor=admin,
            body=SimpleNamespace(
                tenant_id="gov-central",
                policy_ref="CYBER-POL-2027",
                policy_type="CYBER_LIABILITY",
                insurer_name="Pending Procurement (TBC)",
                coverage_currency="BDT",
                coverage_limit_amount=None,
                valid_until=None,
            ),
        )["insurance_policy"]
        self.assertEqual(pol["evidence_status"], "TBC")

        clr = handle_sync_workforce_clearance(
            actor=admin,
            body=SimpleNamespace(
                tenant_id="gov-central",
                person_ref="EMP-PSEUDO-402",
                clearance_active=True,
                clearance_tier="RESTRICTED",
                vetting_expires_at="2028-01-01T00:00:00Z",
                source_hris_ref="TBC_EXTERNAL_HRIS",
            ),
        )["clearance_record"]
        self.assertTrue(clr["clearance_active"])
        self.assertNotIn("salary", clr)
        self.assertNotIn("nid", clr)

        summary = handle_list_erp_hr_summary(actor=admin, tenant_id="gov-central")
        self.assertEqual(len(summary["budget_snapshots"]), 1)
        self.assertEqual(len(summary["insurance_policies"]), 1)
        self.assertEqual(len(summary["clearance_records"]), 1)

        # Verify WORM SHA-256 chain
        audit = erp_hr_adapter_registry.get_audit_log(tenant_id="gov-central")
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
                handle_sync_workforce_clearance(
                    actor=bad,
                    body=SimpleNamespace(
                        tenant_id="gov-central",
                        person_ref="EMP-NO-1",
                        clearance_active=True,
                        clearance_tier="SECRET",
                        vetting_expires_at=None,
                        source_hris_ref=None,
                    ),
                )
            self.assertEqual(ctx.exception.status_code, 403)
        self.assertEqual(handle_list_erp_hr_summary(actor=auditor, tenant_id="gov-central")["clearance_records"], [])


if __name__ == "__main__":
    unittest.main()
