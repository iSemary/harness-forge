import uuid

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_token
from app.modules.memberships.models import Membership, User
from app.modules.memberships.service import MembershipService, UserService
from app.modules.tenants.models import Tenant
from app.modules.tenants.service import TenantService
from app.security.tenant_context import (
    current_tenant_id,
    current_tenant_slug,
    extract_subdomain_from_host,
)

security_scheme = HTTPBearer(auto_error=False)


async def get_optional_tenant(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Tenant | None:
    """
    Extract tenant slug from Host subdomain, X-Tenant-Slug header, or hf_tenant_slug cookie.
    Does not raise an error if Host is the root domain and no tenant context is provided.
    """
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    slug = (
        extract_subdomain_from_host(host)
        or request.headers.get("x-tenant-slug")
        or request.cookies.get("hf_tenant_slug")
    )
    if not slug:
        current_tenant_slug.set(None)
        current_tenant_id.set(None)
        return None

    tenant = await TenantService.get_by_slug(db, slug.strip().lower())
    if tenant and tenant.is_active:
        current_tenant_slug.set(tenant.slug)
        current_tenant_id.set(tenant.id)
        return tenant

    return None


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

    clean_slug = slug.strip().lower()
    tenant = await TenantService.get_by_slug(db, clean_slug)
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Tenant '{clean_slug}' was not found.",
        )

    if not tenant.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Tenant '{slug}' is currently inactive or suspended.",
        )

    # Set request context
    current_tenant_slug.set(tenant.slug)
    current_tenant_id.set(tenant.id)
    return tenant


async def get_current_user(
    request: Request,
    token_auth: HTTPAuthorizationCredentials | None = Depends(security_scheme),
    db: AsyncSession = Depends(get_db),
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
    db: AsyncSession = Depends(get_db),
) -> Membership:
    """Ensure current authenticated user is an active member of the resolved tenant."""
    membership = await MembershipService.get_membership(db, user.id, tenant.id)
    if not membership and not user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"User '{user.email}' is not a member of tenant '{tenant.slug}'.",
        )
    return membership
