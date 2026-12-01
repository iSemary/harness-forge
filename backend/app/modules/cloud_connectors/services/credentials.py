import secrets
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crud import record_activity
from app.modules.cloud_connectors.catalog_service import ConnectorCatalogService
from app.modules.cloud_connectors.encryption import (
    EncryptedCredentialsService,
    EncryptionConfigurationError,
)
from app.modules.cloud_connectors.models import WorkspaceConnection
from app.modules.cloud_connectors.providers.registry import CloudConnectorRegistry
from app.modules.cloud_connectors.schemas import ManualCredentialsSubmitRequest
from app.modules.memberships.models import User
from app.modules.tenants.models import Tenant


class _CredentialsMixin:
    """Credentials behaviour of CloudConnectorService."""

    @classmethod
    async def submit_manual_credentials(
        cls,
        utilities_db: AsyncSession,
        tenant_db: AsyncSession,
        tenant: Tenant,
        user: User,
        provider: str,
        payload: ManualCredentialsSubmitRequest,
    ) -> WorkspaceConnection:
        """Submit manual credentials for a non-OAuth cloud connector.

        Validates credentials via the provider adapter, encrypts them, and
        creates a workspace connection record.

        Args:
            utilities_db: Async session for the utilities catalog database.
            tenant_db: Async session for the tenant database.
            tenant: Tenant instance.
            user: Authenticated user.
            provider: Connector provider slug.
            payload: Manual credentials submit request.

        Returns:
            Created WorkspaceConnection instance.

        Raises:
            HTTPException: 404 if connector not found.
            HTTPException: 400 if connector is OAuth-based or validation fails.
            HTTPException: 503 if credential encryption is not configured.
        """
        c = await ConnectorCatalogService.get_by_provider(utilities_db, provider)
        if not c:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Connector '{provider}' not found in catalog.",
            )

        if c.authentication_type != "credentials":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Connector '{provider}' uses OAuth 2.0 authorization, not manual credentials.",
            )

        adapter = CloudConnectorRegistry.get_adapter(provider)
        try:
            auth_result = await adapter.validate_credentials(payload.credentials)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Credential validation failed: {e}",
            ) from e

        conn_id = uuid.uuid4()
        display_name = payload.display_name or auth_result.suggested_display_name or f"{c.name} Connection"

        # Check unique constraint on display_name within tenant and provider
        existing_stmt = select(WorkspaceConnection).where(
            WorkspaceConnection.tenant_id == tenant.id,
            WorkspaceConnection.provider == provider.lower(),
            WorkspaceConnection.display_name == display_name,
            WorkspaceConnection.deleted_at.is_(None),
        )
        if (await tenant_db.execute(existing_stmt)).scalar_one_or_none():
            display_name = f"{display_name} ({secrets.token_hex(2)})"

        try:
            encrypted_blob, kid = EncryptedCredentialsService.encrypt_credentials(
                auth_result.credentials,
                tenant_id=tenant.id,
                provider=provider.lower(),
                connection_id=conn_id,
            )
        except EncryptionConfigurationError as e:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Credential storage error: {e}",
            ) from e

        conn = WorkspaceConnection(
            id=conn_id,
            tenant_id=tenant.id,
            connector_id=c.id,
            provider=provider.lower(),
            display_name=display_name,
            status="connected",
            encrypted_credentials=encrypted_blob,
            key_version=kid,
            scopes=payload.scopes or auth_result.scopes or c.default_scopes,
            metadata_json=auth_result.metadata,
            connected_by=user.id,
            connected_at=datetime.now(UTC),
            expires_at=auth_result.expires_at,
        )
        tenant_db.add(conn)
        await tenant_db.flush()

        await record_activity(
            tenant_db,
            tenant_id=tenant.id,
            actor_id=user.id,
            actor_email=user.email,
            actor_name=user.full_name,
            event="created",
            auditable_type="WorkspaceConnection",
            auditable_id=str(conn.id),
            new_values={
                "provider": provider.lower(),
                "display_name": conn.display_name,
                "status": "connected",
                "scopes": conn.scopes,
                "metadata": conn.metadata_json,
            },
        )
        await tenant_db.commit()
        await tenant_db.refresh(conn)
        return conn

    @classmethod
    async def rotate_connection_credentials(
        cls,
        tenant_db: AsyncSession,
        tenant_id: uuid.UUID,
        user: User,
        connection_id: uuid.UUID,
        new_credentials: dict[str, Any] | None = None,
    ) -> WorkspaceConnection:
        """Rotate credentials for an existing workspace connection.

        Validates new credentials (if provided) or re-encrypts existing ones,
        then updates the connection record and logs the rotation.

        Args:
            tenant_db: Async session for the tenant database.
            tenant_id: UUID of the tenant.
            user: Authenticated user performing the rotation.
            connection_id: UUID of the connection.
            new_credentials: Optional new credentials to validate and store.

        Returns:
            Updated WorkspaceConnection instance.

        Raises:
            HTTPException: 400 if the connection has no credentials to rotate.
        """
        conn = await cls.get_connection(tenant_db, tenant_id, connection_id)

        if new_credentials:
            adapter = CloudConnectorRegistry.get_adapter(conn.provider)
            auth_result = await adapter.validate_credentials(new_credentials)
            credentials_to_encrypt = auth_result.credentials
            conn.metadata_json = {**conn.metadata_json, **auth_result.metadata}
            conn.expires_at = auth_result.expires_at
            conn.status = "connected"
            conn.last_error = None
        elif conn.encrypted_credentials:
            credentials_to_encrypt = EncryptedCredentialsService.decrypt_credentials(
                conn.encrypted_credentials,
                tenant_id=tenant_id,
                provider=conn.provider,
                connection_id=conn.id,
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Connection has no stored credentials to rotate.",
            )

        new_blob, kid = EncryptedCredentialsService.encrypt_credentials(
            credentials_to_encrypt,
            tenant_id=tenant_id,
            provider=conn.provider,
            connection_id=conn.id,
        )
        conn.encrypted_credentials = new_blob
        conn.key_version = kid

        await record_activity(
            tenant_db,
            tenant_id=tenant_id,
            actor_id=user.id,
            actor_email=user.email,
            actor_name=user.full_name,
            event="rotated",
            auditable_type="WorkspaceConnection",
            auditable_id=str(conn.id),
            new_values={
                "provider": conn.provider,
                "display_name": conn.display_name,
                "key_version": kid,
            },
        )
        await tenant_db.commit()
        await tenant_db.refresh(conn)
        return conn

