import json
import logging
import time
import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crud import record_activity
from app.modules.agents.models import Agent
from app.modules.playground.application.schemas import (
    PlaygroundMessageResponse,
    PlaygroundSessionDetailResponse,
    PlaygroundSessionResponse,
    PlaygroundTurnRequest,
    SaveOverridesRequest,
    SaveOverridesResponse,
)
from app.modules.playground.domain.entities import (
    PromptAssembler,
    SmartRAGGatePolicy,
)
from app.modules.playground.infrastructure.models import PlaygroundMessage
from app.modules.playground.infrastructure.repository import SqlAlchemyPlaygroundRepository
from app.providers.llm.base import LLMMessage, LLMRequest
from app.providers.llm.factory import LLMProviderRegistry
from app.runtime.rag import AgentRuntimeRAGHook

logger = logging.getLogger(__name__)


def _estimate_cost(model_id: str, prompt_tokens: int, completion_tokens: int) -> float:
    norm = model_id.lower()
    # Approximate pricing per 1M tokens ($)
    if "gpt-4o-mini" in norm:
        cost = (prompt_tokens * 0.15 + completion_tokens * 0.60) / 1_000_000.0
    elif "gpt-4o" in norm:
        cost = (prompt_tokens * 2.50 + completion_tokens * 10.00) / 1_000_000.0
    elif "claude-3-5-sonnet" in norm:
        cost = (prompt_tokens * 3.00 + completion_tokens * 15.00) / 1_000_000.0
    elif "gemini-1.5-flash" in norm:
        cost = (prompt_tokens * 0.075 + completion_tokens * 0.30) / 1_000_000.0
    else:
        cost = (prompt_tokens * 1.00 + completion_tokens * 3.00) / 1_000_000.0
    return round(cost, 6)


