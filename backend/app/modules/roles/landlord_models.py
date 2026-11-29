import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import LandlordBase, SoftDeleteMixin, TimestampMixin

if TYPE_CHECKING:
    from app.modules.memberships.models import User


class LandlordRole(LandlordBase, TimestampMixin, SoftDeleteMixin):
    """
    Landlord platform-scoped Role entity following Spatie RBAC conventions.
    """
    __tablename__ = "roles"
    __table_args__ = (
        Index("ix_landlord_roles_name", "name", unique=True, postgresql_where=text("deleted_at IS NULL")),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    guard_name: Mapped[str] = mapped_column(String(64), default="web", nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_protected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    permissions: Mapped[list["LandlordPermission"]] = relationship(
        "LandlordPermission",
        secondary="role_has_permissions",
        back_populates="roles",
        lazy="selectin",
    )
    users: Mapped[list["User"]] = relationship(
        "User",
        secondary="model_has_roles",
        primaryjoin="LandlordRole.id == foreign(LandlordModelHasRole.role_id)",
        secondaryjoin=(
            "and_(foreign(LandlordModelHasRole.model_id) == User.id, "
            "foreign(LandlordModelHasRole.model_type) == 'User')"
        ),
        back_populates="roles",
        overlaps="roles",
    )


class LandlordPermission(LandlordBase, TimestampMixin):
    """
    Landlord platform canonical permission definition.
    """
    __tablename__ = "permissions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    guard_name: Mapped[str] = mapped_column(String(64), default="web", nullable=False)
    module: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    display_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)

    roles: Mapped[list["LandlordRole"]] = relationship(
        "LandlordRole",
        secondary="role_has_permissions",
        back_populates="permissions",
    )


class LandlordRoleHasPermission(LandlordBase):
    """
    Pivot table associating landlord roles to permissions.
    """
    __tablename__ = "role_has_permissions"

    role_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True
    )
    permission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True
    )


class LandlordModelHasRole(LandlordBase):
    """
    Polymorphic pivot table linking users to landlord roles.
    """
    __tablename__ = "model_has_roles"

    role_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True
    )
    model_type: Mapped[str] = mapped_column(String(128), primary_key=True, default="User")
    model_id: Mapped[uuid.UUID] = mapped_column(primary_key=True, index=True)


class LandlordModelHasPermission(LandlordBase):
    """
    Pivot table for direct permission overrides on individual landlord users.
    """
    __tablename__ = "model_has_permissions"

    permission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True
    )
    model_type: Mapped[str] = mapped_column(String(128), primary_key=True, default="User")
    model_id: Mapped[uuid.UUID] = mapped_column(primary_key=True, index=True)
