import asyncio

from sqlalchemy import select

import app.models  # noqa: F401
from app.core.database import LandlordSessionLocal
from app.modules.tenants.models import Tenant
from app.modules.tenants.provisioner import TenantProvisioner


async def migrate_all_tenants() -> None:
    print("Checking and migrating all tenant databases registered in Landlord DB...")
    async with LandlordSessionLocal() as session:
        stmt = select(Tenant).where(Tenant.deleted_at.is_(None))
        tenants = (await session.execute(stmt)).scalars().all()

    for tenant in tenants:
        db_name = tenant.database or f"harnessforge_{tenant.slug.replace('-', '_')}"
        print(f"Provisioning / migrating tenant '{tenant.slug}' database: '{db_name}'...")
        await TenantProvisioner.ensure_database_exists(db_name)
        await TenantProvisioner.migrate_tenant_database(db_name)
        print(f"Tenant '{tenant.slug}' database migrated.")

    print(f"Completed migration for {len(tenants)} tenant databases.")


if __name__ == "__main__":
    asyncio.run(migrate_all_tenants())
