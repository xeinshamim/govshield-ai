from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import threading
import time
from typing import Any, Callable
from urllib.parse import urlparse

from app.core.governance_rbac import (
    normalize_clearance_tier,
    normalize_org_type,
    resolve_governance_role,
)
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
_REVOKED_SUB_CUTOFFS: dict[str, tuple[float, float]] = {}  # sub -> (revoked_before_epoch, expires_at_epoch)
_REVOCATION_REDIS_CLIENT: Any = None
_REVOCATION_KEY_PREFIX = "govshield:revoked_jti:"
_REVOCATION_SID_KEY_PREFIX = "govshield:revoked_sid:"
_REVOCATION_SUB_KEY_PREFIX = "govshield:revoked_sub_before:"
_BACKCHANNEL_LOGOUT_EVENT = "http://schemas.openid.net/event/backchannel-logout"


class RevocationStoreUnavailableError(RuntimeError):
    """Raised when distributed revocation storage fails in production/runtime mode."""


def _is_testing_env() -> bool:
    return os.environ.get("GOVSHIELD_TESTING", "").strip().lower() in {"1", "true", "yes"}


def is_distributed_revocation_required() -> bool:
    return (
        not _is_testing_env()
        and os.environ.get("GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION", "").strip().lower()
        == "true"
    )


def is_hs256_allowed() -> bool:
    """Symmetric HS256 JWT verification is strictly restricted to offline testing (GOVSHIELD_TESTING=1)."""
    return _is_testing_env()


def _validate_jwks_url(jwks_url: str) -> None:
    """
    Validate JWKS endpoint URL transport and structure (Phase 1 AUTH-P1-05 / AUTH-P2-03).
    Enforces https:// outside GOVSHIELD_TESTING=1 unless GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC=true.
    """
    parsed = urlparse(jwks_url.strip())
    if parsed.scheme not in ("https", "http") or not parsed.netloc:
        raise TokenVerificationError("OIDC JWKS URL must be a valid http(s) URL.")
    if parsed.username or parsed.password:
        raise TokenVerificationError("OIDC JWKS URL must not contain embedded credentials.")
    allow_insecure = (
        os.environ.get("GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC", "").strip().lower() == "true"
    )
    if not _is_testing_env() and not allow_insecure and parsed.scheme != "https":
        raise TokenVerificationError(
            "OIDC JWKS URL must use https:// in production (TLS required for key discovery)."
        )


def validate_oidc_issuer_url(issuer_url: str) -> None:
    """
    Validate OIDC issuer URL transport and structure (Phase 4).
    Enforces https:// outside GOVSHIELD_TESTING=1 unless GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC=true.
    """
    parsed = urlparse(issuer_url.strip())
    if parsed.scheme not in ("https", "http") or not parsed.netloc:
        raise TokenVerificationError("OIDC issuer URL must be a valid http(s) URL.")
    if parsed.username or parsed.password:
        raise TokenVerificationError("OIDC issuer URL must not contain embedded credentials.")
    allow_insecure = (
        os.environ.get("GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC", "").strip().lower() == "true"
    )
    if not _is_testing_env() and not allow_insecure and parsed.scheme != "https":
        raise TokenVerificationError(
            "OIDC issuer URL must use https:// in production (TLS required for sovereign IAM)."
        )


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
        redis_client = _REVOCATION_REDIS_CLIENT
        if redis_client is None and is_distributed_revocation_required():
            raise RevocationStoreUnavailableError(
                "Distributed Redis revocation store is required but unconfigured."
            )
        _REVOKED_JTIS[clean] = now + bounded_ttl
    if redis_client is not None:
        try:
            redis_client.setex(f"{_REVOCATION_KEY_PREFIX}{clean}", bounded_ttl, "1")
        except Exception as exc:
            if not _is_testing_env():
                raise RevocationStoreUnavailableError(
                    "Distributed JTI revocation write failed in production mode."
                ) from exc


