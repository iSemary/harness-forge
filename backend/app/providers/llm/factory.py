from typing import Literal

from app.core.config import settings
from app.providers.llm.adapters import (
    AnthropicLLMAdapter,
    GeminiLLMAdapter,
    LocalSimulatedRAGAdapter,
    OpenAILLMAdapter,
)
from app.providers.llm.base import LLMProviderAdapter


class LLMProviderRegistry:
    """
    Factory resolving concrete LLMProviderAdapter based on model catalog and API key availability.
    Gracefully falls back to LocalSimulatedRAGAdapter when no valid provider keys are present.
    """

    @classmethod
    def resolve_adapter(
        cls,
        provider_name: str | None = None,
        model_id: str = "gpt-4o",
        byok_key: str | None = None,
    ) -> tuple[LLMProviderAdapter, str | None, Literal["live", "simulated"]]:
        norm_provider = (provider_name or "").strip().lower()
        norm_model = (model_id or "").strip().lower()

        # 1. Infer provider if not explicitly given
        if not norm_provider:
            if norm_model.startswith(("gpt-", "o1", "o3", "chatgpt")):
                norm_provider = "openai"
            elif norm_model.startswith("gemini"):
                norm_provider = "google"
            elif norm_model.startswith("claude"):
                norm_provider = "anthropic"

        # 2. Check BYOK key or server environment configuration
        clean_byok = byok_key.strip() if byok_key and byok_key.strip() else None

        if norm_provider == "openai":
            key = clean_byok or (settings.OPENAI_API_KEY.strip() if settings.OPENAI_API_KEY else None)
            if key:
                return OpenAILLMAdapter(), key, "live"

        elif norm_provider in ("google", "gemini"):
            key = clean_byok or (settings.GEMINI_API_KEY.strip() if settings.GEMINI_API_KEY else None)
            if key:
                return GeminiLLMAdapter(), key, "live"

        elif norm_provider == "anthropic":
            key = clean_byok or (settings.ANTHROPIC_API_KEY.strip() if settings.ANTHROPIC_API_KEY else None)
            if key:
                return AnthropicLLMAdapter(), key, "live"

        # 3. Fallback to Local Simulated Grounded Adapter
        return LocalSimulatedRAGAdapter(), None, "simulated"
