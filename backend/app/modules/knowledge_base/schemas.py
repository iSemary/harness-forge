from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field


class KnowledgeBaseKPIStats(BaseModel):
    total_documents: int = 0
    indexed_documents: int = 0
    pending_documents: int = 0
    failed_documents: int = 0
    total_chunks: int = 0
    total_tokens: int = 0

    @computed_field
    @property
    def health_percentage(self) -> int:
        if self.total_documents == 0:
            return 100
        return int(round((self.indexed_documents / self.total_documents) * 100))


class KnowledgeBaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tenant_id: UUID
    agent_id: UUID
    project_id: UUID | None = None
    embedding_model_id: UUID
    embedding_model_name: str | None = None
    embedding_provider: str | None = None
    embedding_dimensions: int = 1536
    chunk_size: int = 600
    chunk_overlap: int = 80
    top_k: int = 5
    hybrid_alpha: float = 0.7
    stats: KnowledgeBaseKPIStats = Field(default_factory=KnowledgeBaseKPIStats)
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)

    @computed_field
    @property
    def kpi_stats(self) -> KnowledgeBaseKPIStats:
        return self.stats


class KnowledgeBaseUpdate(BaseModel):
    embedding_model_id: UUID | None = None
    embedding_dimensions: int | None = Field(default=None, ge=1)
    chunk_size: int | None = Field(default=None, ge=50, le=4000)
    chunk_overlap: int | None = Field(default=None, ge=0, le=1000)
    top_k: int | None = Field(default=None, ge=1, le=50)
    hybrid_alpha: float | None = Field(default=None, ge=0.0, le=1.0)


class KBDocumentCreate(BaseModel):
    media_file_id: UUID | None = None
    media_file_ids: list[UUID] | None = None


class KBDocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tenant_id: UUID
    knowledge_base_id: UUID
    media_file_id: UUID
    status: str
    chunk_count: int = 0
    token_count: int = 0
    error_message: str | None = None
    indexed_at: datetime | None = None
    file_name: str | None = None
    file_size: int | None = None
    extension: str | None = None
    checksum_sha256: str | None = None
    embedding_model_name: str | None = None
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)


class KBQueryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    top_k: int | None = Field(default=None, ge=1, le=50)
    hybrid_alpha: float | None = Field(default=None, ge=0.0, le=1.0)


class RetrievedChunkResponse(BaseModel):
    chunk_id: UUID
    document_id: UUID
    content: str
    token_count: int
    rrf_score: float
    dense_rank: int | None = None
    sparse_rank: int | None = None
    file_name: str
    page: int | None = None
    section: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class KBQueryResponse(BaseModel):
    query: str
    chunks: list[RetrievedChunkResponse]
    top_k: int
    hybrid_alpha: float
    latency_ms: float
    total_candidates: int
