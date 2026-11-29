import csv
import io
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crud import record_activity
from app.core.query import TableListParams
from app.modules.audit.models import ActivityLog

__all__ = ["ActivityLogService", "record_activity"]


class ActivityLogService:
    @classmethod
    def _apply_filters(
        cls,
        stmt,
        tenant_id: uuid.UUID | None,
        params: TableListParams,
        landlord: bool = False,
        auditable_type: str | list[str] | None = None,
        auditable_id: str | None = None,
        event: str | list[str] | None = None,
    ):
        if not landlord:
            if tenant_id is not None:
                stmt = stmt.where(ActivityLog.tenant_id == tenant_id)

        # Entity type filter
        types = auditable_type or params.filters.get("auditable_type")
        if types:
            if isinstance(types, str):
                type_list = [t.strip() for t in types.split(",") if t.strip()]
            else:
                type_list = [t for t in types if t]
            if type_list:
                stmt = stmt.where(ActivityLog.auditable_type.in_(type_list))

        # Entity ID filter
        ent_id = auditable_id or params.filters.get("auditable_id")
        if ent_id:
            stmt = stmt.where(ActivityLog.auditable_id == str(ent_id))

        # Event type filter
        ev = event or params.filters.get("event") or params.filters.get("event_type")
        if ev:
            if isinstance(ev, str):
                ev_list = [e.strip() for e in ev.split(",") if e.strip()]
            else:
                ev_list = [e for e in ev if e]
            if ev_list:
                stmt = stmt.where(ActivityLog.event.in_(ev_list))

        # Date range
        if params.date_from:
            stmt = stmt.where(ActivityLog.created_at >= params.date_from)
        if params.date_to:
            stmt = stmt.where(ActivityLog.created_at <= params.date_to)

        # Search term
        if params.search and params.search.strip():
            term = f"%{params.search.strip()}%"
            stmt = stmt.where(
                or_(
                    ActivityLog.actor_email.ilike(term),
                    ActivityLog.actor_name.ilike(term),
                    ActivityLog.auditable_type.ilike(term),
                    ActivityLog.auditable_id.ilike(term),
                    ActivityLog.event.ilike(term),
                    ActivityLog.ip_address.ilike(term),
                    ActivityLog.url.ilike(term),
                )
            )

        return stmt

    @classmethod
    def _serialize_log(cls, r: ActivityLog) -> dict[str, Any]:
        display_name = r.actor_name
        if not display_name and r.actor_email:
            display_name = r.actor_email.split("@")[0].replace(".", " ").title()

        return {
            "id": str(r.id),
            "uuid": str(r.id),
            "tenant_id": str(r.tenant_id) if r.tenant_id else None,
            "actor_id": str(r.actor_id) if r.actor_id else None,
            "actor_name": r.actor_name,
            "actor_email": r.actor_email,
            "user": {
                "id": str(r.actor_id) if r.actor_id else None,
                "name": display_name or "System",
                "email": r.actor_email,
            }
            if r.actor_email
            else None,
            "auditable_type": r.auditable_type,
            "type": r.auditable_type,
            "auditable_id": r.auditable_id,
            "type_id": r.auditable_id,
            "event": r.event,
            "old_values": r.old_values,
            "new_values": r.new_values,
            "ip_address": r.ip_address,
            "user_agent": r.user_agent,
            "url": r.url,
            "created_at": r.created_at.isoformat() if r.created_at else "",
        }

    @classmethod
    async def list_paginated(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID | None,
        params: TableListParams,
        landlord: bool = False,
        auditable_type: str | list[str] | None = None,
        auditable_id: str | None = None,
        event: str | list[str] | None = None,
    ) -> tuple[list[dict[str, Any]], int]:
        stmt = select(ActivityLog)
        stmt = cls._apply_filters(
            stmt,
            tenant_id=tenant_id,
            params=params,
            landlord=landlord,
            auditable_type=auditable_type,
            auditable_id=auditable_id,
            event=event,
        )

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = int((await db.execute(count_stmt)).scalar_one() or 0)

        # Sorting
        sort_col = ActivityLog.created_at
        if params.sort_by == "event":
            sort_col = ActivityLog.event
        elif params.sort_by in ("auditable_type", "type"):
            sort_col = ActivityLog.auditable_type
        elif params.sort_by in ("actor_email", "user"):
            sort_col = ActivityLog.actor_email
        elif params.sort_by == "id":
            sort_col = ActivityLog.id

        order_func = asc if params.sort_direction == "asc" else desc
        stmt = stmt.order_by(order_func(sort_col))

        if not params.return_all and params.per_page > 0:
            offset = (params.page - 1) * params.per_page
            stmt = stmt.offset(offset).limit(params.per_page)

        rows = list((await db.execute(stmt)).scalars().all())
        return [cls._serialize_log(r) for r in rows], total

    @classmethod
    async def get_statistics(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID | None,
        params: TableListParams,
        landlord: bool = False,
    ) -> dict[str, int]:
        stmt = select(ActivityLog)
        stmt = cls._apply_filters(stmt, tenant_id=tenant_id, params=params, landlord=landlord)

        now = datetime.now(UTC)
        today_start = datetime(now.year, now.month, now.day, tzinfo=UTC)

        total_stmt = select(func.count()).select_from(stmt.subquery())
        total = int((await db.execute(total_stmt)).scalar_one() or 0)

        # Event breakdown & today count
        today_stmt = select(func.count()).select_from(
            stmt.where(ActivityLog.created_at >= today_start).subquery()
        )
        today = int((await db.execute(today_stmt)).scalar_one() or 0)

        created_stmt = select(func.count()).select_from(
            stmt.where(ActivityLog.event == "created").subquery()
        )
        created = int((await db.execute(created_stmt)).scalar_one() or 0)

        updated_stmt = select(func.count()).select_from(
            stmt.where(ActivityLog.event == "updated").subquery()
        )
        updated = int((await db.execute(updated_stmt)).scalar_one() or 0)

        deleted_stmt = select(func.count()).select_from(
            stmt.where(ActivityLog.event.in_(["deleted", "force_deleted"])).subquery()
        )
        deleted = int((await db.execute(deleted_stmt)).scalar_one() or 0)

        return {
            "total": total,
            "today": today,
            "created": created,
            "updated": updated,
            "deleted": deleted,
        }

    @classmethod
    async def get_event_types(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID | None,
        landlord: bool = False,
    ) -> list[dict[str, str]]:
        stmt = select(ActivityLog.event).distinct()
        if not landlord and tenant_id is not None:
            stmt = stmt.where(ActivityLog.tenant_id == tenant_id)
        stmt = stmt.order_by(ActivityLog.event)

        events = list((await db.execute(stmt)).scalars().all())
        return [
            {
                "value": e,
                "label": e.replace("_", " ").title(),
            }
            for e in events
            if e
        ]

    @classmethod
    async def get_auditable_types(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID | None,
        landlord: bool = False,
    ) -> list[dict[str, str]]:
        stmt = select(ActivityLog.auditable_type).distinct()
        if not landlord and tenant_id is not None:
            stmt = stmt.where(ActivityLog.tenant_id == tenant_id)
        stmt = stmt.order_by(ActivityLog.auditable_type)

        types = list((await db.execute(stmt)).scalars().all())
        return [
            {
                "value": t,
                "label": t.replace("Model", "").replace("_", " ").strip(),
            }
            for t in types
            if t
        ]

    @classmethod
    async def export_csv(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID | None,
        params: TableListParams,
        landlord: bool = False,
    ) -> str:
        params.return_all = True
        params.per_page = -1
        rows, _ = await cls.list_paginated(db, tenant_id, params, landlord=landlord)

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "ID",
            "Event",
            "Entity Type",
            "Entity ID",
            "Actor Name",
            "Actor Email",
            "IP Address",
            "URL",
            "User Agent",
            "Timestamp",
            "Old Values",
            "New Values",
        ])

        for r in rows:
            writer.writerow([
                r["id"],
                r["event"],
                r["auditable_type"],
                r["auditable_id"],
                r["actor_name"] or "",
                r["actor_email"] or "",
                r["ip_address"] or "",
                r["url"] or "",
                r["user_agent"] or "",
                r["created_at"],
                str(r["old_values"]) if r["old_values"] else "",
                str(r["new_values"]) if r["new_values"] else "",
            ])

        output.seek(0)
        return output.getvalue()
