from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_tenant, get_current_user
from app.core.crud import BaseCrudRepository
from app.core.crud_router import build_crud_router
from app.core.database import get_db
from app.core.response import api_success
from app.modules.memberships.models import User
from app.modules.memberships.service import MembershipService
from app.modules.tenants.models import Tenant
from app.modules.tenants.schemas import TenantCreate, TenantResponse, TenantUpdate
from app.modules.tenants.service import TenantService
from app.security.permissions import Permission, RoleEnum
from app.security.rbac import public_endpoint


class TenantRepository(BaseCrudRepository[Tenant]):
    searchable_fields = ("name", "slug", "plan")
    sortable_fields = ("id", "name", "slug", "plan", "is_active", "created_at")
    filterable_fields = ("plan", "is_active")
    tenant_scoped = False


router = APIRouter()


@router.get("/current")
@public_endpoint
async def get_current_tenant_details(
    tenant: Tenant = Depends(get_current_tenant),
):
    """Return the profile and configuration of the resolved tenant subdomain."""
    return api_success(data=TenantResponse.model_validate(tenant).model_dump(mode="json"))


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_tenant(
    payload: TenantCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Register a new tenant workspace and grant current user admin role."""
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
        role=RoleEnum.ADMIN.value,
    )
    return api_success(
        data=TenantResponse.model_validate(tenant).model_dump(mode="json"),
        message="Tenant created successfully",
        status_code=status.HTTP_201_CREATED,
    )


# Mount standard CRUD operations directly onto router after /current and custom POST ""
build_crud_router(
    repo=TenantRepository(Tenant),
    auditable_type="Tenant",
    create_schema=TenantCreate,
    update_schema=TenantUpdate,
    response_schema=TenantResponse,
    read_permission=Permission.TENANTS_READ,
    create_permission=Permission.TENANTS_MANAGE,
    update_permission=Permission.TENANTS_MANAGE,
    delete_permission=Permission.TENANTS_MANAGE,
    csv_export_fields=("id", "name", "slug", "plan", "is_active", "created_at"),
    router=router,
    include_create=False,
)