def consume_jti_once(jti: str, ttl_seconds: int = 86400) -> bool:
    """
    Atomically claim a single-use JTI (e.g., OIDC Back-Channel logout_token jti)
    across all API replicas using Redis SET EX NX.
    Returns True if claimed for the first time, False if already consumed (replay).
    Raises RevocationStoreUnavailableError when Redis fails outside GOVSHIELD_TESTING=1.
    """
    clean = (jti or "").strip()
    if not clean:
        return False
    bounded_ttl = max(60, min(int(ttl_seconds), 86400 * 7))
    now = time.time()
    with _REVOKED_JTIS_LOCK:
        _prune_revocation_map_locked(_REVOKED_JTIS, now)
        redis_client = _REVOCATION_REDIS_CLIENT
        if redis_client is None:
            if is_distributed_revocation_required():
                raise RevocationStoreUnavailableError(
                    "Distributed Redis revocation store is required but unconfigured."
                )
            existing_exp = _REVOKED_JTIS.get(clean)
            if existing_exp is not None and existing_exp > now:
                return False
            _REVOKED_JTIS[clean] = now + bounded_ttl
            return True

    try:
        claimed = redis_client.set(
            f"{_REVOCATION_KEY_PREFIX}{clean}", "1", ex=bounded_ttl, nx=True
        )
    except Exception as exc:
        if not _is_testing_env():
            raise RevocationStoreUnavailableError(
                "Distributed JTI atomic claim failed in production mode."
            ) from exc
        with _REVOKED_JTIS_LOCK:
            existing_exp = _REVOKED_JTIS.get(clean)
            if existing_exp is not None and existing_exp > now:
                return False
            _REVOKED_JTIS[clean] = now + bounded_ttl
            return True

    if claimed:
        with _REVOKED_JTIS_LOCK:
            _REVOKED_JTIS[clean] = now + bounded_ttl
        return True
    return False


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
    if redis_client is None:
        if is_distributed_revocation_required():
            raise RevocationStoreUnavailableError(
                "Distributed Redis revocation store is required but unconfigured."
            )
        return False
    try:
        if redis_client.exists(f"{_REVOCATION_KEY_PREFIX}{clean}"):
            return True
    except Exception as exc:
        if not _is_testing_env():
            raise RevocationStoreUnavailableError(
                "Distributed JTI revocation lookup failed in production mode."
            ) from exc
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
        redis_client = _REVOCATION_REDIS_CLIENT
        if redis_client is None and is_distributed_revocation_required():
            raise RevocationStoreUnavailableError(
                "Distributed Redis revocation store is required but unconfigured."
            )
        _REVOKED_SIDS[clean] = now + bounded_ttl
    if redis_client is not None:
        try:
            redis_client.setex(f"{_REVOCATION_SID_KEY_PREFIX}{clean}", bounded_ttl, "1")
        except Exception as exc:
            if not _is_testing_env():
                raise RevocationStoreUnavailableError(
                    "Distributed SID revocation write failed in production mode."
                ) from exc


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
    if redis_client is None:
        if is_distributed_revocation_required():
            raise RevocationStoreUnavailableError(
                "Distributed Redis revocation store is required but unconfigured."
            )
        return False
    try:
        if redis_client.exists(f"{_REVOCATION_SID_KEY_PREFIX}{clean}"):
            return True
    except Exception as exc:
        if not _is_testing_env():
            raise RevocationStoreUnavailableError(
                "Distributed SID revocation lookup failed in production mode."
            ) from exc
    return False


def revoke_sub_before(sub: str, revoked_before_epoch: float | None = None, ttl_seconds: int = 86400) -> None:
    """Revoke all tokens for a subject (sub) issued at or before revoked_before_epoch (OIDC BCL §2.4)."""
    clean = (sub or "").strip()
    if not clean:
        return
    bounded_ttl = max(60, min(int(ttl_seconds), 86400 * 7))
    now = time.time()
    cutoff = float(revoked_before_epoch) if revoked_before_epoch is not None else now
    with _REVOKED_JTIS_LOCK:
        expired = [k for k, (_, exp) in _REVOKED_SUB_CUTOFFS.items() if exp <= now]
        for k in expired:
            _REVOKED_SUB_CUTOFFS.pop(k, None)
        redis_client = _REVOCATION_REDIS_CLIENT
        if redis_client is None and is_distributed_revocation_required():
            raise RevocationStoreUnavailableError(
                "Distributed Redis revocation store is required but unconfigured."
            )
        prev = _REVOKED_SUB_CUTOFFS.get(clean)
        effective_cutoff = max(cutoff, prev[0]) if prev else cutoff
        _REVOKED_SUB_CUTOFFS[clean] = (effective_cutoff, now + bounded_ttl)
    if redis_client is not None:
        try:
            redis_client.setex(
                f"{_REVOCATION_SUB_KEY_PREFIX}{clean}",
                bounded_ttl,
                str(int(effective_cutoff)),
            )
        except Exception as exc:
            if not _is_testing_env():
                raise RevocationStoreUnavailableError(
                    "Distributed subject revocation write failed in production mode."
                ) from exc


