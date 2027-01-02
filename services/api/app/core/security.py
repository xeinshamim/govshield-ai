from __future__ import annotations

import hashlib
import json
import os
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from app.core.governance_rbac import (
    INDEPENDENT_PROHIBITED_MUTATIONS,
    VENDOR_PROHIBITED_PERMISSIONS,
    is_clearance_sufficient,
    resolve_governance_role,
)

PortalId = Literal["soc", "forensics", "rules", "executive", "command"]
ALL_PORTAL_IDS: tuple[PortalId, ...] = ("soc", "forensics", "rules", "executive", "command")

PORTAL_OWNED_MODULES: dict[str, tuple[str, ...]] = {
    "soc": ("alerts", "foundation", "siem", "intel_vuln", "soar_approvals"),
    "forensics": ("audit", "forensic_custody"),
    "rules": ("rules", "detections"),
    "executive": (
        "compliance",
        "pilots",
        "agency_workspace",
        "session",
        "registry",
        "sector_modules",
        "gov_attestations",
        "platform_admin",
    ),
    "command": (
        "national_cyber_command",
        "agency_coordination",
        "national_incident_command",
        "cii_oversight",
        "national_threat_intel",
        "national_ops_coordination",
        "strategic_governance",
        "platform_ops_sre",
        "privileged_approvals",
        "national_reporting",
    ),
}

# Canonical RBAC permission map matching security/RBAC_MATRIX.md
ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    "platform_superadmin": frozenset(
        {
            "tenants:manage",
            "agents:enroll",
            "events:read",
            "alerts:read",
            "rules:manage",
            "rules:approve",
            "audit_logs:read",
            "licensing:verify",
            "governance:policy:publish",
            "governance:policy:read",
            "governance:risk:accept",
            "cross_agency:authorize",
            "cross_agency:approve",
            "cross_agency:read",
            "forensics:legal_hold:create",
            "forensics:legal_hold:lift",
            "forensics:legal_hold:read",
            "incidents:declare_sev1",
            "incidents:declare_agency",
            "incidents:read",
            "incidents:transition",
            "assurance:read",
            "assurance:grant:manage",
            "assurance:vapt:manage",
            "ai:killswitch:global",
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
            "governance:policy:read",
            "governance:risk:accept",
            "incidents:declare_agency",
            "incidents:read",
            "incidents:transition",
            "forensics:legal_hold:create",
            "forensics:legal_hold:read",
            "assurance:read",
            "assurance:vapt:manage",
        }
    ),
    "soc_lead": frozenset(
        {
            "events:read",
            "alerts:read",
            "alerts:triage",
            "rules:manage",
            "rules:approve",
            "ai:analyze",
            "audit_logs:read",
            "governance:policy:read",
            "incidents:declare_agency",
            "incidents:read",
            "incidents:transition",
            "forensics:legal_hold:create",
            "forensics:legal_hold:read",
            "assurance:read",
        }
    ),
    "soc_analyst": frozenset(
        {
            "events:read",
            "alerts:read",
            "alerts:triage",
            "ai:analyze",
            "incidents:read",
        }
    ),
    "auditor_readonly": frozenset(
        {
            "events:read",
            "alerts:read",
            "audit_logs:read",
            "licensing:verify",
            "governance:policy:read",
            "forensics:legal_hold:read",
            "cross_agency:read",
            "incidents:read",
            "assurance:read",
        }
    ),
    "agent_ingestor": frozenset({"events:ingest"}),
}

MFA_MANDATORY_ROLES = frozenset(
    {"platform_superadmin", "tenant_admin", "soc_lead", "auditor_readonly"}
)

WORM_PROHIBITED_PERMISSIONS = frozenset(
    {"audit_logs:delete", "audit_logs:update", "forensics:evidence:delete"}
)


