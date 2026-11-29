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
from app.modules.roles.schemas import (
    RoleCreate,
    RoleUpdate,
    TenantUserCreate,
    TenantUserUpdate,
)
from app.modules.tenants.tenant_models import TenantUser

logger = logging.getLogger(__name__)


class RoleService:
    @classmethod
    async def list_roles(
        cls,
        db: AsyncSession,
        search: str | None = None,
        role_type: str | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .where(Role.deleted_at.is_(None))
            .order_by(Role.created_at.desc())
        )
        if search:
            stmt = stmt.where(Role.name.ilike(f"%{search}%"))
        if role_type == "protected":
            stmt = stmt.where(Role.is_protected.is_(True))
        elif role_type == "custom":
            stmt = stmt.where(Role.is_protected.is_(False))

        roles = (await db.execute(stmt.offset(skip).limit(limit))).scalars().all()

        results = []
        for r in roles:
            # Query count of users with this role
            user_count_stmt = select(func.count()).select_from(ModelHasRole).where(
                ModelHasRole.role_id == r.id,
                ModelHasRole.model_type == "User",
            )
            u_count = (await db.execute(user_count_stmt)).scalar() or 0

            results.append({
                "id": r.id,
                "name": r.name,
                "guard_name": r.guard_name,
                "description": r.description,
                "is_protected": r.is_protected,
                "permissions": r.permissions,
                "permissions_count": len(r.permissions),
                "users_count": u_count,
                "created_at": r.created_at,
                "updated_at": r.updated_at,
            })
        return results

    @classmethod
    async def get_role(cls, db: AsyncSession, role_id: uuid.UUID) -> dict[str, Any]:
        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .where(Role.id == role_id, Role.deleted_at.is_(None))
        )
        role = (await db.execute(stmt)).scalar_one_or_none()
        if not role:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")

        user_count_stmt = select(func.count()).select_from(ModelHasRole).where(
            ModelHasRole.role_id == role.id,
            ModelHasRole.model_type == "User",
        )
        u_count = (await db.execute(user_count_stmt)).scalar() or 0

        return {
            "id": role.id,
            "name": role.name,
            "guard_name": role.guard_name,
            "description": role.description,
            "is_protected": role.is_protected,
            "permissions": role.permissions,
            "permissions_count": len(role.permissions),
            "users_count": u_count,
            "created_at": role.created_at,
            "updated_at": role.updated_at,
        }

    @classmethod
    async def create_role(cls, db: AsyncSession, data: RoleCreate) -> Role:
        # Check uniqueness
        existing_stmt = select(Role).where(Role.name == data.name, Role.deleted_at.is_(None))
        if (await db.execute(existing_stmt)).scalar_one_or_none():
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
        stmt = (
            select(Role)
            .options(selectinload(Role.permissions))
            .where(Role.id == role_id, Role.deleted_at.is_(None))
        )
        role = (await db.execute(stmt)).scalar_one_or_none()
        if not role:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")

        if role.is_protected:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="System protected roles cannot be modified.",
            )

        if data.name and data.name != role.name:
            existing_stmt = select(Role).where(
                Role.name == data.name,
                Role.id != role_id,
                Role.deleted_at.is_(None),
            )
            if (await db.execute(existing_stmt)).scalar_one_or_none():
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
        return (await db.execute(stmt)).scalar_one()

    @classmethod
    async def delete_role(cls, db: AsyncSession, role_id: uuid.UUID) -> None:
        stmt = select(Role).where(Role.id == role_id, Role.deleted_at.is_(None))
        role = (await db.execute(stmt)).scalar_one_or_none()
        if not role:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")

        if role.is_protected:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="System protected roles cannot be deleted.",
            )

        # Soft delete
        role.deleted_at = datetime.now(UTC)
        await db.commit()

    @classmethod
    async def list_permissions(cls, db: AsyncSession) -> list[Permission]:
        stmt = select(Permission).order_by(Permission.module.asc(), Permission.name.asc())
        return list((await db.execute(stmt)).scalars().all())

    @classmethod
    async def get_grouped_permissions(cls, db: AsyncSession) -> dict[str, dict[str, list[dict[str, Any]]]]:
        """
        Groups permissions by module PermissionMatrix schema:
        Record<module, Record<group, list[Permission]>>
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
    @classmethod
    async def list_users(
        cls,
        db: AsyncSession,
        search: str | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        stmt = (
            select(TenantUser)
            .options(
                selectinload(TenantUser.roles).selectinload(Role.permissions),
                selectinload(TenantUser.direct_permissions),
            )
            .where(TenantUser.deleted_at.is_(None))
            .order_by(TenantUser.created_at.desc())
        )
        if search:
            stmt = stmt.where(
                (TenantUser.email.ilike(f"%{search}%")) | (TenantUser.full_name.ilike(f"%{search}%"))
            )

        users = (await db.execute(stmt.offset(skip).limit(limit))).scalars().all()
        results = []
        for u in users:
            perms = set()
            for r in u.roles:
                for p in r.permissions:
                    perms.add(p.name)
            for p in u.direct_permissions:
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
        stmt = (
            select(TenantUser)
            .options(
                selectinload(TenantUser.roles).selectinload(Role.permissions),
                selectinload(TenantUser.direct_permissions),
            )
            .where(TenantUser.id == user_id, TenantUser.deleted_at.is_(None))
        )
        u = (await db.execute(stmt)).scalar_one_or_none()
        if not u:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        perms = set()
        for r in u.roles:
            for p in r.permissions:
                perms.add(p.name)
        for p in u.direct_permissions:
            perms.add(p.name)

        return {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "is_active": u.is_active,
            "roles": u.roles,
            "permissions": sorted(perms),
            "created_at": u.created_at,
            "updated_at": u.updated_at,
        }

    @classmethod
    async def create_user(cls, db: AsyncSession, data: TenantUserCreate) -> dict[str, Any]:
        existing_stmt = select(TenantUser).where(
            TenantUser.email == data.email.lower().strip(),
            TenantUser.deleted_at.is_(None),
        )
        if (await db.execute(existing_stmt)).scalar_one_or_none():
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
    async def update_user(cls, db: AsyncSession, user_id: uuid.UUID, data: TenantUserUpdate) -> dict[str, Any]:
        stmt = (
            select(TenantUser)
            .where(TenantUser.id == user_id, TenantUser.deleted_at.is_(None))
        )
        u = (await db.execute(stmt)).scalar_one_or_none()
        if not u:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        if data.email and data.email.lower().strip() != u.email:
            existing_stmt = select(TenantUser).where(
                TenantUser.email == data.email.lower().strip(),
                TenantUser.id != user_id,
                TenantUser.deleted_at.is_(None),
            )
            if (await db.execute(existing_stmt)).scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"User with email '{data.email}' already exists",
                )
            u.email = data.email.lower().strip()

        if data.full_name is not None:
            u.full_name = data.full_name.strip()

        if data.is_active is not None:
            u.is_active = data.is_active

        if data.password:
            u.hashed_password = hash_password(data.password)

        if data.role_ids is not None:
            # Sync roles in model_has_roles
            del_stmt = select(ModelHasRole).where(
                ModelHasRole.model_id == u.id,
                ModelHasRole.model_type == "User",
            )
            existing_mrs = (await db.execute(del_stmt)).scalars().all()
            for mr in existing_mrs:
                await db.delete(mr)

            for rid in data.role_ids:
                db.add(ModelHasRole(role_id=rid, model_type="User", model_id=u.id))

        await db.commit()
        return await cls.get_user(db, u.id)

    @classmethod
    async def delete_user(cls, db: AsyncSession, user_id: uuid.UUID) -> None:
        stmt = select(TenantUser).where(TenantUser.id == user_id, TenantUser.deleted_at.is_(None))
        u = (await db.execute(stmt)).scalar_one_or_none()
        if not u:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        u.deleted_at = datetime.now(UTC)
        u.is_active = False
        await db.commit()
