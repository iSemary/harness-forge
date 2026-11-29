import asyncio

from sqlalchemy import text

from app.core.database import LandlordSessionLocal, TenantDatabaseManager


async def migrate():
    print("Migrating orphaned tenant media files from Landlord DB to harnessforge_demo DB...")
    async with LandlordSessionLocal() as landlord_db:
        res = await landlord_db.execute(text("""
            SELECT id, tenant_id, created_by, storage_key, original_name, hash_name,
                   extension, mime_type, size_bytes, checksum_sha256, disk, access_level,
                   status, metadata_json, created_at, updated_at, deleted_at
            FROM media_files
            WHERE tenant_id IS NOT NULL
        """))
        media_rows = res.fetchall()
        print(f"Found {len(media_rows)} media file(s) in Landlord DB with tenant_id.")

    if not media_rows:
        print("No media files to migrate.")
        return

    async for tenant_db in TenantDatabaseManager.get_tenant_session("harnessforge_demo"):
        for row in media_rows:
            # Check if already exists in tenant DB
            check = await tenant_db.execute(
                text("SELECT 1 FROM media_files WHERE id = :id"),
                {"id": row[0]}
            )
            if check.scalar():
                print(f"Media file {row[0]} ({row[4]}) already exists in harnessforge_demo. Skipping.")
                continue

            import json
            meta_val = json.dumps(row[13]) if isinstance(row[13], dict) else (row[13] or "{}")

            await tenant_db.execute(text("""
                INSERT INTO media_files (
                    id, tenant_id, created_by, storage_key, original_name, hash_name,
                    extension, mime_type, size_bytes, checksum_sha256, disk, access_level,
                    status, metadata_json, created_at, updated_at, deleted_at
                ) VALUES (
                    :id, :tenant_id, :created_by, :storage_key, :original_name, :hash_name,
                    :extension, :mime_type, :size_bytes, :checksum_sha256, :disk, :access_level,
                    :status, CAST(:metadata_json AS json), :created_at, :updated_at, :deleted_at
                )
            """), {
                "id": row[0],
                "tenant_id": row[1],
                "created_by": row[2],
                "storage_key": row[3],
                "original_name": row[4],
                "hash_name": row[5],
                "extension": row[6],
                "mime_type": row[7],
                "size_bytes": row[8],
                "checksum_sha256": row[9],
                "disk": row[10],
                "access_level": row[11],
                "status": row[12],
                "metadata_json": meta_val,
                "created_at": row[14],
                "updated_at": row[15],
                "deleted_at": row[16],
            })
            print(f"Copied {row[4]} ({row[0]}) into harnessforge_demo.media_files.")
        await tenant_db.commit()
    print("Media migration complete.")

if __name__ == "__main__":
    asyncio.run(migrate())