@dataclass(frozen=True)
class ActorPrincipal:
    sub: str
    role: str
    tenant_id: str | None
    mfa_verified: bool = False
    jti: str | None = None
    sid: str | None = None
    iat: float | None = None
    governance_role: str | None = None
    org_type: str = "government"
    clearance_tier: str = "RESTRICTED"
    sovereign_enclave: str = "bd-sovereign-primary"


class AuthorizationError(PermissionError):
    """Raised when RBAC, ABAC tenant isolation, MFA, portal assignment, or WORM invariants fail."""


@dataclass(frozen=True)
class ModuleGrant:
    assignment_id: str
    sub: str
    tenant_id: str
    portal_id: PortalId
    module_id: str
    scope_type: Literal["STANDARD", "TEMPORARY", "EMERGENCY"]
    status: Literal["ACTIVE", "EXPIRED", "REVOKED"]
    granted_at_iso: str
    expires_at_iso: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "assignment_id": self.assignment_id,
            "sub": self.sub,
            "tenant_id": self.tenant_id,
            "portal_id": self.portal_id,
            "module_id": self.module_id,
            "scope_type": self.scope_type,
            "status": self.status,
            "granted_at_iso": self.granted_at_iso,
            "expires_at_iso": self.expires_at_iso,
        }


@dataclass
class PortalAssignmentRecord:
    id: str
    sub: str
    tenant_id: str
    portal_id: PortalId
    authorized_modules: tuple[str, ...]
    scope_type: Literal["STANDARD", "TEMPORARY", "EMERGENCY"]
    granted_by_sub: str
    reason: str
    granted_at_iso: str
    status: Literal["ACTIVE", "EXPIRED", "REVOKED"] = "ACTIVE"
    approved_by_sub: str | None = None
    expires_at_iso: str | None = None
    incident_ticket_ref: str | None = None
    revoked_by_sub: str | None = None
    revoked_at_iso: str | None = None
    revoke_reason: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "sub": self.sub,
            "tenant_id": self.tenant_id,
            "portal_id": self.portal_id,
            "authorized_modules": list(self.authorized_modules),
            "scope_type": self.scope_type,
            "status": self.status,
            "granted_by_sub": self.granted_by_sub,
            "approved_by_sub": self.approved_by_sub or self.granted_by_sub,
            "reason": self.reason,
            "incident_ticket_ref": self.incident_ticket_ref,
            "granted_at_iso": self.granted_at_iso,
            "expires_at_iso": self.expires_at_iso,
            "revoked_by_sub": self.revoked_by_sub,
            "revoked_at_iso": self.revoked_at_iso,
            "revoke_reason": self.revoke_reason,
        }

    def to_module_grants(self) -> list[ModuleGrant]:
        return [
            ModuleGrant(
                assignment_id=self.id,
                sub=self.sub,
                tenant_id=self.tenant_id,
                portal_id=self.portal_id,
                module_id=mod,
                scope_type=self.scope_type,
                status=self.status,
                granted_at_iso=self.granted_at_iso,
                expires_at_iso=self.expires_at_iso,
            )
            for mod in filter_modules_for_portal(self.portal_id, self.authorized_modules)
        ]


def filter_modules_for_portal(portal_id: str, requested_modules: list[str] | tuple[str, ...]) -> tuple[str, ...]:
    owned = PORTAL_OWNED_MODULES.get(portal_id, ())
    if not owned:
        return ()
    owned_set = set(owned)
    deduped: list[str] = []
    for mod in requested_modules:
        if mod in owned_set and mod not in deduped:
            deduped.append(mod)
    return tuple(deduped)


