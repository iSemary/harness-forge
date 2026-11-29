import re

from app.core.config import settings

SAFE_IDENTIFIER_REGEX = re.compile(r"^[a-z0-9_]{3,63}$")
SAFE_SLUG_REGEX = re.compile(r"^[a-z0-9][a-z0-9-]{1,40}[a-z0-9]$")


class DatabaseSecurityError(ValueError):
    """Raised when an illegal or protected database operation is attempted."""
    pass


def assert_slug(slug: str) -> str:
    """Validates tenant slug format (alphanumeric with hyphens)."""
    normalized = slug.strip().lower()
    if not SAFE_SLUG_REGEX.match(normalized):
        raise DatabaseSecurityError(
            f"Invalid tenant slug '{slug}'. Must be lowercase alphanumeric with hyphens, 3-42 chars."
        )
    return normalized


def generate_tenant_db_name(slug: str) -> str:
    """Derives a safe PostgreSQL database name from a tenant slug."""
    clean_slug = assert_slug(slug)
    db_name = f"{settings.TENANT_DB_PREFIX}{clean_slug.replace('-', '_')}"
    assert_db_identifier(db_name)
    return db_name


def assert_db_identifier(name: str) -> str:
    """Validates PostgreSQL database identifier format to prevent SQL injection."""
    normalized = name.strip().lower()
    if not SAFE_IDENTIFIER_REGEX.match(normalized):
        raise DatabaseSecurityError(
            f"Invalid database identifier '{name}'. Must be 3-63 characters, lowercase alphanumeric and underscore."
        )
    return normalized


def is_protected_database(db_name: str) -> bool:
    """Returns True if database is a protected system or control-plane database."""
    name = db_name.strip().lower()
    return name in [p.lower() for p in settings.PROTECTED_DATABASES]


def assert_tenant_target_db(db_name: str) -> str:
    """
    Validates that a database name is a valid, allowable tenant target database:
    - Passes identifier safety checks
    - Starts with TENANT_DB_PREFIX
    - Is NOT in PROTECTED_DATABASES
    """
    normalized = assert_db_identifier(db_name)
    if not normalized.startswith(settings.TENANT_DB_PREFIX):
        raise DatabaseSecurityError(
            f"Database '{db_name}' does not start with tenant prefix '{settings.TENANT_DB_PREFIX}'"
        )
    if is_protected_database(normalized):
        raise DatabaseSecurityError(
            f"Database '{db_name}' is protected and cannot be modified or dropped as a tenant database."
        )
    return normalized
