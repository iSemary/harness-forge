import logging
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.roles.models import (
    ModelHasRole,
    Permission,
    Role,
    RoleHasPermission,
)
from app.modules.tenants.tenant_models import TenantUser

logger = logging.getLogger(__name__)

CANONICAL_PERMISSIONS = [
    # Knowledge Base
    ("knowledge_base:read", "Knowledge Base", "View Knowledge Base documents, status, and RAG configuration"),
    ("knowledge_base:manage", "Knowledge Base", "Upload documents, trigger reindexing, and update RAG parameters"),
    ("knowledge_base:query", "Knowledge Base", "Execute semantic and hybrid retrieval queries against Knowledge Base"),

    # Agents
    ("agents:read", "Agents", "View agent definitions, configuration, and tools"),
    ("agents:create", "Agents", "Create new agent definitions and pipelines"),
    ("agents:update", "Agents", "Update agent instructions, models, and parameters"),
    ("agents:delete", "Agents", "Archive or delete agent definitions"),
    ("agents:deploy", "Agents", "Deploy agents to active environments"),

    # Projects
    ("projects:read", "Projects", "View workspace projects and metadata"),
    ("projects:create", "Projects", "Create new workspace projects"),
    ("projects:update", "Projects", "Update project settings and details"),
    ("projects:delete", "Projects", "Delete or archive workspace projects"),

    # Executions
    ("executions:read", "Executions", "View execution traces, inputs, and outputs"),
    ("executions:run", "Executions", "Trigger agent runs and pipeline executions"),
    ("executions:review", "Executions", "Audit, evaluate, and comment on execution steps"),

    # Media
    ("media:read", "Media", "View and download workspace media files"),
    ("media:upload", "Media", "Upload files, images, and documents"),
    ("media:delete", "Media", "Delete workspace media files"),

    # Roles & Permissions
    ("roles:read", "Roles & Permissions", "View roles, permissions, and matrix"),
    ("roles:manage", "Roles & Permissions", "Create, edit, and assign roles and permissions"),

    # Users
    ("users:read", "Users", "View tenant users and assigned roles"),
    ("users:manage", "Users", "Invite, update, and manage tenant team members"),

    # Activity Logs
    ("activity_logs:read", "Activity Logs", "View audit trail and entity mutation logs"),
    ("activity_logs:export", "Activity Logs", "Export activity logs to CSV or JSON"),

    # Cloud Connectors
    ("connectors:read", "Cloud Connectors", "View cloud connectors, integrations, and connection status"),
    ("connectors:manage", "Cloud Connectors", "Connect, configure, reconnect, and refresh cloud connectors"),
    ("connectors:delete", "Cloud Connectors", "Disconnect cloud integrations and delete stored credentials"),
]

DEFAULT_ROLES_CONFIG = {
    "admin": {
        "description": (
            "Full administrative control within the workspace: projects, agents, "
            "knowledge base, users, roles, and media."
        ),
        "is_protected": True,
        "permissions": [p[0] for p in CANONICAL_PERMISSIONS],  # All permissions
    },
    "developer": {
        "description": "Builds, edits, tests, and deploys agents, knowledge base, executions, and media.",
        "is_protected": False,
        "permissions": [
            "knowledge_base:read", "knowledge_base:manage", "knowledge_base:query",
            "agents:read", "agents:create", "agents:update", "agents:delete", "agents:deploy",
            "projects:read", "projects:create", "projects:update",
            "executions:read", "executions:run", "executions:review",
            "media:read", "media:upload",
            "roles:read", "users:read", "activity_logs:read",
            "connectors:read", "connectors:manage",
        ],
    },
    "project_manager": {
        "description": (
            "Manages projects, monitors agents, triggers executions, "
            "queries knowledge base, and invites team members."
        ),
        "is_protected": False,
        "permissions": [
            "knowledge_base:read", "knowledge_base:query",
            "agents:read",
            "projects:read", "projects:create", "projects:update",
            "executions:read", "executions:run", "executions:review",
            "media:read", "media:upload",
            "roles:read", "users:read", "users:manage", "activity_logs:read",
            "connectors:read",
        ],
    },
    "reviewer": {
        "description": "Read-only access across projects, agents, execution traces, and knowledge base retrieval.",
        "is_protected": False,
        "permissions": [
            "knowledge_base:read", "knowledge_base:query",
            "agents:read",
            "projects:read",
            "executions:read", "executions:review",
            "media:read",
            "activity_logs:read",
            "connectors:read",
        ],
    },
}


class RolePermissionSeeder:
    @classmethod
    async def seed(cls, db: AsyncSession) -> None:
        """
        Seeds canonical permissions, standard roles, role_has_permissions,
        and assigns default roles to unassigned users in a tenant database.
        """
        # 1. Seed canonical permissions
        perm_map: dict[str, Permission] = {}
        for name, module, description in CANONICAL_PERMISSIONS:
            stmt = select(Permission).where(Permission.name == name)
            perm = (await db.execute(stmt)).scalar_one_or_none()
            if not perm:
                perm = Permission(
                    id=uuid.uuid4(),
                    name=name,
                    guard_name="web",
                    module=module,
                    display_name=name.replace(":", " ").replace("_", " ").title(),
                    description=description,
                )
                db.add(perm)
                await db.flush()
            perm_map[name] = perm

        # 2. Seed default roles
        role_map: dict[str, Role] = {}
        for role_name, config in DEFAULT_ROLES_CONFIG.items():
            stmt = select(Role).where(Role.name == role_name)
            role = (await db.execute(stmt)).scalar_one_or_none()
            if not role:
                role = Role(
                    id=uuid.uuid4(),
                    name=role_name,
                    guard_name="web",
                    description=config["description"],
                    is_protected=config["is_protected"],
                )
                db.add(role)
                await db.flush()
            role_map[role_name] = role

            # Sync permissions for this role
            target_perm_ids = {perm_map[pname].id for pname in config["permissions"] if pname in perm_map}
            existing_pids_stmt = select(RoleHasPermission.permission_id).where(
                RoleHasPermission.role_id == role.id
            )
            existing_pids = set((await db.execute(existing_pids_stmt)).scalars().all())

            to_add = target_perm_ids - existing_pids
            for pid in to_add:
                db.add(RoleHasPermission(role_id=role.id, permission_id=pid))

        await db.flush()

        # 3. Assign admin role to any existing tenant users who lack a role
        admin_role = role_map.get("admin")
        if admin_role:
            users_stmt = select(TenantUser).where(TenantUser.deleted_at.is_(None))
            users = (await db.execute(users_stmt)).scalars().all()
            for u in users:
                check_stmt = select(ModelHasRole).where(
                    ModelHasRole.model_id == u.id,
                    ModelHasRole.model_type == "User",
                )
                has_role = (await db.execute(check_stmt)).scalars().first()
                if not has_role:
                    db.add(ModelHasRole(role_id=admin_role.id, model_type="User", model_id=u.id))
                    logger.info(f"Assigned 'admin' role to user {u.email} ({u.id})")

        await db.commit()
