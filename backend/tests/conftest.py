import asyncio
import uuid

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

import app.models  # Ensures all ORM models are registered
from app.api.deps import get_request_db, get_tenant_db
from app.core.database import (
    LandlordBase,
    TenantBase,
    TenantDatabaseManager,
    UtilitiesBase,
    get_db,
    get_landlord_db,
    get_utilities_db,
)
from app.core.security import hash_password
from app.main import app
from app.modules.localization.service import LocalizationService
from app.modules.memberships.models import Membership, User
from app.modules.models.service import AIModelService
from app.modules.tenants.models import Tenant

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

test_engine = create_async_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestingSessionLocal = async_sessionmaker(
    bind=test_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


@pytest_asyncio.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(autouse=True)
async def setup_db():
    import app.core.database as core_db
    orig_landlord = core_db.LandlordSessionLocal
    orig_utilities = core_db.UtilitiesSessionLocal
    core_db.LandlordSessionLocal = TestingSessionLocal
    core_db.UtilitiesSessionLocal = TestingSessionLocal

    # Register test engine override for TenantDatabaseManager
    TenantDatabaseManager.set_tenant_engine_override("harnessforge_demo", test_engine)
    TenantDatabaseManager.set_tenant_engine_override("harnessforge_tenant_demo", test_engine)

    async with test_engine.begin() as conn:
        await conn.run_sync(LandlordBase.metadata.create_all)
        await conn.run_sync(UtilitiesBase.metadata.create_all)
        await conn.run_sync(TenantBase.metadata.create_all)

    # Seed baseline tenant, users, and catalog for testing
    async with TestingSessionLocal() as session:
        tenant = Tenant(
            id=uuid.uuid4(),
            name="Demo Organization",
            slug="demo",
            database="harnessforge_demo",
            plan="starter",
            is_active=True,
            settings={},
        )
        session.add(tenant)

        user = User(
            id=uuid.uuid4(),
            email="test@harness-forge.test",
            full_name="Tester",
            hashed_password=hash_password("Password123!"),
            is_active=True,
            is_super_admin=False,
        )
        session.add(user)
        await session.flush()

        membership = Membership(
            id=uuid.uuid4(),
            user_id=user.id,
            tenant_id=tenant.id,
            role="admin",
        )
        session.add(membership)

        super_admin = User(
            id=uuid.uuid4(),
            email="admin@harness-forge.test",
            full_name="Platform Owner",
            hashed_password=hash_password("Password123!"),
            is_active=True,
            is_super_admin=True,
        )
        session.add(super_admin)
        await session.flush()

        from app.modules.roles.landlord_seeder import LandlordRolePermissionSeeder
        await LandlordRolePermissionSeeder.seed(session)
        from app.modules.roles.landlord_models import LandlordModelHasRole, LandlordRole

        sr_stmt = select(LandlordRole).where(LandlordRole.name == "super_admin")
        sr = (await session.execute(sr_stmt)).scalar_one_or_none()
        if sr:
            has_mr = (await session.execute(
                select(LandlordModelHasRole).where(
                    LandlordModelHasRole.role_id == sr.id,
                    LandlordModelHasRole.model_id == super_admin.id,
                    LandlordModelHasRole.model_type == "User",
                )
            )).scalar_one_or_none()
            if not has_mr:
                session.add(LandlordModelHasRole(role_id=sr.id, model_type="User", model_id=super_admin.id))

        await LocalizationService.ensure_seeded(session)
        await AIModelService.ensure_default_models_seeded(session)
        from app.modules.cloud_connectors.catalog_service import ConnectorCatalogService
        await ConnectorCatalogService.ensure_default_connectors_seeded(session)
        from app.modules.roles.seeder import RolePermissionSeeder
        await RolePermissionSeeder.seed(session)

        await session.commit()

    yield

    try:
        from app.workers.tasks import wait_for_background_tasks
        await wait_for_background_tasks()
    except Exception:
        pass

    async with test_engine.begin() as conn:
        await conn.run_sync(TenantBase.metadata.drop_all)
        await conn.run_sync(UtilitiesBase.metadata.drop_all)
        await conn.run_sync(LandlordBase.metadata.drop_all)

    TenantDatabaseManager.clear_tenant_engine_overrides()
    await test_engine.dispose()
    core_db.LandlordSessionLocal = orig_landlord
    core_db.UtilitiesSessionLocal = orig_utilities


async def override_get_db():
    async with TestingSessionLocal() as session:
        yield session


async def override_get_utilities_db():
    async with TestingSessionLocal() as session:
        yield session


async def override_get_tenant_db():
    async with TestingSessionLocal() as session:
        yield session


async def override_get_request_db():
    async with TestingSessionLocal() as session:
        yield session


app.dependency_overrides[get_db] = override_get_db
app.dependency_overrides[get_landlord_db] = override_get_db
app.dependency_overrides[get_utilities_db] = override_get_utilities_db
app.dependency_overrides[get_tenant_db] = override_get_tenant_db
app.dependency_overrides[get_request_db] = override_get_request_db


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
