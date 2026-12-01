"""Password-recovery endpoints: forgot / validate token / reset."""

import logging
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    status,
)
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.crud import record_activity
from app.core.database import get_db
from app.core.response import api_success
from app.modules.memberships.schemas import (
    ForgotPasswordRequest,
    ResetPasswordRequest,
    ValidateResetTokenRequest,
)
from app.modules.memberships.service import UserService
from app.modules.tenants.models import Tenant
from app.modules.tenants.service import TenantService
from app.security.rbac import public_endpoint
from app.security.tenant_context import extract_subdomain_from_host
from app.services.email import EmailService


logger = logging.getLogger(__name__)


router = APIRouter()


@router.post("/forgot-password")
@public_endpoint
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Send a password reset email if the account exists (non-enumerating).

    Args:
        payload: Forgot password request (email, optional tenant name).
        request: Current HTTP request.
        db: Landlord database session.

    Returns:
        Success envelope (always returns success to prevent email enumeration).
    """
    email = payload.email.strip().lower()
    clean_tenant = (payload.tenant_name or "").strip()

    # If tenant_name is not in payload, check subdomain from Host header
    if not clean_tenant:
        host = request.headers.get("host") or request.headers.get("x-forwarded-host")
        subdomain = extract_subdomain_from_host(host)
        if subdomain:
            clean_tenant = subdomain
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tenant name is required when requesting a password reset without a subdomain.",
            )

    # 1. Lookup user
    user = await UserService.get_by_email(db, email)

    # 2. Lookup tenant by slug or name
    tenant = await TenantService.get_by_slug(db, clean_tenant.lower())
    if not tenant:
        stmt = select(Tenant).where(
            func.lower(Tenant.name) == clean_tenant.lower(),
            Tenant.deleted_at.is_(None),
        )
        res = await db.execute(stmt)
        tenant = res.scalar_one_or_none()

    # 3. Check membership
    is_member = False
    if user and user.is_active:
        if user.is_super_admin:
            is_member = True
        elif tenant:
            for m in user.memberships:
                if m.tenant_id == tenant.id:
                    is_member = True
                    break

    if is_member and user:
        token = await UserService.create_password_reset_token(db, user.id, expires_minutes=60)
        reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}&email={user.email}"
        try:
            await EmailService.send_password_reset_email(
                to_email=user.email,
                reset_url=reset_url,
                user_name=user.full_name,
            )
        except Exception as e:
            logger.error("Failed to deliver reset email to %s: %s", user.email, e)

    # Always return success response to prevent email or tenant enumeration
    return api_success(
        data={"email": email, "tenant_name": clean_tenant},
        message="If an account exists for this email and workspace, we sent reset instructions.",
    )


@router.post("/validate-reset-token")
@public_endpoint
async def validate_reset_token(
    payload: ValidateResetTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    """Validate a password reset token without side effects.

    Args:
        payload: Reset token validation request.
        db: Landlord database session.

    Returns:
        Success envelope with valid flag and optional email/message.
    """
    valid, user, _prt, error_msg = await UserService.validate_password_reset_token(db, payload.token)
    if valid and user:
        return api_success(data={"valid": True, "email": user.email})

    return api_success(data={"valid": False, "message": error_msg or "Invalid or expired reset link."})


@router.post("/reset-password")
@public_endpoint
async def reset_password(
    payload: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    """Reset a user's password using a valid reset token.

    Args:
        payload: Password reset request (token, password, confirmation).
        db: Landlord database session.

    Returns:
        Success envelope with confirmation message.

    Raises:
        HTTPException: 422 if passwords do not match.
        HTTPException: 400 if the token is invalid or expired.
    """
    if payload.password_confirmation and payload.password != payload.password_confirmation:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Passwords do not match",
        )

    success, msg = await UserService.reset_password_with_token(db, payload.token, payload.password)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=msg,
        )

    await record_activity(
        db,
        tenant_id=None,
        actor_id=None,
        actor_name=None,
        actor_email="account_recovery",
        auditable_type="Auth",
        auditable_id="password_reset",
        event="password_reset",
        new_values={"status": "completed"},
    )
    await db.commit()

    return api_success(data=None, message="Password reset successfully. You can now sign in.")
