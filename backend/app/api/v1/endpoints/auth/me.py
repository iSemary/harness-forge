"""Current-user profile endpoint (GET /me)."""

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.response import api_success
from app.modules.memberships.service import UserService
from app.security.rbac import (
    CurrentActor,
    get_current_actor,
)
from app.security.tenant_context import is_landlord_host


router = APIRouter()


@router.get("/me")
async def get_current_user_profile(
    request: Request,
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve the authenticated user's profile and permissions.

    Args:
        request: Current HTTP request (for host/tenant resolution).
        actor: Authenticated current actor.
        db: Landlord database session.

    Returns:
        Success envelope with user profile, role, permissions, and tenant info.

    Raises:
        HTTPException: 404 if the user is not found.
    """
    user = await UserService.get_by_id(db, actor.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    is_landlord = is_landlord_host(host)

    return api_success(
        data={
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "is_active": user.is_active,
            "is_super_admin": user.is_super_admin,
            "is_landlord": is_landlord,
            "role": actor.role.value,
            "tenant_slug": actor.tenant_slug,
            "permissions": sorted(p.value for p in actor.permissions),
        }
    )
