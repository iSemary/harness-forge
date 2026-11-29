"""0007_activity_log_metadata

Revision ID: 0007_activity_log_metadata
Revises: 0006_media_files
Create Date: 2026-11-28 22:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0007_activity_log_metadata"
down_revision: str | None = "0006_media_files"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("activity_logs", sa.Column("actor_name", sa.String(length=255), nullable=True))
    op.add_column("activity_logs", sa.Column("ip_address", sa.String(length=64), nullable=True))
    op.add_column("activity_logs", sa.Column("user_agent", sa.String(length=512), nullable=True))
    op.add_column("activity_logs", sa.Column("url", sa.String(length=1024), nullable=True))
    op.create_index("ix_activity_logs_event", "activity_logs", ["event"])
    op.create_index("ix_activity_logs_created_at", "activity_logs", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_activity_logs_created_at", table_name="activity_logs")
    op.drop_index("ix_activity_logs_event", table_name="activity_logs")
    op.drop_column("activity_logs", "url")
    op.drop_column("activity_logs", "user_agent")
    op.drop_column("activity_logs", "ip_address")
    op.drop_column("activity_logs", "actor_name")
