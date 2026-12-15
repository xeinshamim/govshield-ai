from __future__ import annotations

import base64
import hashlib
import hmac
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

LICENSE_TOKEN_PREFIX = "GS1"
SUPPORTED_LICENSE_TIERS = frozenset({"pilot_poc", "enterprise_connected", "sovereign_airgapped"})
SUPPORTED_REGIONS = frozenset({"bd_primary", "south_asia", "gcc"})


class LicenseVerificationError(ValueError):
    """Raised when an offline/connected entitlement license fails validation."""


@dataclass(frozen=True)
class VerifiedEntitlement:
    license_id: str
    tenant_id: str
    organization: str
    tier: str
    region: str
    deployment_profile: str
    max_endpoints: int
    issued_at: str
    expires_at: str
    features: tuple[str, ...]

    def to_dict(self) -> dict[str, Any]:
        return {
            "valid": True,
            "license_id": self.license_id,
            "tenant_id": self.tenant_id,
            "organization": self.organization,
            "tier": self.tier,
            "region": self.region,
            "deployment_profile": self.deployment_profile,
            "max_endpoints": self.max_endpoints,
            "issued_at": self.issued_at,
            "expires_at": self.expires_at,
            "features": list(self.features),
        }


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _b64url_decode(segment: str) -> bytes:
    padded = segment + "=" * ((4 - len(segment) % 4) % 4)
    return base64.urlsafe_b64decode(padded.encode("ascii"))


def _parse_iso_utc(raw: str, field_name: str) -> datetime:
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError as exc:
        raise LicenseVerificationError(f"Invalid ISO-8601 timestamp for '{field_name}'.") from exc
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def issue_signed_license(payload: dict[str, Any], signing_key: str) -> str:
    """
    Signs an entitlement payload deterministically using HMAC-SHA256 for
    connected or strictly air-gapped license verification.
    """
    if not signing_key or len(signing_key) < 16:
        raise ValueError("License signing key must be at least 16 characters.")

    canonical_bytes = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    encoded_payload = _b64url_encode(canonical_bytes)
    sig = hmac.new(
        signing_key.encode("utf-8"),
        f"{LICENSE_TOKEN_PREFIX}.{encoded_payload}".encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{LICENSE_TOKEN_PREFIX}.{encoded_payload}.{_b64url_encode(sig)}"


def verify_signed_license(
    token: str,
    *,
    verification_key: str | None,
    expected_tenant_id: str,
    expected_profile: str | None = None,
    expected_region: str | None = None,
    now_utc: datetime | None = None,
) -> VerifiedEntitlement:
    if not verification_key or len(verification_key) < 16:
        raise LicenseVerificationError(
            "License verification key is not configured on this Control Plane instance."
        )

    cleaned = (token or "").strip()
    parts = cleaned.split(".")
    if len(parts) != 3 or parts[0] != LICENSE_TOKEN_PREFIX or any(not p for p in parts):
        raise LicenseVerificationError(
            "Malformed license token. Expected format 'GS1.<payload>.<signature>'."
        )

    prefix_and_payload = f"{parts[0]}.{parts[1]}".encode("ascii")
    expected_sig = hmac.new(
        verification_key.encode("utf-8"),
        prefix_and_payload,
        hashlib.sha256,
    ).digest()

    try:
        actual_sig = _b64url_decode(parts[2])
        payload_raw = _b64url_decode(parts[1])
        payload = json.loads(payload_raw.decode("utf-8"))
    except Exception as exc:
        raise LicenseVerificationError("Unable to decode signed license payload.") from exc

    if not hmac.compare_digest(actual_sig, expected_sig):
        raise LicenseVerificationError("License cryptographic signature mismatch.")

    if not isinstance(payload, dict):
        raise LicenseVerificationError("License payload must be a JSON object.")

    license_id = str(payload.get("license_id") or "").strip()
    tenant_id = str(payload.get("tenant_id") or "").strip()
    organization = str(payload.get("organization") or "").strip()
    tier = str(payload.get("tier") or "").strip()
    region = str(payload.get("region") or "").strip()
    profile = str(payload.get("deployment_profile") or "").strip()
    issued_at_raw = str(payload.get("issued_at") or "").strip()
    expires_at_raw = str(payload.get("expires_at") or "").strip()

    if not license_id or not organization:
        raise LicenseVerificationError("License payload missing license_id or organization.")
    if tenant_id != expected_tenant_id:
        raise LicenseVerificationError("License tenant_id does not match active tenant scope.")
    if tier not in SUPPORTED_LICENSE_TIERS:
        raise LicenseVerificationError(f"Unsupported license tier '{tier}'.")
    if region not in SUPPORTED_REGIONS:
        raise LicenseVerificationError(f"Unsupported regional entitlement '{region}'.")
    if expected_profile and profile != expected_profile:
        raise LicenseVerificationError(
            f"License deployment_profile '{profile}' does not match '{expected_profile}'."
        )
    if expected_region and region != expected_region:
        raise LicenseVerificationError(
            f"License region '{region}' does not match active region '{expected_region}'."
        )

    try:
        max_endpoints = int(payload.get("max_endpoints", 0))
    except (TypeError, ValueError) as exc:
        raise LicenseVerificationError("License max_endpoints must be a positive integer.") from exc
    if max_endpoints <= 0 or max_endpoints > 1_000_000:
        raise LicenseVerificationError("License max_endpoints is out of valid bounds (1-1000000).")

    issued_dt = _parse_iso_utc(issued_at_raw, "issued_at")
    expires_dt = _parse_iso_utc(expires_at_raw, "expires_at")
    now = (now_utc or datetime.now(timezone.utc)).astimezone(timezone.utc)
    if expires_dt <= issued_dt:
        raise LicenseVerificationError("License expires_at must be later than issued_at.")
    if now >= expires_dt:
        raise LicenseVerificationError("License entitlement has expired.")

    raw_features = payload.get("features") or []
    features = tuple(str(f).strip() for f in raw_features if isinstance(f, str) and f.strip())

    return VerifiedEntitlement(
        license_id=license_id,
        tenant_id=tenant_id,
        organization=organization,
        tier=tier,
        region=region,
        deployment_profile=profile,
        max_endpoints=max_endpoints,
        issued_at=issued_dt.isoformat(),
        expires_at=expires_dt.isoformat(),
        features=features,
    )
