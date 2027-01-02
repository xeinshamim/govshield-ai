from __future__ import annotations

import os
from typing import Any

from fastapi import HTTPException, status

from app.ai.kill_switch import ai_kill_switch_registry
from app.ai.rollout import FALLBACK_DISCLOSURE_TEXT
from app.commercial.watermarking import create_export_watermark_manifest
from app.core.config import PlatformSettings
from app.core.security import ActorPrincipal, AuthorizationError, authorize_action, authorize_portal_access
from app.schemas.requests import (
    AiKillSwitchGlobalRequest,
    AiKillSwitchScopedRequest,
    CreateExportWatermarkRequest,
    PromoteRolloutRequest,
    RollbackRolloutRequest,
)


def handle_get_ai_kill_switch_status(*, actor: ActorPrincipal) -> dict[str, Any]:
    try:
        resolved = authorize_portal_access(
            actor,
            [
                ("soc", None),
                ("forensics", None),
                ("rules", None),
                ("executive", None),
                ("command", None),
            ],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    assigned_portals = set(resolved["assigned_portals"])
    exec_mods = set(resolved["authorized_modules"].get("executive", []))
    can_inspect_audit = "command" in assigned_portals or "platform_admin" in exec_mods
    snapshot = ai_kill_switch_registry.snapshot()
    if not can_inspect_audit:
        snapshot = {
            **snapshot,
            "audit_log": [],
            "notifications": [],
        }
    return {
        "viewer_role": actor.role,
        "redacted_audit_details": not can_inspect_audit,
        "state": snapshot,
    }


def handle_update_global_ai_kill_switch(
    *,
    actor: ActorPrincipal,
    body: AiKillSwitchGlobalRequest,
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Global AI Emergency Kill Switch requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(actor, [("command", None), ("executive", "platform_admin")])
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    if body.disabled and not body.break_glass and not body.approval_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Global AI shutdown requires a verified dual-control approval_id or explicit break_glass=true.",
        )
    try:
        state = ai_kill_switch_registry.set_global_shutdown(
            disabled=body.disabled,
            actor_sub=actor.sub,
            reason=body.reason,
            approval_id=body.approval_id,
            break_glass=body.break_glass,
        )
        return {"updated": True, "state": state}
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_update_scoped_ai_kill_switch(
    *,
    actor: ActorPrincipal,
    body: AiKillSwitchScopedRequest,
) -> dict[str, Any]:
    is_national = actor.role == "platform_superadmin" and actor.mfa_verified
    is_governance = actor.role in ("platform_superadmin", "soc_lead") and actor.mfa_verified
    is_tenant_admin = actor.role == "tenant_admin" and actor.mfa_verified

    if body.scope == "EXTERNAL_EGRESS" and not is_national:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="External AI egress controls require MFA-verified platform_superadmin.",
        )
    if body.scope in ("MODEL", "FEATURE") and not is_governance:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Model and feature AI isolation require MFA-verified platform_superadmin or soc_lead.",
        )
    if body.scope == "AGENCY":
        if not is_national and not (is_tenant_admin and actor.tenant_id == body.target.strip()):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tenant administrators (MFA verified) may only restrict AI access for their own assigned agency.",
            )

    try:
        authorize_portal_access(
            actor,
            [("command", None), ("soc", None), ("executive", None)],
            target_tenant_id=body.target.strip() if body.scope == "AGENCY" else actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    try:
        state = ai_kill_switch_registry.set_scoped_control(
            scope=body.scope,
            target=body.target,
            disabled=body.disabled,
            actor_sub=actor.sub,
            reason=body.reason,
            is_national_admin=is_national,
            approved_alternative_model=body.approved_alternative_model,
        )
        return {"updated": True, "state": state}
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_list_ai_model_cards(*, actor: ActorPrincipal, ai_model_cards: dict[str, Any]) -> dict[str, Any]:
    try:
        authorize_action(actor, "alerts:read", target_tenant_id=actor.tenant_id)
        authorize_portal_access(
            actor,
            [("soc", None), ("forensics", None), ("rules", None), ("executive", None), ("command", None)],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {
        "count": len(ai_model_cards),
        "fallback_disclosure": FALLBACK_DISCLOSURE_TEXT,
        "yara_implemented": False,
        "model_cards": [card.to_dict() for card in ai_model_cards.values()],
    }


def handle_list_ai_model_rollouts(*, actor: ActorPrincipal, ai_model_rollouts: dict[str, Any]) -> dict[str, Any]:
    try:
        authorize_action(actor, "alerts:read", target_tenant_id=actor.tenant_id)
        authorize_portal_access(
            actor,
            [("soc", None), ("forensics", None), ("rules", None), ("executive", None), ("command", None)],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {
        "count": len(ai_model_rollouts),
        "rollouts": [r.to_dict() for r in ai_model_rollouts.values()],
    }


def handle_promote_ai_model_rollout(
    *,
    actor: ActorPrincipal,
    body: PromoteRolloutRequest,
    ai_model_rollouts: dict[str, Any],
) -> dict[str, Any]:
    if actor.role != "platform_superadmin" or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Model rollout promotion requires MFA-verified platform_superadmin.",
        )
    try:
        authorize_portal_access(actor, [("command", None), ("executive", "platform_admin")])
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    rollout = ai_model_rollouts.get(body.model_id)
    if rollout is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Model rollout not found.")
    try:
        rollout.promote(
            target_stage=body.target_stage,
            approver_sub=actor.sub,
            deterministic_eval_pass_rate=body.deterministic_eval_pass_rate,
        )
        return {"updated": True, "rollout": rollout.to_dict()}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


def handle_rollback_ai_model_rollout(
    *,
    actor: ActorPrincipal,
    body: RollbackRolloutRequest,
    ai_model_rollouts: dict[str, Any],
) -> dict[str, Any]:
    if actor.role not in ("platform_superadmin", "soc_lead") or not actor.mfa_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Model rollout rollback requires MFA-verified platform_superadmin or soc_lead.",
        )
    try:
        authorize_portal_access(
            actor,
            [("command", None), ("soc", None), ("rules", None), ("executive", "platform_admin")],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    rollout = ai_model_rollouts.get(body.model_id)
    if rollout is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Model rollout not found.")
    rollout.rollback(reason=body.reason, actor_sub=actor.sub)
    return {"updated": True, "rollout": rollout.to_dict()}


def handle_get_ai_audit_chain(*, actor: ActorPrincipal, tenant_id: str, ai_audit_log: Any) -> dict[str, Any]:
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        authorize_portal_access(
            actor,
            [("forensics", "audit"), ("executive", "compliance"), ("command", None)],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    entries = ai_audit_log.list_for_tenant(tenant_id)
    return {
        "tenant_id": tenant_id,
        "count": len(entries),
        "chain_valid": ai_audit_log.verify_tenant_chain(tenant_id),
        "merkle_root": ai_audit_log.merkle_root_for_tenant(tenant_id),
        "entries": entries,
    }


def handle_get_ai_finops_summary(*, actor: ActorPrincipal, tenant_id: str, ai_metering: Any) -> dict[str, Any]:
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        authorize_portal_access(
            actor,
            [("command", None), ("executive", None)],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return ai_metering.summarize_tenant(tenant_id)


def handle_get_ai_reliability_metrics(
    *,
    actor: ActorPrincipal,
    settings: PlatformSettings,
    ai_backpressure: Any,
) -> dict[str, Any]:
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=actor.tenant_id)
        authorize_portal_access(
            actor,
            [("command", None), ("executive", None)],
            target_tenant_id=actor.tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {
        "service": settings.service_name,
        "metrics": ai_backpressure.metrics_snapshot(),
    }


def handle_invalidate_tenant_ai_cache(*, actor: ActorPrincipal, tenant_id: str, ai_cache: Any) -> dict[str, Any]:
    try:
        authorize_action(actor, "rules:manage", target_tenant_id=tenant_id)
        authorize_portal_access(
            actor,
            [("rules", None), ("soc", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    deleted = ai_cache.invalidate_tenant(tenant_id)
    return {"tenant_id": tenant_id, "invalidated_entries": deleted}


def handle_create_export_watermark(
    *,
    actor: ActorPrincipal,
    body: CreateExportWatermarkRequest,
    settings: PlatformSettings,
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    try:
        authorize_action(actor, "audit_logs:read", target_tenant_id=tenant_id)
        authorize_portal_access(
            actor,
            [("forensics", None), ("executive", None), ("command", None)],
            target_tenant_id=tenant_id,
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    signing_key = settings.export_watermark_key or os.environ.get("GOVSHIELD_EXPORT_WATERMARK_KEY")
    if not signing_key or len(signing_key) < 16:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Dedicated export watermark signing key (GOVSHIELD_EXPORT_WATERMARK_KEY) is not configured.",
        )
    manifest = create_export_watermark_manifest(
        raw_artifact_bytes=body.artifact_content_utf8.encode("utf-8"),
        tenant_id=tenant_id,
        build_id=body.build_id,
        product_version=settings.version,
        artifact_label=body.artifact_label,
        signing_key_id=settings.export_watermark_kid,
        hmac_signing_key=signing_key,
    )
    return {"manifest": manifest.to_dict()}
