import asyncio

from sqlalchemy import inspect, select, text

import app.models  # noqa: F401
from app.core.database import LandlordBase, LandlordSessionLocal, landlord_engine
from app.modules.roles.landlord_models import LandlordModelHasRole, LandlordRole
from app.modules.roles.landlord_seeder import LandlordRolePermissionSeeder


async def migrate_landlord() -> None:
    print("Migrating harnessforge_landlord database to Spatie RBAC & tenant_owners...")

    async with landlord_engine.begin() as conn:
        # 1. Create tables if not existing
        await conn.run_sync(LandlordBase.metadata.create_all)

        # 2. Check if memberships table exists
        def check_memberships(sync_conn):
            insp = inspect(sync_conn)
            return "memberships" in insp.get_table_names()

        has_memberships = await conn.run_sync(check_memberships)
        if has_memberships:
            print("Migrating rows from memberships table to tenant_owners...")
            await conn.execute(text("""
                INSERT INTO tenant_owners (
                    id, tenant_id, user_id, role, status, permissions_override, created_at, updated_at
                )
                SELECT id, tenant_id, user_id, role, 'active', permissions_override, created_at, updated_at
                FROM memberships
                ON CONFLICT (tenant_id, user_id) DO NOTHING;
            """))
            await conn.execute(text("DROP TABLE IF EXISTS memberships CASCADE;"))
            print("Dropped legacy memberships table from harnessforge_landlord.")

        # 3. Check if is_super_admin column exists in users
        def check_is_super_admin(sync_conn):
            insp = inspect(sync_conn)
            cols = [c["name"] for c in insp.get_columns("users")]
            return "is_super_admin" in cols

        has_super_admin_col = await conn.run_sync(check_is_super_admin)

    # 4. Seed Landlord roles and permissions
    async with LandlordSessionLocal() as session:
        print("Seeding canonical Landlord roles and permissions...")
        await LandlordRolePermissionSeeder.seed(session)

        # If is_super_admin column was present, assign super_admin role
        if has_super_admin_col:
            super_admin_role = (
                await session.execute(select(LandlordRole).where(LandlordRole.name == "super_admin"))
            ).scalar_one_or_none()
            if super_admin_role:
                # Query users where is_super_admin was true
                raw_users = await session.execute(text("SELECT id FROM users WHERE is_super_admin = true;"))
                for row in raw_users.fetchall():
                    u_id = row[0]
                    check_mr = (
                        await session.execute(
                            select(LandlordModelHasRole).where(
                                LandlordModelHasRole.role_id == super_admin_role.id,
                                LandlordModelHasRole.model_id == u_id,
                                LandlordModelHasRole.model_type == "User",
                            )
                        )
                    ).scalar_one_or_none()
                    if not check_mr:
                        session.add(
                            LandlordModelHasRole(
                                role_id=super_admin_role.id,
                                model_type="User",
                                model_id=u_id,
                            )
                        )
                await session.commit()
                print("Assigned super_admin role to users previously marked as is_super_admin.")

    # 5. Drop is_super_admin column from users
    if has_super_admin_col:
        async with landlord_engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users DROP COLUMN IF EXISTS is_super_admin;"))
            print("Dropped is_super_admin column from harnessforge_landlord.users.")

    print("harnessforge_landlord migration completed successfully!")


if __name__ == "__main__":
    asyncio.run(migrate_landlord())
