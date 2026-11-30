import asyncio
import logging
import os
import uuid
from datetime import UTC, datetime
from typing import Any

from arq.connections import RedisSettings, create_pool
from sqlalchemy import delete, func, select

import app.core.database as core_db
from app.core.config import settings
from app.core.database import TenantDatabaseManager
from app.modules.audit.service import record_activity
from app.modules.knowledge_base.chunker import StructureAwareChunker
from app.modules.knowledge_base.models import KBChunk, KBDocument, KnowledgeBase
from app.modules.knowledge_base.parser import DocumentParser
from app.modules.media.models import MediaFile
from app.modules.media.service import MediaService
from app.modules.models.models import AIModel
from app.providers.embeddings import get_embedding_provider

logger = logging.getLogger("harnessforge.workers")


async def ingest_kb_document_task(
    ctx: dict[str, Any] | None,
    tenant_db_name: str,
    tenant_id_str: str,
    document_id_str: str,
    actor_email: str = "system@harness-forge.test",
) -> dict[str, Any]:
    """
    Ingests, parses, chunks, embeds, and indexes a Knowledge Base document.
    Executed asynchronously by the ARQ worker or in-process fallback.
    """
    tenant_id = uuid.UUID(tenant_id_str)
    doc_id = uuid.UUID(document_id_str)

    logger.info("Starting ingestion for document %s in tenant DB %s", doc_id, tenant_db_name)

    async for db in TenantDatabaseManager.get_tenant_session(tenant_db_name):
        doc = await db.get(KBDocument, doc_id)
        if not doc or doc.deleted_at is not None:
            logger.warning("Document %s not found or deleted, skipping.", doc_id)
            return {"status": "not_found", "document_id": str(doc_id)}

        doc.status = "processing"
        doc.error_message = None
        await db.commit()

        try:
            # 1. Fetch Knowledge Base config
            kb = await db.get(KnowledgeBase, doc.knowledge_base_id)
            if not kb or kb.deleted_at is not None:
                raise ValueError(f"KnowledgeBase {doc.knowledge_base_id} not found.")

            # 2. Fetch MediaFile from tenant DB (fallback to Landlord DB)
            media = await db.get(MediaFile, doc.media_file_id)
            if not media:
                async with core_db.LandlordSessionLocal() as landlord_db:
                    media = await landlord_db.get(MediaFile, doc.media_file_id)
            if not media or media.deleted_at is not None:
                raise ValueError(f"MediaFile {doc.media_file_id} not found in storage.")
            storage_key = media.storage_key
            original_name = media.original_name
            checksum_sha256 = media.checksum_sha256

            # 3. Read physical file from disk
            file_path = MediaService.resolve_disk_path(storage_key)
            if not file_path.exists():
                raise FileNotFoundError(f"Physical file not found at {file_path}")

            # 4. Parse document structure
            sections = DocumentParser.parse_file(file_path, original_name)
            if not sections:
                raise ValueError("Parsed document yielded no extractable text.")

            # 5. Structure-aware chunking
            chunker = StructureAwareChunker(
                chunk_size=kb.chunk_size,
                chunk_overlap=kb.chunk_overlap,
            )
            chunks = chunker.chunk_sections(
                sections=sections,
                file_name=original_name,
                checksum_sha256=checksum_sha256,
            )
            if not chunks:
                raise ValueError("Chunking produced 0 chunks from document.")

            # 6. Resolve Embedding Model from Utilities DB
            async with core_db.UtilitiesSessionLocal() as utilities_db:
                model = await utilities_db.get(AIModel, kb.embedding_model_id)
                if not model or not model.is_active or model.deleted_at is not None:
                    # Try lookup by model_id or fallback
                    stmt = select(AIModel).where(AIModel.model_id == str(kb.embedding_model_id))
                    m_res = await utilities_db.execute(stmt)
                    model = m_res.scalar_one_or_none()

                provider_name = model.provider if model else "local"
                model_identifier = model.model_id if model else "text-embedding-3-small"
                dimensions = kb.embedding_dimensions or (model.embedding_dimensions if model else 1536)

            # 7. Batch Embedding
            embedder = get_embedding_provider(
                provider_name=provider_name,
                model_id=model_identifier,
                dimensions=dimensions,
            )

            texts_to_embed = [c.content for c in chunks]
            batch_size = 50
            all_embeddings: list[list[float]] = []
            for i in range(0, len(texts_to_embed), batch_size):
                sub_texts = texts_to_embed[i : i + batch_size]
                vecs = await embedder.embed_texts(sub_texts)
                all_embeddings.extend(vecs)

            # 8. Single-Transaction Bulk Insert Chunks & Update Document
            # Clean prior chunks for idempotent re-ingest
            await db.execute(delete(KBChunk).where(KBChunk.document_id == doc.id))

            chunk_records: list[KBChunk] = []
            for idx, (chunk_item, vec) in enumerate(zip(chunks, all_embeddings, strict=False)):
                record = KBChunk(
                    id=uuid.uuid4(),
                    tenant_id=tenant_id,
                    agent_id=kb.agent_id,
                    knowledge_base_id=kb.id,
                    document_id=doc.id,
                    chunk_index=idx,
                    content=chunk_item.content,
                    token_count=chunk_item.token_count,
                    embedding=vec,
                    tsv=(
                        func.to_tsvector("english", chunk_item.content)
                        if db.bind.dialect.name == "postgresql"
                        else None
                    ),
                    metadata_json=chunk_item.metadata,
                )
                chunk_records.append(record)

            db.add_all(chunk_records)

            resolved_model_name = model.name if model else (model_identifier or "text-embedding-3-small")
            doc.status = "indexed"
            doc.chunk_count = len(chunk_records)
            doc.token_count = sum(c.token_count for c in chunks)
            doc.indexed_at = datetime.now(UTC)
            doc.embedding_model_name = resolved_model_name
            doc.error_message = None

            await db.commit()

            # Record activity log
            await record_activity(
                db=db,
                actor_email=actor_email,
                event="indexed",
                auditable_type="KBDocument",
                auditable_id=str(doc.id),
                tenant_id=tenant_id,
                new_values={
                    "file_name": original_name,
                    "chunk_count": doc.chunk_count,
                    "token_count": doc.token_count,
                    "embedding_model_name": doc.embedding_model_name,
                    "status": "indexed",
                },
            )

            logger.info("Successfully indexed document %s (%d chunks)", doc.id, len(chunk_records))
            return {
                "status": "indexed",
                "document_id": str(doc.id),
                "chunks": len(chunk_records),
                "tokens": doc.token_count,
            }

        except Exception as exc:
            logger.exception("Failed to ingest document %s: %s", doc.id, exc)
            doc.status = "failed"
            doc.error_message = str(exc)
            await db.commit()

            await record_activity(
                db=db,
                actor_email=actor_email,
                event="failed",
                auditable_type="KBDocument",
                auditable_id=str(doc.id),
                tenant_id=tenant_id,
                new_values={"error": str(exc), "status": "failed"},
            )
            return {"status": "failed", "document_id": str(doc.id), "error": str(exc)}


