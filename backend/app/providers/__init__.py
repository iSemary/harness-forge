"""
Provider abstractions for AI models and external services.
"""
from typing import Dict, Any, Protocol


class ModelProvider(Protocol):
    async def generate_response(self, prompt: str, **kwargs: Any) -> str:
        ...


class DefaultProvider:
    async def generate_response(self, prompt: str, **kwargs: Any) -> str:
        return f"Echo response for: {prompt}"
