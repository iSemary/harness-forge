from fastapi import APIRouter

from app.api.v1.endpoints import (
    activity_logs,
    agents,
    auth,
    dashboard,
    executions,
    health,
    notifications,
    projects,
    settings,
    tenants,
)

api_v1_router = APIRouter()

api_v1_router.include_router(health.router, prefix="/health", tags=["Health"])
api_v1_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_v1_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
api_v1_router.include_router(projects.router, prefix="/projects", tags=["Projects"])
api_v1_router.include_router(agents.router, prefix="/agents", tags=["Agents"])
api_v1_router.include_router(executions.router, prefix="/executions", tags=["Executions"])
api_v1_router.include_router(tenants.router, prefix="/tenants", tags=["Tenants"])
api_v1_router.include_router(settings.router, prefix="/settings", tags=["Settings"])
api_v1_router.include_router(activity_logs.router, prefix="/activity-logs", tags=["Activity Logs"])
api_v1_router.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
