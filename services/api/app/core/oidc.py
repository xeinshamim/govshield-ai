from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import threading
import time
from typing import Any, Callable

from app.core.security import ActorPrincipal

SUPPORTED_ROLES = (
    "platform_superadmin",
    "tenant_admin",
    "soc_lead",
    "soc_analyst",
    "auditor_readonly",
    "agent_ingestor",
)

_JWKS_CACHE_LOCK = threading.Lock()
_JWKS_CLIENTS: dict[str, Any] = {}
_REVOKED_JTIS_LOCK = threading.Lock()
_REVOKED_JTIS: dict[str, float] = {}  # jti -> expires_at_epoch (bounded TTL pruning)
_REVOKED_SIDS: dict[str, float] = {}  # sid -> expires_at_epoch (OIDC Back-Channel Logout)
_REVOCATION_REDIS_CLIENT: Any = None
_REVOCATION_KEY_PREFIX = "govshield:revoked_jti:"
_REVOCATION_SID_KEY_PREFIX = "govshield:revoked_sid:"
_BACKCHANNEL_LOGOUT_EVENT = "http://schemas.openid.net/event/backchannel-logout"


def configure_jti_revocation_redis(redis_url: str | None) -> bool:
    """
    Wire a shared Redis backend for distributed multi-replica JTI/SID revocation (MED-01).
    Falls back cleanly to TTL-bounded in-memory revocation when Redis is absent (tests/local).
    """
    global _REVOCATION_REDIS_CLIENT
    clean_url = (redis_url or "").strip()
    with _REVOKED_JTIS_LOCK:
        if not clean_url:
            _REVOCATION_REDIS_CLIENT = None
            return False
        try:
            import redis  # type: ignore

            _REVOCATION_REDIS_CLIENT = redis.Redis.from_url(
                clean_url,
                socket_connect_timeout=1.5,
                socket_timeout=1.5,
                decode_responses=True,
            )
            return True
        except Exception:
            _REVOCATION_REDIS_CLIENT = None
            return False


def get_cached_jwks_client(jwks_url: str, lifespan_seconds: int = 300) -> Any:
    """
    Return a thread-safe cached PyJWKClient per JWKS endpoint URL so OIDC
    verification does not perform a synchronous HTTP fetch on every request.
    """
    with _JWKS_CACHE_LOCK:
        client = _JWKS_CLIENTS.get(jwks_url)
        if client is None:
            from jwt import PyJWKClient  # type: ignore

            client = PyJWKClient(
                jwks_url,
                cache_keys=True,
                lifespan=lifespan_seconds,
            )
            _JWKS_CLIENTS[jwks_url] = client
        return client


def clear_jwks_client_cache() -> None:
    with _JWKS_CACHE_LOCK:
        _JWKS_CLIENTS.clear()


def _prune_revocation_map_locked(store: dict[str, float], now: float) -> None:
    expired = [k for k, exp in store.items() if exp <= now]
    for k in expired:
        store.pop(k, None)
    # Hard safety ceiling to avoid unbounded RAM growth under abuse
    if len(store) > 50_000:
        oldest = sorted(store.items(), key=lambda kv: kv[1])[: len(store) - 40_000]
        for k, _ in oldest:
            store.pop(k, None)


def revoke_jti(jti: str, ttl_seconds: int = 3600) -> None:
    clean = (jti or "").strip()
    if not clean:
        return
    bounded_ttl = max(60, min(int(ttl_seconds), 86400 * 7))
    now = time.time()
    with _REVOKED_JTIS_LOCK:
        _prune_revocation_map_locked(_REVOKED_JTIS, now)
        _REVOKED_JTIS[clean] = now + bounded_ttl
        redis_client = _REVOCATION_REDIS_CLIENT
    if redis_client is not None:
        try:
            redis_client.setex(f"{_REVOCATION_KEY_PREFIX}{clean}", bounded_ttl, "1")
        except Exception:
            pass


def is_jti_revoked(jti: str | None) -> bool:
    if not jti:
        return False
    clean = jti.strip()
    if not clean:
        return False
    now = time.time()
    with _REVOKED_JTIS_LOCK:
        exp = _REVOKED_JTIS.get(clean)
        if exp is not None:
            if exp > now:
                return True
            _REVOKED_JTIS.pop(clean, None)
        redis_client = _REVOCATION_REDIS_CLIENT
    if redis_client is not None:
        try:
            if redis_client.exists(f"{_REVOCATION_KEY_PREFIX}{clean}"):
                return True
        except Exception:
            # Fail closed in production/runtime when distributed revocation store is unreachable
            if os.environ.get("GOVSHIELD_TESTING") != "1":
                return True
    return False


