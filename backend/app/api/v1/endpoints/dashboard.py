from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.response import api_success
from app.modules.agents.models import Agent
from app.modules.executions.models import Execution
from app.modules.executions.schemas import ExecutionResponse
from app.modules.projects.models import Project
from app.modules.projects.schemas import ProjectResponse
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


@router.get("/overview")
async def get_dashboard_overview(
    actor: CurrentActor = Depends(require_permission(Permission.PROJECTS_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """Get dashboard overview with project, agent, execution stats and charts.

    Args:
        actor: Authenticated current actor with PROJECTS_READ permission.
        db: Tenant-scoped async database session.

    Returns:
        Success envelope with stats, chart data, recent executions, and recent projects.
    """
    tid = actor.tenant_id

    projects_count = int(
        (
            await db.execute(
                select(func.count(Project.id)).where(
                    Project.tenant_id == tid,
                    Project.deleted_at.is_(None),
                )
            )
        ).scalar_one()
        or 0
    )

    active_agents_count = int(
        (
            await db.execute(
                select(func.count(Agent.id)).where(
                    Agent.tenant_id == tid,
                    Agent.deleted_at.is_(None),
                    Agent.status == "active",
                )
            )
        ).scalar_one()
        or 0
    )

    # SQL aggregation for executions telemetry
    stats_stmt = select(
        func.count(Execution.id).label("total"),
        func.coalesce(func.sum(Execution.tokens_used), 0).label("tokens_total"),
        func.count(Execution.id).filter(Execution.status == "completed").label("completed"),
        func.coalesce(func.avg(Execution.duration_ms), 0).label("avg_duration"),
    ).where(
        Execution.tenant_id == tid,
        Execution.deleted_at.is_(None),
    )
    stats_row = (await db.execute(stats_stmt)).one()
    executions_count = int(stats_row.total or 0)
    tokens_total = int(stats_row.tokens_total or 0)
    completed = int(stats_row.completed or 0)
    success_rate = round((completed / executions_count) * 100, 1) if executions_count > 0 else 100.0
    avg_duration_ms = round(float(stats_row.avg_duration or 0))

    # Fetch bounded recent executions (up to 100) for chart and recent list
    recent_exec_stmt = (
        select(Execution)
        .where(
            Execution.tenant_id == tid,
            Execution.deleted_at.is_(None),
        )
        .order_by(desc(Execution.created_at))
        .limit(100)
    )
    recent_exec_rows = list((await db.execute(recent_exec_stmt)).scalars().all())

    # Group executions by YYYY-MM-DD for chart
    buckets: dict[str, dict[str, int]] = {}
    for e in reversed(recent_exec_rows):
        day = e.created_at.strftime("%Y-%m-%d")
        bucket = buckets.setdefault(day, {"executions": 0, "tokens": 0, "failed": 0})
        bucket["executions"] += 1
        bucket["tokens"] += e.tokens_used
        if e.status == "failed":
            bucket["failed"] += 1

    chart = [{"date": d, **vals} for d, vals in buckets.items()]

    recent_executions = [
        ExecutionResponse.model_validate(e).model_dump(mode="json") for e in recent_exec_rows[:5]
    ]

    recent_projects_rows = list(
        (
            await db.execute(
                select(Project)
                .where(Project.tenant_id == tid, Project.deleted_at.is_(None))
                .order_by(desc(Project.created_at))
                .limit(5)
            )
        )
        .scalars()
        .all()
    )
    recent_projects = [
        ProjectResponse.model_validate(p).model_dump(mode="json") for p in recent_projects_rows
    ]

    return api_success(
        data={
            "stats": {
                "projects_count": projects_count,
                "active_agents_count": active_agents_count,
                "executions_count": executions_count,
                "tokens_total": tokens_total,
                "success_rate": success_rate,
                "avg_duration_ms": avg_duration_ms,
            },
            "chart": chart,
            "recent_executions": recent_executions,
            "recent_projects": recent_projects,
        }
    )
