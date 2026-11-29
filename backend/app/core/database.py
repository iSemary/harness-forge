import uuid
from collections.abc import AsyncGenerator
from datetime import datetime

from sqlalchemy import DateTime, MetaData, Uuid, func
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.core.config import settings
from app.core.protected_databases import assert_tenant_target_db

# Enforce clean naming conventions for constraints and indexes
convention = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

metadata = MetaData(naming_convention=convention)
landlord_metadata = metadata
utilities_metadata = MetaData(naming_convention=convention)
tenant_metadata = MetaData(naming_convention=convention)


class LandlordBase(DeclarativeBase):
    metadata = landlord_metadata


class UtilitiesBase(DeclarativeBase):
    metadata = utilities_metadata


class TenantBase(DeclarativeBase):
    metadata = tenant_metadata


# Backward compatibility alias
Base = LandlordBase


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class TenantScopedMixin:
    """Mixin to enforce row-level tenant_id association on tenant-scoped tables."""
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid,
        index=True,
        nullable=False,
    )


class SoftDeleteMixin:
    """Mixin adding soft-delete support via deleted_at timestamp."""
    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        default=None,
        nullable=True,
        index=True,
    )


def get_database_url_for_name(db_name: str, sync: bool = False) -> str:
    """Derives a connection URL for a target database from Landlord base URL."""
    base_url = settings.LANDLORD_DATABASE_SYNC_URL if sync else settings.LANDLORD_DATABASE_URL
    if not base_url:
        base_url = settings.DATABASE_SYNC_URL if sync else settings.DATABASE_URL
    parsed = make_url(base_url)
    return parsed.set(database=db_name).render_as_string(hide_password=False)


# ==============================================================================
# Engines & Sessionmakers
# ==============================================================================

landlord_engine: AsyncEngine = create_async_engine(
    settings.LANDLORD_DATABASE_URL,
    echo=settings.DEBUG,
    future=True,
    pool_pre_ping=True,
)

utilities_engine: AsyncEngine = create_async_engine(
    settings.UTILITIES_DATABASE_URL,
    echo=settings.DEBUG,
    future=True,
    pool_pre_ping=True,
)

# Backward-compatible aliases
engine = landlord_engine

LandlordSessionLocal = async_sessionmaker(
    bind=landlord_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)
AsyncSessionLocal = LandlordSessionLocal

UtilitiesSessionLocal = async_sessionmaker(
    bind=utilities_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


class TenantDatabaseManager:
    """
    Manages connections and session pools for tenant databases.
    Implements pool caching, safe isolation validation, and test overrides.
    """
    _engines: dict[str, AsyncEngine] = {}
    _sessionmakers: dict[str, async_sessionmaker[AsyncSession]] = {}
    _engine_overrides: dict[str, AsyncEngine] = {}

    @classmethod
    def set_tenant_engine_override(cls, db_name: str, override_engine: AsyncEngine) -> None:
        """Allow test suites to inject an in-memory SQLite or mock engine for a tenant."""
        cls._engine_overrides[db_name] = override_engine
        cls._sessionmakers[db_name] = async_sessionmaker(
            bind=override_engine,
            class_=AsyncSession,
            expire_on_commit=False,
            autocommit=False,
            autoflush=False,
        )

    @classmethod
    def clear_tenant_engine_overrides(cls) -> None:
        """Clear test engine overrides."""
        cls._engine_overrides.clear()
        cls._sessionmakers.clear()

    @classmethod
    async def dispose_tenant(cls, db_name: str) -> None:
        """Dispose and evict cached engine and sessionmaker for a tenant."""
        cls._sessionmakers.pop(db_name, None)
        cls._engine_overrides.pop(db_name, None)
        eng = cls._engines.pop(db_name, None)
        if eng:
            await eng.dispose()

    @classmethod
    def get_tenant_engine(cls, db_name: str) -> AsyncEngine:
        """Retrieve or create an async engine for a specific tenant database."""
        if db_name in cls._engine_overrides:
            return cls._engine_overrides[db_name]

        assert_tenant_target_db(db_name)

        if db_name not in cls._engines:
            tenant_url = get_database_url_for_name(db_name, sync=False)
            cls._engines[db_name] = create_async_engine(
                tenant_url,
                echo=settings.DEBUG,
                future=True,
                pool_pre_ping=True,
            )
        return cls._engines[db_name]

    @classmethod
    def get_tenant_sessionmaker(cls, db_name: str) -> async_sessionmaker[AsyncSession]:
        """Retrieve or create an async sessionmaker for a specific tenant database."""
        if db_name in cls._sessionmakers:
            return cls._sessionmakers[db_name]

        eng = cls.get_tenant_engine(db_name)
        sm = async_sessionmaker(
            bind=eng,
            class_=AsyncSession,
            expire_on_commit=False,
            autocommit=False,
            autoflush=False,
        )
        cls._sessionmakers[db_name] = sm
        return sm

    @classmethod
    async def get_tenant_session(cls, db_name: str) -> AsyncGenerator[AsyncSession, None]:
        """Yield an async session for a tenant database."""
        sessionmaker_fn = cls.get_tenant_sessionmaker(db_name)
        async with sessionmaker_fn() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    @classmethod
    async def dispose_all(cls) -> None:
        """Dispose all cached tenant engines cleanly."""
        for eng in cls._engines.values():
            await eng.dispose()
        cls._engines.clear()
        cls._sessionmakers.clear()


# ==============================================================================
# FastAPI Dependencies
# ==============================================================================

async def get_landlord_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency for yielding an async session for Landlord control-plane DB."""
    async with LandlordSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


# Backward-compatible alias
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Default database dependency (defaults to Landlord)."""
    async for session in get_landlord_db():
        yield session


async def get_utilities_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency for yielding an async session for Utilities catalog DB."""
    async with UtilitiesSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def get_tenant_db_by_name(db_name: str) -> AsyncGenerator[AsyncSession, None]:
    """Yield a database session for a specific tenant database name."""
    async for session in TenantDatabaseManager.get_tenant_session(db_name):
        yield session