def resolve_bootstrap_portal_modules(actor: ActorPrincipal) -> dict[PortalId, list[str]]:
    if not actor.sub or not actor.role or actor.role not in ROLE_PERMISSIONS:
        return {}
    if actor.role == "platform_superadmin":
        if not actor.mfa_verified:
            return {}
        return {pid: list(PORTAL_OWNED_MODULES[pid]) for pid in ALL_PORTAL_IDS}
    if actor.role == "tenant_admin":
        if not actor.tenant_id or not actor.mfa_verified:
            return {}
        return {
            "executive": [
                "compliance",
                "pilots",
                "agency_workspace",
                "session",
                "registry",
                "sector_modules",
                "gov_attestations",
            ]
        }
    if actor.role == "auditor_readonly":
        if not actor.tenant_id or not actor.mfa_verified:
            return {}
        return {
            "forensics": ["audit", "forensic_custody"],
            "executive": [
                "compliance",
                "pilots",
                "session",
                "registry",
                "sector_modules",
                "gov_attestations",
            ],
        }
    if actor.role == "soc_lead":
        if not actor.tenant_id or not actor.mfa_verified:
            return {}
        return {
            "soc": list(PORTAL_OWNED_MODULES["soc"]),
            "rules": list(PORTAL_OWNED_MODULES["rules"]),
            "forensics": list(PORTAL_OWNED_MODULES["forensics"]),
        }
    if actor.role == "soc_analyst":
        if not actor.tenant_id:
            return {}
        return {"soc": list(PORTAL_OWNED_MODULES["soc"])}
    return {}


