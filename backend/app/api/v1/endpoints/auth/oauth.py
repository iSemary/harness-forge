"""OAuth endpoints: provider list, authorize redirect, callback."""

import urllib.parse
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.database import get_db
from app.core.response import api_success
from app.core.security import create_access_token, create_refresh_token
from app.modules.memberships.schemas import (
    OAuthCallbackRequest,
    UserCreate,
)
from app.modules.memberships.service import MembershipService, UserService
from app.modules.tenants.models import Tenant
from app.modules.tenants.schemas import TenantCreate
from app.modules.tenants.service import TenantService
from app.security.permissions import RoleEnum
from app.security.rbac import public_endpoint
from app.security.tenant_context import extract_subdomain_from_host
from .common import get_cookie_domain


router = APIRouter()


@router.get("/oauth/providers")
@public_endpoint
async def get_oauth_providers():
    """Returns available OAuth providers and their client configuration status."""
    return api_success(
        data={
            "google": {
                "enabled": bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET),
                "client_id": settings.GOOGLE_CLIENT_ID if settings.GOOGLE_CLIENT_ID else None,
            },
            "github": {
                "enabled": bool(settings.GITHUB_CLIENT_ID and settings.GITHUB_CLIENT_SECRET),
                "client_id": settings.GITHUB_CLIENT_ID if settings.GITHUB_CLIENT_ID else None,
            },
        }
    )


@router.get("/oauth/{provider}/authorize")
@public_endpoint
async def oauth_authorize(
    provider: str,
    request: Request,
    tenant_name: str | None = None,
    redirect_uri: str | None = None,
):
    """Generates the authorization redirect URL for Google or GitHub OAuth."""
    provider_lower = provider.lower()
    if provider_lower not in ("google", "github"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported OAuth provider '{provider}'. Supported providers: 'google', 'github'.",
        )

    base_frontend = settings.FRONTEND_URL.rstrip("/")
    target_redirect = redirect_uri or f"{base_frontend}/auth/callback?provider={provider_lower}"

    state_data = {
        "provider": provider_lower,
        "tenant_name": tenant_name or "",
    }
    state_str = urllib.parse.urlencode(state_data)

    if provider_lower == "google":
        if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Google OAuth is not configured. "
                    "Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env."
                ),
            )
        params = {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "response_type": "code",
            "scope": "openid email profile",
            "redirect_uri": target_redirect,
            "state": state_str,
            "access_type": "offline",
            "prompt": "select_account",
        }
        auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urllib.parse.urlencode(params)}"
        return api_success(data={"authorization_url": auth_url, "provider": "google"})

    if provider_lower == "github":
        if not settings.GITHUB_CLIENT_ID or not settings.GITHUB_CLIENT_SECRET:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "GitHub OAuth is not configured. "
                    "Please set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in backend/.env."
                ),
            )
        params = {
            "client_id": settings.GITHUB_CLIENT_ID,
            "scope": "read:user user:email",
            "redirect_uri": target_redirect,
            "state": state_str,
        }
        auth_url = f"https://github.com/login/oauth/authorize?{urllib.parse.urlencode(params)}"
        return api_success(data={"authorization_url": auth_url, "provider": "github"})


