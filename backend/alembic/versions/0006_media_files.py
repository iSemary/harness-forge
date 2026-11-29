"""0006_media_files

Revision ID: 0006_media_files
Revises: 0005_ai_models
Create Date: 2026-11-28 21:05:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006_media_files"
down_revision: str | None = "0005_ai_models"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "media_files",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("tenant_id", sa.Uuid(), nullable=True),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column("storage_key", sa.String(length=700), nullable=False),
        sa.Column("original_name", sa.String(length=255), nullable=False),
        sa.Column("hash_name", sa.String(length=255), nullable=False),
        sa.Column("extension", sa.String(length=32), nullable=False),
        sa.Column("mime_type", sa.String(length=128), nullable=False),
        sa.Column("size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("checksum_sha256", sa.String(length=64), nullable=False),
        sa.Column("disk", sa.String(length=32), nullable=False, server_default="local"),
        sa.Column("access_level", sa.String(length=16), nullable=False, server_default="public"),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="active"),
        sa.Column("metadata_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_media_files_storage_key"), "media_files", ["storage_key"], unique=True)
    op.create_index(op.f("ix_media_files_tenant_id"), "media_files", ["tenant_id"], unique=False)
    op.create_index(op.f("ix_media_files_created_by"), "media_files", ["created_by"], unique=False)
    op.create_index(op.f("ix_media_files_hash_name"), "media_files", ["hash_name"], unique=False)
    op.create_index(op.f("ix_media_files_extension"), "media_files", ["extension"], unique=False)
    op.create_index(op.f("ix_media_files_access_level"), "media_files", ["access_level"], unique=False)
    op.create_index(op.f("ix_media_files_status"), "media_files", ["status"], unique=False)
    op.create_index(op.f("ix_media_files_deleted_at"), "media_files", ["deleted_at"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_media_files_deleted_at"), table_name="media_files")
    op.drop_index(op.f("ix_media_files_status"), table_name="media_files")
    op.drop_index(op.f("ix_media_files_access_level"), table_name="media_files")
    op.drop_index(op.f("ix_media_files_extension"), table_name="media_files")
    op.drop_index(op.f("ix_media_files_hash_name"), table_name="media_files")
    op.drop_index(op.f("ix_media_files_created_by"), table_name="media_files")
    op.drop_index(op.f("ix_media_files_tenant_id"), table_name="media_files")
    op.drop_index(op.f("ix_media_files_storage_key"), table_name="media_files")
    op.drop_table("media_files")
