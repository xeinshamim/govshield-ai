from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from typing import Any

from app.core.security import ActorPrincipal

SUPPORTED_ROLES = (
    "platform_superadmin",
    "tenant_admin",
    "soc_lead",
    "soc_analyst",
    "auditor_readonly",
    "agent_ingestor",
)


class TokenVerificationError(ValueError):
    """Raised when an OIDC Bearer JWT fails signature, claim, or expiry checks."""


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def sign_hs256_test_jwt(claims: dict[str, Any], secret: str) -> str:
    """Deterministic HS256 JWT signer strictly for offline unit/integration tests."""
    header = {"alg": "HS256", "typ": "JWT"}
    h_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_b64 = _b64url_encode(json.dumps(claims, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_b64}.{p_b64}".encode("ascii")
    sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{h_b64}.{p_b64}.{_b64url_encode(sig)}"


def _extract_primary_role(claims: dict[str, Any]) -> str:
    realm_roles = claims.get("realm_access", {}).get("roles", [])
    if isinstance(realm_roles, list):
        for role in SUPPORTED_ROLES:
            if role in realm_roles:
                return role
    direct_role = claims.get("role")
    if isinstance(direct_role, str) and direct_role in SUPPORTED_ROLES:
        return direct_role
    raise TokenVerificationError("JWT contains no recognized GovShield role.")


def _extract_mfa_verified(claims: dict[str, Any]) -> bool:
    amr = claims.get("amr")
    if isinstance(amr, list) and any(
        m in {"mfa", "otp", "hwk", "totp", "webauthn"} for m in amr
    ):
        return True
    acr = str(claims.get("acr", "")).strip().lower()
    if acr in {"aal2", "aal3"}:
        return True
    return bool(claims.get("mfa_verified") is True)


def verify_oidc_jwt(
    token: str,
    expected_issuer: str,
    expected_audience: str,
    hs256_secret: str | None = None,
    jwks_url: str | None = None,
    now_epoch: float | None = None,
) -> ActorPrincipal:
    """
    Verify an OIDC Bearer JWT and extract a typed ActorPrincipal.
    - Rejects alg=none and malformed tokens unconditionally.
    - Enforces iss, aud, exp, nbf, and recognized GovShield RBAC role claims.
    - Uses PyJWT RS256 JWKS verification in production when jwks_url is configured,
      or constant-time HS256 verification when an explicit test/shared secret is supplied.
    """
    parts = token.split(".")
    if len(parts) != 3:
        raise TokenVerificationError("Malformed JWT structure.")

    try:
        header = json.loads(_b64url_decode(parts[0]).decode("utf-8"))
        claims = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
    except Exception as exc:
        raise TokenVerificationError("Unable to decode JWT header or claims.") from exc

    alg = str(header.get("alg", "")).upper()
    if alg in ("", "NONE"):
        raise TokenVerificationError("Unsigned JWTs (alg=none) are forbidden.")

    if alg == "HS256":
        if not hs256_secret:
            raise TokenVerificationError("HS256 verification secret is not configured.")
        if len(hs256_secret) < 32:
            raise TokenVerificationError("HS256 verification secret must be at least 32 characters.")
        signing_input = f"{parts[0]}.{parts[1]}".encode("ascii")
        expected_sig = _b64url_encode(
            hmac.new(hs256_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        )
        if not hmac.compare_digest(expected_sig, parts[2]):
            raise TokenVerificationError("Invalid JWT signature.")
    elif alg in ("RS256", "ES256"):
        if not jwks_url:
            raise TokenVerificationError("Asymmetric OIDC token requires configured JWKS endpoint.")
        try:
            import jwt  # type: ignore
            from jwt import PyJWKClient  # type: ignore

            jwk_client = PyJWKClient(jwks_url)
            signing_key = jwk_client.get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience=expected_audience,
                issuer=expected_issuer,
                options={"require": ["exp", "iss", "aud", "sub"]},
            )
        except Exception as exc:
            raise TokenVerificationError(f"OIDC JWKS verification failed: {exc}") from exc
    else:
        raise TokenVerificationError(f"Unsupported JWT algorithm: {alg}")

    current = now_epoch if now_epoch is not None else time.time()
    if claims.get("iss") != expected_issuer:
        raise TokenVerificationError("JWT issuer mismatch.")

    aud = claims.get("aud")
    aud_ok = (aud == expected_audience) or (
        isinstance(aud, list) and expected_audience in aud
    )
    if not aud_ok:
        raise TokenVerificationError("JWT audience mismatch.")

    exp = claims.get("exp")
    if not isinstance(exp, (int, float)) or current >= float(exp):
        raise TokenVerificationError("JWT has expired.")

    nbf = claims.get("nbf")
    if isinstance(nbf, (int, float)) and current < float(nbf):
        raise TokenVerificationError("JWT is not yet valid.")

    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub.strip():
        raise TokenVerificationError("JWT missing subject claim.")

    role = _extract_primary_role(claims)
    tenant_id = claims.get("tenant_id")
    if tenant_id is not None and not isinstance(tenant_id, str):
        raise TokenVerificationError("Invalid tenant_id claim type.")

    return ActorPrincipal(
        sub=sub.strip(),
        role=role,
        tenant_id=tenant_id,
        mfa_verified=_extract_mfa_verified(claims),
    )
