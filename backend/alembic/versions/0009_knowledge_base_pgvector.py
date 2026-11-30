"""0009_knowledge_base_pgvector

Revision ID: 0009_knowledge_base_pgvector
Revises: 0008_landlord_isolation_and_tenant_db
Create Date: 2026-11-29 02:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0009_knowledge_base_pgvector"
down_revision: str | None = "0008_landlord_isolation_and_tenant_db"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    conn = op.get_bind()
    if conn.dialect.name == "postgresql":
        op.execute("CREATE EXTENSION IF NOT EXISTS vector;")


def downgrade() -> None:
    pass
