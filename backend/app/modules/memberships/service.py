import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import hash_password, verify_password
from app.modules.memberships.models import Membership, User
from app.modules.memberships.schemas import UserCreate
from app.security.permissions import RoleEnum


class UserService:
    @staticmethod
    async def get_by_email(db: AsyncSession, email: str) -> User | None:
        stmt = (
            select(User)
            .options(selectinload(User.memberships))
            .where(User.email == email.lower())
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def get_by_id(db: AsyncSession, user_id: uuid.UUID) -> User | None:
        stmt = (
            select(User)
            .options(selectinload(User.memberships))
            .where(User.id == user_id)
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def create(db: AsyncSession, data: UserCreate, is_super_admin: bool = False) -> User:
        user = User(
            email=data.email.lower(),
            full_name=data.full_name,
            hashed_password=hash_password(data.password),
            is_super_admin=is_super_admin,
        )
        db.add(user)
        await db.flush()
        await db.refresh(user)
        return user

    @staticmethod
    async def authenticate(
        db: AsyncSession, email: str, password: str
    ) -> User | None:
        user = await UserService.get_by_email(db, email)
        if not user or not user.is_active:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user


class MembershipService:
    @staticmethod
    async def add_member(
        db: AsyncSession,
        user_id: uuid.UUID,
        tenant_id: uuid.UUID,
        role: str = RoleEnum.REVIEWER.value,
        permissions_override: dict[str, Any] | None = None,
    ) -> Membership:
        membership = Membership(
            user_id=user_id,
            tenant_id=tenant_id,
            role=role,
            permissions_override=permissions_override,
        )
        db.add(membership)
        await db.flush()
        await db.refresh(membership)
        return membership

    @staticmethod
    async def get_membership(
        db: AsyncSession, user_id: uuid.UUID, tenant_id: uuid.UUID
    ) -> Membership | None:
        stmt = select(Membership).where(
            Membership.user_id == user_id,
            Membership.tenant_id == tenant_id,
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
