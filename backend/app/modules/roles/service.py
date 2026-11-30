import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import hash_password
from app.modules.roles.models import (
    ModelHasRole,
    Permission,
    Role,
    RoleHasPermission,
)
from app.modules.roles.repositories import RoleRepository, TenantUserRepository
from app.modules.roles.schemas import (
    RoleCreate,
    RoleUpdate,
    TenantUserCreate,
    TenantUserUpdate,
)
from app.modules.tenants.tenant_models import TenantUser

logger = logging.getLogger(__name__)

_role_repo = RoleRepository()
_tenant_user_repo = TenantUserRepository()


class RoleService:
    """Application service for role and permission operations.

    Delegates data access to RoleRepository and TenantUserRepository.
    Business logic (validation, orchestration, authorization rules) lives here.
    """
    @classmethod
    async def list_roles(
        cls,
        db: AsyncSession,
        search: str | None = None,
        role_type: str | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """List roles with optional search and type filtering.

        Args:
            db: Async database session.
            search: Optional substring to match against role name.
            role_type: Optional filter ("protected" or "custom").
            skip: Number of records to offset.
            limit: Maximum number of records to return.

        Returns:
            List of role dictionaries with permission and user counts.
        """
        roles = await _role_repo.list_with_permissions(db)

        if search:
            roles = [r for r in roles if search.lower() in (r.name or "").lower()]
        if role_type == "protected":
            roles = [r for r in roles if r.is_protected]
        elif role_type == "custom":
            roles = [r for r in roles if not r.is_protected]

        roles = roles[skip : skip + limit]

        results = []
        for r in roles:
            u_count = await cls._count_users_with_role(db, r.id)
            results.append({
                "id": r.id,
                "name": r.name,
                "guard_name": r.guard_name,
                "description": r.description,
                "is_protected": r.is_protected,
                "permissions": r.permissions,
                "permissions_count": len(r.permissions or []),
                "users_count": u_count,
                "created_at": r.created_at,
                "updated_at": r.updated_at,
            })
        return results

    @classmethod
    async def _count_users_with_role(
        cls,
        db: AsyncSession,
        role_id: uuid.UUID,
    ) -> int:
        """Count users assigned to a role.

        Args:
            db: Async database session.
            role_id: UUID of the role.

        Returns:
            Number of users with this role.
        """
        stmt = select(func.count()).select_from(ModelHasRole).where(
            ModelHasRole.role_id == role_id,
            ModelHasRole.model_type == "User",
        )
        return int((await db.execute(stmt)).scalar() or 0)

    @classmethod
    async def get_role(cls, db: AsyncSession, role_id: uuid.UUID) -> dict[str, Any]:
        """Retrieve a single role by ID with its permissions.

        Args:
            db: Async database session.
            role_id: UUID of the role to fetch.

        Returns:
            Role dictionary with permissions and user count.

        Raises:
            HTTPException: 404 if the role is not found.
        """
        role = await _role_repo.get_by_id(db, role_id)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Role not found",
            )

        u_count = await cls._count_users_with_role(db, role_id)
        return {
            "id": role.id,
            "name": role.name,
            "guard_name": role.guard_name,
            "description": role.description,
            "is_protected": role.is_protected,
            "permissions": role.permissions,
            "permissions_count": len(role.permissions or []),
            "users_count": u_count,
            "created_at": role.created_at,
            "updated_at": role.updated_at,
        }

    @classmethod
    async def create_role(cls, db: AsyncSession, data: RoleCreate) -> Role:
        """Create a new role with optional permission assignments.

        Args:
            db: Async database session.
            data: Role creation payload.

        Returns:
            Created Role instance with permissions loaded.

        Raises:
            HTTPException: 400 if a role with the same name already exists.
        """
        existing = await _role_repo.get_by_name(db, data.name)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Role with name '{data.name}' already exists",
            )

        role = Role(
            id=uuid.uuid4(),
            name=data.name,
            guard_name=data.guard_name,
            description=data.description,
            is_protected=False,
        )
        db.add(role)
        await db.flush()

        if data.permissions:
            for pid in data.permissions:
                db.add(RoleHasPermission(role_id=role.id, permission_id=pid))

        await db.commit()

        # Reload with permissions
        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .where(Role.id == role.id)
        )
        return (await db.execute(stmt)).scalar_one()

    @classmethod
    async def update_role(cls, db: AsyncSession, role_id: uuid.UUID, data: RoleUpdate) -> Role:
        """Update an existing role's name, description, or permissions.

        Args:
            db: Async database session.
            role_id: UUID of the role to update.
            data: Role update payload.

        Returns:
            Updated Role instance.

        Raises:
            HTTPException: 404 if role not found.
            HTTPException: 403 if the role is protected.
            HTTPException: 400 if the new name conflicts with an existing role.
        """
        role = await _role_repo.get_by_id(db, role_id)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Role not found",
            )

        if role.is_protected:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="System protected roles cannot be modified.",
            )

        if data.name and data.name != role.name:
            existing = await _role_repo.get_by_name(db, data.name)
            if existing and existing.id != role_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Role with name '{data.name}' already exists",
                )
            role.name = data.name

        if data.description is not None:
            role.description = data.description

        if data.permissions is not None:
            # Sync permissions
            del_stmt = select(RoleHasPermission).where(RoleHasPermission.role_id == role.id)
            existing_rhps = (await db.execute(del_stmt)).scalars().all()
            for rhp in existing_rhps:
                await db.delete(rhp)

            for pid in data.permissions:
                db.add(RoleHasPermission(role_id=role.id, permission_id=pid))

        await db.commit()
        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .where(Role.id == role_id)
        )
        return (await db.execute(stmt)).scalar_one()

    @classmethod
    async def delete_role(cls, db: AsyncSession, role_id: uuid.UUID) -> None:
        """Soft-delete a role.

        Args:
            db: Async database session.
            role_id: UUID of the role to delete.

        Raises:
            HTTPException: 404 if role not found.
            HTTPException: 400 if the role is protected.
        """
        role = await _role_repo.get_by_id(db, role_id)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Role not found",
            )

        if role.is_protected:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="System protected roles cannot be deleted.",
            )

        await _role_repo.soft_delete(db, role_id)
        await db.commit()

    @classmethod
    async def list_permissions(cls, db: AsyncSession) -> list[Permission]:
        """List all permissions ordered by module and name.

        Args:
            db: Async database session.

        Returns:
            List of Permission instances.
        """
        stmt = select(Permission).order_by(Permission.module.asc(), Permission.name.asc())
        return list((await db.execute(stmt)).scalars().all())

    @classmethod
    async def get_grouped_permissions(
        cls,
        db: AsyncSession,
    ) -> dict[str, dict[str, list[dict[str, Any]]]]:
        """Group permissions by module and category for the UI matrix.

        Args:
            db: Async database session.

        Returns:
            Nested dict: {module: {group: [permission dicts]}}.
        """
        perms = await cls.list_permissions(db)
        grouped: dict[str, dict[str, list[dict[str, Any]]]] = {}

        for p in perms:
            mod = p.module
            if mod not in grouped:
                grouped[mod] = {}

            # Derive category/group from permission name prefix or entity
            parts = p.name.split(":")
            group = parts[0].replace("_", " ").title() if len(parts) > 1 else "General"

            if group not in grouped[mod]:
                grouped[mod][group] = []

            grouped[mod][group].append({
                "id": str(p.id),
                "uuid": str(p.id),
                "name": p.name,
                "guard_name": p.guard_name,
                "module": p.module,
                "group": group,
                "display_name": p.display_name or p.name,
                "description": p.description,
            })

        return grouped


