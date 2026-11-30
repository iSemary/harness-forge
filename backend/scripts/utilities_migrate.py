import asyncio

import app.models  # noqa: F401
from app.core.database import UtilitiesBase, utilities_engine


async def migrate_utilities() -> None:
    print("Migrating harnessforge_utilities schema...")
    async with utilities_engine.begin() as conn:
        await conn.run_sync(UtilitiesBase.metadata.create_all)
    print("Utilities schema migration completed successfully.")


if __name__ == "__main__":
    asyncio.run(migrate_utilities())