async def reindex_knowledge_base_task(
    ctx: dict[str, Any] | None,
    tenant_db_name: str,
    tenant_id_str: str,
    kb_id_str: str,
    rechunk: bool = False,
    actor_email: str = "system@harness-forge.test",
) -> dict[str, Any]:
    """
    Re-indexes an entire Knowledge Base. If rechunk is True, reparses all documents.
    If rechunk is False, re-embeds existing chunks in batches.
    """
    kb_id = uuid.UUID(kb_id_str)

    async for db in TenantDatabaseManager.get_tenant_session(tenant_db_name):
        kb = await db.get(KnowledgeBase, kb_id)
        if not kb:
            return {"status": "not_found", "kb_id": kb_id_str}

        docs_res = await db.execute(
            select(KBDocument).where(
                KBDocument.knowledge_base_id == kb.id,
                KBDocument.deleted_at.is_(None),
            )
        )
        docs = list(docs_res.scalars().all())

        if rechunk:
            for doc in docs:
                doc.status = "pending"
            await db.commit()
            for doc in docs:
                await ingest_kb_document_task(
                    ctx=ctx,
                    tenant_db_name=tenant_db_name,
                    tenant_id_str=tenant_id_str,
                    document_id_str=str(doc.id),
                    actor_email=actor_email,
                )
            return {"status": "reindexed_full", "documents_count": len(docs)}
        else:
            # Re-embedding existing chunks only
            async with core_db.UtilitiesSessionLocal() as utilities_db:
                model = await utilities_db.get(AIModel, kb.embedding_model_id)
                provider_name = model.provider if model else "local"
                model_identifier = model.model_id if model else "text-embedding-3-small"
                dimensions = kb.embedding_dimensions or (model.embedding_dimensions if model else 1536)

            embedder = get_embedding_provider(
                provider_name=provider_name,
                model_id=model_identifier,
                dimensions=dimensions,
            )

            chunks_res = await db.execute(
                select(KBChunk).where(
                    KBChunk.knowledge_base_id == kb.id,
                    KBChunk.deleted_at.is_(None),
                )
            )
            chunks = list(chunks_res.scalars().all())

            batch_size = 50
            for i in range(0, len(chunks), batch_size):
                sub_chunks = chunks[i : i + batch_size]
                vecs = await embedder.embed_texts([c.content for c in sub_chunks])
                for c, v in zip(sub_chunks, vecs, strict=False):
                    c.embedding = v

            resolved_model_name = model.name if model else (model_identifier or "text-embedding-3-small")
            now = datetime.now(UTC)
            for doc in docs:
                doc.embedding_model_name = resolved_model_name
                doc.indexed_at = now

            await db.commit()

            return {"status": "reindexed_embeddings", "chunks_count": len(chunks)}


