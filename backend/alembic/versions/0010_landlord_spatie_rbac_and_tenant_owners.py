"""0010_landlord_spatie_rbac_and_tenant_owners

Revision ID: 0010_landlord_spatie_rbac_and_tenant_owners
Revises: 0009_knowledge_base_pgvector
Create Date: 2026-11-29 05:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0010_landlord_spatie_rbac_and_tenant_owners"
down_revision: str | None = "0009_knowledge_base_pgvector"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    # 1. Create Spatie tables in Landlord DB if they do not exist
    if "roles" not in tables:
        op.create_table(
            "roles",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("name", sa.String(length=255), nullable=False),
            sa.Column("guard_name", sa.String(length=64), server_default="web", nullable=False),
            sa.Column("description", sa.String(length=500), nullable=True),
            sa.Column("is_protected", sa.Boolean(), server_default=sa.text("false"), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index(
            "ix_roles_name",
            "roles",
            ["name"],
            unique=True,
            postgresql_where=sa.text("deleted_at IS NULL"),
        )

    if "permissions" not in tables:
        op.create_table(
            "permissions",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("name", sa.String(length=255), unique=True, index=True, nullable=False),
            sa.Column("guard_name", sa.String(length=64), server_default="web", nullable=False),
            sa.Column("module", sa.String(length=128), index=True, nullable=False),
            sa.Column("display_name", sa.String(length=255), nullable=True),
            sa.Column("description", sa.String(length=500), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )

    if "role_has_permissions" not in tables:
        op.create_table(
            "role_has_permissions",
            sa.Column("role_id", sa.Uuid(), sa.ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
            sa.Column("permission_id", sa.Uuid(), sa.ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
        )

    if "model_has_roles" not in tables:
        op.create_table(
            "model_has_roles",
            sa.Column("role_id", sa.Uuid(), sa.ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
            sa.Column("model_type", sa.String(length=128), primary_key=True, server_default="User"),
            sa.Column("model_id", sa.Uuid(), primary_key=True, index=True),
        )
        op.create_index("ix_model_has_roles_model", "model_has_roles", ["model_id", "model_type"])

    if "model_has_permissions" not in tables:
        op.create_table(
            "model_has_permissions",
            sa.Column("permission_id", sa.Uuid(), sa.ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
            sa.Column("model_type", sa.String(length=128), primary_key=True, server_default="User"),
            sa.Column("model_id", sa.Uuid(), primary_key=True, index=True),
        )
        op.create_index("ix_model_has_permissions_model", "model_has_permissions", ["model_id", "model_type"])

    # 2. Create tenant_owners table
    if "tenant_owners" not in tables:
        op.create_table(
            "tenant_owners",
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column("tenant_id", sa.Uuid(), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("role", sa.String(length=50), server_default="owner", nullable=False),
            sa.Column("status", sa.String(length=50), server_default="active", nullable=False),
            sa.Column("permissions_override", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
            sa.UniqueConstraint("tenant_id", "user_id", name="uq_tenant_owners_tenant_user"),
        )

    # 3. Migrate data from memberships into tenant_owners if memberships exists
    if "memberships" in tables:
        op.execute("""
            INSERT INTO tenant_owners (id, tenant_id, user_id, role, status, permissions_override, created_at, updated_at)
            SELECT id, tenant_id, user_id, role, 'active', permissions_override, created_at, updated_at
            FROM memberships
            ON CONFLICT (tenant_id, user_id) DO NOTHING;
        """)
        op.drop_table("memberships")

    # 4. Migrate users is_super_admin column into model_has_roles
    user_columns = [col["name"] for col in inspector.get_columns("users")]
    if "is_super_admin" in user_columns:
        op.execute("""
            DO $$
            DECLARE
                super_admin_role_id UUID;
            BEGIN
                SELECT id INTO super_admin_role_id FROM roles WHERE name = 'super_admin' LIMIT 1;
                IF super_admin_role_id IS NOT NULL THEN
                    INSERT INTO model_has_roles (role_id, model_type, model_id)
                    SELECT super_admin_role_id, 'User', id FROM users WHERE is_super_admin = true
                    ON CONFLICT DO NOTHING;
                END IF;
            END $$;
        """)
        op.drop_column("users", "is_super_admin")


def downgrade() -> None:
    pass
