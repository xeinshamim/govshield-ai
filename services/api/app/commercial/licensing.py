"""
GovShield AI Technologies — Proprietary Offline Licensing Module (GS2 Ed25519 + legacy GS1 HMAC).

Security design:
  - GS2 (preferred): Asymmetric Ed25519 tokens (`GS2.<kid>.<payload>.<sig>`).
    Deployed hosts hold ONLY public verification keys keyed by `kid`, supporting zero-downtime
    key rotation and revocation lists.
  - GS1 (deprecated): Symmetric HMAC-SHA256 tokens retained strictly for backward-compatibility
    during controlled migrations. Never deploy shared signing keys to untrusted hosts.
  - Hardware binding: Normalized SHA-256 fingerprint abstraction for Linux host IDs and optional
    TPM 2.0 endorsement key public hashes.
  - Anti-clock-rollback: Monotonic high-water timestamp verification via caller-supplied state.
  - Realism notice: Cryptographic licensing deters unauthorized copying and detects tampering,
    but cannot guarantee absolute immunity against a privileged host root administrator.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Protocol

LICENSE_TOKEN_PREFIX = "GS1"
LICENSE_V2_TOKEN_PREFIX = "GS2"
DEFAULT_PRODUCT_ID = "govshield-ai-enterprise"
SUPPORTED_LICENSE_TIERS = frozenset({"pilot_poc", "enterprise_connected", "sovereign_airgapped"})
SUPPORTED_REGIONS = frozenset({"bd_primary", "south_asia", "gcc"})
SUPPORTED_HW_MODES = frozenset({"optional", "strict", "tpm2_ek_pub"})
CLOCK_SKEW_TOLERANCE = timedelta(minutes=5)

_KID_RE = re.compile(r"^[A-Za-z0-9._-]{3,64}$")
_SHA256_HEX_RE = re.compile(r"^[0-9a-f]{64}$")


class LicenseVerificationError(ValueError):
    """Raised when an offline/connected entitlement license fails validation."""


class LicenseCryptoUnavailableError(LicenseVerificationError):
    """Raised fail-closed when the `cryptography` package is unavailable for Ed25519."""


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
    token_format: str = "GS1"
    product_id: str = DEFAULT_PRODUCT_ID
    license_version: str = "1.0"
    key_id: str | None = None
    not_before: str | None = None
    revocation_epoch: int = 0
    hardware_bound: bool = False
    hardware_mode: str = "none"
    deprecation_warning: str | None = None

    def has_module(self, module_name: str) -> bool:
        return module_name in self.features or "*" in self.features

    def to_dict(self) -> dict[str, Any]:
        data: dict[str, Any] = {
            "valid": True,
            "token_format": self.token_format,
            "product_id": self.product_id,
            "license_version": self.license_version,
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
            "hardware_bound": self.hardware_bound,
            "hardware_mode": self.hardware_mode,
            "revocation_epoch": self.revocation_epoch,
        }
        if self.key_id:
            data["key_id"] = self.key_id
        if self.not_before:
            data["not_before"] = self.not_before
        if self.deprecation_warning:
            data["deprecation_warning"] = self.deprecation_warning
        return data


class HardwareIdentityProvider(Protocol):
    """Abstraction for Linux machine-id / DMI UUID / TPM 2.0 EK hash normalization."""

    def get_normalized_fingerprint(self) -> str: ...


class StaticHardwareIdentityProvider:
    """Deterministic provider for testing or externally attested host hashes."""

    def __init__(self, raw_identifiers: dict[str, str] | None = None, precomputed_sha256: str | None = None) -> None:
        self._raw = raw_identifiers or {}
        self._precomputed = precomputed_sha256

    def get_normalized_fingerprint(self) -> str:
        if self._precomputed:
            fp = self._precomputed.strip().lower()
            if not _SHA256_HEX_RE.fullmatch(fp):
                raise LicenseVerificationError("Hardware fingerprint must be a 64-char lowercase SHA-256 hex string.")
            return fp
        return normalize_hardware_fingerprint(self._raw)


class LinuxHardwareIdentityProvider:
    """Reads standard non-privileged Linux host identity signals when available."""

    def __init__(self, tpm_device_path: str = "/dev/tpmrm0") -> None:
        self._tpm_device_path = tpm_device_path

    def has_tpm_device(self) -> bool:
        return Path(self._tpm_device_path).exists()

    def get_normalized_fingerprint(self) -> str:
        parts: dict[str, str] = {}
        for key, path_str in (
            ("machine_id", "/etc/machine-id"),
            ("dbus_machine_id", "/var/lib/dbus/machine-id"),
            ("product_uuid", "/sys/class/dmi/id/product_uuid"),
        ):
            p = Path(path_str)
            try:
                if p.exists() and os.access(p, os.R_OK):
                    val = p.read_text(encoding="utf-8").strip()
                    if val:
                        parts[key] = val
            except OSError:
                continue
        if not parts:
            raise LicenseVerificationError(
                "Unable to collect host hardware identity signals for strict hardware binding."
            )
        return normalize_hardware_fingerprint(parts)


class ClockStateStore(Protocol):
    """Persists the highest observed UTC timestamp for anti-clock-rollback checks."""

    def read_high_water(self) -> datetime | None: ...
    def write_high_water(self, ts: datetime) -> None: ...


class InMemoryClockStateStore:
    def __init__(self, initial: datetime | None = None) -> None:
        self._high_water = initial.astimezone(timezone.utc) if initial else None

    def read_high_water(self) -> datetime | None:
        return self._high_water

    def write_high_water(self, ts: datetime) -> None:
        utc_ts = ts.astimezone(timezone.utc)
        if self._high_water is None or utc_ts > self._high_water:
            self._high_water = utc_ts


class JsonFileClockStateStore:
    """
    Persists the monotonic UTC high-water timestamp atomically to a local JSON file (0600)
    so anti-clock-rollback checks survive service restarts on single-host/air-gapped nodes.
    """

    def __init__(self, path: str | Path) -> None:
        self._path = Path(path)

    def read_high_water(self) -> datetime | None:
        try:
            if not self._path.exists():
                return None
            data = json.loads(self._path.read_text(encoding="utf-8"))
            raw = data.get("high_water_utc")
            if not isinstance(raw, str) or not raw.strip():
                return None
            return _parse_iso_utc(raw.strip(), "high_water_utc")
        except Exception:
            return None

    def write_high_water(self, ts: datetime) -> None:
        utc_ts = ts.astimezone(timezone.utc)
        current = self.read_high_water()
        if current is not None and utc_ts <= current:
            return
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = self._path.with_suffix(f"{self._path.suffix}.tmp")
        payload = json.dumps({"high_water_utc": utc_ts.isoformat()}, separators=(",", ":"))
        fd = os.open(str(tmp_path), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(payload)
                fh.flush()
                os.fsync(fh.fileno())
            os.replace(tmp_path, self._path)
        except Exception:
            tmp_path.unlink(missing_ok=True)
            raise


@dataclass(frozen=True)
class RevocationList:
    revoked_license_ids: frozenset[str] = frozenset()
    revoked_key_ids: frozenset[str] = frozenset()
    min_revocation_epoch: int = 0

    def assert_not_revoked(self, license_id: str, key_id: str | None, revocation_epoch: int) -> None:
        if key_id and key_id in self.revoked_key_ids:
            raise LicenseVerificationError("License signing key has been revoked.")
        if license_id in self.revoked_license_ids:
            raise LicenseVerificationError("License entitlement has been revoked.")
        if revocation_epoch < self.min_revocation_epoch:
            raise LicenseVerificationError("License revocation epoch predates minimum accepted policy.")


def normalize_hardware_fingerprint(identifiers: dict[str, str]) -> str:
    """Computes a canonical SHA-256 fingerprint from normalized host identifiers."""
    cleaned = {
        str(k).strip().lower(): str(v).strip().lower()
        for k, v in identifiers.items()
        if str(k).strip() and str(v).strip()
    }
    if not cleaned:
        raise LicenseVerificationError("At least one non-empty hardware identifier is required.")
    canonical = json.dumps(cleaned, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(b"govshield-hw-v1:" + canonical).hexdigest()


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


def _check_clock_rollback(now: datetime, clock_store: ClockStateStore | None) -> None:
    if clock_store is None:
        return
    hwm = clock_store.read_high_water()
    if hwm is not None and now + CLOCK_SKEW_TOLERANCE < hwm:
        raise LicenseVerificationError(
            "System clock rollback detected relative to monotonic license watermark."
        )
    clock_store.write_high_water(now)


def _load_ed25519_primitives() -> tuple[Any, Any, Any]:
    try:
        from cryptography.exceptions import InvalidSignature
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
    except ImportError as exc:
        raise LicenseCryptoUnavailableError(
            "Ed25519 licensing requires the 'cryptography' library (PyJWT[crypto])."
        ) from exc
    return Ed25519PublicKey, serialization, InvalidSignature


def _parse_ed25519_public_key(key_value: str) -> Any:
    Ed25519PublicKey, serialization, _ = _load_ed25519_primitives()
    cleaned = key_value.strip()
    if cleaned.startswith("-----BEGIN PUBLIC KEY-----"):
        loaded = serialization.load_pem_public_key(cleaned.encode("utf-8"))
        if not isinstance(loaded, Ed25519PublicKey):
            raise LicenseVerificationError("Configured public key is not an Ed25519 key.")
        return loaded
    try:
        raw = _b64url_decode(cleaned)
    except Exception as exc:
        raise LicenseVerificationError("Malformed Ed25519 public key encoding.") from exc
    if len(raw) != 32:
        raise LicenseVerificationError("Raw Ed25519 public key must be exactly 32 bytes.")
    return Ed25519PublicKey.from_public_bytes(raw)


def parse_public_key_ring(raw_json: str | None) -> dict[str, str]:
    """Parses GOVSHIELD_LICENSE_PUBLIC_KEYS_JSON into a {kid: pubkey} map."""
    if not raw_json or not raw_json.strip():
        return {}
    try:
        parsed = json.loads(raw_json)
    except json.JSONDecodeError as exc:
        raise LicenseVerificationError("Invalid JSON in license public key ring configuration.") from exc
    if not isinstance(parsed, dict):
        raise LicenseVerificationError("License public key ring must be a JSON object mapping kid -> public key.")
    ring: dict[str, str] = {}
    for kid, pub in parsed.items():
        if isinstance(kid, str) and _KID_RE.fullmatch(kid) and isinstance(pub, str) and pub.strip():
            ring[kid] = pub.strip()
    return ring


def issue_ed25519_license(
    payload: dict[str, Any],
    *,
    key_id: str,
    private_key_pem: bytes,
) -> str:
    """
    Offline signing helper for GovShield AI Technologies' release signing enclave ONLY.
    Never deploy private signing keys to customer hosts or application containers.
    """
    if not _KID_RE.fullmatch(key_id):
        raise ValueError("Invalid key_id format.")
    try:
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    except ImportError as exc:
        raise LicenseCryptoUnavailableError(
            "Ed25519 signing requires the 'cryptography' library (PyJWT[crypto])."
        ) from exc

    priv = serialization.load_pem_private_key(private_key_pem, password=None)
    if not isinstance(priv, Ed25519PrivateKey):
        raise ValueError("Provided private key is not an Ed25519 private key.")

    canonical_bytes = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    encoded_payload = _b64url_encode(canonical_bytes)
    signing_input = f"{LICENSE_V2_TOKEN_PREFIX}.{key_id}.{encoded_payload}".encode("ascii")
    sig = priv.sign(signing_input)
    return f"{LICENSE_V2_TOKEN_PREFIX}.{key_id}.{encoded_payload}.{_b64url_encode(sig)}"


def verify_ed25519_license(
    token: str,
    *,
    public_keys: dict[str, str],
    expected_tenant_id: str,
    expected_product_id: str = DEFAULT_PRODUCT_ID,
    expected_profile: str | None = None,
    expected_region: str | None = None,
    required_modules: tuple[str, ...] = (),
    revocation_list: RevocationList | None = None,
    hardware_provider: HardwareIdentityProvider | None = None,
    clock_store: ClockStateStore | None = None,
    now_utc: datetime | None = None,
) -> VerifiedEntitlement:
    """
    Verifies a GS2 Ed25519 offline license using ONLY public verification keys.
    Enforces signature integrity, key rotation/revocation, tenant/region/profile/product,
    endpoint bounds, validity window, anti-clock-rollback, and optional/strict HW binding.
    """
    if not public_keys:
        raise LicenseVerificationError("No Ed25519 license public verification keys are configured.")

    cleaned = (token or "").strip()
    parts = cleaned.split(".")
    if len(parts) != 4 or parts[0] != LICENSE_V2_TOKEN_PREFIX or any(not p for p in parts):
        raise LicenseVerificationError(
            "Malformed GS2 license token. Expected 'GS2.<kid>.<payload>.<signature>'."
        )

    kid, encoded_payload, encoded_sig = parts[1], parts[2], parts[3]
    if not _KID_RE.fullmatch(kid):
        raise LicenseVerificationError("Malformed license signing key identifier.")

    revocations = revocation_list or RevocationList()
    if kid in revocations.revoked_key_ids:
        raise LicenseVerificationError("License signing key has been revoked.")

    pub_key_str = public_keys.get(kid)
    if not pub_key_str:
        raise LicenseVerificationError("Unknown license signing key identifier.")

    _, _, InvalidSignature = _load_ed25519_primitives()
    pub_key = _parse_ed25519_public_key(pub_key_str)
    signing_input = f"{LICENSE_V2_TOKEN_PREFIX}.{kid}.{encoded_payload}".encode("ascii")

    try:
        sig_bytes = _b64url_decode(encoded_sig)
        payload_raw = _b64url_decode(encoded_payload)
        payload = json.loads(payload_raw.decode("utf-8"))
    except Exception as exc:
        raise LicenseVerificationError("Unable to decode GS2 signed license payload.") from exc

    if len(sig_bytes) != 64:
        raise LicenseVerificationError("Invalid Ed25519 signature length.")

    try:
        pub_key.verify(sig_bytes, signing_input)
    except InvalidSignature as exc:
        raise LicenseVerificationError("License Ed25519 cryptographic signature mismatch.") from exc

    if not isinstance(payload, dict):
        raise LicenseVerificationError("License payload must be a JSON object.")

    license_version = str(payload.get("license_version") or "").strip()
    product_id = str(payload.get("product_id") or "").strip()
    license_id = str(payload.get("license_id") or "").strip()
    tenant_id = str(payload.get("tenant_id") or "").strip()
    organization = str(payload.get("organization") or "").strip()
    tier = str(payload.get("tier") or "").strip()
    region = str(payload.get("region") or "").strip()
    profile = str(payload.get("deployment_profile") or "").strip()
    issued_at_raw = str(payload.get("issued_at") or "").strip()
    not_before_raw = str(payload.get("not_before") or issued_at_raw).strip()
    expires_at_raw = str(payload.get("expires_at") or "").strip()

    if license_version != "2.0":
        raise LicenseVerificationError(f"Unsupported GS2 license_version '{license_version}'.")
    if product_id != expected_product_id:
        raise LicenseVerificationError("License product_id does not match this platform.")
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
        revocation_epoch = int(payload.get("revocation_epoch", 0))
    except (TypeError, ValueError) as exc:
        raise LicenseVerificationError("License revocation_epoch must be a non-negative integer.") from exc
    if revocation_epoch < 0:
        raise LicenseVerificationError("License revocation_epoch must be non-negative.")

    revocations.assert_not_revoked(license_id=license_id, key_id=kid, revocation_epoch=revocation_epoch)

    try:
        max_endpoints = int(payload.get("max_endpoints", 0))
    except (TypeError, ValueError) as exc:
        raise LicenseVerificationError("License max_endpoints must be a positive integer.") from exc
    if max_endpoints <= 0 or max_endpoints > 1_000_000:
        raise LicenseVerificationError("License max_endpoints is out of valid bounds (1-1000000).")

    issued_dt = _parse_iso_utc(issued_at_raw, "issued_at")
    not_before_dt = _parse_iso_utc(not_before_raw, "not_before")
    expires_dt = _parse_iso_utc(expires_at_raw, "expires_at")
    now = (now_utc or datetime.now(timezone.utc)).astimezone(timezone.utc)
    if expires_dt <= issued_dt or expires_dt <= not_before_dt:
        raise LicenseVerificationError("License expires_at must be later than issued_at and not_before.")

    _check_clock_rollback(now, clock_store)

    if now + CLOCK_SKEW_TOLERANCE < not_before_dt:
        raise LicenseVerificationError("License entitlement is not yet valid.")
    if now >= expires_dt:
        raise LicenseVerificationError("License entitlement has expired.")

    raw_modules = payload.get("modules") or []
    modules = tuple(str(m).strip() for m in raw_modules if isinstance(m, str) and m.strip())
    if not modules:
        raise LicenseVerificationError("GS2 license must enumerate at least one permitted module.")
    for req_mod in required_modules:
        if req_mod not in modules and "*" not in modules:
            raise LicenseVerificationError(f"License does not entitle required module '{req_mod}'.")

    hw_mode = "none"
    hw_bound = False
    hw_block = payload.get("hardware_binding")
    if hw_block is not None:
        if not isinstance(hw_block, dict):
            raise LicenseVerificationError("License hardware_binding must be an object.")
        hw_mode = str(hw_block.get("mode") or "").strip()
        expected_fp = str(hw_block.get("fingerprint_sha256") or "").strip().lower()
        if hw_mode not in SUPPORTED_HW_MODES or not _SHA256_HEX_RE.fullmatch(expected_fp):
            raise LicenseVerificationError("Invalid hardware_binding policy in license payload.")
        if hw_mode in ("strict", "tpm2_ek_pub"):
            if hardware_provider is None:
                raise LicenseVerificationError(
                    "Strict hardware-bound license requires a HardwareIdentityProvider."
                )
            actual_fp = hardware_provider.get_normalized_fingerprint()
            if not hmac.compare_digest(actual_fp, expected_fp):
                raise LicenseVerificationError("Host hardware fingerprint does not match license binding.")
            hw_bound = True
        elif hardware_provider is not None:
            actual_fp = hardware_provider.get_normalized_fingerprint()
            hw_bound = hmac.compare_digest(actual_fp, expected_fp)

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
        features=modules,
        token_format=LICENSE_V2_TOKEN_PREFIX,
        product_id=product_id,
        license_version=license_version,
        key_id=kid,
        not_before=not_before_dt.isoformat(),
        revocation_epoch=revocation_epoch,
        hardware_bound=hw_bound,
        hardware_mode=hw_mode,
    )


def issue_signed_license(payload: dict[str, Any], signing_key: str) -> str:
    """
    DEPRECATED (GS1 symmetric HMAC-SHA256). Retained only for backward compatibility
    with existing tests/migration windows. Prefer issue_ed25519_license (GS2).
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
    verification_key: str | None = None,
    public_keys: dict[str, str] | None = None,
    expected_tenant_id: str,
    expected_profile: str | None = None,
    expected_region: str | None = None,
    allow_legacy_gs1: bool = True,
    revocation_list: RevocationList | None = None,
    hardware_provider: HardwareIdentityProvider | None = None,
    clock_store: ClockStateStore | None = None,
    now_utc: datetime | None = None,
) -> VerifiedEntitlement:
    """
    Unified verification entrypoint supporting GS2 (Ed25519 asymmetric, preferred)
    and deprecated GS1 (HMAC-SHA256 symmetric) when explicitly permitted.
    """
    cleaned = (token or "").strip()
    if cleaned.startswith(f"{LICENSE_V2_TOKEN_PREFIX}."):
        return verify_ed25519_license(
            cleaned,
            public_keys=public_keys or {},
            expected_tenant_id=expected_tenant_id,
            expected_profile=expected_profile,
            expected_region=expected_region,
            revocation_list=revocation_list,
            hardware_provider=hardware_provider,
            clock_store=clock_store,
            now_utc=now_utc,
        )

    if not allow_legacy_gs1:
        raise LicenseVerificationError(
            "Legacy GS1 HMAC licenses are disabled by policy. Supply a GS2 Ed25519 license."
        )

    if not verification_key or len(verification_key) < 16:
        raise LicenseVerificationError(
            "License verification key is not configured on this Control Plane instance."
        )

    parts = cleaned.split(".")
    if len(parts) != 3 or parts[0] != LICENSE_TOKEN_PREFIX or any(not p for p in parts):
        raise LicenseVerificationError(
            "Malformed license token. Expected format 'GS2.<kid>.<payload>.<signature>' or legacy 'GS1.<payload>.<signature>'."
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

    if revocation_list is not None:
        revocation_list.assert_not_revoked(license_id=license_id, key_id=None, revocation_epoch=0)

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
    _check_clock_rollback(now, clock_store)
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
        token_format=LICENSE_TOKEN_PREFIX,
        deprecation_warning="GS1 symmetric HMAC licensing is deprecated; migrate to GS2 Ed25519.",
    )
