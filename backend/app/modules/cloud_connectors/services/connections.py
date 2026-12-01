import logging
import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crud import record_activity
from app.modules.cloud_connectors.encryption import (
    DecryptionError,
    EncryptedCredentialsService,
)
from app.modules.cloud_connectors.models import WorkspaceConnection
from app.modules.cloud_connectors.providers.registry import CloudConnectorRegistry
from app.modules.memberships.models import User

logger = logging.getLogger(__name__)


class _ConnectionsMixin:
    """Connections behaviour of CloudConnectorService."""

    @classmethod
    async def list_connections(
        cls,
        tenant_db: AsyncSession,
        tenant_id: uuid.UUID,
        provider: str | None = None,
    ) -> list[WorkspaceConnection]:
        """List workspace connections for a tenant, optionally filtered by provider.

        Args:
            tenant_db: Async session for the tenant database.
            tenant_id: UUID of the tenant.
            provider: Optional provider slug filter.

        Returns:
            List of WorkspaceConnection instances.
        """
        stmt = (
            select(WorkspaceConnection)
            .where(
                WorkspaceConnection.tenant_id == tenant_id,
                WorkspaceConnection.deleted_at.is_(None),
            )
            .order_by(WorkspaceConnection.created_at.desc())
        )
        if provider:
            stmt = stmt.where(WorkspaceConnection.provider == provider.lower())
        return list((await tenant_db.execute(stmt)).scalars().all())

    @classmethod
    async def get_connection(
        cls,
        tenant_db: AsyncSession,
        tenant_id: uuid.UUID,
        connection_id: uuid.UUID,
    ) -> WorkspaceConnection:
        """Retrieve a workspace connection by ID and tenant.

        Args:
            tenant_db: Async session for the tenant database.
            tenant_id: UUID of the tenant.
            connection_id: UUID of the connection.

        Returns:
            WorkspaceConnection instance.

        Raises:
            HTTPException: 404 if the connection is not found.
        """
        stmt = select(WorkspaceConnection).where(
            WorkspaceConnection.id == connection_id,
            WorkspaceConnection.tenant_id == tenant_id,
            WorkspaceConnection.deleted_at.is_(None),
        )
        conn = (await tenant_db.execute(stmt)).scalar_one_or_none()
        if not conn:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Workspace connection '{connection_id}' not found.",
            )
        return conn

    @classmethod
    async def check_connection_status(
        cls,
        tenant_db: AsyncSession,
        tenant_id: uuid.UUID,
        connection_id: uuid.UUID,
    ) -> WorkspaceConnection:
        """Check and refresh the status of a workspace connection.

        Decrypts credentials, validates with the provider adapter, and updates
        the connection status in the database.

        Args:
            tenant_db: Async session for the tenant database.
            tenant_id: UUID of the tenant.
            connection_id: UUID of the connection.

        Returns:
            Updated WorkspaceConnection instance.
        """
        conn = await cls.get_connection(tenant_db, tenant_id, connection_id)
        if not conn.encrypted_credentials:
            conn.status = "not_connected"
            await tenant_db.commit()
            return conn

        try:
            credentials = EncryptedCredentialsService.decrypt_credentials(
                conn.encrypted_credentials,
                tenant_id=tenant_id,
                provider=conn.provider,
                connection_id=conn.id,
            )
        except DecryptionError as e:
            conn.status = "error"
            conn.last_error = f"Decryption failed: {e}"
            await tenant_db.commit()
            return conn

        adapter = CloudConnectorRegistry.get_adapter(conn.provider)

        # Check if token is expired and refresh is supported
        is_expired = conn.expires_at and conn.expires_at < datetime.now(UTC)
        if is_expired and hasattr(adapter, "refresh_token"):
            try:
                refresh_res = await adapter.refresh_token(credentials)
                if refresh_res:
                    credentials = refresh_res.credentials
                    new_blob, kid = EncryptedCredentialsService.encrypt_credentials(
                        credentials,
                        tenant_id=tenant_id,
                        provider=conn.provider,
                        connection_id=conn.id,
                    )
                    conn.encrypted_credentials = new_blob
                    conn.key_version = kid
                    conn.expires_at = refresh_res.expires_at
                    conn.status = "connected"
                    conn.last_error = None
                    await tenant_db.commit()
                    return conn
            except Exception as e:
                logger.warning("Auto-refresh on status check failed: %s", e)

        status_result = await adapter.get_connection_status(credentials, conn.metadata_json)
        conn.status = status_result.status
        conn.metadata_json = {**conn.metadata_json, **status_result.metadata}
        conn.last_error = status_result.error_message
        if status_result.expires_at:
            conn.expires_at = status_result.expires_at

        await tenant_db.commit()
        await tenant_db.refresh(conn)
        return conn

    @classmethod
    async def disconnect_connection(
        cls,
        tenant_db: AsyncSession,
        tenant_id: uuid.UUID,
        user: User,
        connection_id: uuid.UUID,
    ) -> WorkspaceConnection:
        """Disconnect a workspace connection by revoking upstream credentials.

        Wipes stored credentials and marks the connection as not connected.

        Args:
            tenant_db: Async session for the tenant database.
            tenant_id: UUID of the tenant.
            user: Authenticated user performing the disconnect.
            connection_id: UUID of the connection.

        Returns:
            Updated WorkspaceConnection instance.
        """
        conn = await cls.get_connection(tenant_db, tenant_id, connection_id)
        adapter = CloudConnectorRegistry.get_adapter(conn.provider)

        # Attempt upstream revocation
        if conn.encrypted_credentials:
            try:
                creds = EncryptedCredentialsService.decrypt_credentials(
                    conn.encrypted_credentials,
                    tenant_id=tenant_id,
                    provider=conn.provider,
                    connection_id=conn.id,
                )
                await adapter.revoke_connection(creds)
            except Exception as e:
                logger.warning("Upstream token revocation failed: %s", e)

        # Wipe secrets
        conn.encrypted_credentials = None
        conn.status = "not_connected"
        conn.last_error = None

        await record_activity(
            tenant_db,
            tenant_id=tenant_id,
            actor_id=user.id,
            actor_email=user.email,
            actor_name=user.full_name,
            event="disconnected",
            auditable_type="WorkspaceConnection",
            auditable_id=str(conn.id),
            new_values={"provider": conn.provider, "display_name": conn.display_name, "status": "not_connected"},
        )
        await tenant_db.commit()
        await tenant_db.refresh(conn)
        return conn

    @classmethod
    async def delete_connection(
        cls,
        tenant_db: AsyncSession,
        tenant_id: uuid.UUID,
        user: User,
        connection_id: uuid.UUID,
    ) -> None:
        """Permanently delete a workspace connection.

        Revokes upstream credentials if possible, wipes stored credentials,
        and soft-deletes the connection record.

        Args:
            tenant_db: Async session for the tenant database.
            tenant_id: UUID of the tenant.
            user: Authenticated user performing the deletion.
            connection_id: UUID of the connection.
        """
        conn = await cls.get_connection(tenant_db, tenant_id, connection_id)
        adapter = CloudConnectorRegistry.get_adapter(conn.provider)

        if conn.encrypted_credentials:
            try:
                creds = EncryptedCredentialsService.decrypt_credentials(
                    conn.encrypted_credentials,
                    tenant_id=tenant_id,
                    provider=conn.provider,
                    connection_id=conn.id,
                )
                await adapter.revoke_connection(creds)
            except Exception:
                pass

        conn.encrypted_credentials = None
        conn.deleted_at = datetime.now(UTC)

        await record_activity(
            tenant_db,
            tenant_id=tenant_id,
            actor_id=user.id,
            actor_email=user.email,
            actor_name=user.full_name,
            event="deleted",
            auditable_type="WorkspaceConnection",
            auditable_id=str(conn.id),
            new_values={"provider": conn.provider, "display_name": conn.display_name},
        )
        await tenant_db.commit()

