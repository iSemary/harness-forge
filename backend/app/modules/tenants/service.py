import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.modules.tenants.models import Tenant
from app.modules.tenants.schemas import TenantCreate


class TenantService:
    @staticmethod
    async def get_by_id(db: AsyncSession, tenant_id: uuid.UUID) -> Tenant | None:
        stmt = select(Tenant).where(Tenant.id == tenant_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def get_by_slug(db: AsyncSession, slug: str) -> Tenant | None:
        stmt = select(Tenant).where(Tenant.slug == slug.lower())
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def create(db: AsyncSession, data: TenantCreate) -> Tenant:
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

    @staticmethod
    async def list_tenants(
        db: AsyncSession, skip: int = 0, limit: int = 100
    ) -> list[Tenant]:
        stmt = select(Tenant).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
