from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Literal


@dataclass
class LLMMessage:
    role: Literal["system", "user", "assistant"]
    content: str


@dataclass
class LLMRequest:
    model_id: str
    messages: list[LLMMessage]
    temperature: float = 0.7
    max_tokens: int = 1500
    api_key: str | None = None
    stream: bool = True


@dataclass
class LLMStreamChunk:
    delta: str
    finish_reason: str | None = None
    prompt_tokens: int = 0
    completion_tokens: int = 0
    provider_mode: Literal["live", "simulated"] = "live"


class LLMProviderAdapter(ABC):
    """
    Adapter Interface (Target) for multi-provider streaming LLM execution.
    Normalizes OpenAI, Gemini, Anthropic, and Local Simulated execution.
    """

    @abstractmethod
    async def stream_chat(self, request: LLMRequest) -> AsyncIterator[LLMStreamChunk]:
        """
        Yields normalized LLMStreamChunk objects during completion generation.
        """
        ...
