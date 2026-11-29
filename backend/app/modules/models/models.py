import uuid

from sqlalchemy import JSON, Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import SoftDeleteMixin, TimestampMixin, UtilitiesBase


class AIModel(UtilitiesBase, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "ai_models"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    model_id: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    provider: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    context_window: Mapped[int] = mapped_column(Integer, default=128000, nullable=False)
    tier: Mapped[str] = mapped_column(String(40), default="flagship", nullable=False)
    capabilities: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    embedding_dimensions: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True, nullable=False)

