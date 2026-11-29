from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator


def _parse_capabilities(v: Any) -> list[str]:
    if isinstance(v, list):
        return [str(item).strip() for item in v if str(item).strip()]
    if isinstance(v, str):
        return [item.strip() for item in v.split(",") if item.strip()]
    return []


class AIModelCreate(BaseModel):
    model_id: str = Field(..., min_length=1, max_length=120)
    name: str = Field(..., min_length=1, max_length=255)
    provider: str = Field(..., min_length=1, max_length=80)
    context_window: int = Field(default=128000, ge=1000)
    tier: str = Field(default="flagship", min_length=1, max_length=40)
    capabilities: list[str] = Field(default_factory=list)
    embedding_dimensions: int | None = Field(default=None, ge=1)
    is_active: bool = True

    @field_validator("capabilities", mode="before")
    @classmethod
    def validate_capabilities(cls, v: Any) -> list[str]:
        return _parse_capabilities(v)


class AIModelUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    provider: str | None = Field(default=None, min_length=1, max_length=80)
    context_window: int | None = Field(default=None, ge=1000)
    tier: str | None = Field(default=None, min_length=1, max_length=40)
    capabilities: list[str] | None = None
    embedding_dimensions: int | None = Field(default=None, ge=1)
    is_active: bool | None = None

    @field_validator("capabilities", mode="before")
    @classmethod
    def validate_capabilities(cls, v: Any) -> list[str] | None:
        if v is None:
            return None
        return _parse_capabilities(v)


class AIModelResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    model_id: str
    name: str
    provider: str
    context_window: int
    tier: str
    capabilities: list[str]
    embedding_dimensions: int | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)
