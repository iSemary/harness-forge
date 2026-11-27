"""0002_rbac_roles_and_super_admin

Revision ID: 0002_rbac_roles_and_super_admin
Revises: 0001_initial_schema
Create Date: 2026-11-27 04:30:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_rbac_roles_and_super_admin"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Rename is_superuser -> is_super_admin on users table
    op.alter_column("users", "is_superuser", new_column_name="is_super_admin")

    # 2. Add permissions_override JSON column on memberships
    op.add_column("memberships", sa.Column("permissions_override", sa.JSON(), nullable=True))

    # 3. Update default role to 'reviewer'
    op.alter_column("memberships", "role", server_default="reviewer")

    # 4. Migrate existing roles: 'owner' -> 'admin', 'member' -> 'reviewer'
    op.execute("UPDATE memberships SET role = 'admin' WHERE role = 'owner'")
    op.execute("UPDATE memberships SET role = 'reviewer' WHERE role = 'member'")


def downgrade() -> None:
    # 1. Revert roles: 'admin' -> 'owner', 'reviewer' -> 'member'
    op.execute("UPDATE memberships SET role = 'owner' WHERE role = 'admin'")
    op.execute("UPDATE memberships SET role = 'member' WHERE role = 'reviewer'")

    # 2. Revert default role to 'member'
    op.alter_column("memberships", "role", server_default="member")

    # 3. Drop permissions_override column
    op.drop_column("memberships", "permissions_override")

    # 4. Rename is_super_admin -> is_superuser
    op.alter_column("users", "is_super_admin", new_column_name="is_superuser")
