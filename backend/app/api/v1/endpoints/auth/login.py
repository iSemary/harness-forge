"""Credential session endpoints: login, register, logout."""

import logging
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.crud import record_activity
from app.core.database import TenantDatabaseManager, get_db
from app.core.response import api_success
from app.core.security import create_access_token, create_refresh_token
from app.modules.memberships.schemas import (
    TokenResponse,
    UserCreate,
    UserLogin,
    UserRegisterRequest,
)
from app.modules.memberships.service import MembershipService, UserService
from app.modules.tenants.models import Tenant
from app.modules.tenants.provisioner import TenantProvisioner
from app.modules.tenants.schemas import TenantCreate
from app.modules.tenants.service import TenantService
from app.modules.tenants.tenant_models import TenantUser
from app.security.permissions import RoleEnum
from app.security.rbac import public_endpoint
from app.security.tenant_context import extract_subdomain_from_host, is_landlord_host
from app.services.email import EmailService
from .common import get_cookie_domain


logger = logging.getLogger(__name__)


router = APIRouter()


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
