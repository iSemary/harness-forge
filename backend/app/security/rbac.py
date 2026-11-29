import logging
import uuid
from collections.abc import Callable
from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, get_optional_tenant
from app.core.database import TenantDatabaseManager, get_db
from app.modules.memberships.models import User
from app.modules.memberships.service import MembershipService
from app.modules.roles.models import ModelHasRole, Role
from app.modules.tenants.models import Tenant
from app.modules.tenants.tenant_models import TenantUser
from app.security.permissions import (
    ALL_PERMISSIONS,
    Permission,
    RoleEnum,
    resolve_permissions,
)
from app.security.tenant_context import is_landlord_host

logger = logging.getLogger(__name__)


def public_endpoint(func: Callable) -> Callable:
    """Decorator marking a FastAPI endpoint as publicly accessible without authentication."""
    func._is_public = True
    return func


@dataclass(frozen=True)
class CurrentActor:
    """Represents the authenticated actor in the context of the current request."""
    user_id: uuid.UUID
    email: str
    is_super_admin: bool
    role: RoleEnum
    tenant_id: uuid.UUID | None
    tenant_slug: str | None
    permissions: frozenset[Permission | str]
    full_name: str | None = None

    def has_permission(self, permission: Permission | str) -> bool:
        if self.is_super_admin:
            return True
        perm_val = permission.value if isinstance(permission, Permission) else str(permission)
        for p in self.permissions:
            p_val = p.value if isinstance(p, Permission) else str(p)
            if p_val == perm_val or p_val == "*":
                return True
        return False

    def assert_permission(self, permission: Permission | str) -> None:
        if not self.has_permission(permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Actor lacks required permission: '{getattr(permission, 'value', permission)}'",
            )


