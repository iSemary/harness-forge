import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import (
    SoftDeleteMixin,
    TenantBase,
    TenantScopedMixin,
    TimestampMixin,
    UtilitiesBase,
)


class Connector(UtilitiesBase, TimestampMixin, SoftDeleteMixin):
    """
    Global connector registry entry stored in harnessforge_utilities.
    Defines available integrations, authentication type, categories, and credential schemas.
    """
    __tablename__ = "connectors"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    provider: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    # developer_tools, cloud_providers, communication
    category: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    authentication_type: Mapped[str] = mapped_column(String(32), index=True, nullable=False)  # oauth2, credentials
    description: Mapped[str] = mapped_column(Text, nullable=False)
    default_scopes: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    credential_schema: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class WorkspaceConnection(TenantBase, TenantScopedMixin, TimestampMixin, SoftDeleteMixin):
    """
    Workspace-specific authorized connection stored in harnessforge_{tenant_slug}.
    Encrypted credentials are held in AES-256-GCM format and never returned across APIs.
    """
    __tablename__ = "workspace_connections"
    __table_args__ = (
        Index(
            "uq_workspace_connections_tenant_provider_name",
            "tenant_id",
            "provider",
            "display_name",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
        Index("ix_workspace_connections_tenant_provider", "tenant_id", "provider"),
        Index("ix_workspace_connections_tenant_status", "tenant_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    connector_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True, nullable=False)
    provider: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="not_connected", index=True, nullable=False)
    encrypted_credentials: Mapped[str | None] = mapped_column(Text, nullable=True)
    key_version: Mapped[str | None] = mapped_column(String(32), nullable=True)
    scopes: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    last_error: Mapped[str | None] = mapped_column(String(512), nullable=True)
    connected_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    connected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
