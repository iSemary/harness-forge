import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.response import api_paginated, api_success
from app.modules.roles.schemas import (
    PermissionResponse,
    RoleCreate,
    RoleResponse,
    RoleUpdate,
)
from app.modules.roles.service import RoleService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


@router.get("/roles")
async def list_roles(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = Query(None),
    type: str | None = Query(None),
    actor: CurrentActor = Depends(require_permission(Permission.ROLES_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    skip = (page - 1) * per_page
    roles_data = await RoleService.list_roles(
        db, search=search, role_type=type, skip=skip, limit=per_page
    )
    # Total count for pagination
    all_roles = await RoleService.list_roles(db, search=search, role_type=type, skip=0, limit=10000)
    total = len(all_roles)

    items = [
        RoleResponse.model_validate(r).model_dump(mode="json")
        for r in roles_data
    ]
    return api_paginated(items=items, total=total, page=page, per_page=per_page)


@router.post("/roles", status_code=status.HTTP_201_CREATED)
async def create_role(
    data: RoleCreate,
    actor: CurrentActor = Depends(require_permission(Permission.ROLES_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    role = await RoleService.create_role(db, data)
    role_dict = await RoleService.get_role(db, role.id)
    return api_success(
        data=RoleResponse.model_validate(role_dict).model_dump(mode="json"),
        message="Role created successfully",
        status_code=status.HTTP_201_CREATED,
    )


@router.get("/roles/{role_id}")
async def get_role(
    role_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.ROLES_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    role_dict = await RoleService.get_role(db, role_id)
    return api_success(
        data=RoleResponse.model_validate(role_dict).model_dump(mode="json"),
    )


@router.put("/roles/{role_id}")
async def update_role(
    role_id: uuid.UUID,
    data: RoleUpdate,
    actor: CurrentActor = Depends(require_permission(Permission.ROLES_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    await RoleService.update_role(db, role_id, data)
    role_dict = await RoleService.get_role(db, role_id)
    return api_success(
        data=RoleResponse.model_validate(role_dict).model_dump(mode="json"),
        message="Role updated successfully",
    )


@router.delete("/roles/{role_id}")
async def delete_role(
    role_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.ROLES_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    await RoleService.delete_role(db, role_id)
    return api_success(data=None, message="Role deleted successfully")


@router.get("/permissions")
async def list_permissions(
    actor: CurrentActor = Depends(require_permission(Permission.ROLES_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    permissions = await RoleService.list_permissions(db)
    items = [
        PermissionResponse.model_validate(p).model_dump(mode="json")
        for p in permissions
    ]
    return api_success(data=items)


@router.get("/permissions/grouped")
async def get_grouped_permissions(
    actor: CurrentActor = Depends(require_permission(Permission.ROLES_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    grouped = await RoleService.get_grouped_permissions(db)
    return api_success(data=grouped)
