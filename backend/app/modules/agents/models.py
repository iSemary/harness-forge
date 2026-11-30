import uuid

from sqlalchemy import Float, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import SoftDeleteMixin, TenantBase, TenantScopedMixin, TimestampMixin


class Agent(TenantBase, TenantScopedMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "agents"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("projects.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(255), nullable=False)
    model: Mapped[str] = mapped_column(String(120), default="gpt-4o", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="active", nullable=False)
    system_prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    temperature: Mapped[float] = mapped_column(Float, default=0.2, nullable=False)
    workflow_graph: Mapped[dict | None] = mapped_column(JSON, nullable=True)
