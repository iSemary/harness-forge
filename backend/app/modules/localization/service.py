import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.localization.catalog import DEFAULT_LANGUAGES, DEFAULT_TRANSLATIONS
from app.modules.localization.models import CatalogState, Language, Translation


class CatalogService:
    """Manages the versioning and invalidation state of the utilities catalog."""

    @classmethod
    async def get_current_version(cls, db: AsyncSession) -> str:
        stmt = select(CatalogState).limit(1)
        result = await db.execute(stmt)
        state = result.scalar_one_or_none()
        if not state:
            new_version = str(uuid.uuid4())
            state = CatalogState(version=new_version)
            db.add(state)
            await db.commit()
            await db.refresh(state)
            return state.version
        return state.version

    @classmethod
    async def invalidate(cls, db: AsyncSession) -> str:
        stmt = select(CatalogState).limit(1)
        result = await db.execute(stmt)
        state = result.scalar_one_or_none()
        new_version = str(uuid.uuid4())
        if not state:
            state = CatalogState(version=new_version)
            db.add(state)
        else:
            state.version = new_version
        await db.commit()
        return new_version


class LocalizationService:
    """Provides localization querying, fallback resolution, and catalog seeding."""

    @classmethod
    async def ensure_seeded(cls, db: AsyncSession) -> None:
        """Seed default languages, catalog state, and default translation strings."""
        # 1. Ensure CatalogState
        await CatalogService.get_current_version(db)

        # 2. Seed Languages
        stmt = select(Language)
        existing_langs = (await db.execute(stmt)).scalars().all()
        existing_lang_codes = {lang.code for lang in existing_langs}

        for lang_data in DEFAULT_LANGUAGES:
            if lang_data["code"] not in existing_lang_codes:
                lang = Language(
                    id=uuid.uuid4(),
                    code=lang_data["code"],
                    name=lang_data["name"],
                    native_name=lang_data["native_name"],
                    is_rtl=lang_data["is_rtl"],
                    is_default=lang_data["is_default"],
                    is_active=lang_data["is_active"],
                )
                db.add(lang)
        await db.flush()

        # 3. Seed Translations
        stmt = select(Translation)
        existing_translations = (await db.execute(stmt)).scalars().all()
        existing_set = {
            (t.group, t.key, t.language_code) for t in existing_translations
        }

        for group, items in DEFAULT_TRANSLATIONS.items():
            for key, lang_map in items.items():
                for lang_code, text_val in lang_map.items():
                    if (group, key, lang_code) not in existing_set:
                        trans = Translation(
                            id=uuid.uuid4(),
                            group=group,
                            key=key,
                            language_code=lang_code,
                            value=text_val,
                        )
                        db.add(trans)
        await db.commit()

    @classmethod
    async def get_active_languages(cls, db: AsyncSession) -> list[Language]:
        stmt = select(Language).where(Language.is_active.is_(True)).order_by(
            Language.is_default.desc(), Language.code.asc()
        )
        return list((await db.execute(stmt)).scalars().all())

    @classmethod
    async def get_translation_bundle(
        cls, db: AsyncSession, language_code: str = "en"
    ) -> dict[str, str]:
        """
        Builds a full translation map for a requested language with automatic fallback to English ('en').
        Returns flattened dictionary keys formatted as '{group}.{key}': '{value}'.
        """
        # Fetch fallback base (en)
        en_stmt = select(Translation).where(Translation.language_code == "en")
        en_rows = (await db.execute(en_stmt)).scalars().all()
        bundle: dict[str, str] = {
            f"{t.group}.{t.key}": t.value for t in en_rows
        }

        if language_code != "en":
            target_stmt = select(Translation).where(Translation.language_code == language_code)
            target_rows = (await db.execute(target_stmt)).scalars().all()
            for t in target_rows:
                bundle[f"{t.group}.{t.key}"] = t.value

        return bundle

    @classmethod
    async def bootstrap(
        cls, db: AsyncSession, language_code: str = "en"
    ) -> dict[str, Any]:
        """
        Provides complete localization payload for frontend initialization:
        version hash, active languages list, and resolved translation bundle.
        """
        version = await CatalogService.get_current_version(db)
        languages = await cls.get_active_languages(db)
        default_lang = next((lang.code for lang in languages if lang.is_default), "en")
        active_code = language_code if any(lang.code == language_code for lang in languages) else default_lang
        translations = await cls.get_translation_bundle(db, active_code)

        return {
            "version": version,
            "default_language": default_lang,
            "active_language": active_code,
            "languages": languages,
            "translations": translations,
        }
