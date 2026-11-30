from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any


@dataclass(frozen=True)
class ConnectorCapabilityDefinition:
    name: str
    title: str
    description: str
    required_scopes: list[str] = field(default_factory=list)
    risk_level: str = "read"  # "read" | "write" | "admin"
    requires_approval: bool = False


@dataclass
class ConnectorAuthResult:
    credentials: dict[str, Any]
    scopes: list[str]
    metadata: dict[str, Any] = field(default_factory=dict)
    expires_at: datetime | None = None
    suggested_display_name: str | None = None


@dataclass
class ConnectorStatusResult:
    status: str  # "connected" | "not_connected" | "expired" | "error"
    metadata: dict[str, Any] = field(default_factory=dict)
    expires_at: datetime | None = None
    error_message: str | None = None


class BaseCloudConnectorAdapter(ABC):
    """
    Common contract implemented by every cloud and service integration adapter.
    Decouples authentication handling from capability execution.
    """
    provider: str
    name: str
    authentication_type: str  # "oauth2" | "credentials"
    capabilities: list[ConnectorCapabilityDefinition] = []

    @abstractmethod
    def is_configured(self) -> bool:
        """Returns True if the required credentials/env vars for this adapter are set."""
        pass

    async def get_authorization_url(
        self,
        state: str,
        redirect_uri: str,
        scopes: list[str] | None = None,
        code_challenge: str | None = None,
    ) -> str:
        """Generates the OAuth 2.0 authorization URL."""
        raise NotImplementedError("This provider does not support OAuth 2.0 authorization.")

    async def handle_callback(
        self,
        code: str,
        redirect_uri: str,
        code_verifier: str | None = None,
    ) -> ConnectorAuthResult:
        """Exchanges an authorization code for tokens and inspects granted scopes."""
        raise NotImplementedError("This provider does not support OAuth 2.0 callbacks.")

    async def validate_credentials(
        self,
        credentials: dict[str, Any],
    ) -> ConnectorAuthResult:
        """Validates manual API credentials server-side and extracts non-sensitive metadata."""
        raise NotImplementedError("This provider does not support manual credentials validation.")

    async def refresh_token(
        self,
        credentials: dict[str, Any],
    ) -> ConnectorAuthResult | None:
        """Refreshes expired OAuth tokens if refresh_token is supported."""
        return None

    async def revoke_connection(
        self,
        credentials: dict[str, Any],
    ) -> bool:
        """Attempts upstream revocation of access/refresh tokens."""
        return True

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        """Performs a live ping/check of the connection."""
        return ConnectorStatusResult(status="connected", metadata=metadata)
