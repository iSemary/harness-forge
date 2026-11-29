import uuid
from typing import TYPE_CHECKING

from sqlalchemy import JSON, Boolean, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import LandlordBase, SoftDeleteMixin, TimestampMixin

if TYPE_CHECKING:
    from app.modules.memberships.models import User


class Tenant(LandlordBase, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "tenants"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    slug: Mapped[str] = mapped_column(
        String(63),
        unique=True,
        index=True,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )
    plan: Mapped[str] = mapped_column(
        String(50),
        default="starter",
        nullable=False,
    )
    database: Mapped[str] = mapped_column(
        String(63),
        nullable=False,
        default="harnessforge_demo",
    )
    settings: Mapped[dict] = mapped_column(
        JSON,
        default=dict,
        nullable=False,
    )

    # Relationships
    owners: Mapped[list["TenantOwner"]] = relationship(
        "TenantOwner",
        back_populates="tenant",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    @property
    def memberships(self) -> list["TenantOwner"]:
        return self.owners or []

    @memberships.setter
    def memberships(self, value: list["TenantOwner"]) -> None:
        self.owners = value


class TenantOwner(LandlordBase, TimestampMixin, SoftDeleteMixin):
    """
    Landlord entity associating platform users to tenant organizations.
    """
    __tablename__ = "tenant_owners"
    __table_args__ = (
        UniqueConstraint("tenant_id", "user_id", name="uq_tenant_owners_tenant_user"),
        Index("ix_tenant_owners_tenant_id", "tenant_id"),
        Index("ix_tenant_owners_user_id", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(String(50), default="owner", nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="active", nullable=False)
    permissions_override: Mapped[dict | None] = mapped_column(
        JSON, nullable=True, default=None
    )

    tenant: Mapped["Tenant"] = relationship(
        "Tenant",
        back_populates="owners",
    )
    user: Mapped["User"] = relationship(
        "User",
        back_populates="tenant_ownerships",
    )