class PortalAssignmentRegistry:
    """Authoritative server-side portal/module assignment store with TTL, renewal & DB persistence."""

    def __init__(self, store: Any = None) -> None:
        self._assignments: list[PortalAssignmentRecord] = []
        self._audit_events: list[dict[str, Any]] = []
        self._store: Any = store

    def configure_store(self, store: Any) -> None:
        self._store = store

    @staticmethod
    def _record_from_dict(data: dict[str, Any]) -> PortalAssignmentRecord:
        return PortalAssignmentRecord(
            id=str(data["id"]),
            sub=str(data["sub"]),
            tenant_id=str(data["tenant_id"]),
            portal_id=data["portal_id"],
            authorized_modules=tuple(data.get("authorized_modules") or ()),
            scope_type=data["scope_type"],
            granted_by_sub=str(data["granted_by_sub"]),
            approved_by_sub=data.get("approved_by_sub"),
            reason=str(data["reason"]),
            granted_at_iso=str(data["granted_at_iso"]),
            status=data.get("status", "ACTIVE"),
            expires_at_iso=data.get("expires_at_iso"),
            incident_ticket_ref=data.get("incident_ticket_ref"),
            revoked_by_sub=data.get("revoked_by_sub"),
            revoked_at_iso=data.get("revoked_at_iso"),
            revoke_reason=data.get("revoke_reason"),
        )

    def _expire_stale(self, now: datetime | None = None) -> None:
        now_dt = now or datetime.now(timezone.utc)
        if self._store is not None:
            self._store.expire_stale(now_iso=now_dt.isoformat())
        for rec in self._assignments:
            if rec.status == "ACTIVE" and rec.expires_at_iso:
                exp_dt = datetime.fromisoformat(rec.expires_at_iso)
                if exp_dt <= now_dt:
                    rec.status = "EXPIRED"
                    self._audit_events.append(
                        {
                            "event_type": "PORTAL_EXPIRED",
                            "actor_sub": "system-ttl-enforcer",
                            "target_sub": rec.sub,
                            "tenant_id": rec.tenant_id,
                            "portal_id": rec.portal_id,
                            "assignment_id": rec.id,
                            "timestamp_iso": now_dt.isoformat(),
                        }
                    )

    def assign(
        self,
        *,
        target_sub: str,
        tenant_id: str,
        portal_id: PortalId,
        authorized_modules: list[str],
        scope_type: Literal["STANDARD", "TEMPORARY", "EMERGENCY"] = "STANDARD",
        granted_by_sub: str,
        reason: str,
        ttl_minutes: int | None = None,
        incident_ticket_ref: str | None = None,
    ) -> PortalAssignmentRecord:
        if portal_id not in ALL_PORTAL_IDS:
            raise ValueError(f"Unsupported portal_id '{portal_id}'.")
        clean_sub = target_sub.strip()
        if len(clean_sub) < 2:
            raise ValueError("target_sub is required.")
        clean_reason = reason.strip()
        if len(clean_reason) < 6:
            raise ValueError("Portal assignment reason must be at least 6 characters.")
        if scope_type == "EMERGENCY":
            if clean_sub == granted_by_sub:
                raise AuthorizationError(
                    "Separation-of-duties violation: admin cannot issue emergency portal access to self."
                )
            if not incident_ticket_ref or len(incident_ticket_ref.strip()) < 3:
                raise ValueError("Emergency portal access requires a valid incident_ticket_ref.")

        filtered = filter_modules_for_portal(portal_id, authorized_modules)
        if not filtered:
            raise ValueError(f"At least one valid module owned by portal '{portal_id}' must be authorized.")

        now_dt = datetime.now(timezone.utc)
        expires_at_iso: str | None = None
        if scope_type != "STANDARD" or (ttl_minutes is not None and ttl_minutes > 0):
            clamped = max(15, min(int(ttl_minutes or 240), 43200))
            expires_at_iso = (now_dt + timedelta(minutes=clamped)).isoformat()

        clean_tenant = tenant_id.strip() or "*"
        for existing in self._assignments:
            if (
                existing.sub == clean_sub
                and existing.tenant_id == clean_tenant
                and existing.portal_id == portal_id
                and existing.status == "ACTIVE"
            ):
                existing.status = "REVOKED"
                existing.revoked_by_sub = granted_by_sub
                existing.revoked_at_iso = now_dt.isoformat()
                existing.revoke_reason = "Superseded by updated portal assignment"

        rec = PortalAssignmentRecord(
            id=f"pa-{uuid.uuid4().hex[:12]}",
            sub=clean_sub,
            tenant_id=clean_tenant,
            portal_id=portal_id,
            authorized_modules=filtered,
            scope_type=scope_type,
            granted_by_sub=granted_by_sub,
            approved_by_sub=granted_by_sub,
            reason=clean_reason,
            incident_ticket_ref=incident_ticket_ref.strip() if incident_ticket_ref else None,
            granted_at_iso=now_dt.isoformat(),
            expires_at_iso=expires_at_iso,
        )
        event_id = f"paud-{uuid.uuid4().hex[:12]}"
        if self._store is not None:
            self._store.create_and_supersede(assignment=rec.to_dict(), event_id=event_id)
        self._assignments.append(rec)
        self._audit_events.append(
            {
                "id": event_id,
                "event_type": "PORTAL_EMERGENCY_ASSIGNED" if scope_type == "EMERGENCY" else "PORTAL_ASSIGNED",
                "actor_sub": granted_by_sub,
                "target_sub": clean_sub,
                "tenant_id": clean_tenant,
                "portal_id": portal_id,
                "assignment_id": rec.id,
                "modules": list(filtered),
                "timestamp_iso": now_dt.isoformat(),
            }
        )
        return rec

    def renew(
        self,
        *,
        assignment_id: str,
        renewed_by_sub: str,
        ttl_minutes: int,
        reason: str,
        now: datetime | None = None,
    ) -> PortalAssignmentRecord:
        now_dt = now or datetime.now(timezone.utc)
        self._expire_stale(now_dt)
        clean_reason = reason.strip()
        if len(clean_reason) < 6:
            raise ValueError("Portal assignment renewal reason must be at least 6 characters.")
        clamped = max(15, min(int(ttl_minutes), 43200))

        target_rec: PortalAssignmentRecord | None = None
        if self._store is not None:
            rows = self._store.list_assignments(role_context="platform_superadmin")
            for row in rows:
                if row["id"] == assignment_id:
                    target_rec = self._record_from_dict(row)
                    break
        else:
            for rec in self._assignments:
                if rec.id == assignment_id:
                    target_rec = rec
                    break

        if target_rec is None:
            raise KeyError(f"Portal assignment '{assignment_id}' not found.")
        if target_rec.status == "REVOKED":
            raise ValueError(
                f"Revoked portal assignment '{assignment_id}' cannot be renewed; issue a new assignment."
            )
        if target_rec.scope_type == "EMERGENCY" and target_rec.sub == renewed_by_sub:
            raise AuthorizationError(
                "Separation-of-duties violation: admin cannot renew emergency portal access for self."
            )

        base_dt = now_dt
        if target_rec.expires_at_iso:
            existing_exp = datetime.fromisoformat(target_rec.expires_at_iso)
            if existing_exp > now_dt:
                base_dt = existing_exp
        next_expires_iso = (base_dt + timedelta(minutes=clamped)).isoformat()
        renewed_iso = now_dt.isoformat()
        event_id = f"paud-{uuid.uuid4().hex[:12]}"

        if self._store is not None:
            updated = self._store.renew(
                assignment_id=assignment_id,
                tenant_key=target_rec.tenant_id,
                renewed_by_sub=renewed_by_sub,
                renewed_at_iso=renewed_iso,
                next_expires_at_iso=next_expires_iso,
                reason=clean_reason,
                event_id=event_id,
            )
            if updated is None:
                raise KeyError(f"Portal assignment '{assignment_id}' not found or already revoked.")
            target_rec = self._record_from_dict(updated)
        else:
            target_rec.status = "ACTIVE"
            target_rec.expires_at_iso = next_expires_iso
            target_rec.approved_by_sub = renewed_by_sub
            target_rec.reason = clean_reason

        self._audit_events.append(
            {
                "id": event_id,
                "event_type": "PORTAL_ASSIGNED",
                "actor_sub": renewed_by_sub,
                "target_sub": target_rec.sub,
                "tenant_id": target_rec.tenant_id,
                "portal_id": target_rec.portal_id,
                "assignment_id": target_rec.id,
                "expires_at_iso": next_expires_iso,
                "timestamp_iso": renewed_iso,
            }
        )
        return target_rec

    def revoke(self, *, assignment_id: str, revoked_by_sub: str, reason: str) -> PortalAssignmentRecord:
        now_iso = datetime.now(timezone.utc).isoformat()
        clean_reason = reason.strip() or "Administrative revocation"
        event_id = f"paud-{uuid.uuid4().hex[:12]}"

        if self._store is not None:
            rows = self._store.list_assignments(role_context="platform_superadmin")
            found = next((r for r in rows if r["id"] == assignment_id), None)
            if found is None:
                raise KeyError(f"Portal assignment '{assignment_id}' not found.")
            if found["status"] == "REVOKED":
                return self._record_from_dict(found)
            revoked = self._store.revoke(
                assignment_id=assignment_id,
                tenant_key=found["tenant_id"],
                revoked_by_sub=revoked_by_sub,
                revoked_at_iso=now_iso,
                reason=clean_reason,
                event_id=event_id,
            )
            if revoked is None:
                raise KeyError(f"Portal assignment '{assignment_id}' not found.")
            rec = self._record_from_dict(revoked)
            self._audit_events.append(
                {
                    "id": event_id,
                    "event_type": "PORTAL_REVOKED",
                    "actor_sub": revoked_by_sub,
                    "target_sub": rec.sub,
                    "tenant_id": rec.tenant_id,
                    "portal_id": rec.portal_id,
                    "assignment_id": rec.id,
                    "timestamp_iso": now_iso,
                }
            )
            return rec

        for rec in self._assignments:
            if rec.id == assignment_id:
                if rec.status == "REVOKED":
                    return rec
                rec.status = "REVOKED"
                rec.revoked_by_sub = revoked_by_sub
                rec.revoked_at_iso = now_iso
                rec.revoke_reason = clean_reason
                self._audit_events.append(
                    {
                        "id": event_id,
                        "event_type": "PORTAL_REVOKED",
                        "actor_sub": revoked_by_sub,
                        "target_sub": rec.sub,
                        "tenant_id": rec.tenant_id,
                        "portal_id": rec.portal_id,
                        "assignment_id": rec.id,
                        "timestamp_iso": now_iso,
                    }
                )
                return rec
        raise KeyError(f"Portal assignment '{assignment_id}' not found.")

    def list_assignments(
        self,
        *,
        sub: str | None = None,
        tenant_id: str | None = None,
        portal_id: PortalId | None = None,
    ) -> list[dict[str, Any]]:
        self._expire_stale()
        if self._store is not None:
            return self._store.list_assignments(
                sub=sub,
                tenant_id=tenant_id,
                portal_id=portal_id,
                role_context="platform_superadmin",
            )
        items: list[dict[str, Any]] = []
        for rec in reversed(self._assignments):
            if sub and rec.sub != sub:
                continue
            if tenant_id and rec.tenant_id != tenant_id and rec.tenant_id != "*":
                continue
            if portal_id and rec.portal_id != portal_id:
                continue
            items.append(rec.to_dict())
        return items

    def record_deny(self, *, actor_sub: str, tenant_id: str, portal_id: str, detail: str) -> None:
        event_id = f"paud-{uuid.uuid4().hex[:12]}"
        ts = datetime.now(timezone.utc).isoformat()
        if self._store is not None:
            self._store.record_audit_event(
                event_id=event_id,
                event_type="PORTAL_ACCESS_DENIED",
                actor_sub=actor_sub,
                target_sub=actor_sub,
                tenant_key=tenant_id or "*",
                portal_id=portal_id,
                detail=detail,
                occurred_at_iso=ts,
            )
        self._audit_events.append(
            {
                "id": event_id,
                "event_type": "PORTAL_ACCESS_DENIED",
                "actor_sub": actor_sub,
                "target_sub": actor_sub,
                "tenant_id": tenant_id,
                "portal_id": portal_id,
                "detail": detail,
                "timestamp_iso": ts,
            }
        )

    def list_audit_events(self, limit: int = 100) -> list[dict[str, Any]]:
        if self._store is not None:
            return self._store.list_audit_events(limit=limit)
        return list(reversed(self._audit_events[-limit:]))

    def resolve_for_actor(
        self,
        actor: ActorPrincipal,
        active_tenant_id: str | None = None,
        now: datetime | None = None,
    ) -> dict[str, Any]:
        now_dt = now or datetime.now(timezone.utc)
        self._expire_stale(now_dt)
        target_tenant = active_tenant_id or actor.tenant_id

        if self._store is not None:
            rows = self._store.list_assignments(
                sub=actor.sub,
                role_context="platform_superadmin",
            )
            user_history = [self._record_from_dict(r) for r in rows]
        else:
            user_history = [rec for rec in self._assignments if rec.sub == actor.sub]

        strict_explicit = (
            os.environ.get("GOVSHIELD_STRICT_EXPLICIT_PORTAL_ASSIGNMENTS", "").strip().lower()
            == "true"
        )
        if user_history or strict_explicit:
            active = [
                rec
                for rec in user_history
                if rec.status == "ACTIVE"
                and (not rec.expires_at_iso or datetime.fromisoformat(rec.expires_at_iso) > now_dt)
                and (not target_tenant or rec.tenant_id == "*" or rec.tenant_id == target_tenant)
            ]
            module_sets: dict[PortalId, list[str]] = {}
            module_grants: list[dict[str, Any]] = []
            for rec in active:
                valid = filter_modules_for_portal(rec.portal_id, rec.authorized_modules)
                if not valid:
                    continue
                bucket = module_sets.setdefault(rec.portal_id, [])
                for mod in valid:
                    if mod == "platform_admin" and actor.role != "platform_superadmin":
                        continue
                    if mod not in bucket:
                        bucket.append(mod)
                for grant in rec.to_module_grants():
                    if grant.module_id == "platform_admin" and actor.role != "platform_superadmin":
                        continue
                    module_grants.append(grant.to_dict())
            assigned = [pid for pid in ALL_PORTAL_IDS if module_sets.get(pid)]
            authorized_modules = {pid: module_sets[pid] for pid in assigned}
            return {
                "assigned_portals": assigned,
                "default_portal": assigned[0] if assigned else None,
                "authorized_modules": authorized_modules,
                "module_grants": module_grants,
                "assignment_source": "EXPLICIT" if assigned else "NONE",
                "assignments": [rec.to_dict() for rec in active],
            }

        bootstrap = resolve_bootstrap_portal_modules(actor)
        assigned = [pid for pid in ALL_PORTAL_IDS if bootstrap.get(pid)]
        now_iso = now_dt.isoformat()
        bootstrap_grants = [
            ModuleGrant(
                assignment_id=f"bootstrap-{pid}",
                sub=actor.sub,
                tenant_id=target_tenant or "*",
                portal_id=pid,
                module_id=mod,
                scope_type="STANDARD",
                status="ACTIVE",
                granted_at_iso=now_iso,
            ).to_dict()
            for pid in assigned
            for mod in bootstrap[pid]
        ]
        return {
            "assigned_portals": assigned,
            "default_portal": assigned[0] if assigned else None,
            "authorized_modules": {pid: bootstrap[pid] for pid in assigned},
            "module_grants": bootstrap_grants,
            "assignment_source": "ROLE_BOOTSTRAP" if assigned else "NONE",
            "assignments": [],
        }


