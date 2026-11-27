"""
Infrastructure adapter interfaces (caching, storage, event brokers).
"""
from typing import Optional, Any


class CacheClient:
    async def get(self, key: str) -> Optional[Any]:
        return None

    async def set(self, key: str, value: Any, ttl_seconds: int = 3600) -> None:
        pass


cache = CacheClient()
