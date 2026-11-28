
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "HarnessForge"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Centralized API Versioning Prefixes
    API_BASE_PREFIX: str = "/apis"
    API_V1_PREFIX: str = "/apis/v1"
    API_V1_STR: str = "/apis/v1"  # Alias for backward compatibility

    ROOT_DOMAIN: str = "harness-forge.test"
    COOKIE_DOMAIN: str = ".harness-forge.test"

    DATABASE_URL: str = "postgresql+asyncpg://harnessforge:harnessforge_secret@localhost:5432/harnessforge"
    DATABASE_SYNC_URL: str | None = "postgresql://harnessforge:harnessforge_secret@localhost:5432/harnessforge"

    SECRET_KEY: str = "development-secret-key-change-in-production-123456789"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Mail & SMTP configuration (Mailpit local default)
    SMTP_HOST: str = "localhost"
    SMTP_PORT: int = 1025
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    EMAILS_FROM_EMAIL: str = "noreply@harness-forge.test"
    EMAILS_FROM_NAME: str = "HarnessForge"
    FRONTEND_URL: str = "http://harness-forge.test:8085"

    # OAuth Authentication Providers
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GITHUB_CLIENT_ID: str = ""
    GITHUB_CLIENT_SECRET: str = ""

    CORS_ORIGINS: list[str] = [
        "http://harness-forge.test",
        "http://harness-forge.test:8085",
        "http://demo.harness-forge.test",
        "http://demo.harness-forge.test:8085",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8085",
        "http://127.0.0.1:8085",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
