import uuid
from datetime import datetime
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    JSON,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
    text,
)
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.schema import CreateIndex

from app.core.database import SoftDeleteMixin, TenantBase, TenantScopedMixin, TimestampMixin


# SQLite compatibility for testing environments (PostgreSQL types/indexes gracefully degrade)
@compiles(TSVECTOR, "sqlite")
def _compile_tsvector_sqlite(type_, compiler, **kw):
    return "TEXT"


@compiles(CreateIndex, "sqlite")
def _compile_create_index_sqlite(create, compiler, **kw):
    idx = create.element
    pg_opts = getattr(idx, "dialect_options", {}).get("postgresql", {})
    if pg_opts.get("using") in ("hnsw", "gin"):
        return "-- skip postgresql-specific index on sqlite"
    return compiler.visit_create_index(create, **kw)


class KnowledgeBase(TenantBase, TenantScopedMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "knowledge_bases"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("projects.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    agent_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("agents.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    # Logical cross-DB reference to ai_models.id in harnessforge_utilities
    embedding_model_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False, index=True)
    embedding_dimensions: Mapped[int] = mapped_column(Integer, default=1536, nullable=False)
    chunk_size: Mapped[int] = mapped_column(Integer, default=600, nullable=False)
    chunk_overlap: Mapped[int] = mapped_column(Integer, default=80, nullable=False)
    top_k: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    hybrid_alpha: Mapped[float] = mapped_column(Float, default=0.7, nullable=False)

    documents: Mapped[list["KBDocument"]] = relationship(
        "KBDocument",
        back_populates="knowledge_base",
        cascade="all, delete-orphan",
    )
    chunks: Mapped[list["KBChunk"]] = relationship(
        "KBChunk",
        back_populates="knowledge_base",
        cascade="all, delete-orphan",
    )


class KBDocument(TenantBase, TenantScopedMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "kb_documents"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    knowledge_base_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # Logical cross-DB reference to media_files.id in harnessforge_landlord
    media_file_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False, index=True)
    status: Mapped[str] = mapped_column(
        String(32),
        default="pending",
        nullable=False,
        index=True,
    )  # pending | processing | indexed | failed
    chunk_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    token_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    embedding_model_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    indexed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    knowledge_base: Mapped["KnowledgeBase"] = relationship(
        "KnowledgeBase",
        back_populates="documents",
    )
    chunks: Mapped[list["KBChunk"]] = relationship(
        "KBChunk",
        back_populates="document",
        cascade="all, delete-orphan",
    )


class KBChunk(TenantBase, TenantScopedMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "kb_chunks"
    __table_args__ = (
        Index("ix_kb_chunks_tenant_agent_doc", "tenant_id", "agent_id", "document_id"),
        Index("ix_kb_chunks_tsv", "tsv", postgresql_using="gin"),
        Index(
            "ix_kb_chunks_emb_768",
            text("(embedding::vector(768)) vector_cosine_ops"),
            postgresql_using="hnsw",
            postgresql_where=text("vector_dims(embedding) = 768"),
        ),
        Index(
            "ix_kb_chunks_emb_1536",
            text("(embedding::vector(1536)) vector_cosine_ops"),
            postgresql_using="hnsw",
            postgresql_where=text("vector_dims(embedding) = 1536"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    agent_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False, index=True)
    knowledge_base_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("kb_documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    token_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(), nullable=True)
    tsv: Mapped[str | None] = mapped_column(TSVECTOR, nullable=True)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)

    knowledge_base: Mapped["KnowledgeBase"] = relationship(
        "KnowledgeBase",
        back_populates="chunks",
    )
    document: Mapped["KBDocument"] = relationship(
        "KBDocument",
        back_populates="chunks",
    )
