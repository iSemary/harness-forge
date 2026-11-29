import uuid

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.core.database import get_landlord_db
from app.core.query import TableListParams, parse_table_list_params
from app.core.response import api_paginated, api_success
from app.core.security import decode_token
from app.modules.media.schemas import MediaFileResponse
from app.modules.media.service import MediaService
from app.modules.memberships.service import MembershipService, UserService
from app.security.permissions import Permission
from app.security.rbac import (
    CurrentActor,
    public_endpoint,
    require_permission,
)

router = APIRouter()


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_media(
    request: Request,
    file: UploadFile = File(...),
    folder: str = Form("media"),
    access_level: str = Form("public"),
    actor: CurrentActor = Depends(require_permission(Permission.MEDIA_UPLOAD)),
    db: AsyncSession = Depends(get_request_db),
):
    """Upload a single media file."""
    if access_level not in ("public", "private"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="access_level must be either 'public' or 'private'.",
        )

    media = await MediaService.upload(
        db,
        file=file,
        actor=actor,
        access_level=access_level,
        folder=folder,
        request=request,
    )
    return api_success(
        data=MediaFileResponse.model_validate(media).model_dump(mode="json"),
        message="Media uploaded successfully",
        status_code=status.HTTP_201_CREATED,
    )


@router.post("/upload/bulk", status_code=status.HTTP_201_CREATED)
async def upload_media_bulk(
    request: Request,
    files: list[UploadFile] = File(...),
    folder: str = Form("media"),
    access_level: str = Form("public"),
    actor: CurrentActor = Depends(require_permission(Permission.MEDIA_UPLOAD)),
    db: AsyncSession = Depends(get_request_db),
):
    """Upload multiple media files in bulk."""
    if access_level not in ("public", "private"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="access_level must be either 'public' or 'private'.",
        )

    results = await MediaService.upload_bulk(
        db,
        files=files,
        actor=actor,
        access_level=access_level,
        folder=folder,
        request=request,
    )
    return api_success(
        data=[MediaFileResponse.model_validate(m).model_dump(mode="json") for m in results],
        message="Media files uploaded successfully",
        status_code=status.HTTP_201_CREATED,
    )


@router.get("")
async def list_media(
    request: Request,
    params: TableListParams = Depends(parse_table_list_params),
    actor: CurrentActor = Depends(require_permission(Permission.MEDIA_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """List paginated media files for the active tenant."""
    items, total = await MediaService.list_paginated(
        db,
        tenant_id=actor.tenant_id,
        params=params,
        is_super_admin=actor.is_super_admin,
        request=request,
    )
    return api_paginated(
        items=items,
        total=total,
        page=params.page,
        per_page=params.per_page,
    )


@router.get("/{media_id}")
async def get_media_details(
    media_id: uuid.UUID,
    request: Request,
    actor: CurrentActor = Depends(require_permission(Permission.MEDIA_READ)),
    db: AsyncSession = Depends(get_request_db),
):
    """Get media metadata by ID."""
    media = await MediaService.get_by_id(
        db,
        media_id=media_id,
        tenant_id=actor.tenant_id,
        is_super_admin=actor.is_super_admin,
    )
    if not media:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Media file not found",
        )
    media.url = MediaService.build_public_url(request, media)
    return api_success(data=MediaFileResponse.model_validate(media).model_dump(mode="json"))


@router.get("/{media_id}/content")
@public_endpoint
async def get_media_content(
    media_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_request_db),
    landlord_db: AsyncSession = Depends(get_landlord_db),
):
    """Serve physical media content. Public files are open; private files require authentication."""
    media = await MediaService.get_by_id(
        db,
        media_id=media_id,
        allow_public=True,
        is_super_admin=True,
    )
    if not media:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Media file not found",
        )

    # If private, authenticate caller
    if media.access_level != "public":
        token = None
        auth_header = request.headers.get("authorization")
        if auth_header and auth_header.lower().startswith("bearer "):
            token = auth_header[7:].strip()
        else:
            token = request.cookies.get("access_token")

        if not token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required for private media.",
            )

        try:
            payload = decode_token(token)
            user_id = uuid.UUID(payload.get("sub", ""))
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
            ) from exc

        user = await UserService.get_by_id(landlord_db, user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or inactive.",
            )

        if not user.is_super_admin:
            if not media.tenant_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Landlord private files require super_admin privileges.",
                )
            membership = await MembershipService.get_membership(landlord_db, user.id, media.tenant_id)
            if not membership:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied: user is not a member of the owning tenant.",
                )

    disk_path = MediaService.resolve_disk_path(media.storage_key)
    if not disk_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Media file is missing from storage.",
        )

    headers = {
        "X-Content-Type-Options": "nosniff",
    }
    if media.access_level == "public":
        headers["Cache-Control"] = "public, max-age=31536000, immutable"
    else:
        headers["Cache-Control"] = "private, no-cache, no-store, must-revalidate"

    if media.mime_type == "image/svg+xml":
        headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox"

    return FileResponse(
        path=disk_path,
        media_type=media.mime_type,
        filename=media.original_name,
        content_disposition_type="inline",
        headers=headers,
    )


@router.delete("/{media_id}")
async def delete_media(
    media_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.MEDIA_DELETE)),
    db: AsyncSession = Depends(get_request_db),
):
    """Delete a media file record and remove physical file from storage."""
    await MediaService.soft_delete(db, media_id=media_id, actor=actor)
    return api_success(message="Media deleted successfully")
