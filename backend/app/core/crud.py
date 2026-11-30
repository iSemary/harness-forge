import uuid
from datetime import UTC, datetime
from typing import Any, Generic, TypeVar

from fastapi import HTTPException, status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.query import TableListParams
from app.modules.audit.models import ActivityLog
from app.security.tenant_context import current_request_meta

ModelT = TypeVar("ModelT")

REDACTED_KEYS = {
    "password",
    "hashed_password",
    "token",
    "refresh_token",
    "secret",
    "client_secret",
    "api_key",
    "byok_key",
    "x-llm-api-key",
    "llm_key",
    "cred",
    "credential",
    "credentials",
    "service_account",
    "private_key",
    "access_key",
    "secret_access_key",
}


def _redact_dict(data: dict[str, Any] | None) -> dict[str, Any] | None:
    if not data or not isinstance(data, dict):
        return data
    redacted = {}
    for k, v in data.items():
        if any(rk in k.lower() for rk in REDACTED_KEYS):
            redacted[k] = "********"
        elif isinstance(v, dict):
            redacted[k] = _redact_dict(v)
        else:
            redacted[k] = v
    return redacted


async def record_activity(
    db: AsyncSession,
    *,
    tenant_id: uuid.UUID | None = None,
    actor_id: uuid.UUID | None = None,
    actor_email: str,
    auditable_type: str,
    auditable_id: uuid.UUID | str,
    event: str,
    actor_name: str | None = None,
    old_values: dict[str, Any] | None = None,
    new_values: dict[str, Any] | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
    url: str | None = None,
) -> ActivityLog:
    req_meta = current_request_meta.get() or {}
    resolved_ip = ip_address or req_meta.get("ip_address")
    resolved_ua = user_agent or req_meta.get("user_agent")
    resolved_url = url or req_meta.get("url")

    log = ActivityLog(
        tenant_id=tenant_id,
        actor_id=actor_id,
        actor_name=actor_name,
        actor_email=actor_email,
        auditable_type=auditable_type,
        auditable_id=str(auditable_id),
        event=event,
        old_values=_redact_dict(old_values),
        new_values=_redact_dict(new_values),
        ip_address=resolved_ip,
        user_agent=resolved_ua,
        url=resolved_url,
    )
    db.add(log)
    await db.flush()
    return log


