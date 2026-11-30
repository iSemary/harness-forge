import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import desc, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.executions.models import Execution
from app.modules.playground.infrastructure.models import PlaygroundMessage, PlaygroundSession


class SqlAlchemyPlaygroundRepository:
    """
    Repository handling persistence for Playground sessions, multi-turn messages,
    and associated telemetry execution records.
    """

    @classmethod
    async def get_session(
        cls,
        db: AsyncSession,
        session_id: uuid.UUID,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
    ) -> PlaygroundSession | None:
        stmt = select(PlaygroundSession).where(
            PlaygroundSession.id == session_id,
            PlaygroundSession.tenant_id == tenant_id,
            PlaygroundSession.agent_id == agent_id,
            PlaygroundSession.deleted_at.is_(None),
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @classmethod
    async def list_sessions(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
    ) -> list[PlaygroundSession]:
        stmt = (
            select(PlaygroundSession)
            .where(
                PlaygroundSession.tenant_id == tenant_id,
                PlaygroundSession.agent_id == agent_id,
                PlaygroundSession.deleted_at.is_(None),
            )
            .order_by(
                desc(func.coalesce(PlaygroundSession.last_message_at, PlaygroundSession.created_at))
            )
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @classmethod
    async def create_session(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        user_id: uuid.UUID,
        title: str = "New Chat",
        config_json: dict[str, Any] | None = None,
    ) -> PlaygroundSession:
        session = PlaygroundSession(
            tenant_id=tenant_id,
            agent_id=agent_id,
            user_id=user_id,
            title=title,
            config_json=config_json or {},
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)
        return session

    @classmethod
    async def update_session(
        cls,
        db: AsyncSession,
        session: PlaygroundSession,
        title: str | None = None,
        config_json: dict[str, Any] | None = None,
        last_message_at: datetime | None = None,
    ) -> PlaygroundSession:
        if title is not None:
            session.title = title
        if config_json is not None:
            merged = dict(session.config_json or {})
            merged.update(config_json)
            session.config_json = merged
        if last_message_at is not None:
            session.last_message_at = last_message_at

        await db.commit()
        await db.refresh(session)
        return session

    @classmethod
    async def soft_delete_session(
        cls,
        db: AsyncSession,
        session: PlaygroundSession,
    ) -> None:
        session.deleted_at = datetime.now(UTC)
        await db.commit()

    @classmethod
    async def clear_session_messages(
        cls,
        db: AsyncSession,
        session_id: uuid.UUID,
        tenant_id: uuid.UUID,
    ) -> int:
        now = datetime.now(UTC)
        stmt = (
            update(PlaygroundMessage)
            .where(
                PlaygroundMessage.session_id == session_id,
                PlaygroundMessage.tenant_id == tenant_id,
                PlaygroundMessage.deleted_at.is_(None),
            )
            .values(deleted_at=now)
        )
        res = await db.execute(stmt)
        await db.commit()
        return res.rowcount

    @classmethod
    async def get_messages(
        cls,
        db: AsyncSession,
        session_id: uuid.UUID,
        tenant_id: uuid.UUID,
        limit: int = 100,
    ) -> list[PlaygroundMessage]:
        stmt = (
            select(PlaygroundMessage)
            .where(
                PlaygroundMessage.session_id == session_id,
                PlaygroundMessage.tenant_id == tenant_id,
                PlaygroundMessage.deleted_at.is_(None),
            )
            .order_by(PlaygroundMessage.created_at.asc())
            .limit(limit)
        )
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @classmethod
    async def create_message(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        session_id: uuid.UUID,
        agent_id: uuid.UUID,
        role: str,
        content: str,
        model_used: str | None = None,
        provider_mode: str = "simulated",
        tokens_prompt: int = 0,
        tokens_completion: int = 0,
        tokens_total: int = 0,
        latency_ms: float = 0.0,
        cost_usd: float = 0.0,
        citations_json: list[dict[str, Any]] | None = None,
        rag_meta_json: dict[str, Any] | None = None,
        assembled_prompt_json: list[dict[str, Any]] | None = None,
        execution_id: uuid.UUID | None = None,
    ) -> PlaygroundMessage:
        msg = PlaygroundMessage(
            tenant_id=tenant_id,
            session_id=session_id,
            agent_id=agent_id,
            role=role,
            content=content,
            model_used=model_used,
            provider_mode=provider_mode,
            tokens_prompt=tokens_prompt,
            tokens_completion=tokens_completion,
            tokens_total=tokens_total,
            latency_ms=latency_ms,
            cost_usd=cost_usd,
            citations_json=citations_json,
            rag_meta_json=rag_meta_json,
            assembled_prompt_json=assembled_prompt_json,
            execution_id=execution_id,
        )
        db.add(msg)
        await db.commit()
        await db.refresh(msg)
        return msg

    @classmethod
    async def create_execution(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        run_code: str,
        status: str,
        tokens_used: int,
        duration_ms: int,
        cost_usd: float,
        summary: str | None,
    ) -> Execution:
        now = datetime.now(UTC)
        execution = Execution(
            tenant_id=tenant_id,
            agent_id=agent_id,
            run_code=run_code,
            trigger_type="playground",
            status=status,
            tokens_used=tokens_used,
            duration_ms=duration_ms,
            cost_usd=cost_usd,
            summary=summary,
            started_at=now,
            completed_at=now,
        )
        db.add(execution)
        await db.commit()
        await db.refresh(execution)
        return execution
