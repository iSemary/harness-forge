"""0008_landlord_isolation_and_tenant_db

Revision ID: 0008_landlord_isolation_and_tenant_db
Revises: 0007_activity_log_metadata
Create Date: 2026-11-28 23:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008_landlord_isolation_and_tenant_db"
down_revision: str | None = "0007_activity_log_metadata"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # 1. Add database column to tenants
    op.add_column(
        "tenants",
        sa.Column(
            "database",
            sa.String(length=63),
            nullable=False,
            server_default="harnessforge_demo",
        ),
    )

    # 2. Drop ai_models table from landlord DB (now hosted in harnessforge_utilities)
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()
    if "ai_models" in tables:
        op.drop_table("ai_models")


def downgrade() -> None:
    op.drop_column("tenants", "database")
