"""Public entry point for the cloud connector service.

The implementation is split by concern into
``app.modules.cloud_connectors.services`` mixins; this module only
composes them so existing imports keep working unchanged.
"""

from app.modules.cloud_connectors.services.catalog import _CatalogMixin
from app.modules.cloud_connectors.services.connections import _ConnectionsMixin
from app.modules.cloud_connectors.services.credentials import _CredentialsMixin
from app.modules.cloud_connectors.services.oauth import _OAuthMixin


class CloudConnectorService(
    _CatalogMixin,
    _OAuthMixin,
    _ConnectionsMixin,
    _CredentialsMixin,
):
    """Application service for cloud connector workspace integrations.

Handles OAuth flows, manual credentials, connection lifecycle, and catalog
lookups across utilities and tenant databases.
"""


__all__ = ["CloudConnectorService"]
