from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field


class PlaygroundSessionCreate(BaseModel):
    title: str = Field(default="New Chat", max_length=255)
    config_json: dict[str, Any] = Field(default_factory=dict)


class PlaygroundSessionUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    config_json: dict[str, Any] | None = None


class PlaygroundMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    session_id: UUID
    agent_id: UUID
    execution_id: UUID | None = None
    role: str
    content: str
    model_used: str | None = None
    provider_mode: str = "simulated"
    tokens_prompt: int = 0
    tokens_completion: int = 0
    tokens_total: int = 0
    latency_ms: float = 0.0
    cost_usd: float = 0.0
    citations_json: list[dict[str, Any]] | None = None
    rag_meta_json: dict[str, Any] | None = None
    assembled_prompt_json: list[dict[str, Any]] | None = None
    created_at: datetime

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)


class PlaygroundSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tenant_id: UUID
    agent_id: UUID
    title: str
    config_json: dict[str, Any] = Field(default_factory=dict)
    last_message_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    message_count: int = 0

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)


class PlaygroundSessionDetailResponse(PlaygroundSessionResponse):
    messages: list[PlaygroundMessageResponse] = Field(default_factory=list)


class PlaygroundTurnRequest(BaseModel):
    prompt: str = Field(..., min_length=1)
    model_id: str | None = None
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    max_tokens: int | None = Field(default=None, ge=16, le=8192)
    system_prompt: str | None = None
    rag_mode: Literal["auto", "always", "off"] | None = None
    top_k: int | None = Field(default=None, ge=1, le=20)
    hybrid_alpha: float | None = Field(default=None, ge=0.0, le=1.0)


class SaveOverridesRequest(BaseModel):
    model: str | None = None
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    system_prompt: str | None = None


class SaveOverridesResponse(BaseModel):
    success: bool
    message: str
    agent_id: UUID
    model: str
    temperature: float
    system_prompt: str
