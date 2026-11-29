import uuid
from collections.abc import AsyncGenerator

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import (
    TenantDatabaseManager,
    get_db,
    get_landlord_db,
)
from app.core.protected_databases import generate_tenant_db_name
from app.core.security import decode_token
from app.modules.memberships.models import Membership, User
from app.modules.memberships.service import MembershipService, UserService
from app.modules.tenants.models import Tenant
from app.modules.tenants.service import TenantService
from app.security.tenant_context import (
    current_tenant_id,
    current_tenant_slug,
    extract_subdomain_from_host,
    is_landlord_host,
)

security_scheme = HTTPBearer(auto_error=False)


async def resolve_request_tenant(
    request: Request,
    db: AsyncSession,
) -> Tenant | None:
    """
    Unified, cached tenant resolution for the current HTTP request.
    Evaluates host subdomain, X-Tenant-Slug, hf_tenant_slug cookie, X-Tenant-ID,
    and localhost dev fallback. Caches on request.state._resolved_tenant.
    """
    if hasattr(request.state, "_resolved_tenant"):
        return request.state._resolved_tenant

    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    if is_landlord_host(host):
        current_tenant_slug.set(None)
        current_tenant_id.set(None)
        request.state._resolved_tenant = None
        return None

    # 1. Host subdomain
    slug = extract_subdomain_from_host(host)

    # 2. X-Tenant-Slug header or cookie
    if not slug:
        slug = request.headers.get("x-tenant-slug") or request.cookies.get("hf_tenant_slug")

    # 3. Direct lookup by slug
    tenant: Tenant | None = None
    if slug:
        clean_slug = slug.strip().lower()
        t = await TenantService.get_by_slug(db, clean_slug)
        if t and t.is_active:
            tenant = t

    # 4. X-Tenant-ID header
    if not tenant:
        x_tenant_id = request.headers.get("x-tenant-id")
        if x_tenant_id:
            try:
                t_uuid = uuid.UUID(x_tenant_id)
                t = await TenantService.get_by_id(db, t_uuid)
                if t and t.is_active:
                    tenant = t
            except ValueError:
                pass

    # 5. Localhost DEBUG fallback
    if not tenant:
        from app.core.config import settings
        clean_host = (host.split(":")[0] if host else "").lower()
        if settings.DEBUG and clean_host in ("localhost", "127.0.0.1"):
            t = await TenantService.get_by_slug(db, "demo")
            if t and t.is_active:
                tenant = t

    if tenant:
        current_tenant_slug.set(tenant.slug)
        current_tenant_id.set(tenant.id)
    else:
        current_tenant_slug.set(None)
        current_tenant_id.set(None)

    request.state._resolved_tenant = tenant
    return tenant


async def get_optional_tenant(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Tenant | None:
    """
    Extract tenant slug from Host subdomain, X-Tenant-Slug header, or hf_tenant_slug cookie.
    Does not raise an error if Host is the root domain and no tenant context is provided.
    """
    return await resolve_request_tenant(request, db)


async def get_current_tenant(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Tenant:
    """
    Strict tenant dependency.
    Resolves from subdomain, X-Tenant-Slug header, or hf_tenant_slug cookie.
    Fails with 400/404 if request is made without tenant context or for invalid tenant.
    """
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    slug = (
        extract_subdomain_from_host(host)
        or request.headers.get("x-tenant-slug")
        or request.cookies.get("hf_tenant_slug")
    )
    if not slug:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A tenant subdomain is required to access this endpoint (e.g. [tenant].harness-forge.test).",
        )

    tenant = await resolve_request_tenant(request, db)
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Tenant '{slug.strip().lower()}' was not found.",
        )
    return tenant


async def get_current_user(
    request: Request,
    token_auth: HTTPAuthorizationCredentials | None = Depends(security_scheme),
    db: AsyncSession = Depends(get_landlord_db),
) -> User:
    """Extract authenticated user from Bearer header or HttpOnly cookie."""
    token = None
    if token_auth and token_auth.credentials:
        token = token_auth.credentials
    else:
        token = request.cookies.get("access_token")

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_token(token)
        user_id_str = payload.get("sub")
        if not user_id_str:
            raise HTTPException(status_code=401, detail="Invalid token subject")
        user_id = uuid.UUID(user_id_str)
    except Exception as err:
        raise HTTPException(status_code=401, detail="Invalid or expired token") from err

    user = await UserService.get_by_id(db, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    return user


async def get_current_tenant_membership(
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_landlord_db),
) -> Membership:
    """Ensure current authenticated user is an active member of the resolved tenant."""
    membership = await MembershipService.get_membership(db, user.id, tenant.id)
    if not membership and not user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"User '{user.email}' is not a member of tenant '{tenant.slug}'.",
        )
    return membership


get_current_tenant_owner = get_current_tenant_membership


async def get_tenant_db(
    tenant: Tenant = Depends(get_current_tenant),
) -> AsyncGenerator[AsyncSession, None]:
    """Dependency yielding an async session connected to the active tenant's isolated database."""
    db_name = tenant.database or generate_tenant_db_name(tenant.slug)
    async for session in TenantDatabaseManager.get_tenant_session(db_name):
        yield session


async def get_request_db(
    tenant: Tenant | None = Depends(get_optional_tenant),
    landlord_db: AsyncSession = Depends(get_landlord_db),
) -> AsyncGenerator[AsyncSession, None]:
    """
    Context-aware database dependency:
    - Yields tenant database session if request resolved to a valid tenant.
    - Yields Landlord control-plane database session if request is root / landlord.
    """
    if tenant:
        db_name = tenant.database or generate_tenant_db_name(tenant.slug)
        async for session in TenantDatabaseManager.get_tenant_session(db_name):
            yield session
    else:
        yield landlord_db
