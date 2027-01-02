"""Formal National SEV-1 Declaration & Inter-Agency Incident Command Workflow (CCR-06 / AUTH-06 & AUTH-07).

Separates:
- National SEV-1 Crisis Declaration (AUTH-06): Strictly requires `incidents:declare_sev1`,
  MFA verification, `SECRET` or `TOP_SECRET` clearance, and sovereign non-vendor authority.
- Agency SEV-2..SEV-4 Incident Declaration (AUTH-07): Scoped to the actor's own tenant_id.
- Cross-agency read access to another tenant's incidents is denied by default unless the
  principal is `platform_superadmin` OR holds an approved, non-expired CCR-03 cross-agency
  read grant (emitting `GLOBAL_CROSS_TENANT_FANOUT` WORM audit).
"""
from __future__ import annotations

import hashlib
import json
import threading
import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

try:
    from fastapi import HTTPException, status
except ModuleNotFoundError:  # pragma: no cover - stdlib-only unittest environments
    class HTTPException(Exception):  # type: ignore[no-redef]
        def __init__(self, status_code: int, detail: Any = None) -> None:
            super().__init__(str(detail))
            self.status_code = status_code
            self.detail = detail

    class status:  # type: ignore[no-redef]
        HTTP_400_BAD_REQUEST = 400
        HTTP_403_FORBIDDEN = 403
        HTTP_404_NOT_FOUND = 404

from app.core.security import ActorPrincipal, AuthorizationError, authorize_action
from app.handlers.governance_workflows import cross_agency_grant_registry

if TYPE_CHECKING:
    from app.schemas.requests import DeclareIncidentRequest, TransitionIncidentRequest


_ALLOWED_TRANSITIONS: dict[str, frozenset[str]] = {
    "DECLARED": frozenset({"CONTAINING", "CLOSED"}),
    "CONTAINING": frozenset({"ERADICATING", "RECOVERING"}),
    "ERADICATING": frozenset({"RECOVERING", "CLOSED"}),
    "RECOVERING": frozenset({"CLOSED"}),
    "CLOSED": frozenset(),
}


