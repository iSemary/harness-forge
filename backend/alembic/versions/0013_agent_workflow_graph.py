"""0013_agent_workflow_graph

Revision ID: 0013_agent_workflow_graph
Revises: 0012_cloud_connectors
Create Date: 2026-12-01 03:40:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0013_agent_workflow_graph"
down_revision: str | None = "0012_cloud_connectors"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if "agents" in tables:
        columns = {col["name"] for col in inspector.get_columns("agents")}
        if "workflow_graph" not in columns:
            op.add_column(
                "agents",
                sa.Column("workflow_graph", postgresql.JSON(astext_type=sa.Text()), nullable=True),
            )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if "agents" in tables:
        columns = {col["name"] for col in inspector.get_columns("agents")}
        if "workflow_graph" in columns:
            op.drop_column("agents", "workflow_graph")
