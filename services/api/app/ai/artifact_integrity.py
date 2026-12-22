"""
GovShield AI Technologies — AI Model Weight & Artifact Integrity Verification.

Implements:
  - Streaming SHA-256 digest & byte-size verification against signed ModelManifest v1.
  - Ed25519 detached manifest signature verification (public-key-only on deployed nodes).
  - Signing-key & model revocation checks before loading.
  - Pluggable KMS / HSM / Air-Gapped Envelope Encryption provider interface.
  - Best-effort temporary buffer cleanup helper (explicitly documenting Python/GPU memory limits).
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

SUPPORTED_ARTIFACT_TYPES = frozenset(
    {"gguf_weights", "safetensors", "onnx_model", "rule_bundle", "eval_snapshot"}
)
SUPPORTED_ENCRYPTION_SCHEMES = frozenset({"none", "envelope_aes256gcm"})
_SHA256_HEX_RE = re.compile(r"^[0-9a-f]{64}$")
_KID_RE = re.compile(r"^[A-Za-z0-9._-]{3,64}$")


class ArtifactIntegrityError(ValueError):
    """Raised fail-closed when a model or rule artifact fails manifest/digest/signature checks."""


class ArtifactCryptoUnavailableError(ArtifactIntegrityError):
    """Raised when `cryptography` is absent for Ed25519/AES-GCM runtime verification."""


@dataclass(frozen=True)
class ModelManifestVerificationResult:
    valid: bool
    model_id: str
    model_version: str
    artifact_type: str
    sha256_digest: str
    byte_size: int
    signing_key_id: str
    encryption_scheme: str
    deployment_profile: str
    provenance: dict[str, Any]


class EnvelopeKeyProvider(Protocol):
    """
    Interface for unwrapping per-artifact Data Encryption Keys (DEKs).
    Implementations: Vault Transit KMS, PKCS#11 HSM, or offline air-gapped key-wrap enclave.
    """

    provider_name: str

    def unwrap_dek(self, *, kms_key_id: str, wrapped_dek_b64url: str) -> bytes: ...


class UnconfiguredEnvelopeKeyProvider:
    """Fail-closed default when no KMS/HSM/air-gapped key provider is attached."""

    provider_name = "unconfigured"

    def unwrap_dek(self, *, kms_key_id: str, wrapped_dek_b64url: str) -> bytes:
        raise ArtifactIntegrityError(
            "Encrypted model artifact requires an authorized KMS/HSM or air-gapped envelope key provider."
        )


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _b64url_decode(segment: str) -> bytes:
    padded = segment + "=" * ((4 - len(segment) % 4) % 4)
    return base64.urlsafe_b64decode(padded.encode("ascii"))


def canonical_manifest_bytes(manifest: dict[str, Any]) -> bytes:
    """Canonical JSON payload excluding the detached signature field."""
    unsigned = {k: v for k, v in manifest.items() if k != "signature_ed25519_b64url"}
    return json.dumps(unsigned, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def compute_file_sha256(path: Path, chunk_size: int = 1024 * 1024) -> tuple[str, int]:
    """Computes streaming SHA-256 hex digest and exact byte size of an artifact file."""
    hasher = hashlib.sha256()
    total = 0
    with path.open("rb") as fh:
        while True:
            chunk = fh.read(chunk_size)
            if not chunk:
                break
            hasher.update(chunk)
            total += len(chunk)
    return hasher.hexdigest(), total


def compute_bytes_sha256(raw: bytes) -> tuple[str, int]:
    return hashlib.sha256(raw).hexdigest(), len(raw)


def sign_model_manifest_ed25519(
    unsigned_manifest: dict[str, Any],
    *,
    private_key_pem: bytes,
) -> dict[str, Any]:
    """Offline release signing helper. Never invoke with embedded keys on customer nodes."""
    try:
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    except ImportError as exc:
        raise ArtifactCryptoUnavailableError(
            "Model manifest Ed25519 signing requires the 'cryptography' package."
        ) from exc

    priv = serialization.load_pem_private_key(private_key_pem, password=None)
    if not isinstance(priv, Ed25519PrivateKey):
        raise ValueError("Expected Ed25519 private key.")

    msg = canonical_manifest_bytes(unsigned_manifest)
    sig = priv.sign(msg)
    signed = dict(unsigned_manifest)
    signed["signature_ed25519_b64url"] = _b64url_encode(sig)
    return signed


def _validate_manifest_structure(manifest: dict[str, Any]) -> None:
    if not isinstance(manifest, dict):
        raise ArtifactIntegrityError("Model manifest must be a JSON object.")
    if manifest.get("manifest_version") != "1.0":
        raise ArtifactIntegrityError("Unsupported model manifest_version; expected '1.0'.")
    model_id = str(manifest.get("model_id") or "").strip()
    model_version = str(manifest.get("model_version") or "").strip()
    artifact_type = str(manifest.get("artifact_type") or "").strip()
    sha256_digest = str(manifest.get("sha256_digest") or "").strip()
    signing_key_id = str(manifest.get("signing_key_id") or "").strip()
    byte_size = manifest.get("byte_size")
    allowed_profiles = manifest.get("allowed_profiles")
    encryption = manifest.get("encryption")

    if not model_id or not model_version:
        raise ArtifactIntegrityError("Model manifest missing model_id or model_version.")
    if artifact_type not in SUPPORTED_ARTIFACT_TYPES:
        raise ArtifactIntegrityError(f"Unsupported artifact_type '{artifact_type}'.")
    if not _SHA256_HEX_RE.fullmatch(sha256_digest):
        raise ArtifactIntegrityError("Model manifest sha256_digest must be 64 lowercase hex characters.")
    if not isinstance(byte_size, int) or isinstance(byte_size, bool) or byte_size <= 0:
        raise ArtifactIntegrityError("Model manifest byte_size must be a positive integer.")
    if not _KID_RE.fullmatch(signing_key_id):
        raise ArtifactIntegrityError("Invalid signing_key_id in model manifest.")
    if not isinstance(allowed_profiles, list) or not allowed_profiles:
        raise ArtifactIntegrityError("Model manifest must list allowed_profiles.")
    if not isinstance(encryption, dict) or encryption.get("scheme") not in SUPPORTED_ENCRYPTION_SCHEMES:
        raise ArtifactIntegrityError("Model manifest encryption block is invalid.")


def verify_model_artifact_integrity(
    manifest: dict[str, Any],
    *,
    artifact_bytes: bytes | None = None,
    artifact_path: Path | None = None,
    public_keys: dict[str, str],
    deployment_profile: str,
    revoked_model_ids: frozenset[str] = frozenset(),
    revoked_key_ids: frozenset[str] = frozenset(),
    require_signature: bool = True,
) -> ModelManifestVerificationResult:
    """
    Pre-load integrity gate:
      1. Validates ModelManifest v1 schema & allowed deployment profile.
      2. Checks model/signing-key revocation lists.
      3. Verifies detached Ed25519 signature over canonical manifest JSON (public-key-only).
      4. Streams artifact SHA-256 and exact byte length comparison (constant-time).
    """
    _validate_manifest_structure(manifest)

    model_id = str(manifest["model_id"]).strip()
    model_version = str(manifest["model_version"]).strip()
    artifact_type = str(manifest["artifact_type"]).strip()
    expected_sha256 = str(manifest["sha256_digest"]).strip()
    expected_size = int(manifest["byte_size"])
    signing_key_id = str(manifest["signing_key_id"]).strip()
    allowed_profiles = {str(p).strip().lower() for p in manifest["allowed_profiles"]}
    encryption = manifest["encryption"]

    if signing_key_id in revoked_key_ids:
        raise ArtifactIntegrityError("Model manifest signing key has been revoked.")
    if model_id in revoked_model_ids or f"{model_id}:{model_version}" in revoked_model_ids:
        raise ArtifactIntegrityError("Model artifact has been revoked by governance policy.")
    if deployment_profile.strip().lower() not in allowed_profiles:
        raise ArtifactIntegrityError(
            f"Model '{model_id}' is not authorized for deployment profile '{deployment_profile}'."
        )

    if require_signature:
        sig_b64 = str(manifest.get("signature_ed25519_b64url") or "").strip()
        if not sig_b64:
            raise ArtifactIntegrityError("Model manifest missing Ed25519 signature.")
        pub_key_str = public_keys.get(signing_key_id)
        if not pub_key_str:
            raise ArtifactIntegrityError("Unknown model manifest signing_key_id.")
        try:
            from cryptography.exceptions import InvalidSignature
            from cryptography.hazmat.primitives import serialization
            from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
        except ImportError as exc:
            raise ArtifactCryptoUnavailableError(
                "Model manifest Ed25519 verification requires the 'cryptography' package."
            ) from exc

        cleaned_pub = pub_key_str.strip()
        if cleaned_pub.startswith("-----BEGIN PUBLIC KEY-----"):
            pub = serialization.load_pem_public_key(cleaned_pub.encode("utf-8"))
        else:
            raw_pub = _b64url_decode(cleaned_pub)
            if len(raw_pub) != 32:
                raise ArtifactIntegrityError("Invalid Ed25519 public key length.")
            pub = Ed25519PublicKey.from_public_bytes(raw_pub)
        if not isinstance(pub, Ed25519PublicKey):
            raise ArtifactIntegrityError("Configured key is not an Ed25519 public key.")
        try:
            sig_bytes = _b64url_decode(sig_b64)
            if len(sig_bytes) != 64:
                raise ArtifactIntegrityError("Invalid Ed25519 signature length.")
            pub.verify(sig_bytes, canonical_manifest_bytes(manifest))
        except InvalidSignature as exc:
            raise ArtifactIntegrityError("Model manifest Ed25519 signature verification failed.") from exc

    if (artifact_bytes is None) == (artifact_path is None):
        raise ArtifactIntegrityError("Provide exactly one of artifact_bytes or artifact_path.")

    if artifact_path is not None:
        if not artifact_path.exists() or not artifact_path.is_file():
            raise ArtifactIntegrityError("Model artifact file does not exist.")
        actual_sha256, actual_size = compute_file_sha256(artifact_path)
    else:
        assert artifact_bytes is not None
        actual_sha256, actual_size = compute_bytes_sha256(artifact_bytes)

    if actual_size != expected_size:
        raise ArtifactIntegrityError(
            f"Model artifact byte size mismatch (expected {expected_size}, got {actual_size})."
        )
    if not hmac.compare_digest(actual_sha256, expected_sha256):
        raise ArtifactIntegrityError("Model artifact SHA-256 integrity check failed.")

    return ModelManifestVerificationResult(
        valid=True,
        model_id=model_id,
        model_version=model_version,
        artifact_type=artifact_type,
        sha256_digest=actual_sha256,
        byte_size=actual_size,
        signing_key_id=signing_key_id,
        encryption_scheme=str(encryption["scheme"]),
        deployment_profile=deployment_profile,
        provenance=dict(manifest.get("provenance") or {}),
    )


def secure_cleanup_temp_artifact(path: Path) -> None:
    """
    Best-effort overwrite + unlink of temporary decrypted model staging files.
    NOTE: Modern SSD wear-leveling, CoW filesystems, and immutable Python `bytes`
    prevent absolute zeroization guarantees in userspace; prefer tmpfs/ramfs + KMS.
    """
    try:
        if path.exists() and path.is_file():
            size = path.stat().st_size
            with path.open("r+b") as fh:
                zero_chunk = b"\x00" * min(size, 65536)
                remaining = size
                while remaining > 0:
                    write_len = min(remaining, len(zero_chunk))
                    fh.write(zero_chunk[:write_len])
                    remaining -= write_len
                fh.flush()
                os.fsync(fh.fileno())
            path.unlink(missing_ok=True)
    except OSError:
        path.unlink(missing_ok=True)
