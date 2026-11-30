import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.roles.models import ModelHasRole, Permission, Role
from app.modules.tenants.tenant_models import TenantUser
from app.repositories.base import BaseRepository


class RoleRepository(BaseRepository[Role]):
    """Repository for Role persistence operations.

    Handles tenant-scoped CRUD for Role entities following Spatie RBAC conventions.
    """

    def __init__(self):
        super().__init__(Role)
        self.tenant_scoped = True
        self.searchable_fields = ("name",)
        self.sortable_fields = ("id", "name", "created_at", "updated_at")
        self.filterable_fields = ("is_protected", "guard_name")

    async def get_by_name(
        self,
        db: AsyncSession,
        name: str,
        tenant_id: uuid.UUID | None = None,
    ) -> Role | None:
        """Retrieve a role by name within an optional tenant scope.

        Args:
            db: Async database session.
            name: Role name to look up.
            tenant_id: Optional tenant ID for tenant-scoped lookup.

        Returns:
            Role instance if found, None otherwise.
        """
        stmt = select(Role).where(Role.name == name, Role.deleted_at.is_(None))
        if self.tenant_scoped and tenant_id is not None and hasattr(Role, "tenant_id"):
            stmt = stmt.where(Role.tenant_id == tenant_id)  # type: ignore[attr-defined]
        return (await db.execute(stmt)).scalar_one_or_none()

    async def list_with_permissions(
        self,
        db: AsyncSession,
        tenant_id: uuid.UUID | None = None,
    ) -> list[Role]:
        """List roles eagerly loading their permissions.

        Args:
            db: Async database session.
            tenant_id: Optional tenant ID for tenant-scoped listing.

        Returns:
            List of Role instances with permissions loaded.
        """
        from sqlalchemy.orm import selectinload

        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .where(Role.deleted_at.is_(None))
        )
        if self.tenant_scoped and tenant_id is not None and hasattr(Role, "tenant_id"):
            stmt = stmt.where(Role.tenant_id == tenant_id)  # type: ignore[attr-defined]
        stmt = stmt.order_by(Role.created_at.desc())
        return list((await db.execute(stmt)).scalars().all())


class TenantUserRepository(BaseRepository[TenantUser]):
    """Repository for TenantUser persistence operations.

    Handles tenant-scoped CRUD for workspace users. TenantUser lives in the
    tenant database so no additional tenant_id filtering is applied here.
    """

    def __init__(self):
        super().__init__(TenantUser)
        self.tenant_scoped = False
        self.searchable_fields = ("email", "full_name")
        self.sortable_fields = ("id", "email", "created_at", "updated_at")

    async def get_by_email(
        self,
        db: AsyncSession,
        email: str,
        tenant_id: uuid.UUID | None = None,
    ) -> TenantUser | None:
        """Retrieve a tenant user by email.

        Args:
            db: Async database session.
            email: Email address to look up.
            tenant_id: Accepted for interface consistency (unused; tenant DB is isolated).

        Returns:
            TenantUser instance if found, None otherwise.
        """
        stmt = select(TenantUser).where(
            TenantUser.email == email.lower().strip(),
            TenantUser.deleted_at.is_(None),
        )
        return (await db.execute(stmt)).scalar_one_or_none()

    async def list_with_roles_and_permissions(
        self,
        db: AsyncSession,
        tenant_id: uuid.UUID | None = None,
    ) -> list[TenantUser]:
        """List tenant users eagerly loading roles and direct permissions.

        Args:
            db: Async database session.
            tenant_id: Accepted for interface consistency (unused; tenant DB is isolated).

        Returns:
            List of TenantUser instances with roles and permissions loaded.
        """
        from sqlalchemy.orm import selectinload

        from app.modules.roles.models import Role, Permission

        stmt = (
            select(TenantUser)
            .options(
                selectinload(TenantUser.roles).selectinload(Role.permissions),
                selectinload(TenantUser.direct_permissions),
            )
            .where(TenantUser.deleted_at.is_(None))
            .order_by(TenantUser.created_at.desc())
        )
        return list((await db.execute(stmt)).scalars().all())


__all__ = ["RoleRepository", "TenantUserRepository"]