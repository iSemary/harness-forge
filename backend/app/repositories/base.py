from typing import Any, Generic, TypeVar
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crud import BaseCrudRepository
from app.core.query import TableListParams

ModelT = TypeVar("ModelT")


class BaseRepository(BaseCrudRepository[ModelT], Generic[ModelT]):
    """Base repository providing generic CRUD operations for a model.

    All module-level repositories should inherit from this class and set the
    `model` attribute (or pass it to the constructor). Data-access logic lives
    here; business logic lives in the service layer.

    Inherited from BaseCrudRepository:
        list_paginated, get_by_id, create, update, soft_delete,
        bulk_soft_delete, restore, force_delete
    """

    searchable_fields: tuple[str, ...] = ()
    sortable_fields: tuple[str, ...] = ("id", "created_at", "updated_at")
    filterable_fields: tuple[str, ...] = ()
    tenant_scoped: bool = True

    def __init__(self, model: type[ModelT]):
        super().__init__(model)

    async def count(
        self,
        db: AsyncSession,
        tenant_id: UUID | None = None,
        filters: dict[str, Any] | None = None,
    ) -> int:
        """Count records matching optional tenant scope and filters.

        Args:
            db: Async database session.
            tenant_id: Optional tenant ID for tenant-scoped counting.
            filters: Optional column -> value equality filters.

        Returns:
            Number of matching records.
        """
        stmt = select(self.model)
        if self.tenant_scoped and tenant_id is not None and hasattr(self.model, "tenant_id"):
            stmt = stmt.where(self.model.tenant_id == tenant_id)  # type: ignore[attr-defined]
        if hasattr(self.model, "deleted_at"):
            stmt = stmt.where(self.model.deleted_at.is_(None))  # type: ignore[attr-defined]
        for col_name, val in (filters or {}).items():
            if val is not None and val != "" and hasattr(self.model, col_name):
                stmt = stmt.where(getattr(self.model, col_name) == val)
        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = int((await db.execute(count_stmt)).scalar_one() or 0)
        return total

    async def exists(
        self,
        db: AsyncSession,
        record_id: UUID,
        tenant_id: UUID | None = None,
    ) -> bool:
        """Check whether a record exists by ID.

        Args:
            db: Async database session.
            record_id: UUID of the record to check.
            tenant_id: Optional tenant ID for tenant-scoped lookup.

        Returns:
            True if the record exists, False otherwise.
        """
        stmt = select(self.model).where(self.model.id == record_id)  # type: ignore[attr-defined]
        if self.tenant_scoped and tenant_id is not None and hasattr(self.model, "tenant_id"):
            stmt = stmt.where(self.model.tenant_id == tenant_id)  # type: ignore[attr-defined]
        if hasattr(self.model, "deleted_at"):
            stmt = stmt.where(self.model.deleted_at.is_(None))  # type: ignore[attr-defined]
        obj = (await db.execute(stmt)).scalar_one_or_none()
        return obj is not None