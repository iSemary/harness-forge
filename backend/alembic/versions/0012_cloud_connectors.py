"""0012_cloud_connectors

Revision ID: 0012_cloud_connectors
Revises: 0011_agent_playground_tables
Create Date: 2026-11-30 07:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0012_cloud_connectors"
down_revision: str | None = "0011_agent_playground_tables"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    # 1. Create connectors table (in utilities or when alembic applies)
    if "connectors" not in tables:
        op.create_table(
            "connectors",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("provider", sa.String(length=64), nullable=False),
            sa.Column("name", sa.String(length=120), nullable=False),
            sa.Column("category", sa.String(length=64), nullable=False),
            sa.Column("authentication_type", sa.String(length=32), nullable=False),
            sa.Column("description", sa.Text(), nullable=False),
            sa.Column("default_scopes", postgresql.JSON(astext_type=sa.Text()), nullable=False),
            sa.Column("credential_schema", postgresql.JSON(astext_type=sa.Text()), nullable=False),
            sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
            sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_connectors_provider", "connectors", ["provider"], unique=True)
        op.create_index("ix_connectors_category", "connectors", ["category"])
        op.create_index("ix_connectors_authentication_type", "connectors", ["authentication_type"])
        op.create_index("ix_connectors_is_active", "connectors", ["is_active"])

    # 2. Create workspace_connections table (in tenant db or when alembic applies)
    if "workspace_connections" not in tables:
        op.create_table(
            "workspace_connections",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("tenant_id", sa.Uuid(), nullable=False),
            sa.Column("connector_id", sa.Uuid(), nullable=False),
            sa.Column("provider", sa.String(length=64), nullable=False),
            sa.Column("display_name", sa.String(length=120), nullable=False),
            sa.Column("status", sa.String(length=32), server_default="not_connected", nullable=False),
            sa.Column("encrypted_credentials", sa.Text(), nullable=True),
            sa.Column("key_version", sa.String(length=32), nullable=True),
            sa.Column("scopes", postgresql.JSON(astext_type=sa.Text()), nullable=False),
            sa.Column("metadata_json", postgresql.JSON(astext_type=sa.Text()), nullable=False),
            sa.Column("last_error", sa.String(length=512), nullable=True),
            sa.Column("connected_by", sa.Uuid(), nullable=True),
            sa.Column("connected_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_workspace_connections_tenant_id", "workspace_connections", ["tenant_id"])
        op.create_index("ix_workspace_connections_connector_id", "workspace_connections", ["connector_id"])
        op.create_index("ix_workspace_connections_provider", "workspace_connections", ["provider"])
        op.create_index("ix_workspace_connections_status", "workspace_connections", ["status"])
        op.create_index("ix_workspace_connections_tenant_provider", "workspace_connections", ["tenant_id", "provider"])
        op.create_index("ix_workspace_connections_tenant_status", "workspace_connections", ["tenant_id", "status"])
        op.create_index(
            "uq_workspace_connections_tenant_provider_name",
            "workspace_connections",
            ["tenant_id", "provider", "display_name"],
            unique=True,
            postgresql_where=sa.text("deleted_at IS NULL"),
        )


def downgrade() -> None:
    op.drop_table("workspace_connections")
    op.drop_table("connectors")
