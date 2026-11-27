from typing import Dict, Any, Optional
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.api.deps import get_optional_tenant
from app.modules.tenants.models import Tenant

router = APIRouter()


@router.get("", response_model=Dict[str, Any])
async def health_check(
    tenant: Optional[Tenant] = Depends(get_optional_tenant),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Health check endpoint displaying system and tenant status."""
    db_status = "ok"
    try:
        await db.execute(text("SELECT 1"))
    except Exception as e:
        db_status = f"unhealthy: {str(e)}"

    return {
        "status": "healthy" if db_status == "ok" else "degraded",
        "service": "harnessforge-backend",
        "environment": settings.ENVIRONMENT,
        "database": db_status,
        "tenant": {
            "slug": tenant.slug,
            "name": tenant.name,
            "id": str(tenant.id),
        } if tenant else None,
    }
