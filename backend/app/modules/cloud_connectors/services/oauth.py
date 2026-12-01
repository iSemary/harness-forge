import logging
import secrets
import urllib.parse
import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.crud import record_activity
from app.core.database import TenantDatabaseManager
from app.modules.cloud_connectors.catalog_service import ConnectorCatalogService
from app.modules.cloud_connectors.encryption import EncryptedCredentialsService
from app.modules.cloud_connectors.models import WorkspaceConnection
from app.modules.cloud_connectors.oauth_state import (
    OAuthStatePayload,
    OAuthStateStore,
    generate_pkce_pair,
)
from app.modules.cloud_connectors.providers.registry import CloudConnectorRegistry
from app.modules.cloud_connectors.schemas import OAuthConnectRequest, OAuthConnectResponse
from app.modules.memberships.models import User
from app.modules.tenants.models import Tenant

logger = logging.getLogger(__name__)


class _OAuthMixin:
    """Oauth behaviour of CloudConnectorService."""

    @classmethod
    def _get_oauth_redirect_base(cls) -> str:
        return (settings.CONNECTOR_OAUTH_REDIRECT_BASE or settings.FRONTEND_URL or "http://harness-forge.test:8085").rstrip("/")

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