portal_assignment_registry = PortalAssignmentRegistry()


def authorize_portal_access(
    actor: ActorPrincipal,
    requirements: list[tuple[PortalId, str | None]],
    target_tenant_id: str | None = None,
    registry: PortalAssignmentRegistry | None = None,
) -> dict[str, Any]:
    reg = registry or portal_assignment_registry
    resolved = reg.resolve_for_actor(actor, active_tenant_id=target_tenant_id)
    assigned_set = set(resolved["assigned_portals"])
    modules_map: dict[str, list[str]] = resolved["authorized_modules"]

    for portal_id, module_id in requirements:
        if portal_id not in assigned_set:
            continue
        allowed_mods = modules_map.get(portal_id, [])
        if not allowed_mods:
            continue
        if module_id is None or module_id in allowed_mods:
            if module_id == "platform_admin" and actor.role != "platform_superadmin":
                continue
            return resolved

    req_desc = ", ".join(f"{p}:{m}" if m else p for p, m in requirements)
    reg.record_deny(
        actor_sub=actor.sub,
        tenant_id=target_tenant_id or actor.tenant_id or "*",
        portal_id=req_desc[:64],
        detail=f"Actor '{actor.sub}' ({actor.role}) lacks assigned portal access for [{req_desc}].",
    )
    raise AuthorizationError(
        f"Assigned portal authorization required for [{req_desc}]."
    )


