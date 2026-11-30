import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import (
    get_current_tenant,
    get_current_user,
    get_request_db,
)
from app.core.database import get_utilities_db
from app.core.response import api_success
from app.modules.cloud_connectors.schemas import (
    ManualCredentialsSubmitRequest,
    OAuthConnectRequest,
    ReconnectRequest,
    RotateCredentialsRequest,
    WorkspaceConnectionResponse,
)
from app.modules.cloud_connectors.service import CloudConnectorService
from app.modules.memberships.models import User
from app.modules.tenants.models import Tenant
from app.security.permissions import Permission
from app.security.rbac import (
    CurrentActor,
    public_endpoint,
    require_permission,
)

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("", response_model=None)
async def list_connectors(
    category: str | None = Query(default=None),
    search: str | None = Query(default=None),
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_READ)),
    tenant_db: AsyncSession = Depends(get_request_db),
    utilities_db: AsyncSession = Depends(get_utilities_db),
):
    """
    List all available cloud connectors and integrations enriched with workspace connection status.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A workspace/tenant context is required to access cloud connectors.",
        )

    catalog = await CloudConnectorService.list_catalog(
        utilities_db=utilities_db,
        tenant_db=tenant_db,
        tenant_id=actor.tenant_id,
        category=category,
        search=search,
    )
    return api_success(data=[item.model_dump(mode="json") for item in catalog])


@router.get("/connections", response_model=None)
async def list_connections(
    provider: str | None = Query(default=None),
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_READ)),
    tenant_db: AsyncSession = Depends(get_request_db),
):
    """
    List all active connections established in the current workspace.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A workspace/tenant context is required.",
        )

    conns = await CloudConnectorService.list_connections(
        tenant_db=tenant_db,
        tenant_id=actor.tenant_id,
        provider=provider,
    )
    return api_success(
        data=[WorkspaceConnectionResponse.model_validate(c).model_dump(mode="json") for c in conns]
    )


