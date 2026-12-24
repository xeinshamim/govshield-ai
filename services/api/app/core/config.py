from __future__ import annotations

import os
from dataclasses import dataclass

VALID_DEPLOYMENT_PROFILES = frozenset({"connected", "airgapped"})
VALID_AI_PROVIDERS = frozenset({"deterministic", "ollama", "vllm"})
VALID_REGIONS = frozenset({"bd_primary", "south_asia", "gcc"})
DEFAULT_AI_ALLOWED_HOSTS = "127.0.0.1,localhost,vllm,ollama,govshield-llm"


@dataclass(frozen=True)
class PlatformSettings:
    service_name: str
    version: str
    deployment_profile: str
    database_url: str
    nats_url: str
    oidc_issuer: str
    oidc_audience: str
    oidc_jwks_url: str | None = None
    oidc_hs256_secret: str | None = None
    oidc_backchannel_audiences: frozenset[str] = frozenset({"govshield-api", "govshield-console"})
    ai_provider: str = "deterministic"
    ai_base_url: str = "http://ollama:11434"
    ai_model: str = "llama3.1:8b-instruct-q4_K_M"
    ai_timeout_seconds: float = 8.0
    ai_allowed_hosts: frozenset[str] = frozenset(
        {"127.0.0.1", "localhost", "vllm", "ollama", "govshield-llm"}
    )
    ai_api_key: str | None = None
    region: str = "bd_primary"
    license_verification_key: str | None = None
    license_public_keys_json: str | None = None
    allow_legacy_gs1_license: bool = False
    clock_state_path: str | None = None
    revoked_license_ids: frozenset[str] = frozenset()
    revoked_license_key_ids: frozenset[str] = frozenset()
    export_watermark_key: str | None = None
    export_watermark_kid: str = "wm-local-v1"

    @property
    def is_airgapped(self) -> bool:
        return self.deployment_profile == "airgapped"


def _parse_csv_set(raw: str | None) -> frozenset[str]:
    if not raw:
        return frozenset()
    return frozenset(item.strip() for item in raw.split(",") if item.strip())


def load_settings(env: dict[str, str] | None = None) -> PlatformSettings:
    source = env if env is not None else os.environ
    profile = source.get("GOVSHIELD_DEPLOYMENT_PROFILE", "connected").strip().lower()
    if profile not in VALID_DEPLOYMENT_PROFILES:
        raise ValueError(
            f"Unsupported GOVSHIELD_DEPLOYMENT_PROFILE '{profile}'. Expected one of: connected, airgapped."
        )

    region = source.get("GOVSHIELD_REGION", "bd_primary").strip().lower()
    if region not in VALID_REGIONS:
        raise ValueError(
            f"Unsupported GOVSHIELD_REGION '{region}'. Expected one of: bd_primary, south_asia, gcc."
        )

    ai_provider = source.get("GOVSHIELD_AI_PROVIDER", "deterministic").strip().lower()
    if ai_provider not in VALID_AI_PROVIDERS:
        raise ValueError(
            f"Unsupported GOVSHIELD_AI_PROVIDER '{ai_provider}'. Expected one of: deterministic, ollama, vllm."
        )

    raw_timeout = source.get("GOVSHIELD_AI_TIMEOUT_SECONDS", "8.0").strip()
    try:
        ai_timeout = float(raw_timeout)
        if ai_timeout <= 0 or ai_timeout > 60:
            raise ValueError
    except ValueError as exc:
        raise ValueError("GOVSHIELD_AI_TIMEOUT_SECONDS must be a number between 0 and 60.") from exc

    raw_hosts = source.get("GOVSHIELD_AI_ALLOWED_HOSTS", DEFAULT_AI_ALLOWED_HOSTS)
    allowed_hosts = frozenset(h.strip().lower() for h in raw_hosts.split(",") if h.strip())

    oidc_audience = source.get("GOVSHIELD_OIDC_AUDIENCE", "govshield-api").strip() or "govshield-api"
    backchannel_auds = _parse_csv_set(source.get("GOVSHIELD_OIDC_BACKCHANNEL_AUDIENCES"))
    if not backchannel_auds:
        backchannel_auds = frozenset({oidc_audience, "govshield-console"})

    return PlatformSettings(
        service_name="govshield-api",
        version="0.2.0",
        deployment_profile=profile,
        database_url=source.get("GOVSHIELD_DATABASE_URL", ""),
        nats_url=source.get("GOVSHIELD_NATS_URL", "nats://127.0.0.1:4222"),
        oidc_issuer=source.get("GOVSHIELD_OIDC_ISSUER", "http://keycloak:8080/realms/govshield"),
        oidc_audience=oidc_audience,
        oidc_jwks_url=source.get("GOVSHIELD_OIDC_JWKS_URL", "").strip() or None,
        oidc_hs256_secret=source.get("GOVSHIELD_OIDC_HS256_SECRET", "").strip() or None,
        oidc_backchannel_audiences=backchannel_auds,
        ai_provider=ai_provider,
        ai_base_url=source.get("GOVSHIELD_AI_BASE_URL", "http://ollama:11434").strip(),
        ai_model=source.get("GOVSHIELD_AI_MODEL", "llama3.1:8b-instruct-q4_K_M").strip(),
        ai_timeout_seconds=ai_timeout,
        ai_allowed_hosts=allowed_hosts,
        ai_api_key=source.get("GOVSHIELD_AI_API_KEY") or None,
        region=region,
        license_verification_key=source.get("GOVSHIELD_LICENSE_VERIFICATION_KEY") or None,
        license_public_keys_json=source.get("GOVSHIELD_LICENSE_PUBLIC_KEYS_JSON") or None,
        allow_legacy_gs1_license=source.get("GOVSHIELD_ALLOW_LEGACY_GS1_LICENSE", "").strip().lower()
        == "true",
        clock_state_path=source.get("GOVSHIELD_CLOCK_STATE_PATH", "").strip() or None,
        revoked_license_ids=_parse_csv_set(source.get("GOVSHIELD_REVOKED_LICENSE_IDS")),
        revoked_license_key_ids=_parse_csv_set(source.get("GOVSHIELD_REVOKED_LICENSE_KEY_IDS")),
        export_watermark_key=source.get("GOVSHIELD_EXPORT_WATERMARK_KEY") or None,
        export_watermark_kid=source.get("GOVSHIELD_EXPORT_WATERMARK_KID", "").strip() or "wm-local-v1",
    )
