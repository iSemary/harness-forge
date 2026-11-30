import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.tenants.models import Tenant
from app.repositories.base import BaseRepository


class TenantRepository(BaseRepository[Tenant]):
    """Repository for Tenant persistence operations.

    Handles CRUD for tenant organizations in the landlord control-plane database.
    """

    def __init__(self):
        super().__init__(Tenant)
        self.tenant_scoped = False
        self.searchable_fields = ("name", "slug")
        self.sortable_fields = ("id", "name", "slug", "created_at", "updated_at")
        self.filterable_fields = ("is_active", "plan")

    async def get_by_slug(
        self,
        db: AsyncSession,
        slug: str,
    ) -> Tenant | None:
        """Retrieve a tenant by its slug.

        Args:
            db: Async database session.
            slug: Tenant slug to look up.

        Returns:
            Tenant instance if found, None otherwise.
        """
        stmt = select(Tenant).where(Tenant.slug == slug.lower())
        return (await db.execute(stmt)).scalar_one_or_none()


__all__ = ["TenantRepository"]