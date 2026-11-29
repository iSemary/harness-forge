from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, computed_field


class MediaFileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tenant_id: UUID | None = None
    created_by: UUID | None = None
    storage_key: str
    original_name: str
    hash_name: str
    extension: str
    mime_type: str
    size_bytes: int
    checksum_sha256: str
    disk: str
    access_level: str
    status: str
    metadata_json: dict[str, Any] = {}
    created_at: datetime
    updated_at: datetime
    url: str = ""

    @computed_field
    @property
    def uuid(self) -> str:
        return str(self.id)

    @computed_field
    @property
    def size(self) -> int:
        return self.size_bytes

    @computed_field
    @property
    def checksum(self) -> str:
        return self.checksum_sha256

    @computed_field
    @property
    def metadata(self) -> dict[str, Any]:
        return self.metadata_json

    @computed_field
    @property
    def content_path(self) -> str:
        return f"/apis/v1/media/{self.id}/content"
