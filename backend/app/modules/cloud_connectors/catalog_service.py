import logging
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.cloud_connectors.catalog import DEFAULT_CONNECTORS
from app.modules.cloud_connectors.models import Connector

logger = logging.getLogger(__name__)


class ConnectorCatalogService:
    @classmethod
    async def ensure_default_connectors_seeded(cls, db: AsyncSession) -> int:
        """
        Seeds default connectors into harnessforge_utilities if not present.
        Returns the number of newly seeded connectors.
        """
        seeded_count = 0
        for item in DEFAULT_CONNECTORS:
            stmt = select(Connector).where(Connector.provider == item["provider"])
            existing = (await db.execute(stmt)).scalar_one_or_none()
            if not existing:
                connector = Connector(
                    id=uuid.uuid4(),
                    provider=item["provider"],
                    name=item["name"],
                    category=item["category"],
                    authentication_type=item["authentication_type"],
                    description=item["description"],
                    default_scopes=item["default_scopes"],
                    credential_schema=item["credential_schema"],
                    is_active=True,
                    sort_order=item.get("sort_order", 0),
                )
                db.add(connector)
                seeded_count += 1
            else:
                # Update existing definition if schema or description updated
                existing.name = item["name"]
                existing.category = item["category"]
                existing.authentication_type = item["authentication_type"]
                existing.description = item["description"]
                existing.default_scopes = item["default_scopes"]
                existing.credential_schema = item["credential_schema"]
                existing.sort_order = item.get("sort_order", 0)

        if seeded_count > 0:
            await db.commit()
            logger.info("Seeded %d cloud connectors into utilities DB", seeded_count)
        else:
            await db.commit()

        return seeded_count

    @classmethod
    async def list_active_connectors(
        cls,
        db: AsyncSession,
        category: str | None = None,
        search: str | None = None,
    ) -> list[Connector]:
        stmt = (
            select(Connector)
            .where(Connector.deleted_at.is_(None), Connector.is_active.is_(True))
            .order_by(Connector.sort_order.asc(), Connector.name.asc())
        )
        if category and category != "all":
            stmt = stmt.where(Connector.category == category)
        if search and search.strip():
            term = f"%{search.strip().lower()}%"
            stmt = stmt.where(
                (Connector.name.ilike(term)) | (Connector.provider.ilike(term)) | (Connector.description.ilike(term))
            )
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @classmethod
    async def get_by_provider(cls, db: AsyncSession, provider: str) -> Connector | None:
        stmt = select(Connector).where(
            Connector.provider == provider.lower(),
            Connector.deleted_at.is_(None),
            Connector.is_active.is_(True),
        )
        return (await db.execute(stmt)).scalar_one_or_none()
