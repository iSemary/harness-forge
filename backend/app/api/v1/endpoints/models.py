from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_utilities_db
from app.core.response import api_paginated, api_success
from app.modules.models.schemas import AIModelResponse
from app.modules.models.service import AIModelService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


@router.get("")
async def list_models(
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=10, ge=-1, le=100),
    search: str | None = Query(default=None),
    provider: str | None = Query(default=None),
    tier: str | None = Query(default=None),
    capability: str | None = Query(default=None),
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_READ)),
    db: AsyncSession = Depends(get_utilities_db),
):
    """
    List active models for agent configuration and dropdown selectors.
    Supports search across model ID, name, provider, tier, capability, and pagination.
    """
    rows, total = await AIModelService.list_active_models(
        db,
        search=search,
        provider=provider,
        tier=tier,
        capability=capability,
        page=page,
        per_page=per_page,
    )
    items = [AIModelResponse.model_validate(m).model_dump(mode="json") for m in rows]
    return api_paginated(items=items, total=total, page=page, per_page=per_page)


@router.get("/{identifier}")
async def get_model(
    identifier: str,
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_READ)),
    db: AsyncSession = Depends(get_utilities_db),
):
    """
    Get a single active model by model_id (e.g. 'claude-3-7-sonnet') or UUID.
    Used by dropdown components to resolve the display label for an initial value.
    """
    model = await AIModelService.get_active_model(db, identifier)
    if not model:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Model '{identifier}' not found or inactive",
        )
    return api_success(data=AIModelResponse.model_validate(model).model_dump(mode="json"))
