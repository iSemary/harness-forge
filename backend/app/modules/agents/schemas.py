from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field


class AgentCreate(BaseModel):
    project_id: UUID | None = None
    name: str = Field(..., min_length=1, max_length=255)
    role: str = Field(..., min_length=1, max_length=255)
    model: str = Field(default="gpt-4o", min_length=1, max_length=120)
    status: Literal["active", "draft", "inactive"] = "active"
    system_prompt: str | None = None
    temperature: float = Field(default=0.2, ge=0.0, le=2.0)
    workflow_graph: dict[str, Any] | None = None


class AgentUpdate(BaseModel):
    project_id: UUID | None = None
    name: str | None = Field(default=None, min_length=1, max_length=255)
    role: str | None = Field(default=None, min_length=1, max_length=255)
    model: str | None = Field(default=None, min_length=1, max_length=120)
    status: Literal["active", "draft", "inactive"] | None = None
    system_prompt: str | None = None
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    workflow_graph: dict[str, Any] | None = None


class AgentListResponse(BaseModel):
    """Lean projection of an Agent for list views.

    Only attributes the frontend dashboard actually consumes are included.
    The potentially large `workflow_graph` JSON is intentionally excluded.
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    role: str
    model: str
    status: str
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)


class AgentResponse(BaseModel):
    """Full agent record used for detail, create, and update endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_id: UUID | None = None
    name: str
    role: str
    model: str
    status: str
    system_prompt: str | None = None
    temperature: float
    workflow_graph: dict[str, Any] | None = None
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)
