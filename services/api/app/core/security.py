from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from typing import Any

# Canonical RBAC permission map matching security/RBAC_MATRIX.md
ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    "platform_superadmin": frozenset(
        {
            "tenants:manage",
            "agents:enroll",
            "events:read",
            "alerts:read",
            "rules:manage",
            "audit_logs:read",
            "licensing:verify",
        }
    ),
    "tenant_admin": frozenset(
        {
            "agents:enroll",
            "events:read",
            "alerts:read",
            "rules:manage",
            "audit_logs:read",
            "licensing:verify",
        }
    ),
    "soc_lead": frozenset(
        {
            "events:read",
            "alerts:read",
            "alerts:triage",
            "rules:manage",
            "ai:analyze",
            "audit_logs:read",
        }
    ),
    "soc_analyst": frozenset(
        {
            "events:read",
            "alerts:read",
            "alerts:triage",
            "ai:analyze",
        }
    ),
    "auditor_readonly": frozenset(
        {
            "events:read",
            "alerts:read",
            "audit_logs:read",
            "licensing:verify",
        }
    ),
    "agent_ingestor": frozenset({"events:ingest"}),
}

MFA_MANDATORY_ROLES = frozenset(
    {"platform_superadmin", "tenant_admin", "soc_lead", "auditor_readonly"}
)

WORM_PROHIBITED_PERMISSIONS = frozenset({"audit_logs:delete", "audit_logs:update"})


@dataclass(frozen=True)
class ActorPrincipal:
    sub: str
    role: str
    tenant_id: str | None
    mfa_verified: bool = False


class AuthorizationError(PermissionError):
    """Raised when RBAC, ABAC tenant isolation, MFA, or WORM invariants fail."""


def authorize_action(
    actor: ActorPrincipal,
    permission: str,
    target_tenant_id: str | None = None,
) -> None:
    if permission in WORM_PROHIBITED_PERMISSIONS:
        raise AuthorizationError("WORM invariant violation: audit logs are immutable.")

    allowed_perms = ROLE_PERMISSIONS.get(actor.role)
    if allowed_perms is None or permission not in allowed_perms:
        raise AuthorizationError(
            f"Role '{actor.role}' is not permitted to perform '{permission}'."
        )

    if actor.role in MFA_MANDATORY_ROLES and not actor.mfa_verified:
        raise AuthorizationError(
            f"MFA verification is mandatory for role '{actor.role}'."
        )

    if actor.role != "platform_superadmin":
        if not actor.tenant_id:
            raise AuthorizationError("Scoped role requires a verified tenant_id claim.")
        if target_tenant_id is not None and actor.tenant_id != target_tenant_id:
            raise AuthorizationError("Cross-tenant access denied by ABAC isolation policy.")


def compute_audit_entry_hash(
    prev_hash: str,
    tenant_id: str,
    actor_sub: str,
    action: str,
    resource_id: str,
    created_at_iso: str,
    metadata: dict[str, Any] | None = None,
) -> str:
    canonical = json.dumps(
        {
            "prev_hash": prev_hash,
            "tenant_id": tenant_id,
            "actor_sub": actor_sub,
            "action": action,
            "resource_id": resource_id,
            "created_at": created_at_iso,
            "metadata": metadata or {},
        },
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def verify_audit_chain(entries: list[dict[str, Any]], genesis_hash: str = "GENESIS") -> bool:
    expected_prev = genesis_hash
    for entry in entries:
        if entry.get("prev_hash") != expected_prev:
            return False
        computed = compute_audit_entry_hash(
            prev_hash=str(entry["prev_hash"]),
            tenant_id=str(entry["tenant_id"]),
            actor_sub=str(entry["actor_sub"]),
            action=str(entry["action"]),
            resource_id=str(entry["resource_id"]),
            created_at_iso=str(entry["created_at"]),
            metadata=entry.get("metadata") if isinstance(entry.get("metadata"), dict) else {},
        )
        if computed != entry.get("entry_hash"):
            return False
        expected_prev = computed
    return True
