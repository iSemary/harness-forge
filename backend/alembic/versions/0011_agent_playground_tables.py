"""0011_agent_playground_tables

Revision ID: 0011_agent_playground_tables
Revises: 0010_landlord_spatie_rbac_and_tenant_owners
Create Date: 2026-11-29 06:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0011_agent_playground_tables"
down_revision: str | None = "0010_landlord_spatie_rbac_and_tenant_owners"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    # 1. Create playground_sessions table
    if "playground_sessions" not in tables:
        op.create_table(
            "playground_sessions",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("tenant_id", sa.Uuid(), nullable=False),
            sa.Column("agent_id", sa.Uuid(), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("title", sa.String(length=255), nullable=False, server_default="New Chat"),
            sa.Column("config_json", postgresql.JSON(astext_type=sa.Text()), nullable=False),
            sa.Column("last_message_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
            sa.ForeignKeyConstraint(["agent_id"], ["agents.id"], ondelete="CASCADE"),
        )
        op.create_index("ix_playground_sessions_tenant_id", "playground_sessions", ["tenant_id"])
        op.create_index("ix_playground_sessions_agent_id", "playground_sessions", ["agent_id"])
        op.create_index("ix_playground_sessions_user_id", "playground_sessions", ["user_id"])
        op.create_index("ix_playground_sessions_deleted_at", "playground_sessions", ["deleted_at"])

    # 2. Create playground_messages table
    if "playground_messages" not in tables:
        op.create_table(
            "playground_messages",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("tenant_id", sa.Uuid(), nullable=False),
            sa.Column("session_id", sa.Uuid(), nullable=False),
            sa.Column("agent_id", sa.Uuid(), nullable=False),
            sa.Column("execution_id", sa.Uuid(), nullable=True),
            sa.Column("role", sa.String(length=50), nullable=False),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("model_used", sa.String(length=100), nullable=True),
            sa.Column("provider_mode", sa.String(length=50), server_default="simulated", nullable=False),
            sa.Column("tokens_prompt", sa.Integer(), server_default="0", nullable=False),
            sa.Column("tokens_completion", sa.Integer(), server_default="0", nullable=False),
            sa.Column("tokens_total", sa.Integer(), server_default="0", nullable=False),
            sa.Column("latency_ms", sa.Float(), server_default="0.0", nullable=False),
            sa.Column("cost_usd", sa.Float(), server_default="0.0", nullable=False),
            sa.Column("citations_json", postgresql.JSON(astext_type=sa.Text()), nullable=True),
            sa.Column("rag_meta_json", postgresql.JSON(astext_type=sa.Text()), nullable=True),
            sa.Column("assembled_prompt_json", postgresql.JSON(astext_type=sa.Text()), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
            sa.ForeignKeyConstraint(["agent_id"], ["agents.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["session_id"], ["playground_sessions.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["execution_id"], ["executions.id"], ondelete="SET NULL"),
        )
        op.create_index("ix_playground_messages_tenant_id", "playground_messages", ["tenant_id"])
        op.create_index("ix_playground_messages_session_id", "playground_messages", ["session_id"])
        op.create_index("ix_playground_messages_agent_id", "playground_messages", ["agent_id"])
        op.create_index("ix_playground_messages_execution_id", "playground_messages", ["execution_id"])
        op.create_index("ix_playground_messages_deleted_at", "playground_messages", ["deleted_at"])


def downgrade() -> None:
    op.drop_table("playground_messages")
    op.drop_table("playground_sessions")