def is_sub_revoked(sub: str | None, issued_at_epoch: float | None) -> bool:
    if not sub:
        return False
    clean = sub.strip()
    if not clean:
        return False
    now = time.time()
    token_iat = float(issued_at_epoch) if isinstance(issued_at_epoch, (int, float)) else 0.0
    with _REVOKED_JTIS_LOCK:
        entry = _REVOKED_SUB_CUTOFFS.get(clean)
        if entry is not None:
            cutoff, exp = entry
            if exp > now:
                if token_iat <= cutoff:
                    return True
            else:
                _REVOKED_SUB_CUTOFFS.pop(clean, None)
        redis_client = _REVOCATION_REDIS_CLIENT
    if redis_client is None:
        if is_distributed_revocation_required():
            raise RevocationStoreUnavailableError(
                "Distributed Redis revocation store is required but unconfigured."
            )
        return False
    try:
        raw = redis_client.get(f"{_REVOCATION_SUB_KEY_PREFIX}{clean}")
        if raw is not None and token_iat <= float(raw):
            return True
    except Exception as exc:
        if not _is_testing_env():
            raise RevocationStoreUnavailableError(
                "Distributed subject revocation lookup failed in production mode."
            ) from exc
    return False


def clear_revoked_jtis() -> None:
    with _REVOKED_JTIS_LOCK:
        _REVOKED_JTIS.clear()
        _REVOKED_SIDS.clear()
        _REVOKED_SUB_CUTOFFS.clear()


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


def _extract_primary_and_governance_role(claims: dict[str, Any]) -> tuple[str, str | None]:
    realm_roles = claims.get("realm_access", {}).get("roles", [])
    explicit_gov = claims.get("governance_role")
    gov_spec = resolve_governance_role(explicit_gov) if isinstance(explicit_gov, str) else None

    if gov_spec is None and isinstance(realm_roles, list):
        for candidate in realm_roles:
            spec = resolve_governance_role(candidate)
            if spec is not None:
                gov_spec = spec
                break

    if isinstance(realm_roles, list):
        for role in SUPPORTED_ROLES:
            if role in realm_roles:
                return role, (gov_spec.role_id if gov_spec else None)

    direct_role = claims.get("role")
    if isinstance(direct_role, str):
        if direct_role in SUPPORTED_ROLES:
            return direct_role, (gov_spec.role_id if gov_spec else None)
        direct_gov = resolve_governance_role(direct_role)
        if direct_gov is not None:
            return direct_gov.canonical_role, direct_gov.role_id

    if gov_spec is not None:
        return gov_spec.canonical_role, gov_spec.role_id

    raise TokenVerificationError("JWT contains no recognized GovShield role.")


