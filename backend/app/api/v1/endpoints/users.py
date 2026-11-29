import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.response import api_paginated, api_success
from app.modules.roles.schemas import (
    TenantUserCreate,
    TenantUserResponse,
    TenantUserUpdate,
)
from app.modules.roles.service import TenantUserService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


@router.get("/users")
async def list_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = Query(None),
    actor: CurrentActor = Depends(require_permission(Permission.USERS_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    skip = (page - 1) * per_page
    users_data = await TenantUserService.list_users(
        db, search=search, skip=skip, limit=per_page
    )
    all_users = await TenantUserService.list_users(db, search=search, skip=0, limit=10000)
    total = len(all_users)

    items = [
        TenantUserResponse.model_validate(u).model_dump(mode="json")
        for u in users_data
    ]
    return api_paginated(items=items, total=total, page=page, per_page=per_page)


@router.post("/users", status_code=status.HTTP_201_CREATED)
async def create_user(
    data: TenantUserCreate,
    actor: CurrentActor = Depends(require_permission(Permission.USERS_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    user_dict = await TenantUserService.create_user(db, data)
    return api_success(
        data=TenantUserResponse.model_validate(user_dict).model_dump(mode="json"),
        message="User created successfully",
        status_code=status.HTTP_201_CREATED,
    )


@router.get("/users/{user_id}")
async def get_user(
    user_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.USERS_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    user_dict = await TenantUserService.get_user(db, user_id)
    return api_success(
        data=TenantUserResponse.model_validate(user_dict).model_dump(mode="json"),
    )


@router.put("/users/{user_id}")
async def update_user(
    user_id: uuid.UUID,
    data: TenantUserUpdate,
    actor: CurrentActor = Depends(require_permission(Permission.USERS_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    user_dict = await TenantUserService.update_user(db, user_id, data)
    return api_success(
        data=TenantUserResponse.model_validate(user_dict).model_dump(mode="json"),
        message="User updated successfully",
    )


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.USERS_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    await TenantUserService.delete_user(db, user_id)
    return api_success(data=None, message="User deleted successfully")
