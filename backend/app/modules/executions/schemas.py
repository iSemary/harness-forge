from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field


class ExecutionCreate(BaseModel):
    project_id: UUID | None = None
    agent_id: UUID | None = None
    run_code: str = Field(..., min_length=1, max_length=64)
    trigger_type: Literal["manual", "api", "schedule", "webhook", "playground"] = "manual"
    status: Literal["completed", "running", "failed", "queued"] = "queued"
    tokens_used: int = Field(default=0, ge=0)
    duration_ms: int = Field(default=0, ge=0)
    cost_usd: float = Field(default=0.0, ge=0.0)
    summary: str | None = None


class ExecutionUpdate(BaseModel):
    trigger_type: Literal["manual", "api", "schedule", "webhook", "playground"] | None = None
    status: Literal["completed", "running", "failed", "queued"] | None = None
    tokens_used: int | None = Field(default=None, ge=0)
    duration_ms: int | None = Field(default=None, ge=0)
    cost_usd: float | None = Field(default=None, ge=0.0)
    summary: str | None = None


class ExecutionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID | None = None
    agent_id: UUID | None = None
    run_code: str
    trigger_type: str
    status: str
    tokens_used: int
    duration_ms: int
    cost_usd: float
    summary: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)
