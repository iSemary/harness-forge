import logging
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.memberships.models import User
from app.modules.roles.landlord_models import (
    LandlordModelHasRole,
    LandlordPermission,
    LandlordRole,
    LandlordRoleHasPermission,
)

logger = logging.getLogger(__name__)

LANDLORD_CANONICAL_PERMISSIONS = [
    # Tenants
    ("tenants:read", "Tenants", "View registered tenants, databases, and plans"),
    ("tenants:create", "Tenants", "Provision new tenant organizations and databases"),
    ("tenants:update", "Tenants", "Update tenant settings, plans, and statuses"),
    ("tenants:delete", "Tenants", "Suspend or delete tenant organizations"),

    # AI Models (Global catalog)
    ("models:read", "AI Models", "View global AI model registry and pricing"),
    ("models:manage", "AI Models", "Create, update, and toggle AI model definitions"),

    # Localization (Global translations)
    ("localization:read", "Localization", "View languages, translations, and catalogs"),
    ("localization:manage", "Localization", "Add and edit languages and translation strings"),

    # Global Activity Logs
    ("activity_logs:read", "Activity Logs", "View global platform audit trails across tenants"),
    ("activity_logs:export", "Activity Logs", "Export platform activity logs"),

    # Users
    ("users:read", "Users", "View global platform users and workspace owners"),
    ("users:manage", "Users", "Manage global platform users and assignments"),

    # Roles & Permissions
    ("roles:read", "Roles & Permissions", "View landlord platform roles and permissions"),
    ("roles:manage", "Roles & Permissions", "Create and assign landlord platform roles"),
]

DEFAULT_LANDLORD_ROLES = {
    "super_admin": {
        "description": (
            "Full unconstrained administrative authority across the entire platform "
            "and all tenant workspaces."
        ),
        "is_protected": True,
        "permissions": [p[0] for p in LANDLORD_CANONICAL_PERMISSIONS],
    },
    "admin": {
        "description": "Administrative authority over tenants, users, and platform settings.",
        "is_protected": True,
        "permissions": [
            "tenants:read", "tenants:create", "tenants:update",
            "models:read", "models:manage",
            "localization:read", "localization:manage",
            "activity_logs:read", "users:read", "users:manage", "roles:read",
        ],
    },
    "support": {
        "description": "Support staff with read access to tenants, models, and audit logs.",
        "is_protected": False,
        "permissions": [
            "tenants:read",
            "models:read",
            "localization:read",
            "activity_logs:read",
            "users:read",
        ],
    },
    "viewer": {
        "description": "Read-only access to platform overview and public registries.",
        "is_protected": False,
        "permissions": [
            "tenants:read",
            "models:read",
            "localization:read",
        ],
    },
}


class LandlordRolePermissionSeeder:
    @classmethod
    async def seed(cls, db: AsyncSession) -> None:
        """
        Seeds canonical permissions, standard roles, and role_has_permissions
        in the Landlord control plane database.
        """
        # 1. Seed canonical permissions
        perm_map: dict[str, LandlordPermission] = {}
        for name, module, description in LANDLORD_CANONICAL_PERMISSIONS:
            stmt = select(LandlordPermission).where(LandlordPermission.name == name)
            perm = (await db.execute(stmt)).scalar_one_or_none()
            if not perm:
                perm = LandlordPermission(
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
        role_map: dict[str, LandlordRole] = {}
        for role_name, config in DEFAULT_LANDLORD_ROLES.items():
            stmt = select(LandlordRole).where(LandlordRole.name == role_name)
            role = (await db.execute(stmt)).scalar_one_or_none()
            if not role:
                role = LandlordRole(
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
            existing_pids_stmt = select(LandlordRoleHasPermission.permission_id).where(
                LandlordRoleHasPermission.role_id == role.id
            )
            existing_pids = set((await db.execute(existing_pids_stmt)).scalars().all())

            to_add = target_perm_ids - existing_pids
            for pid in to_add:
                db.add(LandlordRoleHasPermission(role_id=role.id, permission_id=pid))

        await db.flush()

        # 3. Ensure super_admin role is assigned to admin@harness-forge.test if present
        super_admin_role = role_map.get("super_admin")
        if super_admin_role:
            admin_stmt = select(User).where(User.email == "admin@harness-forge.test")
            admin_user = (await db.execute(admin_stmt)).scalar_one_or_none()
            if admin_user:
                check_mr = (
                    await db.execute(
                        select(LandlordModelHasRole).where(
                            LandlordModelHasRole.role_id == super_admin_role.id,
                            LandlordModelHasRole.model_id == admin_user.id,
                            LandlordModelHasRole.model_type == "User",
                        )
                    )
                ).scalar_one_or_none()
                if not check_mr:
                    db.add(
                        LandlordModelHasRole(
                            role_id=super_admin_role.id,
                            model_type="User",
                            model_id=admin_user.id,
                        )
                    )
                    logger.info("Assigned super_admin role to admin@harness-forge.test in Landlord DB")

        await db.commit()
