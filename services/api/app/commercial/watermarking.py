"""
GovShield AI Technologies — Non-Mutating Export Watermarking & Provenance Manifest.

Produces detached signed manifest metadata for tenant-bound exports and packages
(e.g., compliance packs, detection rule exports, pilot reports) without altering
underlying raw forensic evidence bytes or breaking chain-of-custody SHA-256 digests.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _b64url_decode(segment: str) -> bytes:
    padded = segment + "=" * ((4 - len(segment) % 4) % 4)
    return base64.urlsafe_b64decode(padded.encode("ascii"))


@dataclass(frozen=True)
class ExportWatermarkManifest:
    manifest_version: str
    tenant_id: str
    build_id: str
    product_version: str
    exported_at: str
    artifact_digest_sha256: str
    artifact_label: str
    watermark_id: str
    copyright_owner: str = "GovShield AI Technologies"
    mutates_evidence_payload: bool = False
    signing_method: str = "hmac-sha256"
    signing_key_id: str = "local-manifest-key"
    signature_b64url: str = ""

    def canonical_payload(self) -> dict[str, Any]:
        return {
            "manifest_version": self.manifest_version,
            "tenant_id": self.tenant_id,
            "build_id": self.build_id,
            "product_version": self.product_version,
            "exported_at": self.exported_at,
            "artifact_digest_sha256": self.artifact_digest_sha256,
            "artifact_label": self.artifact_label,
            "watermark_id": self.watermark_id,
            "copyright_owner": self.copyright_owner,
            "mutates_evidence_payload": False,
            "signing_method": self.signing_method,
            "signing_key_id": self.signing_key_id,
        }

    def to_dict(self) -> dict[str, Any]:
        data = self.canonical_payload()
        data["signature_b64url"] = self.signature_b64url
        return data


def _canonical_bytes(payload: dict[str, Any]) -> bytes:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def create_export_watermark_manifest(
    *,
    raw_artifact_bytes: bytes,
    tenant_id: str,
    build_id: str,
    product_version: str,
    artifact_label: str,
    signing_key_id: str,
    hmac_signing_key: str | None = None,
    ed25519_private_key_pem: bytes | None = None,
    exported_at: datetime | None = None,
) -> ExportWatermarkManifest:
    """
    Creates a detached watermark manifest over exact `raw_artifact_bytes` without
    mutating the evidence payload. Supports Ed25519 (preferred) or HMAC-SHA256 fallback.
    """
    if not tenant_id or not build_id or not artifact_label:
        raise ValueError("tenant_id, build_id, and artifact_label are required.")

    ts = (exported_at or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()
    artifact_sha256 = hashlib.sha256(raw_artifact_bytes).hexdigest()
    watermark_seed = f"{tenant_id}|{build_id}|{artifact_sha256}|{ts}".encode("utf-8")
    watermark_id = f"gswm-{hashlib.sha256(watermark_seed).hexdigest()[:20]}"

    signing_method = "ed25519" if ed25519_private_key_pem else "hmac-sha256"
    draft = ExportWatermarkManifest(
        manifest_version="1.0",
        tenant_id=tenant_id,
        build_id=build_id,
        product_version=product_version,
        exported_at=ts,
        artifact_digest_sha256=artifact_sha256,
        artifact_label=artifact_label[:128],
        watermark_id=watermark_id,
        signing_method=signing_method,
        signing_key_id=signing_key_id,
    )
    msg = _canonical_bytes(draft.canonical_payload())

    if ed25519_private_key_pem:
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

        priv = serialization.load_pem_private_key(ed25519_private_key_pem, password=None)
        if not isinstance(priv, Ed25519PrivateKey):
            raise ValueError("Expected Ed25519 private key for export manifest signing.")
        sig_b64 = _b64url_encode(priv.sign(msg))
    else:
        if not hmac_signing_key or len(hmac_signing_key) < 16:
            raise ValueError("Either ed25519_private_key_pem or hmac_signing_key (>=16 chars) is required.")
        sig_b64 = _b64url_encode(
            hmac.new(hmac_signing_key.encode("utf-8"), msg, hashlib.sha256).digest()
        )

    return ExportWatermarkManifest(
        **draft.canonical_payload(),
        signature_b64url=sig_b64,
    )


def verify_export_watermark_manifest(
    manifest_dict: dict[str, Any],
    *,
    raw_artifact_bytes: bytes,
    hmac_verification_key: str | None = None,
    ed25519_public_key_pem: bytes | None = None,
) -> bool:
    """Verifies detached manifest signature AND exact artifact SHA-256 digest."""
    if not isinstance(manifest_dict, dict):
        return False
    if manifest_dict.get("mutates_evidence_payload") is not False:
        return False

    actual_digest = hashlib.sha256(raw_artifact_bytes).hexdigest()
    expected_digest = str(manifest_dict.get("artifact_digest_sha256") or "")
    if not hmac.compare_digest(actual_digest, expected_digest):
        return False

    sig_b64 = str(manifest_dict.get("signature_b64url") or "")
    if not sig_b64:
        return False

    payload = {k: v for k, v in manifest_dict.items() if k != "signature_b64url"}
    msg = _canonical_bytes(payload)
    try:
        sig_bytes = _b64url_decode(sig_b64)
    except Exception:
        return False

    method = payload.get("signing_method")
    if method == "ed25519":
        if not ed25519_public_key_pem:
            return False
        try:
            from cryptography.exceptions import InvalidSignature
            from cryptography.hazmat.primitives import serialization
            from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

            pub = serialization.load_pem_public_key(ed25519_public_key_pem)
            if not isinstance(pub, Ed25519PublicKey):
                return False
            pub.verify(sig_bytes, msg)
            return True
        except (ImportError, InvalidSignature, ValueError):
            return False

    if method == "hmac-sha256":
        if not hmac_verification_key or len(hmac_verification_key) < 16:
            return False
        expected_sig = hmac.new(hmac_verification_key.encode("utf-8"), msg, hashlib.sha256).digest()
        return hmac.compare_digest(sig_bytes, expected_sig)

    return False
