"""0005_ai_models

Revision ID: 0005_ai_models
Revises: 0004_password_reset_tokens
Create Date: 2026-11-28 20:45:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005_ai_models"
down_revision: str | None = "0004_password_reset_tokens"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "ai_models",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("model_id", sa.String(length=120), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("provider", sa.String(length=80), nullable=False),
        sa.Column("context_window", sa.Integer(), nullable=False, server_default="128000"),
        sa.Column("tier", sa.String(length=40), nullable=False, server_default="flagship"),
        sa.Column("capabilities", sa.JSON(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_ai_models_model_id"), "ai_models", ["model_id"], unique=True)
    op.create_index(op.f("ix_ai_models_provider"), "ai_models", ["provider"], unique=False)
    op.create_index(op.f("ix_ai_models_is_active"), "ai_models", ["is_active"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_ai_models_is_active"), table_name="ai_models")
    op.drop_index(op.f("ix_ai_models_provider"), table_name="ai_models")
    op.drop_index(op.f("ix_ai_models_model_id"), table_name="ai_models")
    op.drop_table("ai_models")
