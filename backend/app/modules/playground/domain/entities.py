import re
from dataclasses import dataclass
from typing import Literal

from app.modules.knowledge_base.retrieval import RetrievedChunk
from app.providers.llm.base import LLMMessage


@dataclass
class PlaygroundRunOverrides:
    model_id: str = "gpt-4o"
    temperature: float = 0.7
    max_tokens: int = 1500
    system_prompt: str = ""
    rag_mode: Literal["auto", "always", "off"] = "auto"
    top_k: int = 5
    hybrid_alpha: float = 0.7
    byok_key: str | None = None


@dataclass
class RAGDecision:
    mode: str
    triggered: bool
    reason: str
    max_similarity: float | None = None
    chunks_used: int = 0
    latency_ms: float = 0.0


class SmartRAGGatePolicy:
    """
    Domain Policy for Smart Conditional RAG Gating.
    Skips retrieval on small-talk / greetings in 'auto' mode, and filters low-similarity hits.
    """

    GREETING_REGEX = re.compile(
        r"^\s*(hi|hello|hey|howdy|greetings|thanks|thank you|ok|okay|bye|goodbye|"
        r"good morning|good evening|good afternoon)[\s!.,?]*$",
        re.IGNORECASE,
    )

    @classmethod
    def should_attempt_retrieval(cls, prompt: str, rag_mode: str = "auto") -> tuple[bool, str]:
        mode = (rag_mode or "auto").lower()

        if mode == "off":
            return False, "RAG is disabled in session settings"

        if mode == "always":
            return True, "RAG mode set to 'always'"

        trimmed = prompt.strip()
        if not trimmed:
            return False, "Empty user prompt"

        # Check for casual greetings or short acknowledgments
        if cls.GREETING_REGEX.match(trimmed):
            return False, "Casual greeting / small-talk query skipped RAG"

        # Very short queries without question words or spaces
        if len(trimmed) < 3 and not any(ch.isalpha() for ch in trimmed):
            return False, "Query too short for semantic retrieval"

        return True, "Relevant query triggered knowledge base search"

    @classmethod
    def filter_relevant_chunks(
        cls,
        chunks: list[RetrievedChunk],
        rag_mode: str = "auto",
        min_similarity: float = 0.25,
    ) -> tuple[bool, str, list[RetrievedChunk]]:
        mode = (rag_mode or "auto").lower()

        if mode == "always":
            return True, f"All {len(chunks)} chunks included (always mode)", chunks

        if not chunks:
            return False, "No matching chunks found in knowledge base", []

        filtered: list[RetrievedChunk] = []
        for c in chunks:
            # Chunk is relevant if dense similarity >= threshold OR it's a top keyword hit (sparse_rank == 1)
            is_dense_relevant = c.dense_similarity is not None and c.dense_similarity >= min_similarity
            is_keyword_hit = c.sparse_rank == 1
            if is_dense_relevant or is_keyword_hit:
                filtered.append(c)

        if not filtered:
            max_sim = max(
                (c.dense_similarity for c in chunks if c.dense_similarity is not None),
                default=0.0,
            )
            return (
                False,
                f"Chunks similarity ({max_sim:.2f}) below relevance threshold ({min_similarity:.2f})",
                [],
            )

        return True, f"Gated and retained {len(filtered)} relevant chunks", filtered


class PromptAssembler:
    """
    Domain service for assembling multi-turn chat messages within context budget.
    """

    @classmethod
    def build_messages(
        cls,
        system_prompt: str,
        context_prompt: str,
        history: list[LLMMessage],
        current_user_prompt: str,
        max_history_turns: int = 10,
    ) -> list[LLMMessage]:
        assembled: list[LLMMessage] = []

        system_parts = []
        if system_prompt and system_prompt.strip():
            system_parts.append(system_prompt.strip())
        if context_prompt and context_prompt.strip():
            system_parts.append(context_prompt.strip())

        if system_parts:
            assembled.append(LLMMessage(role="system", content="\n\n".join(system_parts)))

        # Take last N history turns
        recent_history = history[-max_history_turns:] if len(history) > max_history_turns else history
        assembled.extend(recent_history)

        assembled.append(LLMMessage(role="user", content=current_user_prompt.strip()))
        return assembled
