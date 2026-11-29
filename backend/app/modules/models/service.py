import uuid

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.models.catalog import INITIAL_AI_MODELS
from app.modules.models.models import AIModel


class AIModelService:
    @staticmethod
    async def ensure_default_models_seeded(db: AsyncSession) -> int:
        """
        Idempotently seeds all default models from INITIAL_AI_MODELS if not already present.
        """
        existing_result = await db.execute(select(AIModel.model_id))
        existing_ids = set(existing_result.scalars().all())

        new_models = []
        for item in INITIAL_AI_MODELS:
            m_id = item["model_id"]
            if m_id not in existing_ids:
                new_models.append(
                    AIModel(
                        model_id=m_id,
                        name=item["name"],
                        provider=item["provider"],
                        context_window=item["context_window"],
                        tier=item["tier"],
                        capabilities=item["capabilities"],
                        embedding_dimensions=item.get("embedding_dimensions"),
                        is_active=item.get("is_active", True),
                    )
                )

        if new_models:
            db.add_all(new_models)
            await db.flush()
            await db.commit()

        return len(new_models)

    @staticmethod
    async def list_active_models(
        db: AsyncSession,
        search: str | None = None,
        provider: str | None = None,
        tier: str | None = None,
        capability: str | None = None,
        page: int = 1,
        per_page: int = 10,
    ) -> tuple[list[AIModel], int]:
        """
        Returns active, non-deleted AI models with search, capability filter, and pagination.
        """
        stmt = select(AIModel).where(
            AIModel.deleted_at.is_(None),
            AIModel.is_active.is_(True),
        )

        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    AIModel.model_id.ilike(term),
                    AIModel.name.ilike(term),
                    AIModel.provider.ilike(term),
                    AIModel.tier.ilike(term),
                )
            )

        if provider and provider.strip() and provider.lower() != "all":
            stmt = stmt.where(AIModel.provider.ilike(provider.strip()))

        if tier and tier.strip() and tier.lower() != "all":
            stmt = stmt.where(AIModel.tier.ilike(tier.strip()))

        if capability and capability.strip() and capability.lower() != "all":
            cap = capability.strip()
            stmt = stmt.where(cast(AIModel.capabilities, String).ilike(f'%"{cap}"%'))

        # Count total
        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = int((await db.execute(count_stmt)).scalar_one() or 0)

        # Pagination & deterministic ordering
        stmt = stmt.order_by(AIModel.provider.asc(), AIModel.name.asc())

        if per_page > 0:
            offset = max(0, (page - 1) * per_page)
            stmt = stmt.offset(offset).limit(per_page)

        result = await db.execute(stmt)
        rows = list(result.scalars().all())
        return rows, total

    @staticmethod
    async def get_active_model(db: AsyncSession, identifier: str) -> AIModel | None:
        """
        Finds an active model by model_id (e.g. 'claude-3-7-sonnet') or primary key UUID.
        """
        clean = identifier.strip()

        # Check by model_id first
        stmt = select(AIModel).where(
            AIModel.deleted_at.is_(None),
            AIModel.is_active.is_(True),
            AIModel.model_id == clean,
        )
        res = await db.execute(stmt)
        obj = res.scalar_one_or_none()
        if obj:
            return obj

        # Check by UUID if valid
        try:
            u = uuid.UUID(clean)
            stmt_u = select(AIModel).where(
                AIModel.deleted_at.is_(None),
                AIModel.is_active.is_(True),
                AIModel.id == u,
            )
            res_u = await db.execute(stmt_u)
            return res_u.scalar_one_or_none()
        except ValueError:
            return None
