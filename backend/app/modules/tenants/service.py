import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.modules.tenants.models import Tenant
from app.modules.tenants.repositories import TenantRepository
from app.modules.tenants.schemas import TenantCreate

_tenant_repo = TenantRepository()


class TenantService:
    """Application service for tenant organization operations.

    Delegates data access to TenantRepository.
    """

    @classmethod
    async def get_by_id(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
    ) -> Tenant | None:
        """Retrieve a tenant by its ID.

        Args:
            db: Async database session.
            tenant_id: UUID of the tenant to fetch.

        Returns:
            Tenant instance if found, None otherwise.
        """
        return await _tenant_repo.get_by_id(db, tenant_id)

    @classmethod
    async def get_by_slug(
        cls,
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
        return await _tenant_repo.get_by_slug(db, slug)

    @classmethod
    async def create(
        cls,
        db: AsyncSession,
        data: TenantCreate,
    ) -> Tenant:
        """Create a new tenant organization.

        Args:
            db: Async database session.
            data: Tenant creation payload.

        Returns:
            Created Tenant instance.
        """
        db_name = data.database or f"{settings.TENANT_DB_PREFIX}{data.slug.lower().replace('-', '_')}"
        tenant = Tenant(
            name=data.name,
            slug=data.slug.lower(),
            database=db_name,
            plan=data.plan or "starter",
            is_active=data.is_active if data.is_active is not None else True,
            settings=data.settings or {},
        )
        db.add(tenant)
        await db.flush()
        await db.refresh(tenant)
        return tenant

    @classmethod
    async def list_tenants(
        cls,
        db: AsyncSession,
        skip: int = 0,
        limit: int = 100,
    ) -> list[Tenant]:
        """List tenants with pagination.

        Args:
            db: Async database session.
            skip: Number of records to offset.
            limit: Maximum number of records to return.

        Returns:
            List of Tenant instances.
        """
        from app.core.query import TableListParams

        params = TableListParams(
            page=(skip // limit) + 1 if limit > 0 else 1,
            per_page=limit,
            return_all=False,
        )
        rows, _ = await _tenant_repo.list_paginated(db, None, params)
        return rows