@router.post("/oauth/{provider}/callback")
@public_endpoint
async def oauth_callback(
    provider: str,
    payload: OAuthCallbackRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Exchanges an OAuth code for user profile, logs in or provisions user/tenant, and sets auth cookies."""
    import secrets

    import httpx

    provider_lower = provider.lower()
    if provider_lower not in ("google", "github"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported OAuth provider '{provider}'.",
        )

    base_frontend = settings.FRONTEND_URL.rstrip("/")
    redirect_uri = payload.redirect_uri or f"{base_frontend}/auth/callback?provider={provider_lower}"

    email: str | None = None
    full_name: str | None = None

    if provider_lower == "google":
        if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Google OAuth is not configured on the backend.",
            )

        async with httpx.AsyncClient(timeout=10.0) as client:
            token_res = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "code": payload.code,
                    "grant_type": "authorization_code",
                    "redirect_uri": redirect_uri,
                },
            )
            if token_res.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Failed to exchange Google OAuth code: {token_res.text}",
                )
            token_json = token_res.json()
            access_token = token_json.get("access_token")

            user_res = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if user_res.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Failed to retrieve Google user profile.",
                )
            user_data = user_res.json()
            email = user_data.get("email")
            full_name = user_data.get("name") or email.split("@")[0]

    elif provider_lower == "github":
        if not settings.GITHUB_CLIENT_ID or not settings.GITHUB_CLIENT_SECRET:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="GitHub OAuth is not configured on the backend.",
            )

        async with httpx.AsyncClient(timeout=10.0) as client:
            token_res = await client.post(
                "https://github.com/login/oauth/access_token",
                data={
                    "client_id": settings.GITHUB_CLIENT_ID,
                    "client_secret": settings.GITHUB_CLIENT_SECRET,
                    "code": payload.code,
                    "redirect_uri": redirect_uri,
                },
                headers={"Accept": "application/json"},
            )
            if token_res.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Failed to exchange GitHub OAuth code: {token_res.text}",
                )
            token_json = token_res.json()
            access_token = token_json.get("access_token")
            if not access_token:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=token_json.get("error_description", "Invalid GitHub authorization code."),
                )

            user_res = await client.get(
                "https://api.github.com/user",
                headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
            )
            if user_res.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Failed to retrieve GitHub user profile.",
                )
            user_data = user_res.json()
            full_name = user_data.get("name") or user_data.get("login") or "GitHub User"
            email = user_data.get("email")

            if not email:
                emails_res = await client.get(
                    "https://api.github.com/user/emails",
                    headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
                )
                if emails_res.status_code == 200:
                    emails_data = emails_res.json()
                    for item in emails_data:
                        if item.get("primary") and item.get("verified"):
                            email = item.get("email")
                            break
                    if not email and emails_data:
                        email = emails_data[0].get("email")

    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to obtain verified email address from OAuth provider.",
        )

    # 1. Look up existing user or provision a new user
    user = await UserService.get_by_email(db, email)
    if not user:
        random_pwd = secrets.token_urlsafe(32)
        user = await UserService.create(
            db,
            UserCreate(
                email=email,
                full_name=full_name or email.split("@")[0],
                password=random_pwd,
            ),
        )

    # 2. Resolve tenant context
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    subdomain = extract_subdomain_from_host(host)
    resolved_tenant: Tenant | None = None

    if subdomain:
        resolved_tenant = await TenantService.get_by_slug(db, subdomain)
    elif payload.tenant_name:
        resolved_tenant = await TenantService.get_by_slug(db, payload.tenant_name.strip())
        if not resolved_tenant:
            # Try name match
            stmt = select(Tenant).where(func.lower(Tenant.name) == payload.tenant_name.strip().lower())
            res = await db.execute(stmt)
            resolved_tenant = res.scalar_one_or_none()

    if not resolved_tenant:
        if user.memberships:
            resolved_tenant = await TenantService.get_by_id(db, user.memberships[0].tenant_id)
        else:
            # Provision a new workspace for new user
            base_slug = "".join(c for c in (full_name or "user") if c.isalnum()).lower()[:15] or "user"
            slug = f"{base_slug}{secrets.token_hex(3)}"
            resolved_tenant = await TenantService.create_tenant(
                db,
                TenantCreate(name=f"{full_name or 'My'} Workspace", slug=slug),
            )
            await MembershipService.add_member(
                db, user_id=user.id, tenant_id=resolved_tenant.id, role=RoleEnum.ADMIN.value
            )

    membership = await MembershipService.get_membership(db, user.id, resolved_tenant.id)
    if not membership and not user.is_super_admin:
        # Join workspace as reviewer or developer
        membership = await MembershipService.add_member(
            db, user_id=user.id, tenant_id=resolved_tenant.id, role=RoleEnum.DEVELOPER.value
        )

    user_role = RoleEnum.SUPER_ADMIN if user.is_super_admin else RoleEnum(membership.role if membership else "reviewer")

    access_token = create_access_token(
        subject=str(user.id),
        email=user.email,
        role=user_role.value,
        tenant_id=str(resolved_tenant.id),
        tenant_slug=resolved_tenant.slug,
        is_super_admin=user.is_super_admin,
    )
    refresh_token = create_refresh_token(
        subject=str(user.id),
        email=user.email,
        role=user_role.value,
        tenant_id=str(resolved_tenant.id),
        tenant_slug=resolved_tenant.slug,
        is_super_admin=user.is_super_admin,
    )

    cookie_domain = get_cookie_domain(request)
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        domain=cookie_domain,
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        domain=cookie_domain,
    )
    response.set_cookie(
        key="hf_tenant_slug",
        value=resolved_tenant.slug,
        httponly=False,
        samesite="lax",
        secure=False,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        domain=cookie_domain,
    )

    return api_success(
        data={
            "tokens": {
                "access_token": access_token,
                "refresh_token": refresh_token,
                "token_type": "bearer",
            },
            "tenant": {
                "id": str(resolved_tenant.id),
                "name": resolved_tenant.name,
                "slug": resolved_tenant.slug,
            },
            "user": {
                "id": str(user.id),
                "email": user.email,
                "full_name": user.full_name,
                "role": user_role.value,
            },
        },
        message="OAuth sign in successful",
    )
