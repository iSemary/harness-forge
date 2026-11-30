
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

    # Multi-Database Configuration
    LANDLORD_DB_NAME: str = "harnessforge_landlord"
    UTILITIES_DB_NAME: str = "harnessforge_utilities"
    TENANT_DB_PREFIX: str = "harnessforge_"

    DATABASE_URL: str = "postgresql+asyncpg://harnessforge:harnessforge_secret@localhost:5432/harnessforge_landlord"
    DATABASE_SYNC_URL: str | None = "postgresql://harnessforge:harnessforge_secret@localhost:5432/harnessforge_landlord"

    LANDLORD_DATABASE_URL: str = "postgresql+asyncpg://harnessforge:harnessforge_secret@localhost:5432/harnessforge_landlord"
    LANDLORD_DATABASE_SYNC_URL: str | None = "postgresql://harnessforge:harnessforge_secret@localhost:5432/harnessforge_landlord"

    UTILITIES_DATABASE_URL: str = "postgresql+asyncpg://harnessforge:harnessforge_secret@localhost:5432/harnessforge_utilities"
    UTILITIES_DATABASE_SYNC_URL: str | None = "postgresql://harnessforge:harnessforge_secret@localhost:5432/harnessforge_utilities"

    POSTGRES_ADMIN_DATABASE_URL: str = "postgresql+asyncpg://harnessforge:harnessforge_secret@localhost:5432/postgres"
    POSTGRES_ADMIN_DATABASE_SYNC_URL: str | None = "postgresql://harnessforge:harnessforge_secret@localhost:5432/postgres"

    PROTECTED_DATABASES: list[str] = [
        "postgres",
        "template0",
        "template1",
        "harnessforge_landlord",
        "harnessforge_utilities",
        "harnessforge",
    ]

    UTILITIES_CACHE_TTL: int = 3600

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

    # Cloud Connectors Configuration & Encryption
    CONNECTOR_ENCRYPTION_KEY: str = ""
    CONNECTOR_ENCRYPTION_PREVIOUS_KEYS: str = ""
    CONNECTOR_OAUTH_REDIRECT_BASE: str = ""
    CONNECTOR_GITHUB_CLIENT_ID: str = ""
    CONNECTOR_GITHUB_CLIENT_SECRET: str = ""
    CONNECTOR_GITLAB_CLIENT_ID: str = ""
    CONNECTOR_GITLAB_CLIENT_SECRET: str = ""
    CONNECTOR_GITLAB_BASE_URL: str = "https://gitlab.com"
    CONNECTOR_BITBUCKET_CLIENT_ID: str = ""
    CONNECTOR_BITBUCKET_CLIENT_SECRET: str = ""
    CONNECTOR_SLACK_CLIENT_ID: str = ""
    CONNECTOR_SLACK_CLIENT_SECRET: str = ""
    CONNECTOR_DISCORD_CLIENT_ID: str = ""
    CONNECTOR_DISCORD_CLIENT_SECRET: str = ""

    # Redis & Workers
    REDIS_URL: str = "redis://localhost:6379/0"

    # AI Model & Embedding Provider API Keys
    OPENAI_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""

    CORS_ORIGINS: list[str] = [
        "http://harness-forge.test",
        "http://harness-forge.test:8085",
        "http://demo.harness-forge.test",
        "http://demo.harness-forge.test:8085",
        "http://landlord.harness-forge.test",
        "http://landlord.harness-forge.test:8085",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8085",
        "http://127.0.0.1:8085",
    ]

    # Media Storage and Upload Limits
    MEDIA_STORAGE_DIR: str = "storage"
    MEDIA_MAX_PHOTO_SIZE_KB: int = 10240
    MEDIA_MAX_VIDEO_SIZE_KB: int = 51200
    MEDIA_MAX_DOCUMENT_SIZE_KB: int = 20480
    MEDIA_MAX_BULK_COUNT: int = 10

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
