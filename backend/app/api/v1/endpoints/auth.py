import logging
import urllib.parse

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.crud import record_activity
from app.core.database import TenantDatabaseManager, get_db
from app.core.response import api_success
from app.core.security import create_access_token, create_refresh_token
from app.modules.memberships.schemas import (
    ForgotPasswordRequest,
    OAuthCallbackRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserCreate,
    UserLogin,
    UserRegisterRequest,
    ValidateResetTokenRequest,
)
from app.modules.memberships.service import MembershipService, UserService
from app.modules.tenants.models import Tenant
from app.modules.tenants.provisioner import TenantProvisioner
from app.modules.tenants.schemas import TenantCreate
from app.modules.tenants.service import TenantService
from app.modules.tenants.tenant_models import TenantUser
from app.security.permissions import RoleEnum
from app.security.rbac import CurrentActor, get_current_actor, public_endpoint
from app.security.tenant_context import extract_subdomain_from_host, is_landlord_host
from app.services.email import EmailService

logger = logging.getLogger(__name__)

router = APIRouter()


def get_cookie_domain(request: Request) -> str | None:
    host = (request.headers.get("host") or request.headers.get("x-forwarded-host") or "").split(":")[0].lower()
    root_domain = settings.ROOT_DOMAIN.lower()
    if host == root_domain or host.endswith(f".{root_domain}"):
        return settings.COOKIE_DOMAIN
    return None


