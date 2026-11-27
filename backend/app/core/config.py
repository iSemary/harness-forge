from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "HarnessForge"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    API_V1_STR: str = "/api/v1"

    ROOT_DOMAIN: str = "harness-forge.test"
    COOKIE_DOMAIN: str = ".harness-forge.test"

    DATABASE_URL: str = "postgresql+asyncpg://harnessforge:harnessforge_secret@localhost:5432/harnessforge"
    DATABASE_SYNC_URL: Optional[str] = "postgresql://harnessforge:harnessforge_secret@localhost:5432/harnessforge"

    SECRET_KEY: str = "development-secret-key-change-in-production-123456789"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: List[str] = [
        "http://harness-forge.test",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
