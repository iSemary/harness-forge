import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.media.models import MediaFile
from app.repositories.base import BaseRepository


class MediaFileRepository(BaseRepository[MediaFile]):
    """Repository for MediaFile persistence operations.

    Handles CRUD for media files with tenant scoping.
    """

    def __init__(self):
        super().__init__(MediaFile)
        self.tenant_scoped = True
        self.searchable_fields = ("original_name",)
        self.sortable_fields = ("id", "original_name", "created_at", "updated_at")
        self.filterable_fields = ("mime_type", "access_level", "status", "disk")

    async def get_by_id(
        self,
        db: AsyncSession,
        media_id: uuid.UUID,
        tenant_id: uuid.UUID | None = None,
    ) -> MediaFile | None:
        """Retrieve a media file by ID, respecting tenant boundaries.

        Args:
            db: Async database session.
            media_id: UUID of the media file.
            tenant_id: Optional tenant ID for tenant-scoped lookup.

        Returns:
            MediaFile instance if found, None otherwise.
        """
        return await super().get_by_id(
            db, media_id, tenant_id=tenant_id, include_trashed=False
        )

    async def list_by_tenant(
        self,
        db: AsyncSession,
        tenant_id: uuid.UUID | None,
    ) -> list[MediaFile]:
        """List non-trashed media files for a tenant.

        Args:
            db: Async database session.
            tenant_id: Optional tenant ID. If None, lists landlord media.

        Returns:
            List of MediaFile instances.
        """
        from app.core.query import TableListParams

        params = TableListParams(
            page=1,
            per_page=-1,
            return_all=True,
            trashed="without",
        )
        rows, _ = await self.list_paginated(db, tenant_id, params)
        return rows


__all__ = ["MediaFileRepository"]