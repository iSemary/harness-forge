import logging
import secrets
import urllib.parse
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.crud import record_activity
from app.core.database import TenantDatabaseManager
from app.modules.cloud_connectors.catalog_service import ConnectorCatalogService
from app.modules.cloud_connectors.encryption import (
    DecryptionError,
    EncryptedCredentialsService,
    EncryptionConfigurationError,
)
from app.modules.cloud_connectors.models import WorkspaceConnection
from app.modules.cloud_connectors.oauth_state import (
    OAuthStatePayload,
    OAuthStateStore,
    generate_pkce_pair,
)
from app.modules.cloud_connectors.providers.registry import CloudConnectorRegistry
from app.modules.cloud_connectors.schemas import (
    CapabilityResponse,
    ConnectorCatalogItem,
    ManualCredentialsSubmitRequest,
    OAuthConnectRequest,
    OAuthConnectResponse,
    WorkspaceConnectionResponse,
)
from app.modules.memberships.models import User
from app.modules.tenants.models import Tenant

logger = logging.getLogger(__name__)


class CloudConnectorService:
    """Application service for cloud connector workspace integrations.

    Handles OAuth flows, manual credentials, connection lifecycle, and catalog
    lookups across utilities and tenant databases.
    """

    @classmethod
    def _get_oauth_redirect_base(cls) -> str:
        return (settings.CONNECTOR_OAUTH_REDIRECT_BASE or settings.FRONTEND_URL or "http://harness-forge.test:8085").rstrip("/")

    @classmethod
    async def list_catalog(
        cls,
        utilities_db: AsyncSession,
        tenant_db: AsyncSession,
        tenant_id: uuid.UUID,
        category: str | None = None,
        search: str | None = None,
    ) -> list[ConnectorCatalogItem]:
        """List available cloud connectors with workspace connection status.

        Args:
            utilities_db: Async session for the utilities catalog database.
            tenant_db: Async session for the tenant database.
            tenant_id: UUID of the tenant.
            category: Optional connector category filter.
            search: Optional search term.

        Returns:
            List of ConnectorCatalogItem with capabilities and workspace status.
        """
        # 1. Fetch available connectors from utilities DB
        connectors = await ConnectorCatalogService.list_active_connectors(
            utilities_db, category=category, search=search
        )

        # 2. Fetch all active connections for this workspace
        conn_stmt = (
            select(WorkspaceConnection)
            .where(
                WorkspaceConnection.tenant_id == tenant_id,
                WorkspaceConnection.deleted_at.is_(None),
            )
            .order_by(WorkspaceConnection.created_at.desc())
        )
        workspace_connections = list((await tenant_db.execute(conn_stmt)).scalars().all())

        # Group connections by provider
        connections_by_provider: dict[str, list[WorkspaceConnection]] = {}
        for wc in workspace_connections:
            connections_by_provider.setdefault(wc.provider.lower(), []).append(wc)

        results: list[ConnectorCatalogItem] = []
        for c in connectors:
            p = c.provider.lower()
            adapter = CloudConnectorRegistry.get_adapter(p) if CloudConnectorRegistry.is_registered(p) else None
            is_configured = adapter.is_configured() if adapter else True
            caps = (
                [
                    CapabilityResponse(
                        name=cap.name,
                        title=cap.title,
                        description=cap.description,
                        required_scopes=cap.required_scopes,
                        risk_level=cap.risk_level,
                        requires_approval=cap.requires_approval,
                    )
                    for cap in adapter.capabilities
                ]
                if adapter
                else []
            )

            p_conns = connections_by_provider.get(p, [])
            # Evaluate workspace status
            if any(conn.status == "connected" for conn in p_conns):
                ws_status = "connected"
            elif any(conn.status == "expired" for conn in p_conns):
                ws_status = "expired"
            elif any(conn.status == "error" for conn in p_conns):
                ws_status = "error"
            else:
                ws_status = "not_connected"

            serialized_conns = [
                WorkspaceConnectionResponse.model_validate(conn) for conn in p_conns
            ]

            results.append(
                ConnectorCatalogItem(
                    id=c.id,
                    provider=c.provider,
                    name=c.name,
                    category=c.category,
                    authentication_type=c.authentication_type,
                    description=c.description,
                    default_scopes=c.default_scopes,
                    credential_schema=c.credential_schema,
                    capabilities=caps,
                    is_configured=is_configured,
                    workspace_status=ws_status,
                    connections_count=len(p_conns),
                    connections=serialized_conns,
                )
            )

        return results

    @classmethod
    async def get_catalog_item(
        cls,
        utilities_db: AsyncSession,
        tenant_db: AsyncSession,
        tenant_id: uuid.UUID,
        provider: str,
    ) -> ConnectorCatalogItem:
        """Get a single cloud connector catalog item with workspace status.

        Args:
            utilities_db: Async session for the utilities catalog database.
            tenant_db: Async session for the tenant database.
            tenant_id: UUID of the tenant.
            provider: Connector provider slug.

        Returns:
            ConnectorCatalogItem for the provider.

        Raises:
            HTTPException: 404 if the connector is not found in the catalog.
        """
        c = await ConnectorCatalogService.get_by_provider(utilities_db, provider)
        if not c:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Cloud connector '{provider}' not found in catalog.",
            )

        adapter = (
            CloudConnectorRegistry.get_adapter(provider)
            if CloudConnectorRegistry.is_registered(provider)
            else None
        )
        is_configured = adapter.is_configured() if adapter else True
        caps = (
            [
                CapabilityResponse(
                    name=cap.name,
                    title=cap.title,
                    description=cap.description,
                    required_scopes=cap.required_scopes,
                    risk_level=cap.risk_level,
                    requires_approval=cap.requires_approval,
                )
                for cap in adapter.capabilities
            ]
            if adapter
            else []
        )

        conn_stmt = (
            select(WorkspaceConnection)
            .where(
                WorkspaceConnection.tenant_id == tenant_id,
                WorkspaceConnection.provider == c.provider,
                WorkspaceConnection.deleted_at.is_(None),
            )
            .order_by(WorkspaceConnection.created_at.desc())
        )
        p_conns = list((await tenant_db.execute(conn_stmt)).scalars().all())

        if any(conn.status == "connected" for conn in p_conns):
            ws_status = "connected"
        elif any(conn.status == "expired" for conn in p_conns):
            ws_status = "expired"
        elif any(conn.status == "error" for conn in p_conns):
            ws_status = "error"
        else:
            ws_status = "not_connected"

        return ConnectorCatalogItem(
            id=c.id,
            provider=c.provider,
            name=c.name,
            category=c.category,
            authentication_type=c.authentication_type,
            description=c.description,
            default_scopes=c.default_scopes,
            credential_schema=c.credential_schema,
            capabilities=caps,
            is_configured=is_configured,
            workspace_status=ws_status,
            connections_count=len(p_conns),
            connections=[WorkspaceConnectionResponse.model_validate(conn) for conn in p_conns],
        )

    @classmethod
    async def initiate_oauth_flow(
        cls,
        utilities_db: AsyncSession,
        tenant: Tenant,
        user: User,
        provider: str,
        payload: OAuthConnectRequest,
        mode: str = "connect",
        connection_id: uuid.UUID | None = None,
    ) -> OAuthConnectResponse:
        """Initiate an OAuth 2.0 authorization flow for a cloud connector.

        Args:
            utilities_db: Async session for the utilities catalog database.
            tenant: Tenant instance.
            user: Authenticated user.
            provider: Connector provider slug.
            payload: OAuth connect request.
            mode: Flow mode ("connect" or "reconnect").
            connection_id: Optional existing connection ID for reconnect.

        Returns:
            OAuthConnectResponse with authorization URL and state.

        Raises:
            HTTPException: 404 if connector not found.
            HTTPException: 400 if connector is not OAuth-based or not configured.
        """
        c = await ConnectorCatalogService.get_by_provider(utilities_db, provider)
        if not c:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Connector '{provider}' not found in catalog.",
            )

        if c.authentication_type != "oauth2":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Connector '{provider}' uses manual credentials, not OAuth 2.0.",
            )

        adapter = CloudConnectorRegistry.get_adapter(provider)
        if not adapter.is_configured():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"OAuth credentials for {adapter.name} are not configured on the backend. "
                    f"Please set CONNECTOR_{provider.upper()}_CLIENT_ID and SECRET in backend/.env."
                ),
            )

        state_token = secrets.token_urlsafe(32)
        code_verifier, code_challenge = generate_pkce_pair()
        redirect_base = cls._get_oauth_redirect_base()
        redirect_uri = f"{redirect_base}/apis/v1/cloud-connectors/{provider.lower()}/callback"

        target_scopes = payload.scopes or c.default_scopes
        display_name = payload.display_name or c.name

        # Save single-use state in Redis/Memory
        state_payload = OAuthStatePayload(
            state=state_token,
            provider=provider.lower(),
            tenant_id=str(tenant.id),
            tenant_slug=tenant.slug,
            user_id=str(user.id),
            display_name=display_name,
            requested_scopes=target_scopes,
            code_verifier=code_verifier,
            return_url=payload.return_url or "/dashboard/cloud-connectors",
            mode=mode,
            connection_id=str(connection_id) if connection_id else None,
        )
        await OAuthStateStore.save_state(state_payload, ttl_seconds=600)

        auth_url = await adapter.get_authorization_url(
            state=state_token,
            redirect_uri=redirect_uri,
            scopes=target_scopes,
            code_challenge=code_challenge,
        )

        return OAuthConnectResponse(
            authorization_url=auth_url,
            provider=provider.lower(),
            state=state_token,
        )

    @classmethod
    async def complete_oauth_callback(
        cls,
        provider: str,
        state: str | None,
        code: str | None,
        error: str | None = None,
        error_description: str | None = None,
    ) -> str:
        """Handle the OAuth provider redirect callback.

        Validates single-use state, exchanges the authorization code for tokens,
        encrypts credentials, records an audit log, and returns a frontend redirect URL.

        Args:
            provider: Connector provider slug.
            state: OAuth state token.
            code: Authorization code from the provider.
            error: Optional error from the provider.
            error_description: Optional error description from the provider.

        Returns:
            Frontend redirect URL with success or error query parameters.
        """
        redirect_base = cls._get_oauth_redirect_base()

        if not state:
            return f"{redirect_base}/dashboard/cloud-connectors?error=missing_oauth_state"

        state_payload = await OAuthStateStore.consume_state(state)
        if not state_payload:
            return f"{redirect_base}/dashboard/cloud-connectors?error=invalid_or_expired_oauth_state"

        # Determine tenant destination URL (accounting for subdomains if applicable)
        tenant_frontend = redirect_base

        if error or not code:
            err_msg = urllib.parse.quote(error_description or error or "OAuth authorization declined.")
            return (
                f"{tenant_frontend}/dashboard/cloud-connectors"
                f"?provider={provider}&connector_status=error&message={err_msg}"
            )

        adapter = CloudConnectorRegistry.get_adapter(provider)
        redirect_uri = f"{redirect_base}/apis/v1/cloud-connectors/{provider.lower()}/callback"

        try:
            auth_result = await adapter.handle_callback(
                code=code,
                redirect_uri=redirect_uri,
                code_verifier=state_payload.code_verifier,
            )
        except Exception as e:
            logger.error("OAuth token exchange failed for %s: %s", provider, e)
            err_msg = urllib.parse.quote(f"Authentication failed: {e}")
            return (
                f"{tenant_frontend}/dashboard/cloud-connectors"
                f"?provider={provider}&connector_status=error&message={err_msg}"
            )

        tenant_id = uuid.UUID(state_payload.tenant_id)
        tenant_db_name = f"{settings.TENANT_DB_PREFIX}{state_payload.tenant_slug.replace('-', '_')}"

        try:
            async for tenant_session in TenantDatabaseManager.get_tenant_session(tenant_db_name):
                # Check if reconnecting an existing connection or creating new
                conn: WorkspaceConnection | None = None
                if state_payload.mode == "reconnect" and state_payload.connection_id:
                    conn_uuid = uuid.UUID(state_payload.connection_id)
                    conn = (
                        await tenant_session.execute(
                            select(WorkspaceConnection).where(
                                WorkspaceConnection.id == conn_uuid,
                                WorkspaceConnection.tenant_id == tenant_id,
                                WorkspaceConnection.deleted_at.is_(None),
                            )
                        )
                    ).scalar_one_or_none()

                if not conn:
                    # Look up active connector in utilities DB to get connector_id
                    from app.core.database import UtilitiesSessionLocal
                    async with UtilitiesSessionLocal() as util_session:
                        catalog_item = await ConnectorCatalogService.get_by_provider(util_session, provider)
                        connector_id = catalog_item.id if catalog_item else uuid.uuid4()

                    display_name = (
                        state_payload.display_name
                        or auth_result.suggested_display_name
                        or provider.title()
                    )
                    conn = WorkspaceConnection(
                        id=uuid.uuid4(),
                        tenant_id=tenant_id,
                        connector_id=connector_id,
                        provider=provider.lower(),
                        display_name=display_name,
                        status="connected",
                        scopes=auth_result.scopes,
                        metadata_json=auth_result.metadata,
                        connected_by=uuid.UUID(state_payload.user_id),
                        connected_at=datetime.now(UTC),
                        expires_at=auth_result.expires_at,
                    )
                    tenant_session.add(conn)
                    is_new = True
                else:
                    is_new = False
                    conn.status = "connected"
                    conn.scopes = auth_result.scopes
                    conn.metadata_json = auth_result.metadata
                    conn.connected_at = datetime.now(UTC)
                    conn.expires_at = auth_result.expires_at
                    conn.last_error = None
                    if auth_result.suggested_display_name and not state_payload.display_name:
                        conn.display_name = auth_result.suggested_display_name

                # Authenticated encryption of tokens bound to tenant_id, provider, and conn.id
                encrypted_blob, kid = EncryptedCredentialsService.encrypt_credentials(
                    auth_result.credentials,
                    tenant_id=tenant_id,
                    provider=provider.lower(),
                    connection_id=conn.id,
                )
                conn.encrypted_credentials = encrypted_blob
                conn.key_version = kid

                await tenant_session.flush()

                # Record activity log with diffs (sensitive credentials auto-redacted)
                await record_activity(
                    tenant_session,
                    tenant_id=tenant_id,
                    actor_id=uuid.UUID(state_payload.user_id),
                    actor_email="system@harness-forge.test",
                    event="created" if is_new else "updated",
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
                await tenant_session.commit()
                break
        except Exception as e:
            logger.error("Failed to persist connected OAuth integration: %s", e)
            err_msg = urllib.parse.quote(f"Database error saving connection: {e}")
            return (
                f"{tenant_frontend}/dashboard/cloud-connectors"
                f"?provider={provider}&connector_status=error&message={err_msg}"
            )

        success_msg = urllib.parse.quote(f"Successfully connected {provider.title()}.")
        return (
            f"{tenant_frontend}/dashboard/cloud-connectors"
            f"?provider={provider}&connector_status=success&message={success_msg}"
        )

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
