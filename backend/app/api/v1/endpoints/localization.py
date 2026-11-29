from fastapi import APIRouter, Depends, Header, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_utilities_db
from app.core.response import api_success
from app.modules.localization.schemas import LanguageResponse
from app.modules.localization.service import CatalogService, LocalizationService

router = APIRouter(prefix="", tags=["Localization"])


@router.get("/localization/bootstrap")
async def get_localization_bootstrap(
    response: Response,
    lang: str | None = Query(None, description="Requested language code (e.g. en, ar, fr)"),
    db: AsyncSession = Depends(get_utilities_db),
):
    """
    Returns bootstrap localization bundle: active languages, current catalog version hash,
    and translated UI dictionary keys for immediate frontend hydration.
    """
    payload = await LocalizationService.bootstrap(db, language_code=lang or "en")
    response.headers["ETag"] = f'"{payload["version"]}"'
    response.headers["Cache-Control"] = "public, max-age=300"
    return api_success(data=payload)


@router.get("/languages")
async def list_languages(
    db: AsyncSession = Depends(get_utilities_db),
):
    """Returns all active system languages supported by the platform."""
    langs = await LocalizationService.get_active_languages(db)
    serialized = [LanguageResponse.model_validate(item).model_dump(mode="json") for item in langs]
    return api_success(data=serialized)


@router.get("/translations")
async def get_translations(
    response: Response,
    lang: str = Query("en", description="Target language code"),
    client_version: str | None = Query(None, alias="version", description="Cached client version"),
    if_none_match: str | None = Header(None, alias="If-None-Match"),
    db: AsyncSession = Depends(get_utilities_db),
):
    """
    Returns translation dictionary for a specific language.
    Supports HTTP cache validation via ETag / If-None-Match or version query parameter.
    """
    current_version = await CatalogService.get_current_version(db)
    clean_etag = (if_none_match or "").strip('"')

    if (client_version and client_version == current_version) or (clean_etag and clean_etag == current_version):
        response.status_code = status.HTTP_304_NOT_MODIFIED
        return Response(status_code=status.HTTP_304_NOT_MODIFIED)

    translations = await LocalizationService.get_translation_bundle(db, language_code=lang)
    response.headers["ETag"] = f'"{current_version}"'
    response.headers["Cache-Control"] = "public, max-age=300"
    return api_success(
        data={
            "version": current_version,
            "language": lang,
            "translations": translations,
        }
    )
