import logging
import time
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import settings
from app.core.database import TenantBase, TenantDatabaseManager
from app.core.protected_databases import (
    assert_tenant_target_db,
    generate_tenant_db_name,
)

logger = logging.getLogger(__name__)


class TenantProvisioner:
    """
    Automates PostgreSQL database provisioning for tenant workspaces:
    - Safe database creation via admin connection
    - Schema migration via TenantBase metadata
    - Database health diagnostics
    """

    @classmethod
    async def ensure_database_exists(cls, db_name: str) -> bool:
        """
        Connects via POSTGRES_ADMIN_DATABASE_URL with AUTOCOMMIT isolation to verify or create
        the target tenant database. Returns True if database was created or already existed.
        """
        assert_tenant_target_db(db_name)

        admin_url = settings.POSTGRES_ADMIN_DATABASE_URL
        if not admin_url or "sqlite" in admin_url:
            # SQLite does not support CREATE DATABASE
            return True

        admin_engine = create_async_engine(
            admin_url,
            isolation_level="AUTOCOMMIT",
        )
        try:
            async with admin_engine.connect() as conn:
                check_result = await conn.execute(
                    text("SELECT 1 FROM pg_database WHERE datname = :dbname"),
                    {"dbname": db_name},
                )
                exists = check_result.scalar() is not None
                if not exists:
                    # Identifier is guaranteed safe by assert_tenant_target_db
                    await conn.execute(text(f'CREATE DATABASE "{db_name}"'))
                return True
        finally:
            await admin_engine.dispose()

    @classmethod
    async def drop_tenant_database(cls, db_name: str) -> bool:
        """
        Connects via POSTGRES_ADMIN_DATABASE_URL with AUTOCOMMIT isolation to terminate
        active connections and drop the specified tenant database.
        """
        assert_tenant_target_db(db_name)
        await TenantDatabaseManager.dispose_tenant(db_name)

        admin_url = settings.POSTGRES_ADMIN_DATABASE_URL
        if not admin_url or "sqlite" in admin_url:
            return True

        admin_engine = create_async_engine(
            admin_url,
            isolation_level="AUTOCOMMIT",
        )
        try:
            async with admin_engine.connect() as conn:
                await conn.execute(
                    text(
                        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                        "WHERE datname = :dbname AND pid <> pg_backend_pid()"
                    ),
                    {"dbname": db_name},
                )
                await conn.execute(text(f'DROP DATABASE IF EXISTS "{db_name}"'))
                return True
        finally:
            await admin_engine.dispose()

    @classmethod
    async def migrate_tenant_database(cls, db_name: str) -> None:
        """
        Applies tenant database schema tables via TenantBase.metadata.
        """
        assert_tenant_target_db(db_name)
        engine = TenantDatabaseManager.get_tenant_engine(db_name)
        async with engine.begin() as conn:
            if conn.dialect.name == "postgresql":
                ext_check = await conn.execute(
                    text("SELECT 1 FROM pg_available_extensions WHERE name = 'vector';")
                )
                if ext_check.scalar_one_or_none():
                    await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
            # Create all tables first
            await conn.run_sync(TenantBase.metadata.create_all)

            if conn.dialect.name == "postgresql":
                # Migration adjustments for existing tenant schemas
                await conn.execute(
                    text("ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;")
                )
                await conn.execute(text("ALTER TABLE users DROP COLUMN IF EXISTS is_super_admin;"))
                await conn.execute(text("DROP TABLE IF EXISTS memberships CASCADE;"))
                await conn.execute(text("DROP INDEX IF EXISTS ix_roles_name;"))
                await conn.execute(
                    text("CREATE UNIQUE INDEX IF NOT EXISTS ix_roles_name ON roles (name) WHERE deleted_at IS NULL;")
                )
                await conn.execute(
                    text("ALTER TABLE kb_documents ADD COLUMN IF NOT EXISTS embedding_model_name VARCHAR(128);")
                )
                await conn.execute(
                    text(
                        "CREATE UNIQUE INDEX IF NOT EXISTS uq_workspace_connections_tenant_provider_name "
                        "ON workspace_connections (tenant_id, provider, display_name) WHERE deleted_at IS NULL;"
                    )
                )

        # Seed default roles, permissions, and assign roles to users
        from app.modules.roles.seeder import RolePermissionSeeder
        async for session in TenantDatabaseManager.get_tenant_session(db_name):
            await RolePermissionSeeder.seed(session)

    @classmethod
    async def provision_tenant_database(cls, slug: str) -> str:
        """
        Full orchestration of tenant database provisioning:
        1. Derives safe database name from slug.
        2. Ensures database exists on PostgreSQL server.
        3. Migrates TenantBase schema tables.
        4. Returns the provisioned database name.
        """
        db_name = generate_tenant_db_name(slug)
        await cls.ensure_database_exists(db_name)
        await cls.migrate_tenant_database(db_name)
        return db_name

    @classmethod
    async def get_tenant_database_health(cls, db_name: str) -> dict[str, Any]:
        """Runs a diagnostic ping against the specified tenant database."""
        assert_tenant_target_db(db_name)
        start = time.perf_counter()
        async for session in TenantDatabaseManager.get_tenant_session(db_name):
            result = await session.execute(text("SELECT 1"))
            val = result.scalar()
            latency = (time.perf_counter() - start) * 1000
            return {
                "database": db_name,
                "status": "healthy" if val == 1 else "unhealthy",
                "latency_ms": round(latency, 2),
            }
        return {"database": db_name, "status": "unknown"}