@router.get("/connections/{connection_id}", response_model=None)
async def get_connection(
    connection_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_READ)),
    tenant_db: AsyncSession = Depends(get_request_db),
):
    """
    Retrieve connection details by ID (credentials are never returned).
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A workspace/tenant context is required.",
        )

    conn = await CloudConnectorService.get_connection(
        tenant_db=tenant_db,
        tenant_id=actor.tenant_id,
        connection_id=connection_id,
    )
    return api_success(data=WorkspaceConnectionResponse.model_validate(conn).model_dump(mode="json"))


@router.post("/connections/{connection_id}/check-status", response_model=None)
async def check_connection_status(
    connection_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_MANAGE)),
    tenant_db: AsyncSession = Depends(get_request_db),
):
    """
    Triggers an on-demand live status check and auto-refresh for a connection.
    """
    conn = await CloudConnectorService.check_connection_status(
        tenant_db=tenant_db,
        tenant_id=actor.tenant_id,
        connection_id=connection_id,
    )
    return api_success(
        data=WorkspaceConnectionResponse.model_validate(conn).model_dump(mode="json"),
        message=f"Connection status is {conn.status}.",
    )


@router.post("/connections/{connection_id}/reconnect", response_model=None)
async def reconnect_connection(
    connection_id: uuid.UUID,
    payload: ReconnectRequest,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_MANAGE)),
    tenant_db: AsyncSession = Depends(get_request_db),
    utilities_db: AsyncSession = Depends(get_utilities_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(get_current_user),
):
    """
    Initiates re-authentication for an expired or errored connection.
    For OAuth providers, generates a new authorization URL.
    For manual credentials, re-validates and re-encrypts the new credentials.
    """
    conn = await CloudConnectorService.get_connection(tenant_db, actor.tenant_id, connection_id)
    c = await CloudConnectorService.get_catalog_item(utilities_db, tenant_db, actor.tenant_id, conn.provider)

    if c.authentication_type == "oauth2":
        resp = await CloudConnectorService.initiate_oauth_flow(
            utilities_db=utilities_db,
            tenant=tenant,
            user=user,
            provider=conn.provider,
            payload=OAuthConnectRequest(
                display_name=conn.display_name,
                scopes=conn.scopes,
                return_url=payload.return_url,
            ),
            mode="reconnect",
            connection_id=conn.id,
        )
        return api_success(data=resp.model_dump())
    else:
        if not payload.credentials:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Credentials payload is required to reconnect a manual credential provider.",
            )
        updated = await CloudConnectorService.rotate_connection_credentials(
            tenant_db=tenant_db,
            tenant_id=actor.tenant_id,
            user=user,
            connection_id=conn.id,
            new_credentials=payload.credentials,
        )
        return api_success(
            data=WorkspaceConnectionResponse.model_validate(updated).model_dump(mode="json"),
            message="Credentials reconnected successfully.",
        )


@router.post("/connections/{connection_id}/rotate", response_model=None)
async def rotate_connection_credentials(
    connection_id: uuid.UUID,
    payload: RotateCredentialsRequest,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_MANAGE)),
    tenant_db: AsyncSession = Depends(get_request_db),
    user: User = Depends(get_current_user),
):
    """
    Re-encrypts credentials with the current primary key or rotates secrets.
    """
    updated = await CloudConnectorService.rotate_connection_credentials(
        tenant_db=tenant_db,
        tenant_id=actor.tenant_id,
        user=user,
        connection_id=connection_id,
        new_credentials=payload.new_credentials,
    )
    return api_success(
        data=WorkspaceConnectionResponse.model_validate(updated).model_dump(mode="json"),
        message="Credentials rotated successfully.",
    )


@router.post("/connections/{connection_id}/disconnect", response_model=None)
async def disconnect_connection(
    connection_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_DELETE)),
    tenant_db: AsyncSession = Depends(get_request_db),
    user: User = Depends(get_current_user),
):
    """
    Revokes authorization upstream and wipes stored encrypted credentials.
    """
    conn = await CloudConnectorService.disconnect_connection(
        tenant_db=tenant_db,
        tenant_id=actor.tenant_id,
        user=user,
        connection_id=connection_id,
    )
    return api_success(
        data=WorkspaceConnectionResponse.model_validate(conn).model_dump(mode="json"),
        message="Connection disconnected and credentials erased.",
    )


@router.delete("/connections/{connection_id}", response_model=None)
async def delete_connection(
    connection_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_DELETE)),
    tenant_db: AsyncSession = Depends(get_request_db),
    user: User = Depends(get_current_user),
):
    """
    Permanently deletes a connection record and wipes stored credentials.
    """
    await CloudConnectorService.delete_connection(
        tenant_db=tenant_db,
        tenant_id=actor.tenant_id,
        user=user,
        connection_id=connection_id,
    )
    return api_success(message="Connection deleted successfully.")


@router.get("/{provider}", response_model=None)
async def get_connector(
    provider: str,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_READ)),
    tenant_db: AsyncSession = Depends(get_request_db),
    utilities_db: AsyncSession = Depends(get_utilities_db),
):
    """
    Retrieve single cloud connector details, capabilities, and workspace connections.
    """
    if not actor.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A workspace/tenant context is required.",
        )

    item = await CloudConnectorService.get_catalog_item(
        utilities_db=utilities_db,
        tenant_db=tenant_db,
        tenant_id=actor.tenant_id,
        provider=provider,
    )
    return api_success(data=item.model_dump(mode="json"))


@router.post("/{provider}/connect", response_model=None)
async def initiate_oauth_connect(
    provider: str,
    payload: OAuthConnectRequest,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_MANAGE)),
    utilities_db: AsyncSession = Depends(get_utilities_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(get_current_user),
):
    """
    Generates a secure OAuth 2.0 authorization URL with PKCE and CSRF state.
    """
    resp = await CloudConnectorService.initiate_oauth_flow(
        utilities_db=utilities_db,
        tenant=tenant,
        user=user,
        provider=provider,
        payload=payload,
    )
    return api_success(data=resp.model_dump())


@router.get("/{provider}/callback")
@public_endpoint
async def oauth_callback(
    provider: str,
    state: str | None = Query(default=None),
    code: str | None = Query(default=None),
    error: str | None = Query(default=None),
    error_description: str | None = Query(default=None),
):
    """
    Public OAuth 2.0 redirect callback endpoint.
    Exchanges code for tokens, encrypts credentials, and redirects back to workspace frontend.
    Never logs authorization codes or secret tokens.
    """
    target_url = await CloudConnectorService.complete_oauth_callback(
        provider=provider,
        state=state,
        code=code,
        error=error,
        error_description=error_description,
    )
    return RedirectResponse(url=target_url, status_code=status.HTTP_302_FOUND)


@router.post("/{provider}/credentials", response_model=None)
async def submit_credentials(
    provider: str,
    payload: ManualCredentialsSubmitRequest,
    actor: CurrentActor = Depends(require_permission(Permission.CONNECTORS_MANAGE)),
    tenant_db: AsyncSession = Depends(get_request_db),
    utilities_db: AsyncSession = Depends(get_utilities_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(get_current_user),
):
    """
    Submits manual credentials (e.g. AWS IAM keys, GCP Service Account JSON, Azure Service Principal).
    Validates credentials server-side and stores them encrypted via AES-256-GCM.
    """
    conn = await CloudConnectorService.submit_manual_credentials(
        utilities_db=utilities_db,
        tenant_db=tenant_db,
        tenant=tenant,
        user=user,
        provider=provider,
        payload=payload,
    )
    return api_success(
        data=WorkspaceConnectionResponse.model_validate(conn).model_dump(mode="json"),
        message=f"{conn.display_name} connected successfully.",
    )
