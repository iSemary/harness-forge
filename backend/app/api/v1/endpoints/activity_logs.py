from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.query import TableListParams, parse_table_list_params
from app.core.response import api_paginated, api_success
from app.modules.audit.service import ActivityLogService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, get_current_actor

router = APIRouter()

RESOURCE_READ_PERMISSIONS: dict[str, Permission] = {
    "Project": Permission.PROJECTS_READ,
    "Agent": Permission.AGENTS_READ,
    "Execution": Permission.EXECUTIONS_READ,
    "MediaFile": Permission.MEDIA_READ,
    "TenantSettings": Permission.SETTINGS_READ,
    "Tenant": Permission.TENANTS_READ,
    "AIModel": Permission.PROJECTS_READ,
    "KnowledgeBase": Permission.KNOWLEDGE_BASE_READ,
    "KBDocument": Permission.KNOWLEDGE_BASE_READ,
    "Auth": Permission.ACTIVITY_LOGS_READ,
    "WorkspaceConnection": Permission.CONNECTORS_READ,
    "Connector": Permission.CONNECTORS_READ,
}


def _verify_log_access(actor: CurrentActor, auditable_type: str | None, auditable_id: str | None) -> None:
    """
    Allow access if:
    1. Actor has global ACTIVITY_LOGS_READ permission (admin, project_manager, reviewer, super_admin), OR
    2. Request is scoped to a specific entity (auditable_type & auditable_id) and actor has read permission
       for that entity type (e.g., developer can see audit history for Project, Agent, Execution).
    """
    if actor.has_permission(Permission.ACTIVITY_LOGS_READ):
        return

    if auditable_type and auditable_id:
        req_perm = RESOURCE_READ_PERMISSIONS.get(auditable_type)
        if req_perm and actor.has_permission(req_perm):
            return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Insufficient permissions to access activity logs.",
    )


@router.get("")
async def list_activity_logs(
    params: TableListParams = Depends(parse_table_list_params),
    auditable_type: str | None = Query(default=None),
    auditable_id: str | None = Query(default=None),
    event: str | None = Query(default=None),
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_request_db),
):
    """List paginated activity logs for the current tenant.

    Args:
        params: Table list parameters (page, per_page, search, filters, etc.).
        auditable_type: Optional auditable type filter.
        auditable_id: Optional auditable ID filter.
        event: Optional event filter.
        actor: Authenticated current actor.
        db: Tenant-scoped async database session.

    Returns:
        Paginated success envelope with activity log items.

    Raises:
        HTTPException: 403 if the actor lacks permission to view activity logs.
    """
    _verify_log_access(actor, auditable_type, auditable_id)

    # In case query params specify event or event_type directly
    event_filter = event or params.filters.get("event") or params.filters.get("event_type")
    type_filter = auditable_type or params.filters.get("auditable_type")
    id_filter = auditable_id or params.filters.get("auditable_id")

    items, total = await ActivityLogService.list_paginated(
        db,
        tenant_id=actor.tenant_id,
        params=params,
        landlord=False,
        auditable_type=type_filter,
        auditable_id=id_filter,
        event=event_filter,
    )
    return api_paginated(items=items, total=total, page=params.page, per_page=params.per_page)


@router.get("/statistics")
async def get_activity_log_statistics(
    params: TableListParams = Depends(parse_table_list_params),
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_request_db),
):
    """Get activity log statistics for the current tenant.

    Args:
        params: Table list parameters.
        actor: Authenticated current actor.
        db: Tenant-scoped async database session.

    Returns:
        Success envelope with activity log statistics.

    Raises:
        HTTPException: 403 if the actor lacks ACTIVITY_LOGS_READ permission.
    """
    actor.assert_permission(Permission.ACTIVITY_LOGS_READ)
    stats = await ActivityLogService.get_statistics(
        db,
        tenant_id=actor.tenant_id,
        params=params,
        landlord=False,
    )
    return api_success(data=stats)


@router.get("/event-types")
async def get_activity_log_event_types(
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_request_db),
):
    """Get distinct activity log event types for the current tenant.

    Args:
        actor: Authenticated current actor.
        db: Tenant-scoped async database session.

    Returns:
        Success envelope with a list of event types.

    Raises:
        HTTPException: 403 if the actor lacks ACTIVITY_LOGS_READ permission.
    """
    actor.assert_permission(Permission.ACTIVITY_LOGS_READ)
    events = await ActivityLogService.get_event_types(
        db,
        tenant_id=actor.tenant_id,
        landlord=False,
    )
    return api_success(data=events)


@router.get("/auditable-types")
async def get_activity_log_auditable_types(
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_request_db),
):
    """Get distinct auditable types for the current tenant's activity logs.

    Args:
        actor: Authenticated current actor.
        db: Tenant-scoped async database session.

    Returns:
        Success envelope with a list of auditable types.

    Raises:
        HTTPException: 403 if the actor lacks ACTIVITY_LOGS_READ permission.
    """
    actor.assert_permission(Permission.ACTIVITY_LOGS_READ)
    types = await ActivityLogService.get_auditable_types(
        db,
        tenant_id=actor.tenant_id,
        landlord=False,
    )
    return api_success(data=types)


@router.get("/export")
async def export_activity_logs(
    params: TableListParams = Depends(parse_table_list_params),
    actor: CurrentActor = Depends(get_current_actor),
    db: AsyncSession = Depends(get_request_db),
):
    """Export activity logs as CSV for the current tenant.

    Args:
        params: Table list parameters.
        actor: Authenticated current actor.
        db: Tenant-scoped async database session.

    Returns:
        CSV file download as a StreamingResponse.

    Raises:
        HTTPException: 403 if the actor lacks ACTIVITY_LOGS_EXPORT permission.
    """
    actor.assert_permission(Permission.ACTIVITY_LOGS_EXPORT)
    csv_content = await ActivityLogService.export_csv(
        db,
        tenant_id=actor.tenant_id,
        params=params,
        landlord=False,
    )
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="activity_logs.csv"',
        },
    )
