import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.memberships.models import PasswordResetToken, User
from app.modules.roles.landlord_models import LandlordModelHasRole, LandlordRole
from app.modules.tenants.models import TenantOwner
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    """Repository for Landlord User persistence operations.

    Handles CRUD for platform users in the landlord database. Users are not
    tenant-scoped at the repository level; tenant association is via TenantOwner.
    """

    def __init__(self):
        super().__init__(User)
        self.tenant_scoped = False
        self.searchable_fields = ("email", "full_name")
        self.sortable_fields = ("id", "email", "created_at", "updated_at")

    async def get_by_email(
        self,
        db: AsyncSession,
        email: str,
        tenant_id: uuid.UUID | None = None,
    ) -> User | None:
        """Retrieve a user by email.

        Args:
            db: Async database session.
            email: Email address to look up.
            tenant_id: Accepted for interface consistency (unused).

        Returns:
            User instance if found, None otherwise.
        """
        stmt = (
            select(User)
            .where(User.email == email.lower(), User.deleted_at.is_(None))
        )
        return (await db.execute(stmt)).scalar_one_or_none()

    async def get_by_email_with_roles(
        self,
        db: AsyncSession,
        email: str,
    ) -> User | None:
        """Retrieve a user by email with roles and permissions loaded.

        Args:
            db: Async database session.
            email: Email address to look up.

        Returns:
            User instance with roles/permissions if found, None otherwise.
        """
        stmt = (
            select(User)
            .options(
                selectinload(User.roles).selectinload(LandlordRole.permissions),
                selectinload(User.direct_permissions),
            )
            .where(User.email == email.lower(), User.deleted_at.is_(None))
        )
        return (await db.execute(stmt)).scalar_one_or_none()


class TenantOwnerRepository(BaseRepository[TenantOwner]):
    """Repository for TenantOwner persistence operations.

    Manages the association between platform users and tenant organizations.
    """

    def __init__(self):
        super().__init__(TenantOwner)
        self.tenant_scoped = False
        self.searchable_fields = ()
        self.sortable_fields = ("id", "created_at", "updated_at")

    async def get_owner(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        tenant_id: uuid.UUID,
    ) -> TenantOwner | None:
        """Retrieve an active tenant owner association by user and tenant.

        Args:
            db: Async database session.
            user_id: UUID of the user.
            tenant_id: UUID of the tenant.

        Returns:
            TenantOwner instance if found, None otherwise.
        """
        stmt = select(TenantOwner).where(
            TenantOwner.user_id == user_id,
            TenantOwner.tenant_id == tenant_id,
            TenantOwner.deleted_at.is_(None),
        )
        return (await db.execute(stmt)).scalar_one_or_none()

    async def list_by_tenant(
        self,
        db: AsyncSession,
        tenant_id: uuid.UUID,
    ) -> list[TenantOwner]:
        """List all active tenant owners for a tenant.

        Args:
            db: Async database session.
            tenant_id: UUID of the tenant.

        Returns:
            List of TenantOwner instances.
        """
        stmt = (
            select(TenantOwner)
            .where(
                TenantOwner.tenant_id == tenant_id,
                TenantOwner.deleted_at.is_(None),
            )
            .order_by(TenantOwner.created_at.desc())
        )
        return list((await db.execute(stmt)).scalars().all())


__all__ = ["UserRepository", "TenantOwnerRepository"]