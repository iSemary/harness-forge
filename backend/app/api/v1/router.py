from fastapi import APIRouter

from app.api.v1.endpoints import (
    activity_logs,
    agent_builder,
    agents,
    auth,
    cloud_connectors,
    dashboard,
    executions,
    health,
    knowledge_base,
    landlord,
    localization,
    media,
    models,
    notifications,
    playground,
    projects,
    roles,
    settings,
    tenants,
    users,
)

api_v1_router = APIRouter()

api_v1_router.include_router(health.router, prefix="/health", tags=["Health"])
api_v1_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_v1_router.include_router(localization.router, tags=["Localization"])
api_v1_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
api_v1_router.include_router(projects.router, prefix="/projects", tags=["Projects"])
api_v1_router.include_router(agents.router, prefix="/agents", tags=["Agents"])
api_v1_router.include_router(agent_builder.router, prefix="/agent-builder", tags=["Agent Builder"])
api_v1_router.include_router(knowledge_base.router, prefix="/agents/{agent_id}/knowledge-base", tags=["Knowledge Base"])
api_v1_router.include_router(playground.router, prefix="/agents/{agent_id}/playground", tags=["Agent Playground"])
api_v1_router.include_router(models.router, prefix="/models", tags=["Models"])
api_v1_router.include_router(executions.router, prefix="/executions", tags=["Executions"])
api_v1_router.include_router(tenants.router, prefix="/tenants", tags=["Tenants"])
api_v1_router.include_router(settings.router, prefix="/settings", tags=["Settings"])
api_v1_router.include_router(media.router, prefix="/media", tags=["Media"])
api_v1_router.include_router(activity_logs.router, prefix="/activity-logs", tags=["Activity Logs"])
api_v1_router.include_router(cloud_connectors.router, prefix="/cloud-connectors", tags=["Cloud Connectors"])
api_v1_router.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
api_v1_router.include_router(landlord.router, prefix="/landlord", tags=["Landlord"])
api_v1_router.include_router(roles.router, tags=["Roles & Permissions"])
api_v1_router.include_router(users.router, tags=["Users"])

