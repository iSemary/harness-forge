import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_tenant, get_current_user
from app.core.crud import BaseCrudRepository
from app.core.crud_router import build_crud_router
from app.core.database import get_landlord_db
from app.core.response import api_success
from app.modules.memberships.models import User
from app.modules.memberships.service import MembershipService
from app.modules.tenants.models import Tenant
from app.modules.tenants.provisioner import TenantProvisioner
from app.modules.tenants.schemas import TenantCreate, TenantResponse, TenantUpdate
from app.modules.tenants.service import TenantService
from app.security.permissions import Permission, RoleEnum
from app.security.rbac import public_endpoint, require_role


class TenantRepository(BaseCrudRepository[Tenant]):
    searchable_fields = ("name", "slug", "plan", "database")
    sortable_fields = ("id", "name", "slug", "plan", "database", "is_active", "created_at")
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


@router.get("/{tenant_id}/db-health", dependencies=[Depends(require_role(RoleEnum.SUPER_ADMIN))])
async def get_tenant_db_health(
    tenant_id: uuid.UUID,
    db: AsyncSession = Depends(get_landlord_db),
):
    """Checks connection health and latency for a specific tenant database."""
    tenant = await TenantService.get_by_id(db, tenant_id)
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Tenant '{tenant_id}' was not found.",
        )
    db_name = tenant.database or f"harnessforge_{tenant.slug.replace('-', '_')}"
    health = await TenantProvisioner.get_tenant_database_health(db_name)
    return api_success(data=health)


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_role(RoleEnum.SUPER_ADMIN))])
async def create_tenant(
    payload: TenantCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_landlord_db),
):
    """Register a new tenant workspace, provision isolated PostgreSQL database, and grant admin role."""
    clean_slug = payload.slug.strip().lower()
    existing = await TenantService.get_by_slug(db, clean_slug)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Tenant with slug '{clean_slug}' already exists.",
        )

    # 1. Provision target PostgreSQL database
    db_name = await TenantProvisioner.provision_tenant_database(clean_slug)
    payload.database = db_name

    # 2. Register tenant in Landlord database
    tenant = await TenantService.create(db, payload)
    await MembershipService.add_member(
        db,
        user_id=current_user.id,
        tenant_id=tenant.id,
        role=RoleEnum.ADMIN.value,
    )
    return api_success(
        data=TenantResponse.model_validate(tenant).model_dump(mode="json"),
        message=f"Tenant '{tenant.name}' and database '{db_name}' provisioned successfully",
        status_code=status.HTTP_201_CREATED,
    )


# Mount standard CRUD operations directly onto router with super_admin guard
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
    required_role=RoleEnum.SUPER_ADMIN,
    router=router,
    include_create=False,  # Custom create_tenant handler above manages DB provisioning
    db_dependency=get_landlord_db,
)
