import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import LandlordBase, SoftDeleteMixin, TimestampMixin
from app.modules.roles.landlord_models import (
    LandlordModelHasPermission,  # noqa: F401
    LandlordModelHasRole,  # noqa: F401
    LandlordPermission,
    LandlordRole,
)
from app.modules.tenants.models import TenantOwner


class User(LandlordBase, TimestampMixin, SoftDeleteMixin):
    """
    Landlord global user entity.
    Roles and permissions adhere to Spatie RBAC schema in Landlord database.
    """
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        index=True,
        nullable=False,
    )
    hashed_password: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    full_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )

    # Spatie RBAC polymorphic associations
    roles: Mapped[list["LandlordRole"]] = relationship(
        "LandlordRole",
        secondary="model_has_roles",
        primaryjoin=(
            "and_(foreign(LandlordModelHasRole.model_id) == User.id, "
            "foreign(LandlordModelHasRole.model_type) == 'User')"
        ),
        secondaryjoin="foreign(LandlordModelHasRole.role_id) == LandlordRole.id",
        lazy="selectin",
        back_populates="users",
        overlaps="roles",
    )
    direct_permissions: Mapped[list["LandlordPermission"]] = relationship(
        "LandlordPermission",
        secondary="model_has_permissions",
        primaryjoin=(
            "and_(foreign(LandlordModelHasPermission.model_id) == User.id, "
            "foreign(LandlordModelHasPermission.model_type) == 'User')"
        ),
        secondaryjoin="foreign(LandlordModelHasPermission.permission_id) == LandlordPermission.id",
        lazy="selectin",
    )

    # Tenant associations via tenant_owners (replaces memberships)
    tenant_ownerships: Mapped[list["TenantOwner"]] = relationship(
        "TenantOwner",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    password_reset_tokens: Mapped[list["PasswordResetToken"]] = relationship(
        "PasswordResetToken",
        back_populates="user",
        cascade="all, delete-orphan",
    )

    __allow_unmapped__ = True

    def __init__(self, **kwargs):
        is_super = kwargs.pop("is_super_admin", None)
        super().__init__(**kwargs)
        self._is_super_admin = is_super

    @property
    def is_super_admin(self) -> bool:
        override = getattr(self, "_is_super_admin", None)
        if override is not None:
            return bool(override)
        roles = getattr(self, "roles", None)
        if roles:
            return any(getattr(r, "name", None) == "super_admin" for r in roles)
        return False

    @is_super_admin.setter
    def is_super_admin(self, value: bool) -> None:
        self._is_super_admin = value

    @property
    def memberships(self) -> list["TenantOwner"]:
        """Backward-compatibility property returning tenant_ownerships."""
        return self.tenant_ownerships or []

    @memberships.setter
    def memberships(self, value: list["TenantOwner"]) -> None:
        self.tenant_ownerships = value


# Backward compatibility alias for TenantOwner
Membership = TenantOwner


class PasswordResetToken(LandlordBase, TimestampMixin):
    __tablename__ = "password_reset_tokens"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    token_hash: Mapped[str] = mapped_column(
        String(255),
        index=True,
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
    used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        default=None,
    )

    user: Mapped["User"] = relationship(
        "User",
        back_populates="password_reset_tokens",
    )