@router.post("/login")
@public_endpoint
async def login(
    payload: UserLogin,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Authenticate a user and issue access + refresh tokens.

    Args:
        payload: Login credentials (email, password).
        request: Current HTTP request (for host/tenant resolution).
        response: FastAPI response (for setting auth cookies).
        db: Landlord database session.

    Returns:
        Success envelope with token data and optional tenant info.

    Raises:
        HTTPException: 401 if credentials are invalid.
        HTTPException: 403 if non-super_admin tries landlord portal.
        HTTPException: 404 if tenant is not found or inactive.
        HTTPException: 400 if tenant name is missing without subdomain.
    """
    user = await UserService.authenticate(db, payload.email, payload.password)
    if not user:
        await record_activity(
            db,
            tenant_id=None,
            actor_id=None,
            actor_name=None,
            actor_email=payload.email,
            auditable_type="Auth",
            auditable_id=payload.email,
            event="login_failed",
            new_values={"reason": "Incorrect email or password"},
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    # 1. Resolve tenant context
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    is_landlord = is_landlord_host(host)

    resolved_tenant: Tenant | None = None

    if is_landlord:
        if not user.is_super_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Platform owner (super_admin) credentials are required for the landlord portal.",
            )
        resolved_tenant = None
    elif (subdomain := extract_subdomain_from_host(host)):
        resolved_tenant = await TenantService.get_by_slug(db, subdomain)
        if not resolved_tenant or not resolved_tenant.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant '{subdomain}' was not found or is inactive.",
            )
    elif payload.tenant_name:
        tenant_query = payload.tenant_name.strip()
        stmt = select(Tenant).where(
            (func.lower(Tenant.slug) == tenant_query.lower())
            | (func.lower(Tenant.name) == tenant_query.lower())
        )
        res = await db.execute(stmt)
        resolved_tenant = res.scalar_one_or_none()
        if not resolved_tenant or not resolved_tenant.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant '{payload.tenant_name}' was not found or is inactive.",
            )
    else:
        clean_host = (host.split(":")[0] if host else "").lower()
        root_domain = settings.ROOT_DOMAIN.lower()
        if clean_host == root_domain:
            if not user.is_super_admin:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Tenant name is required when logging in without a subdomain.",
                )
        else:
            if user.memberships:
                resolved_tenant = await TenantService.get_by_id(db, user.memberships[0].tenant_id)

    # 2. Verify membership if tenant is resolved and user is not super_admin
    if resolved_tenant and not user.is_super_admin:
        membership = await MembershipService.get_membership(db, user.id, resolved_tenant.id)
        if not membership:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"User is not a member of tenant '{resolved_tenant.name}'.",
            )

    access_token = create_access_token(subject=str(user.id))
    refresh_token = create_refresh_token(subject=str(user.id))

    cookie_domain = get_cookie_domain(request)

    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        domain=cookie_domain,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        domain=cookie_domain,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600,
    )

    if resolved_tenant:
        response.set_cookie(
            key="hf_tenant_slug",
            value=resolved_tenant.slug,
            httponly=False,
            secure=not settings.DEBUG,
            samesite="lax",
            domain=cookie_domain,
            max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )
    elif is_landlord:
        response.delete_cookie(
            key="hf_tenant_slug",
            domain=cookie_domain,
        )

    token_data = TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    ).model_dump(mode="json")

    if resolved_tenant:
        token_data["tenant"] = {
            "id": str(resolved_tenant.id),
            "name": resolved_tenant.name,
            "slug": resolved_tenant.slug,
        }

    await record_activity(
        db,
        tenant_id=resolved_tenant.id if resolved_tenant else None,
        actor_id=user.id,
        actor_name=user.full_name,
        actor_email=user.email,
        auditable_type="Auth",
        auditable_id=str(user.id),
        event="login",
        new_values={
            "portal": "landlord" if is_landlord else "tenant",
            "tenant_slug": resolved_tenant.slug if resolved_tenant else None,
        },
    )
    await db.commit()

    return api_success(data=token_data, message="Authenticated successfully")


@router.post("/register")
@public_endpoint
async def register(
    payload: UserRegisterRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Register a new user and provision a tenant workspace.

    Args:
        payload: Registration payload (email, password, full name, workspace details).
        request: Current HTTP request.
        response: FastAPI response (for setting auth cookies).
        db: Landlord database session.

    Returns:
        Success envelope with tokens, tenant, and user info.

    Raises:
        HTTPException: 400 if email or workspace slug already exists.
    """
    # 1. Check if email already registered
    existing_user = await UserService.get_by_email(db, payload.email)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists",
        )

    # 2. Check if workspace slug already exists
    slug = payload.workspace_slug.strip().lower()
    existing_tenant = await TenantService.get_by_slug(db, slug)
    if existing_tenant:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Workspace subdomain is already taken",
        )

    # 3. Provision Tenant Database & Register Tenant
    db_name = await TenantProvisioner.provision_tenant_database(slug)

    tenant = await TenantService.create(
        db,
        TenantCreate(
            name=payload.workspace_name.strip(),
            slug=slug,
            database=db_name,
            plan="starter",
        ),
    )

    # 4. Create User in Landlord
    user = await UserService.create(
        db,
        UserCreate(
            email=payload.email.strip().lower(),
            full_name=payload.full_name.strip(),
            password=payload.password,
        ),
        is_super_admin=False,
    )

    # 5. Add Membership as Admin in Landlord
    await MembershipService.add_member(
        db,
        user_id=user.id,
        tenant_id=tenant.id,
        role=RoleEnum.ADMIN.value,
    )
    await db.commit()

    # Mirror user & admin role into isolated tenant database
    try:
        from app.modules.roles.models import ModelHasRole, Role
        async for tenant_session in TenantDatabaseManager.get_tenant_session(db_name):
            tu = TenantUser(
                id=user.id,
                email=user.email,
                full_name=user.full_name,
                hashed_password=user.hashed_password,
                is_active=True,
            )
            tenant_session.add(tu)
            await tenant_session.flush()
            admin_role = (
                await tenant_session.execute(select(Role).where(Role.name == "admin"))
            ).scalar_one_or_none()
            if admin_role:
                tenant_session.add(
                    ModelHasRole(role_id=admin_role.id, model_type="User", model_id=user.id)
                )
            await tenant_session.commit()
    except Exception as exc:
        logging.warning("Failed to mirror tenant user into tenant DB: %s", exc)

    # 6. Issue auth tokens and cookies
    access_token = create_access_token(subject=str(user.id))
    refresh_token = create_refresh_token(subject=str(user.id))

    cookie_domain = get_cookie_domain(request)

    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        domain=cookie_domain,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        domain=cookie_domain,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600,
    )
    response.set_cookie(
        key="hf_tenant_slug",
        value=tenant.slug,
        httponly=False,
        secure=not settings.DEBUG,
        samesite="lax",
        domain=cookie_domain,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )

    # 7. Asynchronously send welcome email via Mailpit (non-blocking)
    try:
        workspace_url = f"{settings.FRONTEND_URL}/dashboard"
        await EmailService.send_welcome_email(
            to_email=user.email,
            user_name=user.full_name,
            workspace_name=tenant.name,
            workspace_url=workspace_url,
        )
    except Exception as e:
        logger.warning("Failed to send welcome email to %s: %s", user.email, e)

    token_data = TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    ).model_dump(mode="json")

    await record_activity(
        db,
        tenant_id=tenant.id,
        actor_id=user.id,
        actor_name=user.full_name,
        actor_email=user.email,
        auditable_type="Auth",
        auditable_id=str(user.id),
        event="register",
        new_values={
            "workspace_name": tenant.name,
            "workspace_slug": tenant.slug,
        },
    )
    await db.commit()

    return api_success(
        data={
            **token_data,
            "tenant": {
                "id": str(tenant.id),
                "name": tenant.name,
                "slug": tenant.slug,
            },
            "user": {
                "id": str(user.id),
                "email": user.email,
                "full_name": user.full_name,
                "workspace_slug": tenant.slug,
                "workspace_name": tenant.name,
            },
        },
        message="Account and workspace registered successfully",
    )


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


@router.post("/logout")
@public_endpoint
async def logout(request: Request, response: Response):
    """Clear authentication cookies and log the user out.

    Args:
        request: Current HTTP request.
        response: FastAPI response (for clearing cookies).

    Returns:
        Success envelope with logout confirmation message.
    """
    cookie_domain = get_cookie_domain(request)
    response.delete_cookie(
        key="access_token",
        domain=cookie_domain,
    )
    response.delete_cookie(
        key="refresh_token",
        domain=cookie_domain,
    )
    response.delete_cookie(
        key="hf_tenant_slug",
        domain=cookie_domain,
    )
    return api_success(data=None, message="Successfully logged out")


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