def revoke_sid(sid: str, ttl_seconds: int = 3600) -> None:
    """Revoke an OIDC session ID (sid) across all API replicas (Back-Channel Logout 1.0)."""
    clean = (sid or "").strip()
    if not clean:
        return
    bounded_ttl = max(60, min(int(ttl_seconds), 86400 * 7))
    now = time.time()
    with _REVOKED_JTIS_LOCK:
        _prune_revocation_map_locked(_REVOKED_SIDS, now)
        _REVOKED_SIDS[clean] = now + bounded_ttl
        redis_client = _REVOCATION_REDIS_CLIENT
    if redis_client is not None:
        try:
            redis_client.setex(f"{_REVOCATION_SID_KEY_PREFIX}{clean}", bounded_ttl, "1")
        except Exception:
            pass


def is_sid_revoked(sid: str | None) -> bool:
    if not sid:
        return False
    clean = sid.strip()
    if not clean:
        return False
    now = time.time()
    with _REVOKED_JTIS_LOCK:
        exp = _REVOKED_SIDS.get(clean)
        if exp is not None:
            if exp > now:
                return True
            _REVOKED_SIDS.pop(clean, None)
        redis_client = _REVOCATION_REDIS_CLIENT
    if redis_client is not None:
        try:
            if redis_client.exists(f"{_REVOCATION_SID_KEY_PREFIX}{clean}"):
                return True
        except Exception:
            # Fail closed in production/runtime when distributed session revocation store is unreachable
            if os.environ.get("GOVSHIELD_TESTING") != "1":
                return True
    return False


def clear_revoked_jtis() -> None:
    with _REVOKED_JTIS_LOCK:
        _REVOKED_JTIS.clear()
        _REVOKED_SIDS.clear()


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


def _resolve_jwt_leeway_seconds(explicit_leeway: int | None = None) -> int:
    if explicit_leeway is not None:
        return max(0, min(int(explicit_leeway), 60))
    raw = os.environ.get("GOVSHIELD_JWT_LEEWAY_SECONDS", "0").strip()
    try:
        parsed = int(raw)
    except ValueError:
        parsed = 0
    return max(0, min(parsed, 60))


