from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_tenant, get_current_user
from app.modules.tenants.models import Tenant
from app.modules.tenants.schemas import TenantCreate, TenantResponse
from app.modules.tenants.service import TenantService
from app.modules.memberships.models import User
from app.modules.memberships.service import MembershipService

router = APIRouter()


@router.get("/current", response_model=TenantResponse)
async def get_current_tenant_details(
    tenant: Tenant = Depends(get_current_tenant),
) -> Tenant:
    """Return the profile and configuration of the resolved tenant subdomain."""
    return tenant


@router.post("", response_model=TenantResponse, status_code=status.HTTP_201_CREATED)
async def create_tenant(
    payload: TenantCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Tenant:
    """Register a new tenant workspace and grant current user ownership."""
    existing = await TenantService.get_by_slug(db, payload.slug)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Tenant with slug '{payload.slug}' already exists.",
        )

    tenant = await TenantService.create(db, payload)
    await MembershipService.add_member(
        db,
        user_id=current_user.id,
        tenant_id=tenant.id,
        role="owner",
    )
    return tenant


@router.get("", response_model=List[TenantResponse])
async def list_tenants(
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[Tenant]:
    """List tenants (accessible by superusers)."""
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Superuser access required to list all tenants.",
        )
    return await TenantService.list_tenants(db, skip, limit)
