from typing import Any

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy import desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.crud import BaseCrudRepository
from app.core.crud_router import build_crud_router
from app.core.database import TenantDatabaseManager, get_db, get_utilities_db
from app.core.query import TableListParams, parse_table_list_params
from app.core.response import api_paginated, api_success
from app.modules.agents.models import Agent
from app.modules.audit.models import ActivityLog
from app.modules.audit.service import ActivityLogService
from app.modules.executions.models import Execution
from app.modules.localization.models import Language, Translation
from app.modules.localization.schemas import (
    LanguageCreate,
    LanguageResponse,
    LanguageUpdate,
    TranslationCreate,
    TranslationResponse,
    TranslationUpdate,
)
from app.modules.localization.service import CatalogService
from app.modules.memberships.models import User
from app.modules.models.models import AIModel
from app.modules.models.schemas import AIModelCreate, AIModelResponse, AIModelUpdate
from app.modules.projects.models import Project
from app.modules.tenants.models import Tenant, TenantOwner
from app.modules.tenants.schemas import TenantResponse
from app.security.permissions import Permission, RoleEnum
from app.security.rbac import CurrentActor, require_role

router = APIRouter(dependencies=[Depends(require_role(RoleEnum.SUPER_ADMIN))])


async def invalidate_catalog_hook(db: AsyncSession, obj: Any, action: str) -> None:
    """Invalidates the utilities catalog version hash after modifying shared resources."""
    await CatalogService.invalidate(db)


# ------------------------------------------------------------------------------
# 1. AI Models CRUD (Utilities Database)
# ------------------------------------------------------------------------------
class LandlordAIModelRepository(BaseCrudRepository[AIModel]):
    searchable_fields = ("model_id", "name", "provider", "tier")
    sortable_fields = (
        "id",
        "model_id",
        "name",
        "provider",
        "context_window",
        "tier",
        "is_active",
        "created_at",
        "updated_at",
    )
    filterable_fields = ("provider", "tier", "is_active")
    tenant_scoped = False


models_crud_router = APIRouter()
build_crud_router(
    repo=LandlordAIModelRepository(AIModel),
    auditable_type="AIModel",
    create_schema=AIModelCreate,
    update_schema=AIModelUpdate,
    response_schema=AIModelResponse,
    read_permission=Permission.AGENTS_READ,
    create_permission=Permission.AGENTS_CREATE,
    update_permission=Permission.AGENTS_UPDATE,
    delete_permission=Permission.AGENTS_DELETE,
    csv_import_fields=("model_id", "name", "provider", "context_window", "tier", "capabilities", "is_active"),
    csv_export_fields=("id", "model_id", "name", "provider", "context_window", "tier", "is_active", "created_at"),
    router=models_crud_router,
    db_dependency=get_utilities_db,
    after_mutate=invalidate_catalog_hook,
)
router.include_router(models_crud_router, prefix="/models", tags=["Landlord Models"])


# ------------------------------------------------------------------------------
# 2. Languages CRUD (Utilities Database)
# ------------------------------------------------------------------------------
class LandlordLanguageRepository(BaseCrudRepository[Language]):
    searchable_fields = ("code", "name", "native_name")
    sortable_fields = ("id", "code", "name", "native_name", "is_rtl", "is_default", "is_active", "created_at")
    filterable_fields = ("is_rtl", "is_default", "is_active")
    tenant_scoped = False


languages_crud_router = APIRouter()
build_crud_router(
    repo=LandlordLanguageRepository(Language),
    auditable_type="Language",
    create_schema=LanguageCreate,
    update_schema=LanguageUpdate,
    response_schema=LanguageResponse,
    read_permission=Permission.AGENTS_READ,
    create_permission=Permission.AGENTS_CREATE,
    update_permission=Permission.AGENTS_UPDATE,
    delete_permission=Permission.AGENTS_DELETE,
    csv_import_fields=("code", "name", "native_name", "is_rtl", "is_default", "is_active"),
    csv_export_fields=("id", "code", "name", "native_name", "is_rtl", "is_default", "is_active", "created_at"),
    router=languages_crud_router,
    db_dependency=get_utilities_db,
    after_mutate=invalidate_catalog_hook,
)
router.include_router(languages_crud_router, prefix="/languages", tags=["Landlord Languages"])


# ------------------------------------------------------------------------------
# 3. Translations CRUD (Utilities Database)
# ------------------------------------------------------------------------------
class LandlordTranslationRepository(BaseCrudRepository[Translation]):
    searchable_fields = ("group", "key", "language_code", "value")
    sortable_fields = ("id", "group", "key", "language_code", "created_at", "updated_at")
    filterable_fields = ("group", "language_code")
    tenant_scoped = False


