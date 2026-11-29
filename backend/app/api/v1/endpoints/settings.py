from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified

from app.core.crud import record_activity
from app.core.database import get_landlord_db
from app.core.response import api_success
from app.modules.tenants.service import TenantService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


class SettingsUpdatePayload(BaseModel):
    settings: dict[str, Any]


@router.get("")
async def get_settings(
    actor: CurrentActor = Depends(require_permission(Permission.SETTINGS_READ)),
    db: AsyncSession = Depends(get_landlord_db),
):
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required")
    tenant = await TenantService.get_by_id(db, actor.tenant_id)
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")
    return api_success(data=tenant.settings or {})


@router.put("")
async def update_settings(
    payload: SettingsUpdatePayload,
    actor: CurrentActor = Depends(require_permission(Permission.SETTINGS_MANAGE)),
    db: AsyncSession = Depends(get_landlord_db),
):
    if not actor.tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required")
    tenant = await TenantService.get_by_id(db, actor.tenant_id)
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")
    old_settings = dict(tenant.settings or {})
    merged = {**(tenant.settings or {}), **payload.settings}
    tenant.settings = merged
    flag_modified(tenant, "settings")
    await record_activity(
        db,
        tenant_id=actor.tenant_id,
        actor_id=actor.user_id,
        actor_name=actor.full_name,
        actor_email=actor.email,
        auditable_type="TenantSettings",
        auditable_id=str(tenant.id),
        event="updated",
        old_values=old_settings,
        new_values=merged,
    )
    await db.flush()
    await db.commit()
    await db.refresh(tenant)
    return api_success(data=tenant.settings, message="Settings updated successfully")