def _extract_primary_role(claims: dict[str, Any]) -> str:
    role, _ = _extract_primary_and_governance_role(claims)
    return role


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
    allow_hs256: bool | None = None,
    require_jti: bool | None = None,
) -> ActorPrincipal:
    """
    Verify an OIDC Bearer JWT and extract a typed ActorPrincipal.
    - Rejects alg=none and malformed tokens unconditionally.
    - Enforces strict access-token type separation (rejects ID, Refresh, Logout/logout+jwt tokens,
      and rejects nonce/events claims to prevent cross-token confusion).
    - Enforces iss, aud, exp, nbf, mandatory jti in production, JTI/SID/sub revocation,
      and recognized GovShield RBAC role claims.
    - Uses cached PyJWT RS256/ES256/PS256 JWKS verification over HTTPS in production;
      symmetric HS256 is strictly forbidden outside GOVSHIELD_TESTING=1.
    """
    parts = token.split(".")
    if len(parts) != 3:
        raise TokenVerificationError("Malformed JWT structure.")

    try:
        header = json.loads(_b64url_decode(parts[0]).decode("utf-8"))
        claims = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
    except Exception as exc:
        raise TokenVerificationError("Unable to decode JWT header or claims.") from exc

    if not isinstance(header, dict) or not isinstance(claims, dict):
        raise TokenVerificationError("JWT header and payload must be JSON objects.")

    header_typ = str(header.get("typ", "")).strip().lower()
    if header_typ == "logout+jwt":
        raise TokenVerificationError("OIDC logout_token cannot be used as an API access token.")

    alg = str(header.get("alg", "")).upper()
    if alg in ("", "NONE"):
        raise TokenVerificationError("Unsigned JWTs (alg=none) are forbidden.")

    leeway = _resolve_jwt_leeway_seconds(leeway_seconds)
    hs256_permitted = is_hs256_allowed() if allow_hs256 is None else bool(allow_hs256)
    jti_required = (not _is_testing_env()) if require_jti is None else bool(require_jti)

    if alg == "HS256":
        if not hs256_permitted:
            raise TokenVerificationError(
                "HS256 symmetric JWT verification is forbidden outside GOVSHIELD_TESTING=1."
            )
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
    elif alg in ("RS256", "ES256", "PS256"):
        if not jwks_url:
            raise TokenVerificationError("Asymmetric OIDC token requires configured JWKS endpoint.")
        _validate_jwks_url(jwks_url)
        try:
            import jwt  # type: ignore

            jwk_client = get_cached_jwks_client(jwks_url)
            signing_key = jwk_client.get_signing_key_from_jwt(token)
            required_claims = ["exp", "iss", "aud", "sub"]
            if jti_required:
                required_claims.append("jti")
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience=expected_audience,
                issuer=expected_issuer,
                leeway=leeway,
                options={"require": required_claims},
            )
        except Exception as exc:
            raise TokenVerificationError(f"OIDC JWKS verification failed: {exc}") from exc
    else:
        raise TokenVerificationError(f"Unsupported JWT algorithm: {alg}")

    # Phase 1 (AUTH-P1-05): Enforce strict access-token type separation
    if "typ" in claims:
        payload_typ = str(claims.get("typ", "")).strip().lower()
        if payload_typ != "bearer":
            raise TokenVerificationError(
                f"Disallowed token type '{claims.get('typ')}' presented as API access token."
            )
    if "nonce" in claims:
        raise TokenVerificationError(
            "OIDC ID token (containing nonce claim) cannot be used as an API access token."
        )
    if "events" in claims:
        raise TokenVerificationError(
            "Security event / logout token (containing events claim) cannot be used as an API access token."
        )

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

    verified_jti: str | None = None
    jti = claims.get("jti")
    if isinstance(jti, str) and jti.strip():
        clean_jti = jti.strip()
        checker = revocation_checker or is_jti_revoked
        if checker(clean_jti):
            raise TokenVerificationError("JWT has been revoked.")
        verified_jti = clean_jti
    elif jti_required:
        raise TokenVerificationError("JWT missing required jti claim.")

    verified_sid: str | None = None
    sid = claims.get("sid")
    if isinstance(sid, str) and sid.strip():
        clean_sid = sid.strip()
        if is_sid_revoked(clean_sid):
            raise TokenVerificationError("OIDC session has been revoked.")
        verified_sid = clean_sid

    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub.strip():
        raise TokenVerificationError("JWT missing subject claim.")

    clean_sub = sub.strip()
    raw_iat = claims.get("iat")
    verified_iat = float(raw_iat) if isinstance(raw_iat, (int, float)) else None
    if is_sub_revoked(clean_sub, raw_iat):
        raise TokenVerificationError("OIDC subject session has been revoked.")

    role, gov_role_id = _extract_primary_and_governance_role(claims)
    gov_spec = resolve_governance_role(gov_role_id)
    tenant_id = claims.get("tenant_id")
    if tenant_id is not None and not isinstance(tenant_id, str):
        raise TokenVerificationError("Invalid tenant_id claim type.")

    raw_enclave = claims.get("sovereign_enclave")
    sovereign_enclave = (
        raw_enclave.strip()
        if isinstance(raw_enclave, str) and raw_enclave.strip()
        else "bd-sovereign-primary"
    )
    org_type = normalize_org_type(claims.get("org_type"), gov_spec)
    clearance_tier = normalize_clearance_tier(claims.get("clearance_tier"), gov_spec)

    # ABAC fail-closed: Vendor identities may never claim standing platform_superadmin via JWT
    if org_type == "vendor" and role == "platform_superadmin":
        raise TokenVerificationError(
            "ABAC sovereign boundary: vendor principal cannot hold standing platform_superadmin role."
        )

    return ActorPrincipal(
        sub=clean_sub,
        role=role,
        tenant_id=tenant_id,
        mfa_verified=_extract_mfa_verified(claims),
        jti=verified_jti,
        sid=verified_sid,
        iat=verified_iat,
        governance_role=gov_role_id,
        org_type=org_type,
        clearance_tier=clearance_tier,
        sovereign_enclave=sovereign_enclave,
    )


