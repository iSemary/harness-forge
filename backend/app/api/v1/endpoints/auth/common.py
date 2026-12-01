"""Helpers shared by the auth endpoint modules."""

from fastapi import Request
from app.core.config import settings


def get_cookie_domain(request: Request) -> str | None:
    host = (request.headers.get("host") or request.headers.get("x-forwarded-host") or "").split(":")[0].lower()
    root_domain = settings.ROOT_DOMAIN.lower()
    if host == root_domain or host.endswith(f".{root_domain}"):
        return settings.COOKIE_DOMAIN
    return None
