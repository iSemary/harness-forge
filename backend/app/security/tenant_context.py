import re
import uuid
from contextvars import ContextVar

from app.core.config import settings

# Thread-safe context variables for current request's tenant and request metadata
current_tenant_slug: ContextVar[str | None] = ContextVar("current_tenant_slug", default=None)
current_tenant_id: ContextVar[uuid.UUID | None] = ContextVar("current_tenant_id", default=None)
current_request_meta: ContextVar[dict[str, str | None] | None] = ContextVar("current_request_meta", default=None)

# Subdomain validation regex: alphanumeric with optional hyphens (RFC 1123)
SUBDOMAIN_REGEX = re.compile(r"^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$", re.IGNORECASE)

# Reserved subdomains that cannot be used as tenant identifiers
RESERVED_SUBDOMAINS = {
    "www",
    "api",
    "apis",
    "admin",
    "app",
    "mail",
    "support",
    "static",
    "assets",
    "auth",
    "landlord",
}


def extract_subdomain_from_host(host: str | None, root_domain: str = settings.ROOT_DOMAIN) -> str | None:
    """
    Extract and validate tenant slug strictly from the Host header.
    Examples:
        'demo.harness-forge.test' -> 'demo'
        'harness-forge.test' -> None (root domain)
        'localhost' -> None
    """
    if not host:
        return None

    # Strip port number if present
    clean_host = host.split(":")[0].strip().lower()

    # Exact match for root domain or local loopback
    if clean_host == root_domain.lower() or clean_host in {"localhost", "127.0.0.1"}:
        return None

    suffix = f".{root_domain.lower()}"
    if clean_host.endswith(suffix):
        subdomain = clean_host[:-len(suffix)]
        # Must be a single subdomain level (e.g., "demo", not "a.b")
        if "." in subdomain:
            return None
        if not SUBDOMAIN_REGEX.match(subdomain):
            return None
        if subdomain in RESERVED_SUBDOMAINS:
            return None
        return subdomain

    # Also support .test or .localhost local development subdomains
    if clean_host.endswith(".localhost"):
        subdomain = clean_host[:-len(".localhost")]
        if "." not in subdomain and SUBDOMAIN_REGEX.match(subdomain) and subdomain not in RESERVED_SUBDOMAINS:
            return subdomain

    return None


def is_landlord_host(host: str | None, root_domain: str = settings.ROOT_DOMAIN) -> bool:
    """
    Check if the host header corresponds to the landlord platform owner dashboard.
    Matches landlord.<root_domain> or landlord.localhost.
    """
    if not host:
        return False
    clean_host = host.split(":")[0].strip().lower()
    return clean_host == f"landlord.{root_domain.lower()}" or clean_host == "landlord.localhost"

