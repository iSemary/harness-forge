from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field


class CapabilityResponse(BaseModel):
    name: str
    title: str
    description: str
    required_scopes: list[str] = Field(default_factory=list)
    risk_level: str = "read"
    requires_approval: bool = False


class WorkspaceConnectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    tenant_id: UUID
    connector_id: UUID
    provider: str
    display_name: str
    status: str
    scopes: list[str] = Field(default_factory=list)
    metadata_json: dict[str, Any] = Field(default_factory=dict)
    last_error: str | None = None
    connected_by: UUID | None = None
    connected_at: datetime | None = None
    last_used_at: datetime | None = None
    expires_at: datetime | None = None
    key_version: str | None = None
    created_at: datetime
    updated_at: datetime

    @computed_field
    def metadata(self) -> dict[str, Any]:
        return self.metadata_json

    @computed_field
    def uuid(self) -> str:
        return str(self.id)

    @computed_field
    def workspace_id(self) -> str:
        return str(self.tenant_id)


class ConnectorCatalogItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    provider: str
    name: str
    category: str
    authentication_type: str
    description: str
    default_scopes: list[str] = Field(default_factory=list)
    credential_schema: list[dict[str, Any]] = Field(default_factory=list)
    capabilities: list[CapabilityResponse] = Field(default_factory=list)
    is_configured: bool = True
    workspace_status: str = "not_connected"
    connections_count: int = 0
    connections: list[WorkspaceConnectionResponse] = Field(default_factory=list)

    @computed_field
    def uuid(self) -> str:
        return str(self.id)


class OAuthConnectRequest(BaseModel):
    display_name: str | None = None
    scopes: list[str] | None = None
    return_url: str | None = None


class OAuthConnectResponse(BaseModel):
    authorization_url: str
    provider: str
    state: str


class ManualCredentialsSubmitRequest(BaseModel):
    display_name: str | None = None
    credentials: dict[str, Any]
    scopes: list[str] | None = None


class ReconnectRequest(BaseModel):
    return_url: str | None = None
    credentials: dict[str, Any] | None = None


class RotateCredentialsRequest(BaseModel):
    new_credentials: dict[str, Any] | None = None