class TenantUserService:
    """Application service for tenant user operations.

    Delegates data access to TenantUserRepository.
    Business logic (validation, password hashing, role syncing) lives here.
    """

    @classmethod
    async def list_users(
        cls,
        db: AsyncSession,
        search: str | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """List tenant users with optional search, eagerly loading roles and permissions.

        Args:
            db: Async database session.
            search: Optional substring to match against email or full name.
            skip: Number of records to offset.
            limit: Maximum number of records to return.

        Returns:
            List of user dictionaries with roles and permissions.
        """
        users = await _tenant_user_repo.list_with_roles_and_permissions(db)

        if search:
            term = search.lower()
            users = [
                u
                for u in users
                if term in (u.email or "").lower() or term in (u.full_name or "").lower()
            ]

        users = users[skip : skip + limit]

        results = []
        for u in users:
            perms = set()
            for r in u.roles or []:
                for p in r.permissions or []:
                    perms.add(p.name)
            for p in u.direct_permissions or []:
                perms.add(p.name)

            results.append({
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "is_active": u.is_active,
                "roles": u.roles,
                "permissions": sorted(perms),
                "created_at": u.created_at,
                "updated_at": u.updated_at,
            })
        return results

    @classmethod
    async def get_user(cls, db: AsyncSession, user_id: uuid.UUID) -> dict[str, Any]:
        """Retrieve a single tenant user by ID with roles and permissions.

        Args:
            db: Async database session.
            user_id: UUID of the user to fetch.

        Returns:
            User dictionary with roles and permissions.

        Raises:
            HTTPException: 404 if the user is not found.
        """
        user = await _tenant_user_repo.get_by_id(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )

        perms = set()
        for r in user.roles or []:
            for p in r.permissions or []:
                perms.add(p.name)
        for p in user.direct_permissions or []:
            perms.add(p.name)

        return {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "is_active": user.is_active,
            "roles": user.roles,
            "permissions": sorted(perms),
            "created_at": user.created_at,
            "updated_at": user.updated_at,
        }

    @classmethod
    async def create_user(cls, db: AsyncSession, data: TenantUserCreate) -> dict[str, Any]:
        """Create a new tenant user with optional role assignments.

        Args:
            db: Async database session.
            data: User creation payload.

        Returns:
            Serialized user dictionary.

        Raises:
            HTTPException: 400 if a user with the same email already exists.
        """
        existing = await _tenant_user_repo.get_by_email(db, data.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"User with email '{data.email}' already exists",
            )

        u = TenantUser(
            id=uuid.uuid4(),
            email=data.email.lower().strip(),
            full_name=data.full_name.strip(),
            hashed_password=hash_password(data.password),
            is_active=True,
        )
        db.add(u)
        await db.flush()

        for rid in data.role_ids:
            db.add(ModelHasRole(role_id=rid, model_type="User", model_id=u.id))

        await db.commit()
        return await cls.get_user(db, u.id)

    @classmethod
    async def update_user(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        data: TenantUserUpdate,
    ) -> dict[str, Any]:
        """Update an existing tenant user's profile and role assignments.

        Args:
            db: Async database session.
            user_id: UUID of the user to update.
            data: User update payload.

        Returns:
            Serialized user dictionary.

        Raises:
            HTTPException: 404 if user not found.
            HTTPException: 400 if the new email conflicts with an existing user.
        """
        user = await _tenant_user_repo.get_by_id(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )

        if data.email and data.email.lower().strip() != user.email:
            existing = await _tenant_user_repo.get_by_email(db, data.email)
            if existing and existing.id != user_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"User with email '{data.email}' already exists",
                )
            user.email = data.email.lower().strip()

        if data.full_name is not None:
            user.full_name = data.full_name.strip()

        if data.is_active is not None:
            user.is_active = data.is_active

        if data.password:
            user.hashed_password = hash_password(data.password)

        if data.role_ids is not None:
            # Sync roles in model_has_roles
            del_stmt = select(ModelHasRole).where(
                ModelHasRole.model_id == user.id,
                ModelHasRole.model_type == "User",
            )
            existing_mrs = (await db.execute(del_stmt)).scalars().all()
            for mr in existing_mrs:
                await db.delete(mr)

            for rid in data.role_ids:
                db.add(ModelHasRole(role_id=rid, model_type="User", model_id=user.id))

        await db.commit()
        return await cls.get_user(db, user.id)

    @classmethod
    async def delete_user(cls, db: AsyncSession, user_id: uuid.UUID) -> None:
        """Soft-delete a tenant user.

        Args:
            db: Async database session.
            user_id: UUID of the user to delete.

        Raises:
            HTTPException: 404 if user not found.
        """
        user = await _tenant_user_repo.get_by_id(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )

        user.deleted_at = datetime.now(UTC)
        user.is_active = False
        await db.commit()