def verify_oidc_jwt(
    token: str,
    expected_issuer: str,
    expected_audience: str,
    hs256_secret: str | None = None,
    jwks_url: str | None = None,
    now_epoch: float | None = None,
    revocation_checker: Callable[[str], bool] | None = None,
    leeway_seconds: int | None = None,
) -> ActorPrincipal:
    """
    Verify an OIDC Bearer JWT and extract a typed ActorPrincipal.
    - Rejects alg=none and malformed tokens unconditionally.
    - Enforces iss, aud, exp, nbf, JTI revocation, and recognized GovShield RBAC role claims.
    - Uses cached PyJWT RS256/ES256 JWKS verification in production when jwks_url is configured,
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

    leeway = _resolve_jwt_leeway_seconds(leeway_seconds)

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

            jwk_client = get_cached_jwks_client(jwks_url)
            signing_key = jwk_client.get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience=expected_audience,
                issuer=expected_issuer,
                leeway=leeway,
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
    if not isinstance(exp, (int, float)) or current >= float(exp) + leeway:
        raise TokenVerificationError("JWT has expired.")

    nbf = claims.get("nbf")
    if isinstance(nbf, (int, float)) and current + leeway < float(nbf):
        raise TokenVerificationError("JWT is not yet valid.")

    jti = claims.get("jti")
    if isinstance(jti, str) and jti.strip():
        clean_jti = jti.strip()
        checker = revocation_checker or is_jti_revoked
        if checker(clean_jti):
            raise TokenVerificationError("JWT has been revoked.")

    sid = claims.get("sid")
    if isinstance(sid, str) and sid.strip():
        if is_sid_revoked(sid.strip()):
            raise TokenVerificationError("OIDC session has been revoked.")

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


def verify_oidc_logout_token(
    logout_token: str,
    expected_issuer: str,
    expected_audience: str,
    hs256_secret: str | None = None,
    jwks_url: str | None = None,
    now_epoch: float | None = None,
) -> dict[str, str | None]:
    """
    Verify an OpenID Connect Back-Channel Logout 1.0 `logout_token` JWT (MED-01):
    - Enforces cryptographic signature (RS256/ES256 via JWKS or HS256 secret) and rejects alg=none.
    - Enforces `iss`, `aud`, `iat` freshness, `jti`, and `events` backchannel-logout claim.
    - Rejects any token containing `nonce` (prevents ID Token replay per OIDC BCL 1.0 §2.4).
    - Requires at least one of `sid` or `sub`.
    """
    parts = logout_token.split(".")
    if len(parts) != 3:
        raise TokenVerificationError("Malformed logout_token structure.")

    try:
        header = json.loads(_b64url_decode(parts[0]).decode("utf-8"))
        claims = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
    except Exception as exc:
        raise TokenVerificationError("Unable to decode logout_token header or claims.") from exc

    alg = str(header.get("alg", "")).upper()
    if alg in ("", "NONE"):
        raise TokenVerificationError("Unsigned logout_token (alg=none) is forbidden.")

    if alg == "HS256":
        if not hs256_secret or len(hs256_secret) < 32:
            raise TokenVerificationError("HS256 verification secret is not configured.")
        signing_input = f"{parts[0]}.{parts[1]}".encode("ascii")
        expected_sig = _b64url_encode(
            hmac.new(hs256_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        )
        if not hmac.compare_digest(expected_sig, parts[2]):
            raise TokenVerificationError("Invalid logout_token signature.")
    elif alg in ("RS256", "ES256"):
        if not jwks_url:
            raise TokenVerificationError("Asymmetric logout_token requires configured JWKS endpoint.")
        try:
            import jwt  # type: ignore

            jwk_client = get_cached_jwks_client(jwks_url)
            signing_key = jwk_client.get_signing_key_from_jwt(logout_token)
            claims = jwt.decode(
                logout_token,
                signing_key.key,
                algorithms=[alg],
                audience=expected_audience,
                issuer=expected_issuer,
                options={"require": ["iat", "iss", "aud", "jti"]},
            )
        except Exception as exc:
            raise TokenVerificationError(f"OIDC logout_token JWKS verification failed: {exc}") from exc
    else:
        raise TokenVerificationError(f"Unsupported logout_token algorithm: {alg}")

    if claims.get("iss") != expected_issuer:
        raise TokenVerificationError("logout_token issuer mismatch.")

    aud = claims.get("aud")
    aud_ok = (aud == expected_audience) or (
        isinstance(aud, list) and expected_audience in aud
    )
    if not aud_ok:
        raise TokenVerificationError("logout_token audience mismatch.")

    if "nonce" in claims:
        raise TokenVerificationError("logout_token MUST NOT contain a nonce claim.")

    events = claims.get("events")
    if not isinstance(events, dict) or not isinstance(events.get(_BACKCHANNEL_LOGOUT_EVENT), dict):
        raise TokenVerificationError("logout_token missing required backchannel-logout event claim.")

    current = now_epoch if now_epoch is not None else time.time()
    iat = claims.get("iat")
    if not isinstance(iat, (int, float)):
        raise TokenVerificationError("logout_token missing numeric iat claim.")
    if float(iat) > current + 120 or (current - float(iat)) > 600:
        raise TokenVerificationError("logout_token iat is outside acceptable freshness window.")

    exp = claims.get("exp")
    if isinstance(exp, (int, float)) and current >= float(exp):
        raise TokenVerificationError("logout_token has expired.")

    jti = claims.get("jti")
    if not isinstance(jti, str) or not jti.strip():
        raise TokenVerificationError("logout_token missing jti claim.")

    sid_raw = claims.get("sid")
    sub_raw = claims.get("sub")
    sid = sid_raw.strip() if isinstance(sid_raw, str) and sid_raw.strip() else None
    sub = sub_raw.strip() if isinstance(sub_raw, str) and sub_raw.strip() else None
    if not sid and not sub:
        raise TokenVerificationError("logout_token must contain at least one of sid or sub.")

    return {
        "jti": jti.strip(),
        "sid": sid,
        "sub": sub,
    }