def can_access_portal(
    actor: ActorPrincipal,
    portal_id: PortalId,
    *,
    target_tenant_id: str | None = None,
    registry: PortalAssignmentRegistry | None = None,
) -> bool:
    reg = registry or portal_assignment_registry
    resolved = reg.resolve_for_actor(actor, active_tenant_id=target_tenant_id)
    return portal_id in resolved["assigned_portals"] and bool(
        resolved["authorized_modules"].get(portal_id)
    )


def can_access_module(
    actor: ActorPrincipal,
    portal_id: PortalId,
    module_id: str,
    *,
    target_tenant_id: str | None = None,
    registry: PortalAssignmentRegistry | None = None,
) -> bool:
    if module_id == "platform_admin" and actor.role != "platform_superadmin":
        return False
    reg = registry or portal_assignment_registry
    resolved = reg.resolve_for_actor(actor, active_tenant_id=target_tenant_id)
    return module_id in resolved["authorized_modules"].get(portal_id, [])


def resolve_authorized_navigation(
    actor: ActorPrincipal,
    *,
    target_tenant_id: str | None = None,
    registry: PortalAssignmentRegistry | None = None,
) -> dict[str, Any]:
    reg = registry or portal_assignment_registry
    resolved = reg.resolve_for_actor(actor, active_tenant_id=target_tenant_id)
    return {
        "sub": actor.sub,
        "role": actor.role,
        "is_platform_admin": actor.role == "platform_superadmin" and actor.mfa_verified,
        "tenant_id": target_tenant_id or actor.tenant_id,
        **resolved,
    }


