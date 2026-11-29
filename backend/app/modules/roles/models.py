import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import SoftDeleteMixin, TenantBase, TimestampMixin

if TYPE_CHECKING:
    from app.modules.tenants.tenant_models import TenantUser


class Role(TenantBase, TimestampMixin, SoftDeleteMixin):
    """
    Tenant-scoped Role entity following Spatie RBAC conventions.
    """
    __tablename__ = "roles"
    __table_args__ = (
        Index("ix_roles_name", "name", unique=True, postgresql_where=text("deleted_at IS NULL")),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    guard_name: Mapped[str] = mapped_column(String(64), default="web", nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_protected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    permissions: Mapped[list["Permission"]] = relationship(
        "Permission",
        secondary="role_has_permissions",
        back_populates="roles",
        lazy="selectin",
    )
    users: Mapped[list["TenantUser"]] = relationship(
        "TenantUser",
        secondary="model_has_roles",
        primaryjoin="Role.id == foreign(ModelHasRole.role_id)",
        secondaryjoin=(
            "and_(foreign(ModelHasRole.model_id) == TenantUser.id, foreign(ModelHasRole.model_type) == 'User')"
        ),
        back_populates="roles",
        overlaps="roles",
    )


class Permission(TenantBase, TimestampMixin):
    """
    Tenant-scoped granular Permission entity following Spatie conventions.
    """
    __tablename__ = "permissions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    guard_name: Mapped[str] = mapped_column(String(64), default="web", nullable=False)
    module: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    display_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)

    roles: Mapped[list["Role"]] = relationship(
        "Role",
        secondary="role_has_permissions",
        back_populates="permissions",
        lazy="selectin",
    )


class RoleHasPermission(TenantBase):
    """
    Pivot table linking Roles to Permissions (Many-to-Many).
    """
    __tablename__ = "role_has_permissions"

    role_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True
    )
    permission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True
    )


class ModelHasRole(TenantBase):
    """
    Polymorphic pivot table linking users/models to Roles.
    """
    __tablename__ = "model_has_roles"

    role_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True
    )
    model_type: Mapped[str] = mapped_column(String(128), primary_key=True, default="User")
    model_id: Mapped[uuid.UUID] = mapped_column(primary_key=True, index=True)

    __table_args__ = (
        Index("ix_model_has_roles_model", "model_id", "model_type"),
    )


class ModelHasPermission(TenantBase):
    """
    Polymorphic pivot table for direct user permission overrides.
    """
    __tablename__ = "model_has_permissions"

    permission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True
    )
    model_type: Mapped[str] = mapped_column(String(128), primary_key=True, default="User")
    model_id: Mapped[uuid.UUID] = mapped_column(primary_key=True, index=True)

    __table_args__ = (
        Index("ix_model_has_permissions_model", "model_id", "model_type"),
    )
