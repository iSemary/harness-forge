import logging
from typing import ClassVar

from app.modules.cloud_connectors.providers.base import BaseCloudConnectorAdapter
from app.modules.cloud_connectors.providers.credential_providers import (
    AWSConnectorAdapter,
    AzureConnectorAdapter,
    GCPConnectorAdapter,
)
from app.modules.cloud_connectors.providers.oauth_providers import (
    BitbucketConnectorAdapter,
    DiscordConnectorAdapter,
    GitHubConnectorAdapter,
    GitLabConnectorAdapter,
    SlackConnectorAdapter,
)

logger = logging.getLogger(__name__)


class CloudConnectorRegistry:
    """
    Central registry resolving connector adapters for external services and cloud providers.
    Enables adding future providers without modifying connection management controllers.
    """
    _adapters: ClassVar[dict[str, BaseCloudConnectorAdapter]] = {}

    @classmethod
    def register(cls, adapter: BaseCloudConnectorAdapter) -> None:
        cls._adapters[adapter.provider.lower()] = adapter

    @classmethod
    def get_adapter(cls, provider: str) -> BaseCloudConnectorAdapter:
        p = provider.lower()
        adapter = cls._adapters.get(p)
        if not adapter:
            raise ValueError(f"No connector adapter registered for provider '{provider}'.")
        return adapter

    @classmethod
    def list_adapters(cls) -> list[BaseCloudConnectorAdapter]:
        return list(cls._adapters.values())

    @classmethod
    def is_registered(cls, provider: str) -> bool:
        return provider.lower() in cls._adapters


# Auto-register the 8 initial providers
CloudConnectorRegistry.register(GitHubConnectorAdapter())
CloudConnectorRegistry.register(GitLabConnectorAdapter())
CloudConnectorRegistry.register(BitbucketConnectorAdapter())
CloudConnectorRegistry.register(AWSConnectorAdapter())
CloudConnectorRegistry.register(GCPConnectorAdapter())
CloudConnectorRegistry.register(AzureConnectorAdapter())
CloudConnectorRegistry.register(SlackConnectorAdapter())
CloudConnectorRegistry.register(DiscordConnectorAdapter())