def resolve_effective_permissions(actor: ActorPrincipal) -> frozenset[str]:
    base = ROLE_PERMISSIONS.get(actor.role)
    if base is None:
        return frozenset()
    effective = set(base)
    gov_spec = resolve_governance_role(actor.governance_role)
    if gov_spec is not None:
        effective.update(gov_spec.extra_permissions)
    if actor.org_type == "vendor":
        effective.difference_update(VENDOR_PROHIBITED_PERMISSIONS)
    if actor.org_type == "independent":
        effective.difference_update(INDEPENDENT_PROHIBITED_MUTATIONS)
    return frozenset(effective)


def authorize_action(
    actor: ActorPrincipal,
    permission: str,
    target_tenant_id: str | None = None,
    *,
    require_mfa: bool = False,
    required_clearance: str | None = None,
    min_clearance: str | None = None,
    target_enclave: str | None = None,
    required_enclave: str | None = None,
    allow_cross_tenant_grant: bool = False,
) -> None:
    if permission in WORM_PROHIBITED_PERMISSIONS:
        raise AuthorizationError("WORM invariant violation: audit logs and forensic records are immutable.")

    # ABAC fail-closed: Vendor principals cannot perform sovereign-only actions (CCR-02)
    if actor.org_type == "vendor" and permission in VENDOR_PROHIBITED_PERMISSIONS:
        raise AuthorizationError(
            f"ABAC sovereign boundary: vendor principal '{actor.sub}' is prohibited from '{permission}'."
        )

    # ABAC fail-closed: Independent assessors/auditors are strictly read-only
    if actor.org_type == "independent" and permission in INDEPENDENT_PROHIBITED_MUTATIONS:
        raise AuthorizationError(
            f"ABAC independence boundary: independent assessor '{actor.sub}' is strictly read-only."
        )

    allowed_perms = resolve_effective_permissions(actor)
    if not allowed_perms or permission not in allowed_perms:
        raise AuthorizationError(
            f"Role '{actor.governance_role or actor.role}' is not permitted to perform '{permission}'."
        )

    gov_spec = resolve_governance_role(actor.governance_role)
    mfa_required = (
        require_mfa
        or actor.role in MFA_MANDATORY_ROLES
        or (gov_spec is not None and gov_spec.mfa_mandatory)
    )
    if mfa_required and not actor.mfa_verified:
        raise AuthorizationError(
            f"MFA verification is mandatory for role '{actor.governance_role or actor.role}'."
        )

    effective_clearance = required_clearance or min_clearance
    if effective_clearance and not is_clearance_sufficient(actor.clearance_tier, effective_clearance):
        raise AuthorizationError(
            f"ABAC clearance denied: requires '{effective_clearance}', actor holds '{actor.clearance_tier}'."
        )

    effective_enclave = target_enclave or required_enclave
    if effective_enclave and actor.sovereign_enclave and actor.sovereign_enclave != effective_enclave:
        raise AuthorizationError(
            f"ABAC enclave mismatch: actor enclave '{actor.sovereign_enclave}' cannot access '{effective_enclave}'."
        )

    if actor.role != "platform_superadmin" and not allow_cross_tenant_grant:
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
