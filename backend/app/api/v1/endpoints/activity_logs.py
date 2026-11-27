from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.response import api_success
from app.modules.audit.models import ActivityLog
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


@router.get("")
async def list_activity_logs(
    auditable_type: str | None = Query(default=None),
    auditable_id: str | None = Query(default=None),
    actor: CurrentActor = Depends(require_permission(Permission.PROJECTS_READ)),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(ActivityLog).order_by(desc(ActivityLog.created_at)).limit(50)
    if actor.tenant_id is not None:
        stmt = stmt.where(ActivityLog.tenant_id == actor.tenant_id)
    if auditable_type:
        stmt = stmt.where(ActivityLog.auditable_type == auditable_type)
    if auditable_id:
        stmt = stmt.where(ActivityLog.auditable_id == auditable_id)

    rows = list((await db.execute(stmt)).scalars().all())
    items = [
        {
            "id": str(r.id),
            "actor_email": r.actor_email,
            "auditable_type": r.auditable_type,
            "auditable_id": r.auditable_id,
            "event": r.event,
            "old_values": r.old_values,
            "new_values": r.new_values,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
    return api_success(data=items)