translations_crud_router = APIRouter()
build_crud_router(
    repo=LandlordTranslationRepository(Translation),
    auditable_type="Translation",
    create_schema=TranslationCreate,
    update_schema=TranslationUpdate,
    response_schema=TranslationResponse,
    read_permission=Permission.AGENTS_READ,
    create_permission=Permission.AGENTS_CREATE,
    update_permission=Permission.AGENTS_UPDATE,
    delete_permission=Permission.AGENTS_DELETE,
    csv_import_fields=("group", "key", "language_code", "value"),
    csv_export_fields=("id", "group", "key", "language_code", "value", "created_at"),
    router=translations_crud_router,
    db_dependency=get_utilities_db,
    after_mutate=invalidate_catalog_hook,
)
router.include_router(translations_crud_router, prefix="/translations", tags=["Landlord Translations"])


# ------------------------------------------------------------------------------
# 4. Platform Overview Telemetry (Cross-Database)
# ------------------------------------------------------------------------------
@router.get("/overview")
async def get_landlord_overview(
    actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
    util_db: AsyncSession = Depends(get_utilities_db),
):
    """
    Platform owner telemetry aggregating across Landlord control plane,
    Utilities shared catalog, and all provisioned tenant databases.
    """
    tenants_count = int(
        (await db.execute(select(func.count(Tenant.id)).where(Tenant.deleted_at.is_(None)))).scalar_one() or 0
    )
    active_tenants_count = int(
        (
            await db.execute(
                select(func.count(Tenant.id)).where(Tenant.deleted_at.is_(None), Tenant.is_active.is_(True))
            )
        ).scalar_one()
        or 0
    )
    users_count = int((await db.execute(select(func.count(User.id)))).scalar_one() or 0)

    # Models from utilities
    models_count = int(
        (await util_db.execute(select(func.count(AIModel.id)).where(AIModel.deleted_at.is_(None)))).scalar_one() or 0
    )
    active_models_count = int(
        (
            await util_db.execute(
                select(func.count(AIModel.id)).where(AIModel.deleted_at.is_(None), AIModel.is_active.is_(True))
            )
        ).scalar_one()
        or 0
    )

    # Aggregate tenant data across isolated tenant databases
    projects_count = 0
    agents_count = 0
    active_agents_count = 0
    executions: list[Any] = []
    top_model_counts: dict[str, int] = {}

    all_tenants = list((await db.execute(select(Tenant).where(Tenant.deleted_at.is_(None)))).scalars().all())
    for t in all_tenants:
        db_name = t.database or f"harnessforge_{t.slug.replace('-', '_')}"
        try:
            async for t_session in TenantDatabaseManager.get_tenant_session(db_name):
                p_query = select(func.count(Project.id)).where(Project.deleted_at.is_(None))
                p_c = int((await t_session.execute(p_query)).scalar_one() or 0)
                projects_count += p_c

                a_query = select(func.count(Agent.id)).where(Agent.deleted_at.is_(None))
                a_c = int((await t_session.execute(a_query)).scalar_one() or 0)
                agents_count += a_c

                act_query = select(func.count(Agent.id)).where(
                    Agent.deleted_at.is_(None), Agent.status == "active"
                )
                act_a_c = int((await t_session.execute(act_query)).scalar_one() or 0)
                active_agents_count += act_a_c

                exec_query = (
                    select(Execution)
                    .where(Execution.deleted_at.is_(None))
                    .order_by(desc(Execution.created_at))
                    .limit(50)
                )
                t_execs = list((await t_session.execute(exec_query)).scalars().all())
                executions.extend(t_execs)

                agent_models = (await t_session.execute(
                    select(Agent.model, func.count(Agent.id))
                    .where(Agent.deleted_at.is_(None))
                    .group_by(Agent.model)
                )).all()
                for m, cnt in agent_models:
                    top_model_counts[m] = top_model_counts.get(m, 0) + cnt
        except Exception:
            pass

    executions.sort(key=lambda x: x.created_at, reverse=True)
    executions = executions[:100]
    executions_count = len(executions)
    tokens_total = sum(e.tokens_used for e in executions)
    completed = sum(1 for e in executions if e.status == "completed")
    success_rate = round((completed / executions_count) * 100, 1) if executions_count > 0 else 100.0
    avg_duration_ms = round(sum(e.duration_ms for e in executions) / executions_count) if executions_count > 0 else 0

    buckets: dict[str, dict[str, int]] = {}
    for e in reversed(executions):
        day = e.created_at.strftime("%Y-%m-%d")
        bucket = buckets.setdefault(day, {"executions": 0, "tokens": 0, "failed": 0})
        bucket["executions"] += 1
        bucket["tokens"] += e.tokens_used
        if e.status == "failed":
            bucket["failed"] += 1
    chart = [{"date": d, **vals} for d, vals in buckets.items()]

    # Plan distribution
    plan_rows = (await db.execute(
        select(Tenant.plan, func.count(Tenant.id))
        .where(Tenant.deleted_at.is_(None))
        .group_by(Tenant.plan)
    )).all()
    tenants_by_plan = {plan or "starter": count for plan, count in plan_rows}

    # Top models in use
    sorted_models = sorted(top_model_counts.items(), key=lambda x: x[1], reverse=True)[:10]
    top_models = [{"model": m, "count": cnt} for m, cnt in sorted_models]

    # Recent tenants
    recent_tenants_rows = list((await db.execute(
        select(Tenant)
        .where(Tenant.deleted_at.is_(None))
        .order_by(desc(Tenant.created_at))
        .limit(6)
    )).scalars().all())
    recent_tenants = [TenantResponse.model_validate(t).model_dump(mode="json") for t in recent_tenants_rows]

    # Recent activity logs from landlord DB
    recent_activity_rows = list((await db.execute(
        select(ActivityLog)
        .order_by(desc(ActivityLog.created_at))
        .limit(10)
    )).scalars().all())
    recent_activity = [
        {
            "id": str(log.id),
            "actor_email": log.actor_email,
            "auditable_type": log.auditable_type,
            "auditable_id": log.auditable_id,
            "event": log.event,
            "created_at": log.created_at.isoformat(),
        }
        for log in recent_activity_rows
    ]

    return api_success(
        data={
            "stats": {
                "tenants_count": tenants_count,
                "active_tenants_count": active_tenants_count,
                "users_count": users_count,
                "projects_count": projects_count,
                "agents_count": agents_count,
                "active_agents_count": active_agents_count,
                "models_count": models_count,
                "active_models_count": active_models_count,
                "executions_count": executions_count,
                "tokens_total": tokens_total,
                "success_rate": success_rate,
                "avg_duration_ms": avg_duration_ms,
            },
            "tenants_by_plan": tenants_by_plan,
            "top_models": top_models,
            "chart": chart,
            "recent_tenants": recent_tenants,
            "recent_activity": recent_activity,
        }
    )


