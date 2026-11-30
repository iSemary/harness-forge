import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.response import api_success
from app.modules.playground.application.schemas import (
    PlaygroundSessionCreate,
    PlaygroundSessionUpdate,
    PlaygroundTurnRequest,
    SaveOverridesRequest,
)
from app.modules.playground.application.service import PlaygroundApplicationService
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()


@router.get("/sessions")
async def list_playground_sessions(
    agent_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.EXECUTIONS_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    List playground chat sessions for an agent. Guarded by executions:read.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required."
        )

    sessions = await PlaygroundApplicationService.list_sessions(
        db=db,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
    )
    return api_success(data=[s.model_dump(mode="json") for s in sessions])


@router.post("/sessions")
async def create_playground_session(
    agent_id: uuid.UUID,
    payload: PlaygroundSessionCreate,
    actor: CurrentActor = Depends(require_permission(Permission.EXECUTIONS_RUN)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Create a new playground chat session. Guarded by executions:run.
    """
    if not actor.tenant_id or not actor.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant and user context required."
        )

    session = await PlaygroundApplicationService.create_session(
        db=db,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
        user_id=actor.user_id,
        title=payload.title,
        config_json=payload.config_json,
    )
    return api_success(data=session.model_dump(mode="json"))


@router.get("/sessions/{session_id}")
async def get_playground_session(
    agent_id: uuid.UUID,
    session_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.EXECUTIONS_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Get session details and full multi-turn message history. Guarded by executions:read.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required."
        )

    session = await PlaygroundApplicationService.get_session_detail(
        db=db,
        session_id=session_id,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
    )
    return api_success(data=session.model_dump(mode="json"))


@router.patch("/sessions/{session_id}")
async def update_playground_session(
    agent_id: uuid.UUID,
    session_id: uuid.UUID,
    payload: PlaygroundSessionUpdate,
    actor: CurrentActor = Depends(require_permission(Permission.EXECUTIONS_RUN)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Update session title or playground override configuration. Guarded by executions:run.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required."
        )

    updated = await PlaygroundApplicationService.update_session(
        db=db,
        session_id=session_id,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
        title=payload.title,
        config_json=payload.config_json,
    )
    return api_success(data=updated.model_dump(mode="json"))


@router.delete("/sessions/{session_id}")
async def delete_playground_session(
    agent_id: uuid.UUID,
    session_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.EXECUTIONS_RUN)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Soft-delete a playground session and its messages. Guarded by executions:run.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required."
        )

    await PlaygroundApplicationService.delete_session(
        db=db,
        session_id=session_id,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
    )
    return api_success(message="Playground session deleted")


@router.post("/sessions/{session_id}/clear")
async def clear_playground_session(
    agent_id: uuid.UUID,
    session_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.EXECUTIONS_RUN)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Clear all messages within an active session without deleting the thread. Guarded by executions:run.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required."
        )

    count = await PlaygroundApplicationService.clear_session_messages(
        db=db,
        session_id=session_id,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
    )
    return api_success(data={"cleared_count": count})


@router.post("/sessions/{session_id}/turns/stream")
async def stream_playground_turn(
    agent_id: uuid.UUID,
    session_id: uuid.UUID,
    payload: PlaygroundTurnRequest,
    x_llm_api_key: str | None = Header(default=None, alias="X-LLM-API-Key"),
    actor: CurrentActor = Depends(require_permission(Permission.EXECUTIONS_RUN)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Streams multi-turn chat response via Server-Sent Events (SSE).
    Accepts optional per-session BYOK header 'X-LLM-API-Key' without persisting plaintext keys.
    Guarded by executions:run.
    """
    if not actor.tenant_id or not actor.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant and user context required."
        )

    stream = PlaygroundApplicationService.stream_turn(
        db=db,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
        user_id=actor.user_id,
        session_id=session_id,
        request=payload,
        byok_key=x_llm_api_key,
    )

    return StreamingResponse(
        stream,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/save-overrides")
async def save_overrides_to_agent(
    agent_id: uuid.UUID,
    payload: SaveOverridesRequest,
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_UPDATE)),
    db: AsyncSession = Depends(get_request_db),
):
    """
    Promote tuned system prompt, model, or temperature back to the agent definition.
    Guarded by agents:update.
    """
    if not actor.tenant_id or not actor.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant context required."
        )

    resp = await PlaygroundApplicationService.save_overrides_to_agent(
        db=db,
        tenant_id=actor.tenant_id,
        agent_id=agent_id,
        user_id=actor.user_id,
        user_email=actor.email,
        overrides=payload,
    )
    return api_success(data=resp.model_dump(mode="json"), message=resp.message)
