from enum import StrEnum


class RoleEnum(StrEnum):
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"
    DEVELOPER = "developer"
    PROJECT_MANAGER = "project_manager"
    REVIEWER = "reviewer"


class Permission(StrEnum):
    # Tenants
    TENANTS_READ = "tenants:read"
    TENANTS_MANAGE = "tenants:manage"

    # Memberships
    MEMBERSHIPS_READ = "memberships:read"
    MEMBERSHIPS_INVITE = "memberships:invite"
    MEMBERSHIPS_MANAGE = "memberships:manage"

    # Projects
    PROJECTS_READ = "projects:read"
    PROJECTS_CREATE = "projects:create"
    PROJECTS_UPDATE = "projects:update"
    PROJECTS_DELETE = "projects:delete"

    # Agents
    AGENTS_READ = "agents:read"
    AGENTS_CREATE = "agents:create"
    AGENTS_UPDATE = "agents:update"
    AGENTS_DELETE = "agents:delete"
    AGENTS_DEPLOY = "agents:deploy"

    # Executions
    EXECUTIONS_READ = "executions:read"
    EXECUTIONS_RUN = "executions:run"
    EXECUTIONS_REVIEW = "executions:review"

    # Deployments
    DEPLOYMENTS_READ = "deployments:read"
    DEPLOYMENTS_MANAGE = "deployments:manage"

    # Credentials
    CREDENTIALS_READ = "credentials:read"
    CREDENTIALS_MANAGE = "credentials:manage"

    # Settings
    SETTINGS_READ = "settings:read"
    SETTINGS_MANAGE = "settings:manage"

    # Media
    MEDIA_READ = "media:read"
    MEDIA_UPLOAD = "media:upload"
    MEDIA_DELETE = "media:delete"

    # Activity Logs
    ACTIVITY_LOGS_READ = "activity_logs:read"
    ACTIVITY_LOGS_EXPORT = "activity_logs:export"

    # Knowledge Base (Custom RAG Engine)
    KNOWLEDGE_BASE_READ = "knowledge_base:read"
    KNOWLEDGE_BASE_MANAGE = "knowledge_base:manage"
    KNOWLEDGE_BASE_QUERY = "knowledge_base:query"

    # Roles & Permissions
    ROLES_READ = "roles:read"
    ROLES_MANAGE = "roles:manage"

    # Users
    USERS_READ = "users:read"
    USERS_MANAGE = "users:manage"

    # Cloud Connectors
    CONNECTORS_READ = "connectors:read"
    CONNECTORS_MANAGE = "connectors:manage"
    CONNECTORS_DELETE = "connectors:delete"


# All defined permissions
ALL_PERMISSIONS: frozenset[Permission] = frozenset(Permission)

