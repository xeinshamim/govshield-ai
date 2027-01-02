"""Unit & security tests for Module M4 — Cryptographic Inventory & PQC Transition Tracker."""
from __future__ import annotations

import hashlib
import json
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.core.security import ActorPrincipal  # noqa: E402
from app.handlers.board_governance import HTTPException  # noqa: E402
from app.handlers.crypto_pqc import (  # noqa: E402
    crypto_pqc_registry,
    handle_create_pqc_wave,
    handle_list_crypto_inventory,
    handle_record_crypto_asset,
    handle_trigger_crypto_scan,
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


class TestModuleM4CryptoPqc(unittest.TestCase):
    def setUp(self) -> None:
        crypto_pqc_registry.reset()

    def test_inventory_scan_pqc_wave_and_audit_chain(self) -> None:
        secops = _actor("gov-crypto-01")
        soon = (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()
        asset = handle_record_crypto_asset(
            actor=secops,
            body=SimpleNamespace(
                tenant_id="gov-central",
                asset_ref="TLS-INGEST-01",
                service_name="services/ingest mTLS listener",
                usage_purpose="MTLS_INTERNAL",
                algorithm="ECDSA-P256",
                key_length_bits=256,
                quantum_risk_class="HIGH",
                pqc_readiness="INVENTORIED",
                fingerprint_sha256="a" * 64,
                expires_at=soon,
                notes="Metadata only; managed outside repository.",
            ),
        )["asset"]
        self.assertEqual(asset["quantum_risk_class"], "HIGH")
        self.assertEqual(asset["evidence_status"], "PROPOSED")

        scan = handle_trigger_crypto_scan(
            actor=secops,
            body=SimpleNamespace(
                tenant_id="gov-central",
                scope_label="national-ingest",
                expiry_threshold_days=60,
                owner_role_ref="PKI-OPS",
            ),
        )["scan"]
        self.assertEqual(scan["assets_scanned"], 1)
        self.assertEqual(scan["alerts_raised"], 1)

        wave = handle_create_pqc_wave(
            actor=secops,
            body=SimpleNamespace(
                tenant_id="gov-central",
                wave_code="PQC-W1",
                title="Hybrid TLS key-exchange pilot evaluation",
                target_algorithm="X25519+ML-KEM-768",
                target_quarter="2027-Q4",
                owner_role_ref="CRYPTO-BOARD",
                hsm_dependency_note="TBC — requires accredited HSM ceremony approval.",
            ),
        )["pqc_wave"]
        self.assertEqual(wave["status"], "PROPOSED")

        inv = handle_list_crypto_inventory(actor=secops, tenant_id="gov-central")
        self.assertEqual(len(inv["assets"]), 1)
        self.assertEqual(len(inv["expiry_alerts"]), 1)
        self.assertEqual(inv["expiry_alerts"][0]["alert_severity"], "CRITICAL")
        self.assertEqual(len(inv["pqc_waves"]), 1)

        # Verify WORM SHA-256 chain
        audit = crypto_pqc_registry.get_audit_log(tenant_id="gov-central")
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

    def test_private_key_material_rejected_and_vendor_auditor_blocked(self) -> None:
        secops = _actor("gov-crypto-01")
        with self.assertRaises(HTTPException) as ctx:
            handle_record_crypto_asset(
                actor=secops,
                body=SimpleNamespace(
                    tenant_id="gov-central",
                    asset_ref="BAD-KEY-01",
                    service_name="test-service",
                    usage_purpose="TLS_SERVER",
                    algorithm="RSA-4096",
                    key_length_bits=4096,
                    quantum_risk_class="HIGH",
                    pqc_readiness="INVENTORIED",
                    fingerprint_sha256=None,
                    expires_at=None,
                    notes="-----BEGIN RSA PRIVATE KEY-----\nMIIE...",
                ),
            )
        self.assertEqual(ctx.exception.status_code, 400)

        vendor = _actor("vendor-1", org_type="vendor")
        auditor = _actor("aud-1", role="auditor_readonly", org_type="independent")
        for bad in (vendor, auditor):
            with self.assertRaises(HTTPException) as bctx:
                handle_trigger_crypto_scan(
                    actor=bad,
                    body=SimpleNamespace(
                        tenant_id="gov-central",
                        scope_label="unauth",
                        expiry_threshold_days=30,
                        owner_role_ref="PKI-OPS",
                    ),
                )
            self.assertEqual(bctx.exception.status_code, 403)
        # Auditor has read-only access
        self.assertEqual(handle_list_crypto_inventory(actor=auditor, tenant_id="gov-central")["assets"], [])


if __name__ == "__main__":
    unittest.main()
