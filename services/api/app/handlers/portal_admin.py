from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status

from app.core.itsm import ItsmValidationError, validate_itsm_ticket
from app.core.security import (
    PORTAL_OWNED_MODULES,
    ActorPrincipal,
    AuthorizationError,
    PortalId,
    authorize_portal_access,
    portal_assignment_registry,
)
from app.schemas.requests import (
    PortalAssignmentRequest,
    RenewPortalAssignmentRequest,
    RevokePortalAssignmentRequest,
)


def handle_list_portal_assignments(
    *,
    actor: ActorPrincipal,
    sub: str | None = None,
    tenant_id: str | None = None,
    portal_id: PortalId | None = None,
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Portal assignment administration requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(
            actor,
            [("command", None), ("executive", "platform_admin")],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {
        "portal_catalog": {k: list(v) for k, v in PORTAL_OWNED_MODULES.items()},
        "assignments": portal_assignment_registry.list_assignments(
            sub=sub,
            tenant_id=tenant_id,
            portal_id=portal_id,
        ),
        "audit_events": portal_assignment_registry.list_audit_events(),
    }


def handle_assign_portal_access(
    *,
    actor: ActorPrincipal,
    body: PortalAssignmentRequest,
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Portal assignment administration requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(
            actor,
            [("command", None), ("executive", "platform_admin")],
            target_tenant_id=body.tenant_id if body.tenant_id != "*" else None,
        )
        itsm_result = None
        if body.scope_type == "EMERGENCY" or (body.scope_type == "TEMPORARY" and body.incident_ticket_ref):
            itsm_result = validate_itsm_ticket(
                ticket_ref=body.incident_ticket_ref,
                workflow_type=f"portal_jit_{body.scope_type.lower()}",
                actor_sub=actor.sub,
                tenant_id=body.tenant_id,
                require_ticket_ref=body.scope_type == "EMERGENCY",
            )
        rec = portal_assignment_registry.assign(
            target_sub=body.target_sub,
            tenant_id=body.tenant_id,
            portal_id=body.portal_id,
            authorized_modules=body.authorized_modules,
            scope_type=body.scope_type,
            granted_by_sub=actor.sub,
            reason=body.reason,
            ttl_minutes=body.ttl_minutes,
            incident_ticket_ref=body.incident_ticket_ref,
        )
        response_payload: dict[str, Any] = {"assignment": rec.to_dict()}
        if itsm_result is not None:
            response_payload["itsm_validation"] = {
                "ticket_ref": itsm_result.ticket_ref,
                "verified_via": itsm_result.verified_via,
                "status": itsm_result.status,
                "checked_at": itsm_result.checked_at,
            }
        return response_payload
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except (ItsmValidationError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_revoke_portal_access(
    *,
    actor: ActorPrincipal,
    assignment_id: str,
    body: RevokePortalAssignmentRequest,
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Portal assignment revocation requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(actor, [("command", None), ("executive", "platform_admin")])
        rec = portal_assignment_registry.revoke(
            assignment_id=assignment_id,
            revoked_by_sub=actor.sub,
            reason=body.reason,
        )
        return {"assignment": rec.to_dict()}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


def handle_renew_portal_access(
    *,
    actor: ActorPrincipal,
    assignment_id: str,
    body: RenewPortalAssignmentRequest,
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Portal assignment renewal requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(actor, [("command", None), ("executive", "platform_admin")])
        rec = portal_assignment_registry.renew(
            assignment_id=assignment_id,
            renewed_by_sub=actor.sub,
            ttl_minutes=body.ttl_minutes,
            reason=body.reason,
        )
        return {"assignment": rec.to_dict()}
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
