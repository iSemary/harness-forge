import hashlib
import re
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from fastapi import HTTPException, Request, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.crud import record_activity
from app.core.query import TableListParams
from app.modules.media.models import MediaFile
from app.modules.media.schemas import MediaFileResponse
from app.modules.media.repositories import MediaFileRepository
from app.modules.media.validation import MediaValidationError, validate_file
from app.security.rbac import CurrentActor

_media_repo = MediaFileRepository()


class MediaService:
    """Application service for media file operations.

    Delegates data access to MediaFileRepository.
    Business logic (validation, storage, activity logging) lives here.
    """

    @staticmethod
    def get_storage_root() -> Path:
        """Returns the absolute root directory for media files storage."""
        root = Path(settings.MEDIA_STORAGE_DIR)
        if not root.is_absolute():
            # If relative, resolve relative to current working directory
            root = Path.cwd() / root
        root.mkdir(parents=True, exist_ok=True)
        return root.resolve()

    @staticmethod
    def resolve_disk_path(storage_key: str) -> Path:
        """Safely resolve a storage key to an absolute disk path with traversal protection.

        Args:
            storage_key: Relative storage key under the media root.

        Returns:
            Absolute resolved disk path.

        Raises:
            HTTPException: 400 if the path escapes the storage root.
        """
        clean_key = storage_key.lstrip("/")
        root = MediaService.get_storage_root()
        target = (root / clean_key).resolve()
        if not target.is_relative_to(root):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid storage key: directory traversal is prohibited.",
            )
        return target

    @staticmethod
    def build_public_url(request: Request | None, media: MediaFile) -> str:
        """Format a host-aware public URL for a media file.

        Args:
            request: Optional current HTTP request for host-aware URL building.
            media: MediaFile instance.

        Returns:
            Public URL string, or empty string if the file is not public.
        """
        if media.access_level != "public":
            return ""

        path = f"/apis/v1/media/{media.id}/content"
        if not request:
            return f"{settings.FRONTEND_URL.rstrip('/')}{path}"

        proto = (
            request.headers.get("x-forwarded-proto")
            or request.url.scheme
            or "http"
        )
        host = (
            request.headers.get("x-forwarded-host")
            or request.headers.get("host")
            or request.url.netloc
        )
        return f"{proto}://{host}{path}"

    @classmethod
    async def upload(
        cls,
        db: AsyncSession,
        *,
        file: UploadFile,
        actor: CurrentActor,
        access_level: str = "public",
        folder: str = "media",
        request: Request | None = None,
    ) -> MediaFile:
        """Upload a single file, write to disk, and persist DB record.

        Args:
            db: Async database session.
            file: Uploaded file from the client.
            actor: Authenticated current actor.
            access_level: Access level ("public", "private", etc.).
            folder: Storage subfolder.
            request: Optional current HTTP request for URL building.

        Returns:
            Created MediaFile instance with computed public URL.

        Raises:
            HTTPException: 400 if the file cannot be read.
            HTTPException: 422 if the file is empty or fails validation.
            HTTPException: 500 if writing to disk fails.
        """
        raw_name = file.filename or "uploaded_file"
        try:
            content = await file.read()
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to read uploaded file: {exc}",
            ) from exc

        if not content:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Uploaded file is empty.",
            )

        try:
            ext, mime_type, safe_content = validate_file(content, raw_name)
        except MediaValidationError as err:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=str(err),
            ) from err

        file_id = uuid.uuid4()
        hash_name = f"{file_id}.{ext}"
        now = datetime.now(UTC)

        # Tenant scoping: tenants/{slug}/media/YYYY/MM/... vs landlord/media/YYYY/MM/...
        clean_folder = re.sub(r"[^a-zA-Z0-9_\-]", "", folder).strip() or "media"
        if actor.tenant_slug:
            prefix = f"tenants/{actor.tenant_slug}"
        elif actor.tenant_id:
            prefix = f"tenants/{actor.tenant_id}"
        else:
            prefix = "landlord"

        storage_key = f"{prefix}/{clean_folder}/{now.strftime('%Y')}/{now.strftime('%m')}/{hash_name}"
        disk_path = cls.resolve_disk_path(storage_key)
        disk_path.parent.mkdir(parents=True, exist_ok=True)

        try:
            disk_path.write_bytes(safe_content)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to write file to storage: {exc}",
            ) from exc

        checksum = hashlib.sha256(safe_content).hexdigest()

        media = MediaFile(
            id=file_id,
            tenant_id=actor.tenant_id,
            created_by=actor.user_id,
            storage_key=storage_key,
            original_name=raw_name,
            hash_name=hash_name,
            extension=ext,
            mime_type=mime_type,
            size_bytes=len(safe_content),
            checksum_sha256=checksum,
            disk="local",
            access_level=access_level,
            status="active",
            metadata_json={
                "uploaded_by": str(actor.user_id),
                "uploaded_at": now.isoformat(),
                "storage_key": storage_key,
            },
        )
        db.add(media)
        await db.flush()

        await record_activity(
            db,
            tenant_id=actor.tenant_id,
            actor_id=actor.user_id,
            actor_name=actor.full_name,
            actor_email=actor.email,
            auditable_type="MediaFile",
            auditable_id=str(media.id),
            event="uploaded",
            new_values={
                "storage_key": media.storage_key,
                "original_name": media.original_name,
                "mime_type": media.mime_type,
                "size_bytes": media.size_bytes,
            },
        )
        await db.commit()
        await db.refresh(media)

        # Attach computed URL
        media.url = cls.build_public_url(request, media)
        return media

    @classmethod
    async def upload_bulk(
        cls,
        db: AsyncSession,
        *,
        files: list[UploadFile],
        actor: CurrentActor,
        access_level: str = "public",
        folder: str = "media",
        request: Request | None = None,
    ) -> list[MediaFile]:
        """Upload multiple files in bulk.

        Args:
            db: Async database session.
            files: List of uploaded files.
            actor: Authenticated current actor.
            access_level: Access level for all files.
            folder: Storage subfolder.
            request: Optional current HTTP request.

        Returns:
            List of created MediaFile instances.

        Raises:
            HTTPException: 422 if no files are provided or too many files.
        """
        if not files:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="No files provided for bulk upload.",
            )

        max_count = settings.MEDIA_MAX_BULK_COUNT
        if len(files) > max_count:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Too many files: maximum allowed is {max_count}.",
            )

        results: list[MediaFile] = []
        for f in files:
            uploaded = await cls.upload(
                db,
                file=f,
                actor=actor,
                access_level=access_level,
                folder=folder,
                request=request,
            )
            results.append(uploaded)

        return results

    @classmethod
    async def get_by_id(
        cls,
        db: AsyncSession,
        media_id: uuid.UUID,
        tenant_id: uuid.UUID | None = None,
        is_super_admin: bool = False,
        allow_public: bool = False,
    ) -> MediaFile | None:
        """Find media record by ID, respecting tenant boundaries.

        Args:
            db: Async database session.
            media_id: UUID of the media file.
            tenant_id: Optional tenant ID for tenant-scoped lookup.
            is_super_admin: Whether the actor bypasses tenant restrictions.
            allow_public: Whether to include public files from other tenants.

        Returns:
            MediaFile instance if found, None otherwise.
        """
        stmt = select(MediaFile).where(
            MediaFile.id == media_id,
            MediaFile.deleted_at.is_(None),
        )
        if not is_super_admin:
            if allow_public:
                stmt = stmt.where(
                    (MediaFile.access_level == "public")
                    | (MediaFile.tenant_id == tenant_id)
                )
            elif tenant_id is not None:
                stmt = stmt.where(MediaFile.tenant_id == tenant_id)
            else:
                stmt = stmt.where(MediaFile.tenant_id.is_(None))

        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @classmethod
    async def soft_delete(
        cls,
        db: AsyncSession,
        media_id: uuid.UUID,
        actor: CurrentActor,
    ) -> None:
        """Soft-delete a media record, remove physical file from disk, and record activity log.

        Args:
            db: Async database session.
            media_id: UUID of the media file to delete.
            actor: Authenticated current actor.

        Raises:
            HTTPException: 404 if the media file is not found.
        """
        media = await cls.get_by_id(
            db,
            media_id,
            tenant_id=actor.tenant_id,
            is_super_admin=actor.is_super_admin,
        )
        if not media:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Media file not found",
            )

        # Mark soft deleted
        media.deleted_at = datetime.now(UTC)
        media.status = "archived"

        # Remove physical file
        try:
            disk_path = cls.resolve_disk_path(media.storage_key)
            if disk_path.is_file():
                disk_path.unlink(missing_ok=True)
        except Exception:
            pass

        await record_activity(
            db,
            tenant_id=actor.tenant_id,
            actor_id=actor.user_id,
            actor_name=actor.full_name,
            actor_email=actor.email,
            auditable_type="MediaFile",
            auditable_id=str(media.id),
            event="deleted",
            old_values={"storage_key": media.storage_key},
        )
        await db.commit()

    @classmethod
    async def list_paginated(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID | None,
        params: TableListParams,
        is_super_admin: bool = False,
        request: Request | None = None,
    ) -> tuple[list[dict[str, Any]], int]:
        """List paginated media files for a tenant.

        Args:
            db: Async database session.
            tenant_id: Optional tenant ID for tenant-scoped listing.
            params: Table list parameters (page, per_page, search, filters, etc.).
            is_super_admin: Whether the actor bypasses tenant restrictions.
            request: Optional current HTTP request for URL building.

        Returns:
            Tuple of (serialized media items, total count).
        """
        query = select(MediaFile).where(MediaFile.deleted_at.is_(None))
        if not is_super_admin:
            if tenant_id:
                query = query.where(MediaFile.tenant_id == tenant_id)
            else:
                query = query.where(MediaFile.tenant_id.is_(None))

        if params.search:
            pattern = f"%{params.search.strip()}%"
            query = query.where(MediaFile.original_name.ilike(pattern))

        # Count total
        count_query = select(func.count()).select_from(query.subquery())
        total = (await db.execute(count_query)).scalar_one()

        # Sorting
        query = query.order_by(MediaFile.created_at.desc())

        # Pagination
        if params.per_page > 0:
            query = query.offset((params.page - 1) * params.per_page).limit(params.per_page)

        rows = (await db.execute(query)).scalars().all()
        items = []
        for r in rows:
            r.url = cls.build_public_url(request, r)
            items.append(MediaFileResponse.model_validate(r).model_dump(mode="json"))

        return items, total
