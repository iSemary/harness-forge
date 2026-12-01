import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.cloud_connectors.catalog_service import ConnectorCatalogService
from app.modules.cloud_connectors.models import WorkspaceConnection
from app.modules.cloud_connectors.providers.registry import CloudConnectorRegistry
from app.modules.cloud_connectors.schemas import (
    CapabilityResponse,
    ConnectorCatalogItem,
    WorkspaceConnectionResponse,
)


class _CatalogMixin:
    """Catalog behaviour of CloudConnectorService."""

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

