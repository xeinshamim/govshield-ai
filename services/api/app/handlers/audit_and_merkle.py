from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status

from app.core.security import ActorPrincipal, AuthorizationError, authorize_portal_access
from app.schemas.requests import VerifyMerkleProofRequest
from app.services.pipeline import SovereignDefensePipeline


def handle_get_audit_logs(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    tenant_id: str,
    limit: int,
    after_id: int,
) -> dict[str, Any]:
    try:
        authorize_portal_access(
            actor,
            [
                ("forensics", "audit"),
                ("forensics", None),
                ("executive", "compliance"),
                ("command", None),
            ],
            target_tenant_id=tenant_id,
        )
        rows = pipeline.list_audit_logs(
            actor,
            tenant_id=tenant_id,
            limit=min(500, limit + 1) if limit < 500 else 500,
            after_id=after_id,
        )
        if limit < 500:
            has_more = len(rows) > limit
            entries = rows[:limit]
        else:
            has_more = len(rows) == 500
            entries = rows
        next_after_id = int(entries[-1]["id"]) if entries and "id" in entries[-1] else after_id
        return {
            "count": len(entries),
            "limit": limit,
            "after_id": after_id,
            "next_after_id": next_after_id,
            "has_more": has_more,
            "entries": entries,
        }
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_verify_worm_audit_chain(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    tenant_id: str,
) -> dict[str, Any]:
    try:
        authorize_portal_access(
            actor,
            [("forensics", "audit"), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.verify_tenant_audit_chain(actor, tenant_id=tenant_id)
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def handle_verify_worm_merkle_proof(
    *,
    actor: ActorPrincipal,
    pipeline: SovereignDefensePipeline,
    body: VerifyMerkleProofRequest,
) -> dict[str, Any]:
    tenant_id = body.tenant_id or actor.tenant_id or ""
    try:
        authorize_portal_access(
            actor,
            [("forensics", "audit"), ("command", None)],
            target_tenant_id=tenant_id,
        )
        return pipeline.verify_merkle_inclusion(
            actor=actor,
            tenant_id=tenant_id,
            merkle_root=body.merkle_root,
            leaf_record=body.leaf_record,
            proof=[step.model_dump() for step in body.proof],
        )
    except AuthorizationError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
