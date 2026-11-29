import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import TimestampMixin, UtilitiesBase


class CatalogState(UtilitiesBase):
    """Stores the global catalog version UUID for client cache invalidation."""
    __tablename__ = "catalog_state"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    version: Mapped[str] = mapped_column(String(64), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class Language(UtilitiesBase, TimestampMixin):
    """Supported system languages in the Utilities catalog."""
    __tablename__ = "languages"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(10), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    native_name: Mapped[str] = mapped_column(String(100), nullable=False)
    is_rtl: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True, nullable=False)

    translations: Mapped[list["Translation"]] = relationship(
        "Translation",
        back_populates="language",
        cascade="all, delete-orphan",
    )


class Translation(UtilitiesBase, TimestampMixin):
    """Key-value translation strings grouped by domain in Utilities catalog."""
    __tablename__ = "translations"
    __table_args__ = (
        UniqueConstraint("group", "key", "language_code", name="uq_translation_group_key_lang"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    group: Mapped[str] = mapped_column(String(64), index=True, nullable=False, default="common")
    key: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    language_code: Mapped[str] = mapped_column(
        String(10),
        ForeignKey("languages.code", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    value: Mapped[str] = mapped_column(Text, nullable=False)

    language: Mapped["Language"] = relationship("Language", back_populates="translations")
