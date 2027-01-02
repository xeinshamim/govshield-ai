"""Unit & security tests for Module M6 — External Certification & Assurance Evidence Vault."""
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
from app.handlers.assurance_cert_vault import (  # noqa: E402
    assurance_cert_vault_registry,
    handle_create_assurance_capa,
    handle_get_standard_coverage,
    handle_upsert_standard_mapping,
)
from app.handlers.board_governance import HTTPException  # noqa: E402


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


class TestModuleM6AssuranceCertVault(unittest.TestCase):
    def setUp(self) -> None:
        assurance_cert_vault_registry.reset()

    def test_coverage_defaults_not_certified_and_capa_chain(self) -> None:
        lead = _actor("gov-assur-01")
        auditor = _actor("aud-01", role="auditor_readonly", org_type="independent")

        handle_upsert_standard_mapping(
            actor=lead,
            body=SimpleNamespace(
                tenant_id="gov-central",
                framework="ISO27001_2022",
                clause_ref="A.8.24",
                doc_reference="DOC-207",
                readiness_status="PROPOSED",
                linked_evidence_id=None,
                notes="Mapped to M4 crypto inventory roadmap.",
            ),
        )
        handle_create_assurance_capa(
            actor=lead,
            body=SimpleNamespace(
                tenant_id="gov-central",
                capa_ref="CAPA-2027-001",
                nonconformity_id=None,
                framework="ISO27001_2022",
                title="Complete cryptographic asset metadata baseline",
                action_plan="Inventory all mTLS/TLS certificates across national ingest services.",
                owner_role_ref="PKI-OPS",
                due_at="2027-06-30T00:00:00Z",
            ),
        )

        # Independent auditor can read coverage, which MUST report is_certified = False
        cov = handle_get_standard_coverage(actor=auditor, framework="ISO27001_2022", tenant_id="gov-central")
        self.assertFalse(cov["is_certified"])
        self.assertIn("NOT CERTIFIED", cov["certification_note"])
        self.assertEqual(cov["total_mappings"], 1)
        self.assertEqual(len(cov["open_capas"]), 1)

        # Unsupported framework rejected
        with self.assertRaises(HTTPException) as fctx:
            handle_get_standard_coverage(actor=auditor, framework="FAKE_BADGE_9000", tenant_id="gov-central")
        self.assertEqual(fctx.exception.status_code, 400)

        # Verify WORM SHA-256 chain
        audit = assurance_cert_vault_registry.get_audit_log(tenant_id="gov-central")
        self.assertEqual(len(audit), 2)
        prev = "0" * 64
        for entry in audit:
            self.assertEqual(entry["prev_hash"], prev)
            check = {k: v for k, v in entry.items() if k != "entry_hash"}
            expected = hashlib.sha256(
                json.dumps(check, sort_keys=True, separators=(",", ":")).encode("utf-8")
            ).hexdigest()
            self.assertEqual(entry["entry_hash"], expected)
            prev = entry["entry_hash"]

    def test_vendor_and_auditor_cannot_mutate_capa(self) -> None:
        vendor = _actor("vendor-1", org_type="vendor")
        auditor = _actor("aud-1", role="auditor_readonly", org_type="independent")
        body = SimpleNamespace(
            tenant_id="gov-central",
            capa_ref="CAPA-BLOCK",
            nonconformity_id=None,
            framework="SOC2_TYPE_II",
            title="Unauthorized CAPA attempt",
            action_plan="Must be blocked by backend RBAC guard.",
            owner_role_ref="NONE",
            due_at=None,
        )
        for bad in (vendor, auditor):
            with self.assertRaises(HTTPException) as ctx:
                handle_create_assurance_capa(actor=bad, body=body)
            self.assertEqual(ctx.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
