import uuid
from typing import Optional, List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.tenants.models import Tenant
from app.modules.tenants.schemas import TenantCreate, TenantUpdate


class TenantService:
    @staticmethod
    async def get_by_id(db: AsyncSession, tenant_id: uuid.UUID) -> Optional[Tenant]:
        stmt = select(Tenant).where(Tenant.id == tenant_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def get_by_slug(db: AsyncSession, slug: str) -> Optional[Tenant]:
        stmt = select(Tenant).where(Tenant.slug == slug.lower())
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def create(db: AsyncSession, data: TenantCreate) -> Tenant:
        tenant = Tenant(
            name=data.name,
            slug=data.slug.lower(),
            plan=data.plan or "starter",
        )
        db.add(tenant)
        await db.flush()
        await db.refresh(tenant)
        return tenant

    @staticmethod
    async def list_tenants(
        db: AsyncSession, skip: int = 0, limit: int = 100
    ) -> List[Tenant]:
        stmt = select(Tenant).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())
