import uuid
from collections.abc import Callable
from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_optional_tenant
from app.core.database import get_db
from app.modules.memberships.models import User
from app.modules.memberships.service import MembershipService
from app.modules.tenants.models import Tenant
from app.modules.tenants.service import TenantService
from app.security.permissions import (
    ALL_PERMISSIONS,
    Permission,
    RoleEnum,
    resolve_permissions,
)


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
    permissions: frozenset[Permission]

    def has_permission(self, permission: Permission | str) -> bool:
        if self.is_super_admin:
            return True
        perm = Permission(permission) if isinstance(permission, str) else permission
        return perm in self.permissions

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
    tenant: Tenant | None = None

    # 1. First attempt to resolve tenant from Host subdomain
    tenant = await get_optional_tenant(request, db)

    # 2. Check X-Tenant-Slug header or hf_tenant_slug cookie (for localhost dev / direct API clients)
    if not tenant:
        x_tenant_slug = request.headers.get("x-tenant-slug") or request.cookies.get("hf_tenant_slug")
        if x_tenant_slug:
            t = await TenantService.get_by_slug(db, x_tenant_slug.strip().lower())
            if t and t.is_active:
                tenant = t

    # 3. Check X-Tenant-ID header (for direct API / CLI clients)
    if not tenant:
        x_tenant_id = request.headers.get("x-tenant-id")
        if x_tenant_id:
            try:
                t_uuid = uuid.UUID(x_tenant_id)
                tenant = await TenantService.get_by_id(db, t_uuid)
            except ValueError:
                pass

    # 4. In DEBUG mode on localhost/127.0.0.1 without subdomain, fallback to 'demo' tenant
    if not tenant:
        from app.core.config import settings
        host = (request.headers.get("host") or "").split(":")[0].lower()
        if settings.DEBUG and host in ("localhost", "127.0.0.1"):
            t = await TenantService.get_by_slug(db, "demo")
            if t and t.is_active:
                tenant = t

    # 3. Handle super_admin actorRuntime Engine: v0.1.0-alpha · Apache 2.0

    if user.is_super_admin:
        return CurrentActor(
            user_id=user.id,
            email=user.email,
            is_super_admin=True,
            role=RoleEnum.SUPER_ADMIN,
            tenant_id=tenant.id if tenant else None,
            tenant_slug=tenant.slug if tenant else None,
            permissions=ALL_PERMISSIONS,
        )

    # 4. For regular users, a tenant must be resolved for tenant-scoped operations
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A tenant subdomain or X-Tenant-ID header is required for this request.",
        )

    # 5. Verify tenant membership
    membership = await MembershipService.get_membership(db, user.id, tenant.id)
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"User '{user.email}' is not a member of tenant '{tenant.slug}'.",
        )

    # 6. Parse role and resolve permissions
    try:
        actor_role = RoleEnum(membership.role)
    except ValueError:
        actor_role = RoleEnum.REVIEWER

    perms = resolve_permissions(
        role=actor_role,
        is_super_admin=False,
        overrides=membership.permissions_override,
    )

    return CurrentActor(
        user_id=user.id,
        email=user.email,
        is_super_admin=False,
        role=actor_role,
        tenant_id=tenant.id,
        tenant_slug=tenant.slug,
        permissions=perms,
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
