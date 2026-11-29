import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class LanguageBase(BaseModel):
    code: str = Field(..., min_length=2, max_length=10, examples=["en", "ar", "fr"])
    name: str = Field(..., min_length=2, max_length=100, examples=["English", "Arabic"])
    native_name: str = Field(..., min_length=2, max_length=100, examples=["English", "العربية"])
    is_rtl: bool = False
    is_default: bool = False
    is_active: bool = True


class LanguageCreate(LanguageBase):
    pass


class LanguageUpdate(BaseModel):
    name: str | None = None
    native_name: str | None = None
    is_rtl: bool | None = None
    is_default: bool | None = None
    is_active: bool | None = None


class LanguageResponse(LanguageBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class TranslationBase(BaseModel):
    group: str = Field("common", min_length=1, max_length=64, examples=["common", "nav", "auth"])
    key: str = Field(..., min_length=1, max_length=128, examples=["save", "cancel", "login"])
    language_code: str = Field(..., min_length=2, max_length=10, examples=["en", "ar", "fr"])
    value: str = Field(..., min_length=1, examples=["Save", "حفظ", "Enregistrer"])


class TranslationCreate(TranslationBase):
    pass


class TranslationUpdate(BaseModel):
    value: str | None = None
    group: str | None = None
    key: str | None = None


class TranslationResponse(TranslationBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class LocalizationBootstrapResponse(BaseModel):
    version: str
    default_language: str
    languages: list[LanguageResponse]
    translations: dict[str, str]
