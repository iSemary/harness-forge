import hashlib
import math
from abc import ABC, abstractmethod

import httpx

from app.core.config import settings


class EmbeddingProvider(ABC):
    @abstractmethod
    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        """Generates embedding vectors for a batch of input texts."""
        pass


class LocalMockEmbeddingProvider(EmbeddingProvider):
    """
    Deterministic unit-normalized hash embedder for local development, CI, and test environments.
    Produces repeatable high-entropy vector embeddings across any requested dimensionality.
    """

    def __init__(self, dimensions: int = 1536):
        self.dimensions = dimensions

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        results: list[list[float]] = []
        for text in texts:
            # Deterministic pseudo-random generation from sha256 seed
            vec: list[float] = []
            seed = hashlib.sha256(text.encode("utf-8")).digest()
            state = int.from_bytes(seed, "big")
            for _ in range(self.dimensions):
                # 64-bit LCG
                state = (state * 6364136223846793005 + 1442695040888963407) & 0xFFFFFFFFFFFFFFFF
                val = ((state >> 32) & 0xFFFFFFFF) / 0xFFFFFFFF - 0.5
                vec.append(val)

            # L2 normalize
            norm = math.sqrt(sum(x * x for x in vec)) or 1.0
            norm_vec = [x / norm for x in vec]
            results.append(norm_vec)
        return results


class OpenAIEmbeddingProvider(EmbeddingProvider):
    def __init__(self, api_key: str, model: str = "text-embedding-3-small", dimensions: int = 1536):
        self.api_key = api_key
        self.model = model
        self.dimensions = dimensions

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        url = "https://api.openai.com/v1/embeddings"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model,
            "input": texts,
            "dimensions": self.dimensions,
        }
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
            # Sort by index
            data["data"].sort(key=lambda x: x["index"])
            return [item["embedding"] for item in data["data"]]


class GoogleEmbeddingProvider(EmbeddingProvider):
    def __init__(self, api_key: str, model: str = "gemini-embedding-001", dimensions: int = 768):
        self.api_key = api_key
        self.model = model
        self.dimensions = dimensions

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:batchEmbedContents?key={self.api_key}"
        requests_list = [
            {
                "model": f"models/{self.model}",
                "content": {"parts": [{"text": t}]},
                "outputDimensionality": self.dimensions,
            }
            for t in texts
        ]
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(url, json={"requests": requests_list})
            resp.raise_for_status()
            data = resp.json()
            embeddings = [item["values"] for item in data.get("embeddings", [])]
            return embeddings


def get_embedding_provider(
    provider_name: str,
    model_id: str,
    dimensions: int = 1536,
) -> EmbeddingProvider:
    """
    Factory resolving the appropriate embedding provider.
    Gracefully falls back to LocalMockEmbeddingProvider when live API keys are not supplied.
    """
    prov = (provider_name or "").lower().strip()

    if prov in ("openai", "azure") and settings.OPENAI_API_KEY:
        return OpenAIEmbeddingProvider(
            api_key=settings.OPENAI_API_KEY,
            model=model_id,
            dimensions=dimensions,
        )

    if prov in ("google", "gemini") and settings.GEMINI_API_KEY:
        return GoogleEmbeddingProvider(
            api_key=settings.GEMINI_API_KEY,
            model=model_id,
            dimensions=dimensions,
        )

    # Local fallback for dev/testing or when no API keys are configured
    return LocalMockEmbeddingProvider(dimensions=dimensions)
