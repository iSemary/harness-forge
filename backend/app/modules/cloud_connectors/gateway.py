import logging
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crud import record_activity
from app.modules.cloud_connectors.encryption import EncryptedCredentialsService
from app.modules.cloud_connectors.models import WorkspaceConnection
from app.modules.cloud_connectors.providers.registry import CloudConnectorRegistry

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class AuthorizedConnectorContext:
    connection_id: uuid.UUID
    tenant_id: uuid.UUID
    provider: str
    display_name: str
    scopes: list[str]
    metadata: dict[str, Any]
    credentials: dict[str, Any]
    requires_approval: bool


class ConnectorRuntimeGateway:
    """
    Security boundary for the AI Agent Runtime.
    Enforces tenant isolation, scope gating, approval checks, and audit logging
    before providing decrypted credentials to server-side tool handlers.
    Raw credentials are NEVER exposed to LLM prompts, agent code, or client responses.
    """

    @classmethod
    async def resolve_authorized_context(
        cls,
        db: AsyncSession,
        *,
        tenant_id: uuid.UUID,
        connection_id: uuid.UUID,
        capability_name: str,
        actor_id: uuid.UUID | None = None,
        actor_email: str = "agent-runtime@harness-forge.test",
        actor_name: str | None = "Agent Runtime",
    ) -> AuthorizedConnectorContext:
        stmt = select(WorkspaceConnection).where(
            WorkspaceConnection.id == connection_id,
            WorkspaceConnection.tenant_id == tenant_id,
            WorkspaceConnection.deleted_at.is_(None),
        )
        conn = (await db.execute(stmt)).scalar_one_or_none()
        if not conn:
            raise PermissionError(f"Connection '{connection_id}' not found in workspace.")

        if conn.status not in ("connected", "expired"):
            raise PermissionError(
                f"Connection '{conn.display_name}' is not in connected state (current: {conn.status})."
            )

        adapter = CloudConnectorRegistry.get_adapter(conn.provider)

        # Decrypt stored credentials
        if not conn.encrypted_credentials:
            raise PermissionError(f"Connection '{conn.display_name}' has no stored credentials.")

        credentials = EncryptedCredentialsService.decrypt_credentials(
            conn.encrypted_credentials,
            tenant_id=tenant_id,
            provider=conn.provider,
            connection_id=conn.id,
        )

        # Check token expiration & attempt refresh if expired
        is_expired = conn.expires_at and conn.expires_at < datetime.now(UTC)
        if (conn.status == "expired" or is_expired) and hasattr(adapter, "refresh_token"):
            try:
                refresh_res = await adapter.refresh_token(credentials)
                if refresh_res:
                    credentials = refresh_res.credentials
                    new_env, new_kid = EncryptedCredentialsService.encrypt_credentials(
                        credentials,
                        tenant_id=tenant_id,
                        provider=conn.provider,
                        connection_id=conn.id,
                    )
                    conn.encrypted_credentials = new_env
                    conn.key_version = new_kid
                    conn.expires_at = refresh_res.expires_at
                    conn.status = "connected"
                    await db.flush()
            except Exception as e:
                logger.warning("Agent runtime token refresh failed for connection %s: %s", conn.id, e)
                conn.status = "expired"
                await db.flush()
                raise PermissionError("Connection credentials have expired and could not be refreshed.") from e

        # Validate capability & scope grant
        target_cap = next((c for c in adapter.capabilities if c.name == capability_name), None)
        if not target_cap:
            raise ValueError(f"Capability '{capability_name}' is not recognized for provider '{conn.provider}'.")

        granted_set = set(conn.scopes or [])
        required_set = set(target_cap.required_scopes or [])
        if not required_set.issubset(granted_set):
            missing = required_set - granted_set
            raise PermissionError(
                f"Connection lacks required scopes for capability '{capability_name}'. Missing: {list(missing)}"
            )

        # Update last_used_at timestamp
        conn.last_used_at = datetime.now(UTC)
        await db.flush()

        # Record activity audit trail (never logging raw secrets)
        await record_activity(
            db,
            tenant_id=tenant_id,
            actor_id=actor_id,
            actor_email=actor_email,
            actor_name=actor_name,
            event="runtime_access",
            auditable_type="WorkspaceConnection",
            auditable_id=str(conn.id),
            new_values={
                "capability": capability_name,
                "provider": conn.provider,
                "display_name": conn.display_name,
            },
        )

        return AuthorizedConnectorContext(
            connection_id=conn.id,
            tenant_id=conn.tenant_id,
            provider=conn.provider,
            display_name=conn.display_name,
            scopes=conn.scopes or [],
            metadata=conn.metadata_json or {},
            credentials=credentials,
            requires_approval=target_cap.requires_approval,
        )
