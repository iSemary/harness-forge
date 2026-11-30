import uuid
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.knowledge_base.retrieval import RetrievalResult, RetrievalService, RetrievedChunk


@dataclass
class RAGContextResult:
    has_context: bool
    context_prompt: str
    citations: list[dict[str, Any]] = field(default_factory=list)
    chunks: list[RetrievedChunk] = field(default_factory=list)
    tokens_used: int = 0
    latency_ms: float = 0.0
    max_similarity: float | None = None
    decision_reason: str = ""
    raw_chunks_considered: int = 0


class AgentRuntimeRAGHook:
    """
    RAG Runtime hook executed before agent LLM invocation:
    1. Queries knowledge base chunks using hybrid RRF retrieval.
    2. Enforces a maximum token budget on injected context.
    3. Formats clean markdown citations for source attribution in execution traces.
    """

    @classmethod
    async def retrieve_context(
        cls,
        db: AsyncSession,
        tenant_id: uuid.UUID,
        agent_id: uuid.UUID,
        user_prompt: str,
        max_tokens: int = 2000,
        top_k: int = 5,
        hybrid_alpha: float | None = None,
        min_similarity: float = 0.0,
    ) -> RAGContextResult:
        if not user_prompt or not user_prompt.strip():
            return RAGContextResult(
                has_context=False,
                context_prompt="",
                decision_reason="Empty user prompt",
            )

        retrieval: RetrievalResult = await RetrievalService.query(
            db=db,
            tenant_id=tenant_id,
            agent_id=agent_id,
            query_text=user_prompt.strip(),
            top_k=top_k,
            hybrid_alpha=hybrid_alpha,
        )

        if not retrieval.chunks:
            return RAGContextResult(
                has_context=False,
                context_prompt="",
                latency_ms=retrieval.latency_ms,
                decision_reason="No knowledge base chunks found",
                raw_chunks_considered=retrieval.total_candidates,
            )

        budget_remaining = max_tokens
        included_chunks: list[RetrievedChunk] = []
        citations: list[dict[str, Any]] = []
        context_parts: list[str] = []

        for idx, chunk in enumerate(retrieval.chunks, start=1):
            if min_similarity > 0.0 and chunk.dense_similarity is not None and chunk.dense_similarity < min_similarity:
                continue

            if chunk.token_count > budget_remaining and included_chunks:
                # Exceeded budget and we already have at least one chunk
                break

            source_label = chunk.file_name
            if chunk.page is not None:
                source_label += f" (p. {chunk.page})"
            if chunk.section:
                source_label += f" § {chunk.section}"

            context_parts.append(f"[{idx}] Source: {source_label}\n{chunk.content}")
            included_chunks.append(chunk)
            budget_remaining -= chunk.token_count

            citations.append(
                {
                    "citation_index": idx,
                    "chunk_id": str(chunk.chunk_id),
                    "document_id": str(chunk.document_id),
                    "file_name": chunk.file_name,
                    "page": chunk.page,
                    "section": chunk.section,
                    "rrf_score": chunk.rrf_score,
                    "dense_similarity": chunk.dense_similarity,
                    "content": chunk.content,
                }
            )

            if budget_remaining <= 0:
                break

        if not included_chunks:
            return RAGContextResult(
                has_context=False,
                context_prompt="",
                latency_ms=retrieval.latency_ms,
                decision_reason=f"Chunks filtered out (min_similarity={min_similarity})",
                raw_chunks_considered=retrieval.total_candidates,
            )

        formatted_context = "\n\n---\n\n".join(context_parts)
        injected_prompt = (
            f"Relevant Knowledge Base Context:\n"
            f"```\n"
            f"{formatted_context}\n"
            f"```\n"
            f"Use the above Knowledge Base references to inform your answer. Always cite sources where applicable."
        )

        tokens_total = sum(c.token_count for c in included_chunks)
        max_sim = max(
            (c.dense_similarity for c in included_chunks if c.dense_similarity is not None),
            default=None,
        )

        return RAGContextResult(
            has_context=True,
            context_prompt=injected_prompt,
            citations=citations,
            chunks=included_chunks,
            tokens_used=tokens_total,
            latency_ms=retrieval.latency_ms,
            max_similarity=max_sim,
            decision_reason=f"Retrieved and injected {len(included_chunks)} chunks",
            raw_chunks_considered=retrieval.total_candidates,
        )
