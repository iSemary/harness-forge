import asyncio
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import app.models  # Ensure core SQLAlchemy models are registered
from app.core.database import Base, engine, AsyncSessionLocal
from app.core.security import hash_password
from app.modules.tenants.models import Tenant
from app.modules.memberships.models import User, Membership


async def seed() -> None:
    print("🌱 Initializing core schema and seeding database...")
    # Ensure core tables exist
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        # 1. Create or get Demo tenant
        stmt = select(Tenant).where(Tenant.slug == "demo")
        res = await session.execute(stmt)
        demo_tenant = res.scalar_one_or_none()
        if not demo_tenant:
            demo_tenant = Tenant(
                name="Demo Organization",
                slug="demo",
                plan="pro",
                is_active=True,
                settings={"tier": "enterprise"},
            )
            session.add(demo_tenant)
            await session.flush()
            print("✓ Created 'demo' tenant")

        # 2. Create or get Admin user
        stmt = select(User).where(User.email == "admin@harness-forge.test")
        res = await session.execute(stmt)
        admin_user = res.scalar_one_or_none()
        if not admin_user:
            admin_user = User(
                email="admin@harness-forge.test",
                full_name="System Admin",
                hashed_password=hash_password("Password123!"),
                is_active=True,
                is_superuser=True,
            )
            session.add(admin_user)
            await session.flush()
            print("✓ Created default admin user (admin@harness-forge.test / Password123!)")

        # 3. Create Memberships
        for t in [demo_tenant]:
            stmt = select(Membership).where(
                Membership.user_id == admin_user.id,
                Membership.tenant_id == t.id,
            )
            res = await session.execute(stmt)
            if not res.scalar_one_or_none():
                m = Membership(
                    user_id=admin_user.id,
                    tenant_id=t.id,
                    role="owner",
                )
                session.add(m)
                print(f"✓ Added admin to tenant '{t.slug}' as owner")

        await session.commit()
        print("✅ Core seeding completed successfully.")


if __name__ == "__main__":
    asyncio.run(seed())
