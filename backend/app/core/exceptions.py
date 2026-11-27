from typing import Optional
from fastapi import HTTPException, status


class HarnessForgeException(Exception):
    """Base exception class for HarnessForge domain errors."""
    pass


class TenantNotFoundError(HarnessForgeException):
    def __init__(self, slug: str):
        self.slug = slug
        super().__init__(f"Tenant with slug '{slug}' was not found.")


class TenantInactiveError(HarnessForgeException):
    def __init__(self, slug: str):
        self.slug = slug
        super().__init__(f"Tenant '{slug}' is currently inactive or suspended.")


class InvalidSubdomainError(HarnessForgeException):
    def __init__(self, host: str):
        self.host = host
        super().__init__(f"Invalid subdomain or host header: '{host}'.")


class TenantHTTPException(HTTPException):
    def __init__(self, status_code: int, detail: str, headers: Optional[dict] = None):
        super().__init__(status_code=status_code, detail=detail, headers=headers)