# Role to Permissions Mapping Matrix
ROLE_PERMISSIONS: dict[RoleEnum, frozenset[Permission]] = {
    RoleEnum.SUPER_ADMIN: ALL_PERMISSIONS,

    RoleEnum.ADMIN: frozenset({
        Permission.TENANTS_READ,
        Permission.TENANTS_MANAGE,
        Permission.MEMBERSHIPS_READ,
        Permission.MEMBERSHIPS_INVITE,
        Permission.MEMBERSHIPS_MANAGE,
        Permission.PROJECTS_READ,
        Permission.PROJECTS_CREATE,
        Permission.PROJECTS_UPDATE,
        Permission.PROJECTS_DELETE,
        Permission.AGENTS_READ,
        Permission.AGENTS_CREATE,
        Permission.AGENTS_UPDATE,
        Permission.AGENTS_DELETE,
        Permission.AGENTS_DEPLOY,
        Permission.EXECUTIONS_READ,
        Permission.EXECUTIONS_RUN,
        Permission.EXECUTIONS_REVIEW,
        Permission.DEPLOYMENTS_READ,
        Permission.DEPLOYMENTS_MANAGE,
        Permission.CREDENTIALS_READ,
        Permission.CREDENTIALS_MANAGE,
        Permission.SETTINGS_READ,
        Permission.SETTINGS_MANAGE,
        Permission.MEDIA_READ,
        Permission.MEDIA_UPLOAD,
        Permission.MEDIA_DELETE,
        Permission.ACTIVITY_LOGS_READ,
        Permission.ACTIVITY_LOGS_EXPORT,
        Permission.KNOWLEDGE_BASE_READ,
        Permission.KNOWLEDGE_BASE_MANAGE,
        Permission.KNOWLEDGE_BASE_QUERY,
        Permission.ROLES_READ,
        Permission.ROLES_MANAGE,
        Permission.USERS_READ,
        Permission.USERS_MANAGE,
        Permission.CONNECTORS_READ,
        Permission.CONNECTORS_MANAGE,
        Permission.CONNECTORS_DELETE,
    }),

    RoleEnum.DEVELOPER: frozenset({
        Permission.TENANTS_READ,
        Permission.MEMBERSHIPS_READ,
        Permission.PROJECTS_READ,
        Permission.PROJECTS_UPDATE,
        Permission.AGENTS_READ,
        Permission.AGENTS_CREATE,
        Permission.AGENTS_UPDATE,
        Permission.AGENTS_DEPLOY,
        Permission.EXECUTIONS_READ,
        Permission.EXECUTIONS_RUN,
        Permission.DEPLOYMENTS_READ,
        Permission.DEPLOYMENTS_MANAGE,
        Permission.CREDENTIALS_READ,
        Permission.CREDENTIALS_MANAGE,
        Permission.SETTINGS_READ,
        Permission.MEDIA_READ,
        Permission.MEDIA_UPLOAD,
        Permission.KNOWLEDGE_BASE_READ,
        Permission.KNOWLEDGE_BASE_MANAGE,
        Permission.KNOWLEDGE_BASE_QUERY,
        Permission.ROLES_READ,
        Permission.USERS_READ,
        Permission.CONNECTORS_READ,
        Permission.CONNECTORS_MANAGE,
    }),

    RoleEnum.PROJECT_MANAGER: frozenset({
        Permission.TENANTS_READ,
        Permission.MEMBERSHIPS_READ,
        Permission.MEMBERSHIPS_INVITE,
        Permission.PROJECTS_READ,
        Permission.PROJECTS_CREATE,
        Permission.PROJECTS_UPDATE,
        Permission.PROJECTS_DELETE,
        Permission.AGENTS_READ,
        Permission.EXECUTIONS_READ,
        Permission.EXECUTIONS_RUN,
        Permission.EXECUTIONS_REVIEW,
        Permission.DEPLOYMENTS_READ,
        Permission.CREDENTIALS_READ,
        Permission.SETTINGS_READ,
        Permission.MEDIA_READ,
        Permission.MEDIA_UPLOAD,
        Permission.ACTIVITY_LOGS_READ,
        Permission.KNOWLEDGE_BASE_READ,
        Permission.KNOWLEDGE_BASE_QUERY,
        Permission.ROLES_READ,
        Permission.USERS_READ,
        Permission.USERS_MANAGE,
        Permission.CONNECTORS_READ,
    }),

    RoleEnum.REVIEWER: frozenset({
        Permission.TENANTS_READ,
        Permission.MEMBERSHIPS_READ,
        Permission.PROJECTS_READ,
        Permission.AGENTS_READ,
        Permission.EXECUTIONS_READ,
        Permission.EXECUTIONS_REVIEW,
        Permission.DEPLOYMENTS_READ,
        Permission.CREDENTIALS_READ,
        Permission.SETTINGS_READ,
        Permission.MEDIA_READ,
        Permission.ACTIVITY_LOGS_READ,
        Permission.KNOWLEDGE_BASE_READ,
        Permission.KNOWLEDGE_BASE_QUERY,
        Permission.CONNECTORS_READ,
    }),
}


def resolve_permissions(
    role: RoleEnum,
    is_super_admin: bool = False,
    overrides: dict | None = None,
) -> frozenset[Permission]:
    """
    Resolve active permissions for an actor based on role, super_admin status, and optional overrides.
    Overrides schema:
        {"grant": ["projects:create"], "revoke": ["agents:deploy"]}
    """
    if is_super_admin or role == RoleEnum.SUPER_ADMIN:
        return ALL_PERMISSIONS

    base_permissions: set[Permission] = set(ROLE_PERMISSIONS.get(role, frozenset()))

    if overrides and isinstance(overrides, dict):
        # Grants
        grants = overrides.get("grant", [])
        for g in grants:
            try:
                base_permissions.add(Permission(g))
            except ValueError:
                pass
        # Revocations
        revokes = overrides.get("revoke", [])
        for r in revokes:
            try:
                base_permissions.discard(Permission(r))
            except ValueError:
                pass

    return frozenset(base_permissions)
