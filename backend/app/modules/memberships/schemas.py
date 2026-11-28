import re
import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.security.permissions import RoleEnum


class UserBase(BaseModel):
    email: str = Field(..., min_length=3, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    full_name: str = Field(..., min_length=2, max_length=255)


class UserCreate(UserBase):
    password: str = Field(..., min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: str = Field(..., min_length=3, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str
    tenant_name: str | None = Field(
        default=None,
        description="Tenant name containing English letters and numbers only",
    )

    @field_validator("tenant_name", mode="after")
    @classmethod
    def validate_tenant_name(cls, v: str | None) -> str | None:
        if v is not None:
            clean = v.strip()
            if not clean:
                return None
            if not re.match(r"^[a-zA-Z0-9]+$", clean):
                raise ValueError("Tenant name must contain only English letters and numbers.")
            return clean
        return None

    @model_validator(mode="before")
    @classmethod
    def accept_tenant_alias(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("tenant_name"):
                if data.get("workspace_name"):
                    data["tenant_name"] = data["workspace_name"]
                elif data.get("workspace_slug"):
                    data["tenant_name"] = data["workspace_slug"]
        return data


class MembershipBase(BaseModel):
    role: RoleEnum = RoleEnum.REVIEWER
    permissions_override: dict[str, Any] | None = None


class MembershipCreate(MembershipBase):
    user_id: uuid.UUID
    tenant_id: uuid.UUID


class MembershipResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    tenant_id: uuid.UUID
    role: str
    permissions_override: dict[str, Any] | None = None
    created_at: datetime


class UserResponse(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    is_active: bool
    is_super_admin: bool
    memberships: list[MembershipResponse] = []
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    email: str = Field(..., min_length=3, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(..., min_length=8, max_length=128)
    workspace_name: str = Field(
        ...,
        min_length=2,
        max_length=63,
        description="Tenant name containing English letters and numbers only",
    )
    workspace_slug: str = Field(
        ...,
        min_length=2,
        max_length=63,
        description="Tenant subdomain containing English letters and numbers only",
    )

    @model_validator(mode="before")
    @classmethod
    def populate_tenant_fields(cls, values: Any) -> Any:
        if isinstance(values, dict):
            tenant_val = values.get("tenant_name")
            if tenant_val:
                if not values.get("workspace_name"):
                    values["workspace_name"] = tenant_val
                if not values.get("workspace_slug"):
                    values["workspace_slug"] = tenant_val
        return values

    @field_validator("workspace_name", "workspace_slug", mode="after")
    @classmethod
    def validate_workspace_alphanumeric(cls, v: str) -> str:
        clean = v.strip()
        if not re.match(r"^[a-zA-Z0-9]+$", clean):
            raise ValueError("Tenant name must contain only English letters and numbers.")
        return clean


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    tenant_name: str | None = Field(
        default=None,
        description="Tenant name containing English letters and numbers only",
    )

    @model_validator(mode="before")
    @classmethod
    def populate_tenant_name(cls, values: Any) -> Any:
        if isinstance(values, dict):
            val = values.get("tenant_name") or values.get("workspace_name") or values.get("workspace_slug")
            if val:
                values["tenant_name"] = val
        return values

    @field_validator("tenant_name", mode="after")
    @classmethod
    def validate_tenant_name(cls, v: str | None) -> str | None:
        if v is not None:
            clean = v.strip()
            if not clean:
                return None
            if not re.match(r"^[a-zA-Z0-9]+$", clean):
                raise ValueError("Tenant name must contain only English letters and numbers.")
            return clean
        return None


class ValidateResetTokenRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=255)


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    password_confirmation: str | None = Field(default=None, max_length=128)


class OAuthCallbackRequest(BaseModel):
    code: str = Field(..., min_length=1)
    tenant_name: str | None = None
    redirect_uri: str | None = None

