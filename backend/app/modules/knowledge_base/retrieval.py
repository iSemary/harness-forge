import math
import time
import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

import app.core.database as core_db
from app.modules.knowledge_base.models import KBChunk, KnowledgeBase
from app.modules.models.models import AIModel
from app.providers.embeddings import get_embedding_provider


@dataclass
class RetrievedChunk:
    chunk_id: uuid.UUID
    document_id: uuid.UUID
    content: str
    token_count: int
    rrf_score: float
    dense_rank: int | None
    sparse_rank: int | None
    metadata: dict[str, Any]
    file_name: str
    page: int | None
    section: str | None
    dense_similarity: float | None = None


@dataclass
class RetrievalResult:
    query: str
    chunks: list[RetrievedChunk]
    top_k: int
    hybrid_alpha: float
    latency_ms: float
    total_candidates: int


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b, strict=False))
    norm_a = math.sqrt(sum(x * x for x in a)) or 1.0
    norm_b = math.sqrt(sum(y * y for y in b)) or 1.0
    return dot / (norm_a * norm_b)


class RetrievalService:
    """
    Production-grade Hybrid Retrieval Engine:
    - Dense vector search (pgvector cosine distance <=> or Python fallback)
    - Sparse keyword search (PostgreSQL ts_rank_cd or ILIKE fallback)
    - Reciprocal Rank Fusion (RRF) combining dense & sparse scores
    - Strict multi-tenant and agent isolation
    """

    @classmethod
    async def query(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        query_text: str,
        top_k: int | None = None,
        hybrid_alpha: float | None = None,
    ) -> RetrievalResult:
        start_time = time.perf_counter()

        # 1. Fetch Agent's Knowledge Base
        kb_stmt = select(KnowledgeBase).where(
            KnowledgeBase.agent_id == agent_id,
            KnowledgeBase.tenant_id == tenant_id,
            KnowledgeBase.deleted_at.is_(None),
        )
        kb_res = await db.execute(kb_stmt)
        kb = kb_res.scalar_one_or_none()

        k = top_k if top_k is not None else (kb.top_k if kb else 5)
        alpha = hybrid_alpha if hybrid_alpha is not None else (kb.hybrid_alpha if kb else 0.7)

        if not kb:
            elapsed = (time.perf_counter() - start_time) * 1000
            return RetrievalResult(
                query=query_text,
                chunks=[],
                top_k=k,
                hybrid_alpha=alpha,
                latency_ms=round(elapsed, 2),
                total_candidates=0,
            )

        # 2. Resolve embedding model & embed query
        async with core_db.UtilitiesSessionLocal() as utilities_db:
            model = await utilities_db.get(AIModel, kb.embedding_model_id)
            if not model:
                stmt = select(AIModel).where(AIModel.model_id == str(kb.embedding_model_id))
                m_res = await utilities_db.execute(stmt)
                model = m_res.scalar_one_or_none()

            provider_name = model.provider if model else "local"
            model_identifier = model.model_id if model else "text-embedding-3-small"
            dimensions = kb.embedding_dimensions or (model.embedding_dimensions if model else 1536)

        embedder = get_embedding_provider(
            provider_name=provider_name,
            model_id=model_identifier,
            dimensions=dimensions,
        )
        query_vectors = await embedder.embed_texts([query_text])
        query_vec = query_vectors[0] if query_vectors else []

        is_postgres = db.bind.dialect.name == "postgresql"

        # 3. Dense Search (Retrieve up to k * 3 candidates)
        dense_candidates: list[tuple[KBChunk, float]] = []
        if is_postgres and query_vec:
            dense_stmt = (
                select(KBChunk, KBChunk.embedding.cosine_distance(query_vec).label("distance"))
                .where(
                    KBChunk.tenant_id == tenant_id,
                    KBChunk.agent_id == agent_id,
                    KBChunk.deleted_at.is_(None),
                    KBChunk.embedding.is_not(None),
                )
                .order_by("distance")
                .limit(k * 4)
            )
            dense_res = await db.execute(dense_stmt)
            dense_candidates = [(row[0], float(row[1])) for row in dense_res.all()]
        else:
            # Python cosine similarity fallback for SQLite / tests
            all_chunks_res = await db.execute(
                select(KBChunk).where(
                    KBChunk.tenant_id == tenant_id,
                    KBChunk.agent_id == agent_id,
                    KBChunk.deleted_at.is_(None),
                )
            )
            all_chunks = list(all_chunks_res.scalars().all())
            scored = []
            for c in all_chunks:
                if c.embedding:
                    sim = _cosine_similarity(query_vec, c.embedding)
                    dist = 1.0 - sim
                    scored.append((c, dist))
            scored.sort(key=lambda x: x[1])
            dense_candidates = scored[: k * 4]

        dense_ranks: dict[uuid.UUID, int] = {
            chunk.id: rank + 1 for rank, (chunk, _) in enumerate(dense_candidates)
        }

        # 4. Sparse Search (Retrieve up to k * 3 candidates)
        sparse_candidates: list[KBChunk] = []
        if is_postgres:
            sparse_stmt = (
                select(KBChunk)
                .where(
                    KBChunk.tenant_id == tenant_id,
                    KBChunk.agent_id == agent_id,
                    KBChunk.deleted_at.is_(None),
                    KBChunk.tsv.op("@@")(func.plainto_tsquery("english", query_text)),
                )
                .order_by(func.ts_rank_cd(KBChunk.tsv, func.plainto_tsquery("english", query_text)).desc())
                .limit(k * 4)
            )
            sparse_res = await db.execute(sparse_stmt)
            sparse_candidates = list(sparse_res.scalars().all())
        else:
            # Fallback keyword matching for SQLite / tests
            terms = [t.strip() for t in query_text.split() if len(t.strip()) > 2]
            all_chunks_res = await db.execute(
                select(KBChunk).where(
                    KBChunk.tenant_id == tenant_id,
                    KBChunk.agent_id == agent_id,
                    KBChunk.deleted_at.is_(None),
                )
            )
            all_chunks = list(all_chunks_res.scalars().all())
            scored_sparse = []
            for c in all_chunks:
                matches = sum(1 for term in terms if term.lower() in c.content.lower())
                if matches > 0:
                    scored_sparse.append((c, matches))
            scored_sparse.sort(key=lambda x: x[1], reverse=True)
            sparse_candidates = [c for c, _ in scored_sparse[: k * 4]]

        sparse_ranks: dict[uuid.UUID, int] = {
            chunk.id: rank + 1 for rank, chunk in enumerate(sparse_candidates)
        }

        # 5. Reciprocal Rank Fusion (RRF)
        # score = alpha * (1 / (60 + dense_rank)) + (1 - alpha) * (1 / (60 + sparse_rank))
        candidate_chunks_map: dict[uuid.UUID, KBChunk] = {}
        for c, _ in dense_candidates:
            candidate_chunks_map[c.id] = c
        for c in sparse_candidates:
            candidate_chunks_map[c.id] = c
        dense_distance_map: dict[uuid.UUID, float] = {c.id: dist for c, dist in dense_candidates}

        scored_results: list[RetrievedChunk] = []
        for chunk_id, chunk in candidate_chunks_map.items():
            d_rank = dense_ranks.get(chunk_id)
            s_rank = sparse_ranks.get(chunk_id)

            d_score = (1.0 / (60.0 + d_rank)) if d_rank is not None else 0.0
            s_score = (1.0 / (60.0 + s_rank)) if s_rank is not None else 0.0

            rrf = (alpha * d_score) + ((1.0 - alpha) * s_score)

            dense_dist = dense_distance_map.get(chunk_id)
            dense_sim = (
                round(max(0.0, min(1.0, 1.0 - dense_dist)), 4)
                if dense_dist is not None
                else None
            )

            meta = chunk.metadata_json or {}
            retrieved = RetrievedChunk(
                chunk_id=chunk.id,
                document_id=chunk.document_id,
                content=chunk.content,
                token_count=chunk.token_count,
                rrf_score=round(rrf, 6),
                dense_rank=d_rank,
                sparse_rank=s_rank,
                metadata=meta,
                file_name=meta.get("file_name", "Document"),
                page=meta.get("page"),
                section=meta.get("section"),
                dense_similarity=dense_sim,
            )
            scored_results.append(retrieved)

        # Sort descending by RRF score
        scored_results.sort(key=lambda x: x.rrf_score, reverse=True)
        top_chunks = scored_results[:k]

        elapsed_ms = (time.perf_counter() - start_time) * 1000
        return RetrievalResult(
            query=query_text,
            chunks=top_chunks,
            top_k=k,
            hybrid_alpha=alpha,
            latency_ms=round(elapsed_ms, 2),
            total_candidates=len(candidate_chunks_map),
        )
