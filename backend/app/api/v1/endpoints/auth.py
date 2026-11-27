from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, create_refresh_token
from app.modules.memberships.models import User
from app.modules.memberships.schemas import TokenResponse, UserLogin, UserResponse
from app.modules.memberships.service import UserService
from app.security.rbac import public_endpoint

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
@public_endpoint
async def login(
    payload: UserLogin,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    user = await UserService.authenticate(db, payload.email, payload.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    access_token = create_access_token(subject=str(user.id))
    refresh_token = create_refresh_token(subject=str(user.id))

    # Set secure HttpOnly cookies scoped to root domain for cross-subdomain access
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        domain=settings.COOKIE_DOMAIN if not settings.DEBUG else None,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        domain=settings.COOKIE_DOMAIN if not settings.DEBUG else None,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600,
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.get("/me", response_model=UserResponse)
async def get_current_user_profile(
    current_user: User = Depends(get_current_user),
) -> User:
    return current_user


@router.post("/logout")
@public_endpoint
async def logout(response: Response) -> dict:
    response.delete_cookie(
        key="access_token",
        domain=settings.COOKIE_DOMAIN if not settings.DEBUG else None,
    )
    response.delete_cookie(
        key="refresh_token",
        domain=settings.COOKIE_DOMAIN if not settings.DEBUG else None,
    )
    return {"message": "Successfully logged out"}