_pending_tasks: set[asyncio.Task] = set()


def _track_task(coro) -> asyncio.Task:
    t = asyncio.create_task(coro)
    _pending_tasks.add(t)
    t.add_done_callback(_pending_tasks.discard)
    return t


async def wait_for_background_tasks() -> None:
    """Awaits all currently tracked background tasks; primarily used in testing."""
    if _pending_tasks:
        await asyncio.gather(*list(_pending_tasks), return_exceptions=True)
        _pending_tasks.clear()


_redis_pool: Any = None


async def get_redis_pool():
    global _redis_pool
    if _redis_pool is None:
        redis_settings = RedisSettings.from_dsn(settings.REDIS_URL)
        _redis_pool = await create_pool(redis_settings)
    return _redis_pool


async def close_redis_pool() -> None:
    global _redis_pool
    if _redis_pool is not None:
        try:
            await _redis_pool.aclose()
        except Exception:
            pass
        _redis_pool = None


async def enqueue_ingest_job(
    tenant_db_name: str,
    tenant_id: uuid.UUID,
    document_id: uuid.UUID,
    actor_email: str = "system@harness-forge.test",
) -> None:
    """Dispatches document ingestion to ARQ Redis worker, with graceful in-process async fallback."""
    if os.getenv("PYTEST_CURRENT_TEST") or getattr(settings, "TESTING", False):
        _track_task(
            ingest_kb_document_task(
                ctx=None,
                tenant_db_name=tenant_db_name,
                tenant_id_str=str(tenant_id),
                document_id_str=str(document_id),
                actor_email=actor_email,
            )
        )
        return

    try:
        pool = await get_redis_pool()
        await pool.enqueue_job(
            "ingest_kb_document_task",
            tenant_db_name,
            str(tenant_id),
            str(document_id),
            actor_email,
        )
    except Exception as exc:
        if getattr(settings, "ENVIRONMENT", "") == "production":
            logger.error("Redis worker pool unavailable in production: %s", exc)
            raise
        logger.info("Redis worker pool unavailable (%s). Running ingestion as in-process async task.", exc)
        _track_task(
            ingest_kb_document_task(
                ctx=None,
                tenant_db_name=tenant_db_name,
                tenant_id_str=str(tenant_id),
                document_id_str=str(document_id),
                actor_email=actor_email,
            )
        )


async def enqueue_reindex_job(
    tenant_db_name: str,
    tenant_id: uuid.UUID,
    kb_id: uuid.UUID,
    rechunk: bool = False,
    actor_email: str = "system@harness-forge.test",
) -> None:
    """Dispatches KB re-indexing to ARQ Redis worker, with graceful in-process async fallback."""
    if os.getenv("PYTEST_CURRENT_TEST") or getattr(settings, "TESTING", False):
        _track_task(
            reindex_knowledge_base_task(
                ctx=None,
                tenant_db_name=tenant_db_name,
                tenant_id_str=str(tenant_id),
                kb_id_str=str(kb_id),
                rechunk=rechunk,
                actor_email=actor_email,
            )
        )
        return

    try:
        pool = await get_redis_pool()
        await pool.enqueue_job(
            "reindex_knowledge_base_task",
            tenant_db_name,
            str(tenant_id),
            str(kb_id),
            rechunk,
            actor_email,
        )
    except Exception as exc:
        if getattr(settings, "ENVIRONMENT", "") == "production":
            logger.error("Redis worker pool unavailable in production: %s", exc)
            raise
        logger.info("Redis worker pool unavailable (%s). Running re-indexing as in-process async task.", exc)
        _track_task(
            reindex_knowledge_base_task(
                ctx=None,
                tenant_db_name=tenant_db_name,
                tenant_id_str=str(tenant_id),
                kb_id_str=str(kb_id),
                rechunk=rechunk,
                actor_email=actor_email,
            )
        )
