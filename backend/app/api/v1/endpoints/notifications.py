import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.response import api_success
from app.modules.notifications.models import Notification
from app.security.rbac import CurrentActor, get_current_actor

router = APIRouter()


@router.get("")
async def list_notifications(
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_request_db),
):
    """List recent notifications for the current actor.

    Args:
        actor: Authenticated current actor.
        db: Tenant-scoped async database session.

    Returns:
        Success envelope with a list of notification items.
    """
    stmt = select(Notification).order_by(desc(Notification.created_at)).limit(30)
    if actor.tenant_id is not None:
        stmt = stmt.where(Notification.tenant_id == actor.tenant_id)
    rows = list((await db.execute(stmt)).scalars().all())
    items = [
        {
            "id": str(r.id),
            "title": r.title,
            "body": r.body,
            "level": r.level,
            "action_url": r.action_url,
            "read_at": r.read_at.isoformat() if r.read_at else None,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
    return api_success(data=items)


@router.post("/{notification_id}/read")
async def mark_notification_read(
    notification_id: uuid.UUID,
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_request_db),
):
    """Mark a single notification as read.

    Args:
        notification_id: UUID of the notification to mark read.
        actor: Authenticated current actor.
        db: Tenant-scoped async database session.

    Returns:
        Success envelope with confirmation message.

    Raises:
        HTTPException: 404 if the notification is not found.
    """
    stmt = select(Notification).where(Notification.id == notification_id)
    if actor.tenant_id is not None:
        stmt = stmt.where(Notification.tenant_id == actor.tenant_id)
    notif = (await db.execute(stmt)).scalar_one_or_none()
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    notif.read_at = datetime.now(UTC)
    await db.commit()
    return api_success(data=None, message="Notification marked as read")


@router.post("/read-all")
async def mark_all_notifications_read(
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_request_db),
):
    """Mark all unread notifications as read for the current actor.

    Args:
        actor: Authenticated current actor.
        db: Tenant-scoped async database session.

    Returns:
        Success envelope with confirmation message.
    """
    stmt = update(Notification).where(Notification.read_at.is_(None))
    if actor.tenant_id is not None:
        stmt = stmt.where(Notification.tenant_id == actor.tenant_id)
    await db.execute(stmt.values(read_at=datetime.now(UTC)))
    await db.commit()
    return api_success(data=None, message="All notifications marked as read")
