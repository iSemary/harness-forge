from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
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
    db: AsyncSession = Depends(get_db),
):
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

    exec_base = select(Execution).where(
        Execution.tenant_id == tid,
        Execution.deleted_at.is_(None),
    )
    executions = list((await db.execute(exec_base.order_by(desc(Execution.created_at)))).scalars().all())
    executions_count = len(executions)
    tokens_total = sum(e.tokens_used for e in executions)
    completed = sum(1 for e in executions if e.status == "completed")
    success_rate = round((completed / executions_count) * 100, 1) if executions_count > 0 else 100.0
    avg_duration_ms = (
        round(sum(e.duration_ms for e in executions) / executions_count) if executions_count > 0 else 0
    )

    # Group executions by YYYY-MM-DD for chart
    buckets: dict[str, dict[str, int]] = {}
    for e in reversed(executions):
        day = e.created_at.strftime("%Y-%m-%d")
        bucket = buckets.setdefault(day, {"executions": 0, "tokens": 0, "failed": 0})
        bucket["executions"] += 1
        bucket["tokens"] += e.tokens_used
        if e.status == "failed":
            bucket["failed"] += 1

    chart = [{"date": d, **vals} for d, vals in buckets.items()]

    recent_executions = [
        ExecutionResponse.model_validate(e).model_dump(mode="json") for e in executions[:5]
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
