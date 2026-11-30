from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.response import api_success
from app.modules.agent_builder.schemas import CopilotRequest, WorkflowTestRequest
from app.modules.agent_builder.service import AgentBuilderService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


@router.post("/copilot")
async def agent_builder_copilot(
    payload: CopilotRequest,
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_UPDATE)),
    x_llm_api_key: str | None = Header(default=None, alias="X-LLM-API-Key"),
):
    """
    AI Copilot endpoint that generates or modifies a React Flow workflow graph from natural language.
    Guarded by agents:update.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tenant context required.",
        )

    result = await AgentBuilderService.generate_workflow_with_copilot(
        payload=payload,
        byok_key=x_llm_api_key,
    )
    return api_success(data=result.model_dump(mode="json"))


@router.post("/test")
async def agent_builder_test(
    payload: WorkflowTestRequest,
    actor: CurrentActor = Depends(require_permission(Permission.EXECUTIONS_RUN)),
    db: AsyncSession = Depends(get_request_db),
    x_llm_api_key: str | None = Header(default=None, alias="X-LLM-API-Key"),
):
    """
    Step-by-step workflow test runner returning per-node execution traces and final output.
    Guarded by executions:run.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tenant context required.",
        )

    result = await AgentBuilderService.run_workflow_test(
        db=db,
        tenant_id=actor.tenant_id,
        payload=payload,
        byok_key=x_llm_api_key,
    )
    return api_success(data=result.model_dump(mode="json"))