async def get_current_actor(
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CurrentActor:
    """
    Primary dependency resolving the authenticated actor and evaluating their role
    and permissions against the active tenant (from subdomain or X-Tenant-ID header).
    """
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    if is_landlord_host(host):
        if not user.is_super_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Platform owner (super_admin) privileges are required for the landlord portal.",
            )
        return CurrentActor(
            user_id=user.id,
            email=user.email,
            is_super_admin=True,
            role=RoleEnum.SUPER_ADMIN,
            tenant_id=None,
            tenant_slug=None,
            permissions=ALL_PERMISSIONS,
            full_name=user.full_name,
        )

    tenant: Tenant | None = await get_optional_tenant(request, db)

    # 2. Handle super_admin actor
    if user.is_super_admin:
        return CurrentActor(
            user_id=user.id,
            email=user.email,
            is_super_admin=True,
            role=RoleEnum.SUPER_ADMIN,
            tenant_id=tenant.id if tenant else None,
            tenant_slug=tenant.slug if tenant else None,
            permissions=ALL_PERMISSIONS,
            full_name=user.full_name,
        )

    # 4. For regular users, a tenant must be resolved for tenant-scoped operations
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A tenant subdomain or X-Tenant-ID header is required for this request.",
        )

    # 5. Resolve user, roles, and permissions from tenant DB (Spatie RBAC)
    db_name = tenant.database or f"harnessforge_{tenant.slug.replace('-', '_')}"
    tenant_perms: set[Permission | str] = set()
    actor_role_str: str | None = None
    user_found_in_tenant = False

    try:
        async for tenant_session in TenantDatabaseManager.get_tenant_session(db_name):
            stmt = (
                select(TenantUser)
                .options(
                    selectinload(TenantUser.roles).selectinload(Role.permissions),
                    selectinload(TenantUser.direct_permissions),
                )
                .where(TenantUser.id == user.id, TenantUser.deleted_at.is_(None))
            )
            tu = (await tenant_session.execute(stmt)).scalar_one_or_none()
            if not tu:
                stmt_email = (
                    select(TenantUser)
                    .options(
                        selectinload(TenantUser.roles).selectinload(Role.permissions),
                        selectinload(TenantUser.direct_permissions),
                    )
                    .where(TenantUser.email == user.email, TenantUser.deleted_at.is_(None))
                )
                tu = (await tenant_session.execute(stmt_email)).scalar_one_or_none()

            if tu and tu.is_active:
                user_found_in_tenant = True
                for r in tu.roles:
                    if r.name == "admin":
                        actor_role_str = "admin"
                    elif not actor_role_str:
                        actor_role_str = r.name
                    for p in r.permissions:
                        try:
                            tenant_perms.add(Permission(p.name))
                        except ValueError:
                            tenant_perms.add(p.name)
                for p in tu.direct_permissions:
                    try:
                        tenant_perms.add(Permission(p.name))
                    except ValueError:
                        tenant_perms.add(p.name)
    except Exception as exc:
        logger.warning("Error loading tenant roles/permissions from '%s': %s", db_name, exc)

    if user_found_in_tenant and (actor_role_str is not None or len(tenant_perms) > 0):
        if actor_role_str == "admin":
            perms = ALL_PERMISSIONS
            actor_role = RoleEnum.ADMIN
        else:
            try:
                actor_role = RoleEnum(actor_role_str or "reviewer")
            except ValueError:
                actor_role = RoleEnum.DEVELOPER
            perms = frozenset(tenant_perms)

        return CurrentActor(
            user_id=user.id,
            email=user.email,
            is_super_admin=False,
            role=actor_role,
            tenant_id=tenant.id,
            tenant_slug=tenant.slug,
            permissions=perms,
            full_name=user.full_name,
        )

    # 6. Fallback to landlord membership if tenant user not mirrored or has no assigned roles yet
    membership = await MembershipService.get_membership(db, user.id, tenant.id)
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"User '{user.email}' is not a member of tenant '{tenant.slug}'.",
        )

    try:
        actor_role = RoleEnum(membership.role)
    except ValueError:
        actor_role = RoleEnum.REVIEWER

    perms = resolve_permissions(
        role=actor_role,
        is_super_admin=False,
        overrides=membership.permissions_override,
    )

    # Auto-sync role into tenant DB model_has_roles
    try:
        async for tenant_session in TenantDatabaseManager.get_tenant_session(db_name):
            role_obj = (
                await tenant_session.execute(select(Role).where(Role.name == actor_role.value))
            ).scalar_one_or_none()
            if role_obj:
                check_mr = (
                    await tenant_session.execute(
                        select(ModelHasRole).where(
                            ModelHasRole.role_id == role_obj.id,
                            ModelHasRole.model_id == user.id,
                            ModelHasRole.model_type == "User",
                        )
                    )
                ).scalar_one_or_none()
                if not check_mr:
                    tenant_session.add(
                        ModelHasRole(role_id=role_obj.id, model_type="User", model_id=user.id)
                    )
                    await tenant_session.commit()
    except Exception as exc:
        logger.debug("Could not auto-sync role to tenant DB: %s", exc)

    return CurrentActor(
        user_id=user.id,
        email=user.email,
        is_super_admin=False,
        role=actor_role,
        tenant_id=tenant.id,
        tenant_slug=tenant.slug,
        permissions=perms,
        full_name=user.full_name,
    )


async def get_current_platform_actor(
    user: User = Depends(get_current_user),
) -> CurrentActor:
    """
    Resolves authenticated actor on platform-level or user-scoped routes
    where a tenant subdomain is not mandatory (e.g. /auth/me).
    """
    return CurrentActor(
        user_id=user.id,
        email=user.email,
        is_super_admin=user.is_super_admin,
        role=RoleEnum.SUPER_ADMIN if user.is_super_admin else RoleEnum.REVIEWER,
        tenant_id=None,
        tenant_slug=None,
        permissions=ALL_PERMISSIONS if user.is_super_admin else frozenset(),
        full_name=user.full_name,
    )


def require_permission(*permissions: Permission):
    """
    FastAPI dependency factory enforcing that the current actor holds all specified permissions.
    """
    async def permission_checker(
        actor: CurrentActor = Depends(get_current_actor),
    ) -> CurrentActor:
        if actor.is_super_admin:
            return actor

        for perm in permissions:
            if not actor.has_permission(perm):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Insufficient permissions: requires '{perm.value}'",
                )
        return actor

    return permission_checker


def require_role(*roles: RoleEnum):
    """
    FastAPI dependency factory enforcing that the current actor possesses one of the specified roles.
    """
    async def role_checker(
        actor: CurrentActor = Depends(get_current_actor),
    ) -> CurrentActor:
        if actor.is_super_admin:
            return actor

        if actor.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Insufficient role: requires one of {[r.value for r in roles]}",
            )
        return actor

    return role_checker
