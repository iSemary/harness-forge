import uuid
from typing import Optional, AsyncGenerator
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_token
from app.security.tenant_context import (
    extract_subdomain_from_host,
    current_tenant_slug,
    current_tenant_id,
)
from app.modules.tenants.models import Tenant
from app.modules.tenants.service import TenantService
from app.modules.memberships.models import User, Membership
from app.modules.memberships.service import UserService, MembershipService

security_scheme = HTTPBearer(auto_error=False)


async def get_optional_tenant(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Optional[Tenant]:
    """
    Extract tenant slug strictly from Host header if a tenant subdomain is present.
    Does not raise an error if Host is the root domain.
    """
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    slug = extract_subdomain_from_host(host)
    if not slug:
        current_tenant_slug.set(None)
        current_tenant_id.set(None)
        return None

    tenant = await TenantService.get_by_slug(db, slug)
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
    Strict subdomain tenant dependency.
    Fails with 400/404 if request is made from root domain or invalid tenant.
    """
    host = request.headers.get("host") or request.headers.get("x-forwarded-host")
    slug = extract_subdomain_from_host(host)

    if not slug:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A tenant subdomain is required to access this endpoint (e.g. [tenant].harness-forge.test).",
        )

    tenant = await TenantService.get_by_slug(db, slug)
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Tenant '{slug}' was not found.",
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
    token_auth: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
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
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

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
    if not membership and not user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"User '{user.email}' is not a member of tenant '{tenant.slug}'.",
        )
    return membership