class PlaygroundApplicationService:
    @classmethod
    async def list_sessions(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
    ) -> list[PlaygroundSessionResponse]:
        sessions = await SqlAlchemyPlaygroundRepository.list_sessions(db, tenant_id, agent_id)
        if not sessions:
            return []

        # Count active messages per session
        count_stmt = (
            select(
                PlaygroundMessage.session_id,
                func.count(PlaygroundMessage.id).label("count"),
            )
            .where(
                PlaygroundMessage.tenant_id == tenant_id,
                PlaygroundMessage.agent_id == agent_id,
                PlaygroundMessage.deleted_at.is_(None),
            )
            .group_by(PlaygroundMessage.session_id)
        )
        count_res = await db.execute(count_stmt)
        counts = {row[0]: row[1] for row in count_res.all()}

        results = []
        for s in sessions:
            resp = PlaygroundSessionResponse.model_validate(s)
            resp.message_count = counts.get(s.id, 0)
            results.append(resp)
        return results

    @classmethod
    async def create_session(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        user_id: uuid.UUID,
        title: str = "New Chat",
        config_json: dict[str, Any] | None = None,
    ) -> PlaygroundSessionResponse:
        agent = await db.get(Agent, agent_id)
        if not agent or agent.tenant_id != tenant_id or agent.deleted_at is not None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")

        session = await SqlAlchemyPlaygroundRepository.create_session(
            db=db,
            tenant_id=tenant_id,
            agent_id=agent_id,
            user_id=user_id,
            title=title,
            config_json=config_json or {},
        )
        return PlaygroundSessionResponse.model_validate(session)

    @classmethod
    async def get_session_detail(
        cls,
        db: AsyncSession,
        session_id: uuid.UUID,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
    ) -> PlaygroundSessionDetailResponse:
        session = await SqlAlchemyPlaygroundRepository.get_session(
            db, session_id, tenant_id, agent_id
        )
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Playground session not found"
            )

        messages = await SqlAlchemyPlaygroundRepository.get_messages(db, session_id, tenant_id)
        msg_responses = [PlaygroundMessageResponse.model_validate(m) for m in messages]
        return PlaygroundSessionDetailResponse(
            id=session.id,
            tenant_id=session.tenant_id,
            agent_id=session.agent_id,
            title=session.title,
            config_json=session.config_json or {},
            last_message_at=session.last_message_at,
            created_at=session.created_at,
            updated_at=session.updated_at,
            message_count=len(msg_responses),
            messages=msg_responses,
        )

    @classmethod
    async def update_session(
        cls,
        db: AsyncSession,
        session_id: uuid.UUID,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        title: str | None = None,
        config_json: dict[str, Any] | None = None,
    ) -> PlaygroundSessionResponse:
        session = await SqlAlchemyPlaygroundRepository.get_session(
            db, session_id, tenant_id, agent_id
        )
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Playground session not found"
            )

        updated = await SqlAlchemyPlaygroundRepository.update_session(
            db, session, title=title, config_json=config_json
        )
        return PlaygroundSessionResponse.model_validate(updated)

    @classmethod
    async def delete_session(
        cls,
        db: AsyncSession,
        session_id: uuid.UUID,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
    ) -> None:
        session = await SqlAlchemyPlaygroundRepository.get_session(
            db, session_id, tenant_id, agent_id
        )
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Playground session not found"
            )

        await SqlAlchemyPlaygroundRepository.soft_delete_session(db, session)

    @classmethod
    async def clear_session_messages(
        cls,
        db: AsyncSession,
        session_id: uuid.UUID,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
    ) -> int:
        session = await SqlAlchemyPlaygroundRepository.get_session(
            db, session_id, tenant_id, agent_id
        )
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Playground session not found"
            )

        count = await SqlAlchemyPlaygroundRepository.clear_session_messages(
            db, session_id, tenant_id
        )
        return count

    @classmethod
    async def stream_turn(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        user_id: uuid.UUID,
        session_id: uuid.UUID,
        request: PlaygroundTurnRequest,
        byok_key: str | None = None,
    ) -> AsyncGenerator[str, None]:
        start_time = time.perf_counter()

        # 1. Fetch Agent
        agent = await db.get(Agent, agent_id)
        if not agent or agent.tenant_id != tenant_id or agent.deleted_at is not None:
            yield f"data: {json.dumps({'event': 'error', 'data': {'message': 'Agent not found'}})}\n\n"
            return

        # 2. Fetch Session (or create on first chat)
        session = await SqlAlchemyPlaygroundRepository.get_session(
            db, session_id, tenant_id, agent_id
        )
        if not session:
            yield f"data: {json.dumps({'event': 'error', 'data': {'message': 'Session not found'}})}\n\n"
            return

        # 3. Resolve Overrides & Effective Config
        cfg = session.config_json or {}
        effective_model = request.model_id or cfg.get("model_id") or agent.model or "gpt-4o"
        effective_temp = (
            request.temperature
            if request.temperature is not None
            else (
                cfg.get("temperature")
                if cfg.get("temperature") is not None
                else (agent.temperature or 0.7)
            )
        )
        effective_max_tokens = request.max_tokens or cfg.get("max_tokens") or 1500
        effective_system_prompt = (
            request.system_prompt
            if request.system_prompt is not None
            else (
                cfg.get("system_prompt")
                if cfg.get("system_prompt") is not None
                else (agent.system_prompt or "")
            )
        )
        effective_rag_mode = (
            request.rag_mode or cfg.get("rag_mode") or "auto"
        )
        effective_top_k = request.top_k or cfg.get("top_k") or 5
        effective_hybrid_alpha = (
            request.hybrid_alpha
            if request.hybrid_alpha is not None
            else cfg.get("hybrid_alpha", 0.7)
        )

        # 4. Save User Message
        user_msg = await SqlAlchemyPlaygroundRepository.create_message(
            db=db,
            tenant_id=tenant_id,
            session_id=session_id,
            agent_id=agent_id,
            role="user",
            content=request.prompt.strip(),
            model_used=effective_model,
        )

        # 5. Smart RAG Gating & Retrieval
        rag_start = time.perf_counter()
        should_retrieve, gate_reason = SmartRAGGatePolicy.should_attempt_retrieval(
            request.prompt, effective_rag_mode
        )

        context_prompt = ""
        citations: list[dict[str, Any]] = []
        rag_decision: dict[str, Any] = {
            "mode": effective_rag_mode,
            "triggered": False,
            "reason": gate_reason,
            "max_similarity": None,
            "chunks_used": 0,
            "latency_ms": 0.0,
        }

        if should_retrieve:
            rag_res = await AgentRuntimeRAGHook.retrieve_context(
                db=db,
                tenant_id=tenant_id,
                agent_id=agent_id,
                user_prompt=request.prompt.strip(),
                max_tokens=2000,
                top_k=effective_top_k,
                hybrid_alpha=effective_hybrid_alpha,
                min_similarity=0.0,
            )
            rag_elapsed = (time.perf_counter() - rag_start) * 1000

            if rag_res.has_context:
                is_relevant, filter_reason, filtered_chunks = (
                    SmartRAGGatePolicy.filter_relevant_chunks(
                        rag_res.chunks, effective_rag_mode, min_similarity=0.25
                    )
                )
                if is_relevant:
                    context_prompt = rag_res.context_prompt
                    citations = rag_res.citations
                    rag_decision.update(
                        {
                            "triggered": True,
                            "reason": filter_reason,
                            "max_similarity": rag_res.max_similarity,
                            "chunks_used": len(filtered_chunks),
                            "latency_ms": round(rag_elapsed, 2),
                        }
                    )
                else:
                    rag_decision.update(
                        {
                            "triggered": False,
                            "reason": filter_reason,
                            "max_similarity": rag_res.max_similarity,
                            "chunks_used": 0,
                            "latency_ms": round(rag_elapsed, 2),
                        }
                    )
            else:
                rag_decision.update(
                    {
                        "triggered": False,
                        "reason": rag_res.decision_reason or "No relevant chunks found",
                        "latency_ms": round(rag_elapsed, 2),
                    }
                )

        # 6. Load Conversation History & Assemble Prompt
        existing_messages = await SqlAlchemyPlaygroundRepository.get_messages(
            db, session_id, tenant_id, limit=30
        )
        history_llm_messages = [
            LLMMessage(role=m.role, content=m.content)
            for m in existing_messages
            if m.id != user_msg.id and m.role in ("user", "assistant")
        ]

        assembled_messages = PromptAssembler.build_messages(
            system_prompt=effective_system_prompt,
            context_prompt=context_prompt,
            history=history_llm_messages,
            current_user_prompt=request.prompt,
        )
        assembled_snapshot = [
            {"role": m.role, "content": m.content} for m in assembled_messages
        ]

        # 7. Resolve LLM Adapter
        adapter, resolved_key, provider_mode = LLMProviderRegistry.resolve_adapter(
            provider_name=None,
            model_id=effective_model,
            byok_key=byok_key,
        )

        # 8. Emit SSE Metadata Event
        init_payload = {
            "session_id": str(session_id),
            "user_message_id": str(user_msg.id),
            "provider_mode": provider_mode,
            "model": effective_model,
            "rag_decision": rag_decision,
            "citations": citations,
            "assembled_prompt": assembled_snapshot,
        }
        yield f"data: {json.dumps({'event': 'metadata', 'data': init_payload})}\n\n"

        # 9. Stream Chat Turn
        llm_request = LLMRequest(
            model_id=effective_model,
            messages=assembled_messages,
            temperature=effective_temp,
            max_tokens=effective_max_tokens,
            api_key=resolved_key,
        )

        full_content_parts: list[str] = []
        prompt_tokens = 0
        completion_tokens = 0
        execution_status = "completed"
        error_msg = None

        try:
            async for chunk in adapter.stream_chat(llm_request):
                if chunk.delta:
                    full_content_parts.append(chunk.delta)
                    yield f"data: {json.dumps({'event': 'delta', 'data': {'text': chunk.delta}})}\n\n"

                if chunk.prompt_tokens > 0:
                    prompt_tokens = chunk.prompt_tokens
                if chunk.completion_tokens > 0:
                    completion_tokens = chunk.completion_tokens

        except Exception as exc:
            logger.error("LLM Streaming failed: %s", exc, exc_info=True)
            execution_status = "failed"
            error_msg = str(exc)
            yield f"data: {json.dumps({'event': 'error', 'data': {'message': f'Execution failed: {error_msg}'}})}\n\n"

        full_completion = "".join(full_content_parts)
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        tokens_total = prompt_tokens + completion_tokens
        cost_usd = _estimate_cost(effective_model, prompt_tokens, completion_tokens)
        run_code = f"RUN-PG-{uuid.uuid4().hex[:8].upper()}"

        # 10. Record Execution in executions table
        execution = await SqlAlchemyPlaygroundRepository.create_execution(
            db=db,
            tenant_id=tenant_id,
            agent_id=agent_id,
            run_code=run_code,
            status=execution_status,
            tokens_used=tokens_total,
            duration_ms=int(elapsed_ms),
            cost_usd=cost_usd,
            summary=f"Playground turn via {effective_model} ({provider_mode}) - {rag_decision['reason']}",
        )

        # 11. Save Assistant Message in playground_messages
        assistant_msg = await SqlAlchemyPlaygroundRepository.create_message(
            db=db,
            tenant_id=tenant_id,
            session_id=session_id,
            agent_id=agent_id,
            role="assistant",
            content=full_completion if full_completion else (error_msg or "No content generated"),
            model_used=effective_model,
            provider_mode=provider_mode,
            tokens_prompt=prompt_tokens,
            tokens_completion=completion_tokens,
            tokens_total=tokens_total,
            latency_ms=elapsed_ms,
            cost_usd=cost_usd,
            citations_json=citations,
            rag_meta_json=rag_decision,
            assembled_prompt_json=assembled_snapshot,
            execution_id=execution.id,
        )

        # 12. Update Session Title & Last Message Timestamp
        now = datetime.now(UTC)
        auto_title = None
        if session.title in ("New Chat", "", None):
            first_words = request.prompt.strip().split("\n")[0][:40]
            auto_title = first_words if first_words else "Chat Session"

        await SqlAlchemyPlaygroundRepository.update_session(
            db=db,
            session=session,
            title=auto_title,
            last_message_at=now,
        )

        # 13. Emit Done Event
        done_payload = {
            "message": PlaygroundMessageResponse.model_validate(assistant_msg).model_dump(
                mode="json"
            ),
            "execution_id": str(execution.id),
            "run_code": execution.run_code,
            "metrics": {
                "latency_ms": elapsed_ms,
                "tokens_prompt": prompt_tokens,
                "tokens_completion": completion_tokens,
                "tokens_total": tokens_total,
                "cost_usd": cost_usd,
                "provider_mode": provider_mode,
            },
        }
        yield f"data: {json.dumps({'event': 'done', 'data': done_payload})}\n\n"

    @classmethod
    async def save_overrides_to_agent(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        user_id: uuid.UUID,
        user_email: str,
        overrides: SaveOverridesRequest,
    ) -> SaveOverridesResponse:
        agent = await db.get(Agent, agent_id)
        if not agent or agent.tenant_id != tenant_id or agent.deleted_at is not None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")

        old_values = {
            "model": agent.model,
            "temperature": agent.temperature,
            "system_prompt": agent.system_prompt,
        }

        if overrides.model is not None:
            agent.model = overrides.model
        if overrides.temperature is not None:
            agent.temperature = overrides.temperature
        if overrides.system_prompt is not None:
            agent.system_prompt = overrides.system_prompt

        new_values = {
            "model": agent.model,
            "temperature": agent.temperature,
            "system_prompt": agent.system_prompt,
        }

        await db.commit()
        await db.refresh(agent)

        # Record activity diff
        await record_activity(
            db=db,
            tenant_id=tenant_id,
            actor_id=user_id,
            actor_email=user_email,
            auditable_type="Agent",
            auditable_id=agent.id,
            event="updated",
            old_values=old_values,
            new_values=new_values,
        )

        return SaveOverridesResponse(
            success=True,
            message="Playground overrides successfully saved to agent configuration",
            agent_id=agent.id,
            model=agent.model,
            temperature=agent.temperature,
            system_prompt=agent.system_prompt or "",
        )
