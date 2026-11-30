import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

import app.core.database as core_db
from app.core.crud import record_activity
from app.core.query import TableListParams
from app.modules.agents.models import Agent
from app.modules.knowledge_base.models import KBChunk, KBDocument, KnowledgeBase
from app.modules.knowledge_base.schemas import (
    KBDocumentResponse,
    KnowledgeBaseKPIStats,
    KnowledgeBaseResponse,
    KnowledgeBaseUpdate,
)
from app.modules.media.models import MediaFile
from app.modules.models.models import AIModel
from app.workers.tasks import enqueue_ingest_job, enqueue_reindex_job


class KnowledgeBaseService:
    @classmethod
    async def get_or_create_kb(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        actor_email: str = "system@harness-forge.test",
    ) -> KnowledgeBaseResponse:
        """
        Retrieves or initializes the unique Knowledge Base scoped to the given agent.
        Computes real-time KPI statistics and resolves model provider metadata.
        """
        # Verify Agent exists and belongs to the caller's tenant
        agent = await db.get(Agent, agent_id)
        if not agent or agent.tenant_id != tenant_id or agent.deleted_at is not None:
            raise ValueError(f"Agent '{agent_id}' does not exist or has been deleted.")

        stmt = select(KnowledgeBase).where(
            KnowledgeBase.agent_id == agent_id,
            KnowledgeBase.tenant_id == tenant_id,
            KnowledgeBase.deleted_at.is_(None),
        )
        res = await db.execute(stmt)
        kb = res.scalar_one_or_none()

        if not kb:
            # Resolve default embedding model from utilities DB
            async with core_db.UtilitiesSessionLocal() as util_db:
                model_stmt = (
                    select(AIModel)
                    .where(
                        AIModel.is_active.is_(True),
                        AIModel.deleted_at.is_(None),
                    )
                    .order_by(AIModel.name.asc())
                )
                models_res = await util_db.execute(model_stmt)
                all_models = list(models_res.scalars().all())

                default_model = None
                for m in all_models:
                    if "embedding" in (m.capabilities or []):
                        default_model = m
                        break
                if not default_model and all_models:
                    default_model = all_models[0]

                default_model_id = default_model.id if default_model else uuid.uuid4()
                dimensions = (
                    default_model.embedding_dimensions
                    if (default_model and default_model.embedding_dimensions)
                    else 1536
                )

            kb = KnowledgeBase(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                project_id=agent.project_id,
                agent_id=agent_id,
                embedding_model_id=default_model_id,
                embedding_dimensions=dimensions,
                chunk_size=600,
                chunk_overlap=80,
                top_k=5,
                hybrid_alpha=0.7,
            )
            db.add(kb)
            await db.flush()
            await db.commit()
            await db.refresh(kb)

            await record_activity(
                db=db,
                actor_email=actor_email,
                event="created",
                auditable_type="KnowledgeBase",
                auditable_id=str(kb.id),
                tenant_id=tenant_id,
                new_values={
                    "agent_id": str(agent_id),
                    "embedding_model_id": str(default_model_id),
                    "embedding_dimensions": dimensions,
                },
            )

        return await cls._build_kb_response(db, kb)

    @classmethod
    async def update_kb(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        data: KnowledgeBaseUpdate,
        actor_email: str,
        tenant_db_name: str,
    ) -> KnowledgeBaseResponse:
        """
        Updates Knowledge Base settings (embedding model, dimensions, chunking params).
        If embedding model or chunking parameters change, automatically triggers a re-index.
        """
        stmt = select(KnowledgeBase).where(
            KnowledgeBase.agent_id == agent_id,
            KnowledgeBase.tenant_id == tenant_id,
            KnowledgeBase.deleted_at.is_(None),
        )
        res = await db.execute(stmt)
        kb = res.scalar_one_or_none()
        if not kb:
            raise ValueError(f"Knowledge Base for agent '{agent_id}' not found.")

        old_values = {
            "embedding_model_id": str(kb.embedding_model_id),
            "embedding_dimensions": kb.embedding_dimensions,
            "chunk_size": kb.chunk_size,
            "chunk_overlap": kb.chunk_overlap,
            "top_k": kb.top_k,
            "hybrid_alpha": kb.hybrid_alpha,
        }

        reindex_needed = False
        rechunk_needed = False

        if data.embedding_model_id is not None and data.embedding_model_id != kb.embedding_model_id:
            # Validate model exists in utilities DB
            async with core_db.UtilitiesSessionLocal() as util_db:
                model = await util_db.get(AIModel, data.embedding_model_id)
                if not model or not model.is_active or model.deleted_at is not None:
                    raise ValueError(f"Embedding model '{data.embedding_model_id}' is invalid or inactive.")
                kb.embedding_model_id = data.embedding_model_id
                if model.embedding_dimensions:
                    kb.embedding_dimensions = model.embedding_dimensions
                elif data.embedding_dimensions:
                    kb.embedding_dimensions = data.embedding_dimensions
            reindex_needed = True

        if data.embedding_dimensions is not None and data.embedding_dimensions != kb.embedding_dimensions:
            kb.embedding_dimensions = data.embedding_dimensions
            reindex_needed = True

        if data.chunk_size is not None and data.chunk_size != kb.chunk_size:
            kb.chunk_size = data.chunk_size
            reindex_needed = True
            rechunk_needed = True

        if data.chunk_overlap is not None and data.chunk_overlap != kb.chunk_overlap:
            kb.chunk_overlap = data.chunk_overlap
            reindex_needed = True
            rechunk_needed = True

        if data.top_k is not None:
            kb.top_k = data.top_k

        if data.hybrid_alpha is not None:
            kb.hybrid_alpha = data.hybrid_alpha

        await db.commit()
        await db.refresh(kb)

        new_values = {
            "embedding_model_id": str(kb.embedding_model_id),
            "embedding_dimensions": kb.embedding_dimensions,
            "chunk_size": kb.chunk_size,
            "chunk_overlap": kb.chunk_overlap,
            "top_k": kb.top_k,
            "hybrid_alpha": kb.hybrid_alpha,
        }

        await record_activity(
            db=db,
            actor_email=actor_email,
            event="updated",
            auditable_type="KnowledgeBase",
            auditable_id=str(kb.id),
            tenant_id=tenant_id,
            old_values=old_values,
            new_values=new_values,
        )

        if reindex_needed:
            await enqueue_reindex_job(
                tenant_db_name=tenant_db_name,
                tenant_id=tenant_id,
                kb_id=kb.id,
                rechunk=rechunk_needed,
                actor_email=actor_email,
            )

        return await cls._build_kb_response(db, kb)

    @classmethod
    async def list_documents(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        params: TableListParams,
    ) -> tuple[list[KBDocumentResponse], int]:
        """
        Retrieves paginated documents for the agent's KB with sorting, status filtering,
        search, and joined MediaFile details.
        """
        # Ensure KB exists
        stmt = select(KnowledgeBase).where(
            KnowledgeBase.agent_id == agent_id,
            KnowledgeBase.tenant_id == tenant_id,
            KnowledgeBase.deleted_at.is_(None),
        )
        res = await db.execute(stmt)
        kb = res.scalar_one_or_none()
        if not kb:
            return [], 0

        # Query documents
        doc_stmt = select(KBDocument).where(
            KBDocument.knowledge_base_id == kb.id,
            KBDocument.tenant_id == tenant_id,
        )

        if params.trashed == "only":
            doc_stmt = doc_stmt.where(KBDocument.deleted_at.is_not(None))
        elif params.trashed == "without":
            doc_stmt = doc_stmt.where(KBDocument.deleted_at.is_(None))

        status_filter = params.filters.get("status")
        if status_filter and status_filter.lower() != "all":
            doc_stmt = doc_stmt.where(KBDocument.status == status_filter.lower())

        count_stmt = select(func.count()).select_from(doc_stmt.subquery())
        total = int((await db.execute(count_stmt)).scalar_one() or 0)

        # Default sort
        doc_stmt = doc_stmt.order_by(KBDocument.created_at.desc())

        if params.per_page > 0:
            offset = max(0, (params.page - 1) * params.per_page)
            doc_stmt = doc_stmt.offset(offset).limit(params.per_page)

        doc_rows = list((await db.execute(doc_stmt)).scalars().all())
        if not doc_rows:
            return [], total

        # Resolve MediaFile metadata: query tenant DB first, fallback to Landlord DB
        media_ids = [d.media_file_id for d in doc_rows]
        media_map: dict[uuid.UUID, MediaFile] = {}
        m_res = await db.execute(select(MediaFile).where(MediaFile.id.in_(media_ids)))
        for m in m_res.scalars().all():
            media_map[m.id] = m

        missing_ids = [mid for mid in media_ids if mid not in media_map]
        if missing_ids:
            async with core_db.LandlordSessionLocal() as landlord_db:
                m_res = await landlord_db.execute(select(MediaFile).where(MediaFile.id.in_(missing_ids)))
                for m in m_res.scalars().all():
                    media_map[m.id] = m

        # Resolve default embedding model name from Utilities DB
        kb_model_name = None
        async with core_db.UtilitiesSessionLocal() as util_db:
            kb_model = await util_db.get(AIModel, kb.embedding_model_id)
            if kb_model:
                kb_model_name = kb_model.name

        items: list[KBDocumentResponse] = []
        for d in doc_rows:
            mf = media_map.get(d.media_file_id)
            resp = KBDocumentResponse(
                id=d.id,
                tenant_id=d.tenant_id,
                knowledge_base_id=d.knowledge_base_id,
                media_file_id=d.media_file_id,
                status=d.status,
                chunk_count=d.chunk_count,
                token_count=d.token_count,
                error_message=d.error_message,
                indexed_at=d.indexed_at,
                file_name=mf.original_name if mf else "Document",
                file_size=mf.size_bytes if mf else None,
                extension=mf.extension if mf else None,
                checksum_sha256=mf.checksum_sha256 if mf else None,
                embedding_model_name=d.embedding_model_name or kb_model_name,
                created_at=d.created_at,
                updated_at=d.updated_at,
            )
            items.append(resp)

        # Apply in-memory search if requested
        if params.search and params.search.strip():
            term = params.search.strip().lower()
            items = [
                item
                for item in items
                if term in (item.file_name or "").lower()
                or term in (item.embedding_model_name or "").lower()
            ]
            total = len(items)

        return items, total

    @classmethod
    async def attach_documents(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        media_file_ids: list[uuid.UUID],
        actor_email: str,
        tenant_db_name: str,
    ) -> list[dict[str, Any]]:
        """
        Attaches media files to the Agent's KB with SHA-256 deduplication and enqueues indexing.
        """
        # Ensure KB exists
        await cls.get_or_create_kb(db, tenant_id, agent_id, actor_email=actor_email)
        stmt = select(KnowledgeBase).where(
            KnowledgeBase.agent_id == agent_id,
            KnowledgeBase.tenant_id == tenant_id,
            KnowledgeBase.deleted_at.is_(None),
        )
        res = await db.execute(stmt)
        kb = res.scalar_one()

        # Validate media files: query tenant DB first, fallback to Landlord DB
        m_res = await db.execute(
            select(MediaFile).where(
                MediaFile.id.in_(media_file_ids),
                MediaFile.deleted_at.is_(None),
            )
        )
        media_files = list(m_res.scalars().all())
        found_ids = {m.id for m in media_files}
        missing_ids = [mid for mid in media_file_ids if mid not in found_ids]
        if missing_ids:
            async with core_db.LandlordSessionLocal() as landlord_db:
                m_res = await landlord_db.execute(
                    select(MediaFile).where(
                        MediaFile.id.in_(missing_ids),
                        MediaFile.deleted_at.is_(None),
                        or_(
                            MediaFile.tenant_id == tenant_id,
                            MediaFile.access_level == "public",
                        ),
                    )
                )
                media_files.extend(list(m_res.scalars().all()))

        if not media_files:
            raise ValueError("No valid media files found for upload.")

        # Check existing active documents in this KB for deduplication
        existing_docs_res = await db.execute(
            select(KBDocument).where(
                KBDocument.knowledge_base_id == kb.id,
                KBDocument.deleted_at.is_(None),
            )
        )
        existing_docs = list(existing_docs_res.scalars().all())
        existing_media_ids = {d.media_file_id: d for d in existing_docs}

        # Also map existing checksums
        existing_checksums: set[str] = set()
        if existing_media_ids:
            c_res = await db.execute(
                select(MediaFile.checksum_sha256).where(
                    MediaFile.id.in_(list(existing_media_ids.keys()))
                )
            )
            existing_checksums = set(c_res.scalars().all())
            if not existing_checksums:
                async with core_db.LandlordSessionLocal() as landlord_db:
                    c_res = await landlord_db.execute(
                        select(MediaFile.checksum_sha256).where(
                            MediaFile.id.in_(list(existing_media_ids.keys()))
                        )
                    )
                    existing_checksums = set(c_res.scalars().all())

        results: list[dict[str, Any]] = []

        for mf in media_files:
            # Check SHA-256 deduplication
            if mf.checksum_sha256 in existing_checksums:
                # File already exists in this KB
                results.append(
                    {
                        "media_file_id": str(mf.id),
                        "file_name": mf.original_name,
                        "status": "already_indexed",
                        "message": (
                            f"File '{mf.original_name}' (SHA-256 match) is already indexed in this Knowledge Base."
                        ),
                    }
                )
                continue

            # Create pending document
            doc = KBDocument(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                knowledge_base_id=kb.id,
                media_file_id=mf.id,
                status="pending",
                chunk_count=0,
                token_count=0,
            )
            db.add(doc)
            await db.flush()

            await record_activity(
                db=db,
                actor_email=actor_email,
                event="created",
                auditable_type="KBDocument",
                auditable_id=str(doc.id),
                tenant_id=tenant_id,
                new_values={
                    "file_name": mf.original_name,
                    "media_file_id": str(mf.id),
                    "status": "pending",
                },
            )

            # Enqueue async ingestion job
            await enqueue_ingest_job(
                tenant_db_name=tenant_db_name,
                tenant_id=tenant_id,
                document_id=doc.id,
                actor_email=actor_email,
            )

            results.append(
                {
                    "document_id": str(doc.id),
                    "media_file_id": str(mf.id),
                    "file_name": mf.original_name,
                    "status": "pending",
                    "message": "Document attached and queued for background ingestion.",
                }
            )

        await db.commit()
        return results

    @classmethod
    async def reindex_document(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        document_id: uuid.UUID,
        actor_email: str,
        tenant_db_name: str,
    ) -> dict[str, Any]:
        """Marks a document as pending and triggers background re-indexing."""
        doc = await db.get(KBDocument, document_id)
        if not doc or doc.tenant_id != tenant_id or doc.deleted_at is not None:
            raise ValueError(f"Document '{document_id}' not found.")

        doc.status = "pending"
        doc.error_message = None
        await db.commit()

        await record_activity(
            db=db,
            actor_email=actor_email,
            event="reindexed",
            auditable_type="KBDocument",
            auditable_id=str(doc.id),
            tenant_id=tenant_id,
            new_values={"status": "pending"},
        )

        await enqueue_ingest_job(
            tenant_db_name=tenant_db_name,
            tenant_id=tenant_id,
            document_id=doc.id,
            actor_email=actor_email,
        )

        return {"document_id": str(doc.id), "status": "pending", "message": "Re-index queued."}

    @classmethod
    async def delete_document(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        document_id: uuid.UUID,
        actor_email: str,
    ) -> None:
        """Soft-deletes a document and its associated vector chunks."""
        doc = await db.get(KBDocument, document_id)
        if not doc or doc.tenant_id != tenant_id or doc.deleted_at is not None:
            raise ValueError(f"Document '{document_id}' not found.")

        now = datetime.now(UTC)
        doc.deleted_at = now

        # Soft delete chunks
        await db.execute(
            update(KBChunk)
            .where(KBChunk.document_id == doc.id, KBChunk.deleted_at.is_(None))
            .values(deleted_at=now)
        )
        await db.commit()

        await record_activity(
            db=db,
            actor_email=actor_email,
            event="deleted",
            auditable_type="KBDocument",
            auditable_id=str(doc.id),
            tenant_id=tenant_id,
            old_values={"status": doc.status},
        )

    @classmethod
    async def _build_kb_response(cls, db: AsyncSession, kb: KnowledgeBase) -> KnowledgeBaseResponse:
        # Compute KPI statistics
        stats_stmt = (
            select(
                func.count(KBDocument.id).label("total"),
                func.count(KBDocument.id).filter(KBDocument.status == "indexed").label("indexed"),
                func.count(KBDocument.id).filter(KBDocument.status.in_(["pending", "processing"])).label("pending"),
                func.count(KBDocument.id).filter(KBDocument.status == "failed").label("failed"),
                func.coalesce(func.sum(KBDocument.chunk_count), 0).label("chunks"),
                func.coalesce(func.sum(KBDocument.token_count), 0).label("tokens"),
            )
            .where(
                KBDocument.knowledge_base_id == kb.id,
                KBDocument.deleted_at.is_(None),
            )
        )
        stats_row = (await db.execute(stats_stmt)).one()

        kpi_stats = KnowledgeBaseKPIStats(
            total_documents=int(stats_row.total or 0),
            indexed_documents=int(stats_row.indexed or 0),
            pending_documents=int(stats_row.pending or 0),
            failed_documents=int(stats_row.failed or 0),
            total_chunks=int(stats_row.chunks or 0),
            total_tokens=int(stats_row.tokens or 0),
        )

        model_name = None
        model_provider = None
        async with core_db.UtilitiesSessionLocal() as util_db:
            m = await util_db.get(AIModel, kb.embedding_model_id)
            if m:
                model_name = m.name
                model_provider = m.provider

        return KnowledgeBaseResponse(
            id=kb.id,
            tenant_id=kb.tenant_id,
            agent_id=kb.agent_id,
            project_id=kb.project_id,
            embedding_model_id=kb.embedding_model_id,
            embedding_model_name=model_name,
            embedding_provider=model_provider,
            embedding_dimensions=kb.embedding_dimensions,
            chunk_size=kb.chunk_size,
            chunk_overlap=kb.chunk_overlap,
            top_k=kb.top_k,
            hybrid_alpha=kb.hybrid_alpha,
            stats=kpi_stats,
            created_at=kb.created_at,
            updated_at=kb.updated_at,
        )