class BaseCrudRepository(Generic[ModelT]):
    model: type[ModelT]
    searchable_fields: tuple[str, ...] = ()
    sortable_fields: tuple[str, ...] = ("id", "created_at", "updated_at")
    filterable_fields: tuple[str, ...] = ()
    tenant_scoped: bool = True

    def __init__(self, model: type[ModelT]):
        self.model = model

    def _base_stmt(self, tenant_id: uuid.UUID | None, params: TableListParams):
        stmt = select(self.model)
        if self.tenant_scoped and tenant_id is not None and hasattr(self.model, "tenant_id"):
            stmt = stmt.where(self.model.tenant_id == tenant_id)  # type: ignore[attr-defined]

        if hasattr(self.model, "deleted_at"):
            deleted_col = self.model.deleted_at  # type: ignore[attr-defined]
            if params.trashed == "only":
                stmt = stmt.where(deleted_col.is_not(None))
            elif params.trashed == "without":
                stmt = stmt.where(deleted_col.is_(None))

        if params.search and self.searchable_fields:
            term = f"%{params.search}%"
            clauses = [
                getattr(self.model, field).ilike(term)
                for field in self.searchable_fields
                if hasattr(self.model, field)
            ]
            if clauses:
                stmt = stmt.where(or_(*clauses))

        if params.date_from and hasattr(self.model, "created_at"):
            stmt = stmt.where(self.model.created_at >= params.date_from)  # type: ignore[attr-defined]
        if params.date_to and hasattr(self.model, "created_at"):
            stmt = stmt.where(self.model.created_at <= params.date_to)  # type: ignore[attr-defined]

        for f_key in self.filterable_fields:
            val = params.filters.get(f_key)
            if val is not None and val != "" and hasattr(self.model, f_key):
                col = getattr(self.model, f_key)
                if val.lower() in ("true", "false") and str(col.type) == "BOOLEAN":
                    stmt = stmt.where(col == (val.lower() == "true"))
                else:
                    stmt = stmt.where(col == val)

        return stmt

    async def list_paginated(
        self,
        db: AsyncSession,
        tenant_id: uuid.UUID | None,
        params: TableListParams,
    ) -> tuple[list[ModelT], int]:
        stmt = self._base_stmt(tenant_id, params)

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = int((await db.execute(count_stmt)).scalar_one() or 0)

        sort_field = (
            params.sort_by
            if params.sort_by and params.sort_by in self.sortable_fields and hasattr(self.model, params.sort_by)
            else "created_at"
        )
        sort_col = getattr(self.model, sort_field)
        order_expr = asc(sort_col) if params.sort_direction == "asc" else desc(sort_col)
        stmt = stmt.order_by(order_expr)

        if not params.return_all and params.per_page > 0:
            offset = (params.page - 1) * params.per_page
            stmt = stmt.offset(offset).limit(params.per_page)

        rows = list((await db.execute(stmt)).scalars().all())
        return rows, total

    async def get_by_id(
        self,
        db: AsyncSession,
        record_id: uuid.UUID,
        tenant_id: uuid.UUID | None = None,
        include_trashed: bool = True,
    ) -> ModelT:
        stmt = select(self.model).where(self.model.id == record_id)  # type: ignore[attr-defined]
        if self.tenant_scoped and tenant_id is not None and hasattr(self.model, "tenant_id"):
            stmt = stmt.where(self.model.tenant_id == tenant_id)  # type: ignore[attr-defined]
        if not include_trashed and hasattr(self.model, "deleted_at"):
            stmt = stmt.where(self.model.deleted_at.is_(None))  # type: ignore[attr-defined]
        obj = (await db.execute(stmt)).scalar_one_or_none()
        if not obj:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found")
        return obj

    async def create(
        self,
        db: AsyncSession,
        data: dict[str, Any],
        tenant_id: uuid.UUID | None = None,
    ) -> ModelT:
        payload = dict(data)
        if self.tenant_scoped and tenant_id is not None and hasattr(self.model, "tenant_id"):
            payload["tenant_id"] = tenant_id
        obj = self.model(**payload)
        db.add(obj)
        await db.flush()
        await db.refresh(obj)
        return obj

    async def update(
        self,
        db: AsyncSession,
        record_id: uuid.UUID,
        data: dict[str, Any],
        tenant_id: uuid.UUID | None = None,
    ) -> tuple[ModelT, dict[str, Any]]:
        obj = await self.get_by_id(db, record_id, tenant_id=tenant_id, include_trashed=False)
        old_values: dict[str, Any] = {}
        for k, v in data.items():
            if hasattr(obj, k):
                old_values[k] = getattr(obj, k)
                setattr(obj, k, v)
        await db.flush()
        await db.refresh(obj)
        return obj, old_values

    async def soft_delete(
        self,
        db: AsyncSession,
        record_id: uuid.UUID,
        tenant_id: uuid.UUID | None = None,
    ) -> ModelT:
        obj = await self.get_by_id(db, record_id, tenant_id=tenant_id, include_trashed=False)
        if hasattr(obj, "deleted_at"):
            obj.deleted_at = datetime.now(UTC)  # type: ignore[attr-defined]
            await db.flush()
        else:
            await db.delete(obj)
            await db.flush()
        return obj

    async def bulk_soft_delete(
        self,
        db: AsyncSession,
        ids: list[uuid.UUID],
        tenant_id: uuid.UUID | None = None,
    ) -> int:
        stmt = select(self.model).where(self.model.id.in_(ids))  # type: ignore[attr-defined]
        if self.tenant_scoped and tenant_id is not None and hasattr(self.model, "tenant_id"):
            stmt = stmt.where(self.model.tenant_id == tenant_id)  # type: ignore[attr-defined]
        if hasattr(self.model, "deleted_at"):
            stmt = stmt.where(self.model.deleted_at.is_(None))  # type: ignore[attr-defined]
        rows = list((await db.execute(stmt)).scalars().all())
        now = datetime.now(UTC)
        for row in rows:
            if hasattr(row, "deleted_at"):
                row.deleted_at = now  # type: ignore[attr-defined]
            else:
                await db.delete(row)
        await db.flush()
        return len(rows)

    async def restore(
        self,
        db: AsyncSession,
        record_id: uuid.UUID,
        tenant_id: uuid.UUID | None = None,
    ) -> ModelT:
        obj = await self.get_by_id(db, record_id, tenant_id=tenant_id, include_trashed=True)
        if hasattr(obj, "deleted_at"):
            obj.deleted_at = None  # type: ignore[attr-defined]
            await db.flush()
            await db.refresh(obj)
        return obj

    async def force_delete(
        self,
        db: AsyncSession,
        record_id: uuid.UUID,
        tenant_id: uuid.UUID | None = None,
    ) -> None:
        obj = await self.get_by_id(db, record_id, tenant_id=tenant_id, include_trashed=True)
        if hasattr(obj, "deleted_at") and obj.deleted_at is None:  # type: ignore[attr-defined]
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Only trashed records can be permanently deleted.",
            )
        await db.delete(obj)
        await db.flush()
