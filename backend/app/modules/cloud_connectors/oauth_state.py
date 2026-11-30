import base64
import hashlib
import json
import logging
import secrets
from dataclasses import asdict, dataclass

from app.core.config import settings

logger = logging.getLogger(__name__)


def generate_pkce_pair() -> tuple[str, str]:
    """
    Generates a secure PKCE code verifier and S256 code challenge.
    Verifier: 64 random bytes, base64url-encoded without padding (approx 86 chars).
    Challenge: BASE64URL-ENCODE(SHA256(verifier)) without padding.
    """
    random_bytes = secrets.token_bytes(64)
    code_verifier = base64.urlsafe_b64encode(random_bytes).decode("ascii").rstrip("=")
    sha256_digest = hashlib.sha256(code_verifier.encode("ascii")).digest()
    code_challenge = base64.urlsafe_b64encode(sha256_digest).decode("ascii").rstrip("=")
    return code_verifier, code_challenge


@dataclass
class OAuthStatePayload:
    state: str
    provider: str
    tenant_id: str
    tenant_slug: str
    user_id: str
    display_name: str
    requested_scopes: list[str]
    code_verifier: str | None
    return_url: str
    mode: str = "connect"  # "connect" | "reconnect"
    connection_id: str | None = None

    def to_json(self) -> str:
        return json.dumps(asdict(self), separators=(",", ":"))

    @classmethod
    def from_json(cls, raw: str) -> "OAuthStatePayload":
        data = json.loads(raw)
        return cls(**data)


class OAuthStateStore:
    """
    Redis-backed, single-use OAuth 2.0 state store with in-memory test fallback.
    Guarantees state is invalidated upon first consumption to prevent CSRF replay attacks.
    """
    _in_memory_store: dict[str, str] = {}
    _use_in_memory_only: bool = False

    @classmethod
    def set_in_memory_only(cls, enabled: bool) -> None:
        cls._use_in_memory_only = enabled

    @classmethod
    def clear_in_memory(cls) -> None:
        cls._in_memory_store.clear()

    @classmethod
    async def _get_redis_client(cls):
        if cls._use_in_memory_only:
            return None
        try:
            import redis.asyncio as aioredis
            return aioredis.from_url(settings.REDIS_URL, decode_responses=True)
        except Exception as e:
            logger.warning("Could not connect to Redis for OAuth state: %s. Using in-memory fallback.", e)
            return None

    @classmethod
    async def save_state(cls, payload: OAuthStatePayload, ttl_seconds: int = 600) -> None:
        key = f"hf:connector_oauth:{payload.state}"
        client = await cls._get_redis_client()
        serialized = payload.to_json()
        if client:
            try:
                async with client:
                    await client.set(key, serialized, ex=ttl_seconds)
                return
            except Exception as e:
                logger.warning("Redis set failed: %s. Falling back to in-memory store.", e)

        cls._in_memory_store[key] = serialized

    @classmethod
    async def consume_state(cls, state: str) -> OAuthStatePayload | None:
        """
        Atomically retrieves and deletes the state payload.
        Returns None if state does not exist or has already been used.
        """
        if not state:
            return None

        key = f"hf:connector_oauth:{state}"
        client = await cls._get_redis_client()

        raw_data: str | None = None
        if client:
            try:
                async with client:
                    # Atomic GETDEL if supported, else pipeline get+delete
                    try:
                        raw_data = await client.getdel(key)
                    except Exception:
                        pipe = client.pipeline()
                        pipe.get(key)
                        pipe.delete(key)
                        res = await pipe.execute()
                        raw_data = res[0]
            except Exception as e:
                logger.warning("Redis consume failed: %s. Falling back to in-memory.", e)

        if not raw_data:
            raw_data = cls._in_memory_store.pop(key, None)

        if not raw_data:
            return None

        try:
            return OAuthStatePayload.from_json(raw_data)
        except Exception as e:
            logger.error("Failed to deserialize OAuth state payload: %s", e)
            return None