class IncidentCommandRegistry:
    """Thread-safe national & agency incident command registry with WORM transition log."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._incidents: dict[str, dict[str, Any]] = {}
        self._audit: list[dict[str, Any]] = []

    def reset(self) -> None:
        with self._lock:
            self._incidents.clear()
            self._audit.clear()

    def _append_audit(self, event_type: str, actor_sub: str, payload: dict[str, Any]) -> None:
        prev_hash = self._audit[-1]["entry_hash"] if self._audit else ("0" * 64)
        base = {
            "id": f"inc-aud-{uuid.uuid4().hex[:10]}",
            "event_type": event_type,
            "actor_sub": actor_sub,
            "occurred_at": datetime.now(timezone.utc).isoformat(),
            "payload": payload,
            "prev_hash": prev_hash,
        }
        entry_hash = hashlib.sha256(
            json.dumps(base, sort_keys=True, separators=(",", ":")).encode("utf-8")
        ).hexdigest()
        self._audit.append({**base, "entry_hash": entry_hash})

    def declare_incident(
        self,
        *,
        actor: ActorPrincipal,
        tenant_id: str,
        body: DeclareIncidentRequest,
    ) -> dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        incident_id = f"inc-{uuid.uuid4().hex[:12]}"
        command_tier = "NATIONAL_CRISIS_COMMAND" if body.severity == "SEV-1" else "AGENCY_INCIDENT_COMMAND"
        record: dict[str, Any] = {
            "id": incident_id,
            "tenant_id": tenant_id,
            "title": body.title.strip(),
            "severity": body.severity,
            "command_tier": command_tier,
            "status": "DECLARED",
            "summary": body.summary.strip(),
            "affected_assets": [a.strip() for a in body.affected_assets if a.strip()],
            "declared_by_sub": actor.sub,
            "declared_by_role": actor.role,
            "declared_by_governance_role": actor.governance_role,
            "commander_sub": (body.commander_sub or actor.sub).strip(),
            "legal_authority_ref": body.legal_authority_ref.strip() if body.legal_authority_ref else None,
            "declared_at": now_iso,
            "updated_at": now_iso,
            "timeline": [
                {
                    "status": "DECLARED",
                    "actor_sub": actor.sub,
                    "note": f"Incident declared at severity {body.severity} ({command_tier}).",
                    "timestamp": now_iso,
                }
            ],
        }
        with self._lock:
            self._incidents[incident_id] = record
            self._append_audit(
                "INCIDENT_SEV1_DECLARED" if body.severity == "SEV-1" else "INCIDENT_AGENCY_DECLARED",
                actor.sub,
                {
                    "incident_id": incident_id,
                    "tenant_id": tenant_id,
                    "severity": body.severity,
                    "command_tier": command_tier,
                },
            )
            return dict(record)

    def transition_incident(
        self,
        *,
        actor: ActorPrincipal,
        incident_id: str,
        body: TransitionIncidentRequest,
    ) -> dict[str, Any]:
        with self._lock:
            rec = self._incidents.get(incident_id)
            if rec is None:
                raise KeyError(f"Incident '{incident_id}' not found.")
            current_status = rec["status"]
            allowed_next = _ALLOWED_TRANSITIONS.get(current_status, frozenset())
            if body.target_status not in allowed_next:
                raise ValueError(
                    f"Invalid incident transition '{current_status}' -> '{body.target_status}'."
                )
            now_iso = datetime.now(timezone.utc).isoformat()
            rec["status"] = body.target_status
            rec["updated_at"] = now_iso
            rec["timeline"].append(
                {
                    "status": body.target_status,
                    "actor_sub": actor.sub,
                    "note": body.note.strip(),
                    "timestamp": now_iso,
                }
            )
            self._append_audit(
                "INCIDENT_STATUS_TRANSITIONED",
                actor.sub,
                {
                    "incident_id": incident_id,
                    "tenant_id": rec["tenant_id"],
                    "from_status": current_status,
                    "to_status": body.target_status,
                },
            )
            return dict(rec)

    def get_incident(self, incident_id: str) -> dict[str, Any] | None:
        with self._lock:
            rec = self._incidents.get(incident_id)
            return dict(rec) if rec is not None else None

    def list_incidents(self, *, tenant_id: str | None = None, severity: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            results = []
            for rec in self._incidents.values():
                if tenant_id and rec["tenant_id"] != tenant_id:
                    continue
                if severity and rec["severity"] != severity:
                    continue
                results.append(dict(rec))
            return results


incident_command_registry = IncidentCommandRegistry()


def handle_declare_incident(
    *,
    actor: ActorPrincipal,
    body: DeclareIncidentRequest,
) -> dict[str, Any]:
    tenant_id = (body.tenant_id or actor.tenant_id or "").strip()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="tenant_id is required.")
    try:
        if body.severity == "SEV-1":
            authorize_action(
                actor,
                "incidents:declare_sev1",
                target_tenant_id=tenant_id,
                require_mfa=True,
                min_clearance="SECRET",
            )
        else:
            authorize_action(
                actor,
                "incidents:declare_agency",
                target_tenant_id=tenant_id,
                require_mfa=False,
            )
        incident = incident_command_registry.declare_incident(actor=actor, tenant_id=tenant_id, body=body)
        return {"incident": incident}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_list_incidents(
    *,
    actor: ActorPrincipal,
    tenant_id: str | None = None,
    severity: str | None = None,
) -> dict[str, Any]:
    requested_tenant = (tenant_id or actor.tenant_id or "").strip() or None
    cross_tenant_grant: dict[str, Any] | None = None
    if (
        requested_tenant
        and actor.role != "platform_superadmin"
        and actor.tenant_id
        and requested_tenant != actor.tenant_id
    ):
        cross_tenant_grant = cross_agency_grant_registry.verify_active_grant(
            grantee_sub=actor.sub,
            source_tenant_id=actor.tenant_id,
            target_tenant_id=requested_tenant,
            resource_path="/api/v1/incidents",
        )
    try:
        authorize_action(
            actor,
            "incidents:read",
            target_tenant_id=requested_tenant,
            allow_cross_tenant_grant=cross_tenant_grant is not None,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    effective_tenant = requested_tenant if (requested_tenant or actor.role != "platform_superadmin") else None
    return {
        "incidents": incident_command_registry.list_incidents(
            tenant_id=effective_tenant,
            severity=severity,
        ),
        "cross_agency_grant_id": cross_tenant_grant["id"] if cross_tenant_grant else None,
    }


def handle_transition_incident(
    *,
    actor: ActorPrincipal,
    incident_id: str,
    body: TransitionIncidentRequest,
) -> dict[str, Any]:
    existing = incident_command_registry.get_incident(incident_id)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Incident '{incident_id}' not found.")

    target_tenant = existing["tenant_id"]
    try:
        if existing["severity"] == "SEV-1":
            authorize_action(
                actor,
                "incidents:declare_sev1",
                target_tenant_id=target_tenant,
                require_mfa=True,
                min_clearance="SECRET",
            )
        else:
            authorize_action(
                actor,
                "incidents:transition",
                target_tenant_id=target_tenant,
            )
        updated = incident_command_registry.transition_incident(
            actor=actor,
            incident_id=incident_id,
            body=body,
        )
        return {"incident": updated}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