# ------------------------------------------------------------------------------
# 5. Platform Users Directory
# ------------------------------------------------------------------------------
@router.get("/users")
async def list_landlord_users(
    params: TableListParams = Depends(parse_table_list_params),
    actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(User).options(
        selectinload(User.roles),
        selectinload(User.tenant_ownerships).selectinload(TenantOwner.tenant),
    )

    if params.search and params.search.strip():
        term = f"%{params.search.strip()}%"
        stmt = stmt.where(or_(User.email.ilike(term), User.full_name.ilike(term)))

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = int((await db.execute(count_stmt)).scalar_one() or 0)

    stmt = stmt.order_by(desc(User.created_at))
    if not params.return_all and params.per_page > 0:
        offset = (params.page - 1) * params.per_page
        stmt = stmt.offset(offset).limit(params.per_page)

    users = list((await db.execute(stmt)).scalars().all())

    items = []
    for u in users:
        tenant_ownerships = []
        for o in (u.tenant_ownerships or []):
            if o.tenant and not o.tenant.deleted_at:
                tenant_ownerships.append({
                    "tenant_id": str(o.tenant.id),
                    "tenant_name": o.tenant.name,
                    "tenant_slug": o.tenant.slug,
                    "role": o.role,
                })
        items.append({
            "id": str(u.id),
            "uuid": str(u.id),
            "email": u.email,
            "full_name": u.full_name,
            "is_active": u.is_active,
            "is_super_admin": u.is_super_admin,
            "roles": [r.name for r in (u.roles or [])],
            "memberships": tenant_ownerships,
            "tenant_owners": tenant_ownerships,
            "created_at": u.created_at.isoformat(),
            "updated_at": u.updated_at.isoformat(),
        })

    return api_paginated(items=items, total=total, page=params.page, per_page=params.per_page)


# ------------------------------------------------------------------------------
# 6. Global Activity Logs
# ------------------------------------------------------------------------------
@router.get("/activity-logs")
async def list_landlord_activity_logs(
    params: TableListParams = Depends(parse_table_list_params),
    actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    items, total = await ActivityLogService.list_paginated(
        db,
        tenant_id=None,
        params=params,
        landlord=True,
    )
    return api_paginated(items=items, total=total, page=params.page, per_page=params.per_page)


@router.get("/activity-logs/statistics")
async def get_landlord_activity_log_statistics(
    params: TableListParams = Depends(parse_table_list_params),
    actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    stats = await ActivityLogService.get_statistics(
        db,
        tenant_id=None,
        params=params,
        landlord=True,
    )
    return api_success(data=stats)


@router.get("/activity-logs/event-types")
async def get_landlord_activity_log_event_types(
    actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    events = await ActivityLogService.get_event_types(
        db,
        tenant_id=None,
        landlord=True,
    )
    return api_success(data=events)


@router.get("/activity-logs/auditable-types")
async def get_landlord_activity_log_auditable_types(
    actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    types = await ActivityLogService.get_auditable_types(
        db,
        tenant_id=None,
        landlord=True,
    )
    return api_success(data=types)


@router.get("/activity-logs/export")
async def export_landlord_activity_logs(
    params: TableListParams = Depends(parse_table_list_params),
    actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    csv_content = await ActivityLogService.export_csv(
        db,
        tenant_id=None,
        params=params,
        landlord=True,
    )
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="global_activity_logs.csv"',
        },
    )
