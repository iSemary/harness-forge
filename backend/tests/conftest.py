import asyncio
import uuid
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import StaticPool

import app.models  # Ensures all ORM models are registered
from app.main import app
from app.core.database import Base, get_db
from app.core.security import hash_password
from app.modules.tenants.models import Tenant
from app.modules.memberships.models import User, Membership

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
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Seed baseline tenant and user for testing
    async with TestingSessionLocal() as session:
        tenant = Tenant(
            id=uuid.uuid4(),
            name="Demo Organization",
            slug="demo",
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
            is_superuser=False,
        )
        session.add(user)
        await session.flush()

        membership = Membership(
            id=uuid.uuid4(),
            user_id=user.id,
            tenant_id=tenant.id,
            role="owner",
        )
        session.add(membership)
        await session.commit()

    yield

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


async def override_get_db():
    async with TestingSessionLocal() as session:
        yield session


app.dependency_overrides[get_db] = override_get_db


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