def _normalize_audiences(
    expected_audience: str | set[str] | frozenset[str] | tuple[str, ...] | list[str],
) -> frozenset[str]:
    if isinstance(expected_audience, str):
        clean = expected_audience.strip()
        return frozenset({clean}) if clean else frozenset()
    return frozenset(str(a).strip() for a in expected_audience if str(a).strip())


def verify_oidc_logout_token(
    logout_token: str,
    expected_issuer: str,
    expected_audience: str | set[str] | frozenset[str] | tuple[str, ...] | list[str],
    hs256_secret: str | None = None,
    jwks_url: str | None = None,
    now_epoch: float | None = None,
    allow_hs256: bool | None = None,
) -> dict[str, str | None]:
    """
    Verify an OpenID Connect Back-Channel Logout 1.0 `logout_token` JWT (AUTH-P0-02):
    - Enforces cryptographic signature (RS256/ES256/PS256 via JWKS; HS256 strictly forbidden outside tests).
    - Enforces `iss`, allowed `aud` set (e.g., govshield-console / govshield-api), `iat` freshness, `jti` anti-replay,
      and `events` backchannel-logout claim.
    - Rejects any token containing `nonce` (prevents ID Token replay per OIDC BCL 1.0 §2.4).
    - Requires at least one of `sid` or `sub`.
    """
    allowed_audiences = _normalize_audiences(expected_audience)
    if not allowed_audiences:
        raise TokenVerificationError("No expected audience configured for logout_token verification.")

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

    hs256_permitted = is_hs256_allowed() if allow_hs256 is None else bool(allow_hs256)

    if alg == "HS256":
        if not hs256_permitted:
            raise TokenVerificationError(
                "HS256 logout_token verification is forbidden outside GOVSHIELD_TESTING=1."
            )
        if not hs256_secret or len(hs256_secret) < 32:
            raise TokenVerificationError("HS256 verification secret is not configured.")
        signing_input = f"{parts[0]}.{parts[1]}".encode("ascii")
        expected_sig = _b64url_encode(
            hmac.new(hs256_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        )
        if not hmac.compare_digest(expected_sig, parts[2]):
            raise TokenVerificationError("Invalid logout_token signature.")
    elif alg in ("RS256", "ES256", "PS256"):
        if not jwks_url:
            raise TokenVerificationError("Asymmetric logout_token requires configured JWKS endpoint.")
        _validate_jwks_url(jwks_url)
        try:
            import jwt  # type: ignore

            jwk_client = get_cached_jwks_client(jwks_url)
            signing_key = jwk_client.get_signing_key_from_jwt(logout_token)
            claims = jwt.decode(
                logout_token,
                signing_key.key,
                algorithms=[alg],
                audience=list(allowed_audiences),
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
    if isinstance(aud, str):
        aud_ok = aud in allowed_audiences
    elif isinstance(aud, list):
        aud_ok = any(isinstance(item, str) and item in allowed_audiences for item in aud)
    else:
        aud_ok = False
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
    clean_jti = jti.strip()
    if is_jti_revoked(clean_jti):
        raise TokenVerificationError("logout_token jti has already been consumed (replay rejected).")

    sid_raw = claims.get("sid")
    sub_raw = claims.get("sub")
    sid = sid_raw.strip() if isinstance(sid_raw, str) and sid_raw.strip() else None
    sub = sub_raw.strip() if isinstance(sub_raw, str) and sub_raw.strip() else None
    if not sid and not sub:
        raise TokenVerificationError("logout_token must contain at least one of sid or sub.")

    return {
        "jti": clean_jti,
        "sid": sid,
        "sub": sub,
    }
