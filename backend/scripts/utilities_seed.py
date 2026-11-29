import asyncio

from app.core.database import UtilitiesSessionLocal
from app.modules.localization.service import CatalogService, LocalizationService
from app.modules.models.service import AIModelService


async def seed_utilities() -> None:
    print("Seeding harnessforge_utilities catalog and AI models...")
    async with UtilitiesSessionLocal() as session:
        await LocalizationService.ensure_seeded(session)
        new_version = await CatalogService.invalidate(session)
        seeded_models = await AIModelService.ensure_default_models_seeded(session)
        print(
            f"Utilities seed complete. Seeded languages, translations, and {seeded_models} models. "
            f"New catalog version: {new_version}"
        )


if __name__ == "__main__":
    asyncio.run(seed_utilities())
