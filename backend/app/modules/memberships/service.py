import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import hash_password, verify_password
from app.modules.memberships.models import PasswordResetToken, User
from app.modules.memberships.schemas import UserCreate
from app.modules.roles.landlord_models import LandlordModelHasRole, LandlordRole
from app.modules.tenants.models import TenantOwner


class UserService:
    @staticmethod
    def _hash_token(token: str) -> str:
        return hashlib.sha256(token.encode("utf-8")).hexdigest()

    @staticmethod
    async def get_by_email(db: AsyncSession, email: str) -> User | None:
        stmt = (
            select(User)
            .options(
                selectinload(User.roles).selectinload(LandlordRole.permissions),
                selectinload(User.tenant_ownerships).selectinload(TenantOwner.tenant),
            )
            .where(User.email == email.lower(), User.deleted_at.is_(None))
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def get_by_id(db: AsyncSession, user_id: uuid.UUID) -> User | None:
        stmt = (
            select(User)
            .options(
                selectinload(User.roles).selectinload(LandlordRole.permissions),
                selectinload(User.tenant_ownerships).selectinload(TenantOwner.tenant),
            )
            .where(User.id == user_id, User.deleted_at.is_(None))
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def create(db: AsyncSession, data: UserCreate, is_super_admin: bool = False) -> User:
        user = User(
            email=data.email.lower(),
            full_name=data.full_name,
            hashed_password=hash_password(data.password),
        )
        db.add(user)
        await db.flush()

        if is_super_admin:
            role_obj = (
                await db.execute(select(LandlordRole).where(LandlordRole.name == "super_admin"))
            ).scalar_one_or_none()
            if role_obj:
                db.add(
                    LandlordModelHasRole(
                        role_id=role_obj.id,
                        model_type="User",
                        model_id=user.id,
                    )
                )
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

    @staticmethod
    async def create_password_reset_token(
        db: AsyncSession, user_id: uuid.UUID, expires_minutes: int = 60
    ) -> str:
        raw_token = secrets.token_urlsafe(32)
        token_hash = UserService._hash_token(raw_token)
        expires_at = datetime.now(UTC) + timedelta(minutes=expires_minutes)

        reset_token = PasswordResetToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        db.add(reset_token)
        await db.commit()
        return raw_token

    @staticmethod
    async def validate_password_reset_token(
        db: AsyncSession, token: str
    ) -> tuple[bool, User | None, PasswordResetToken | None, str | None]:
        token_hash = UserService._hash_token(token.strip())
        stmt = (
            select(PasswordResetToken)
            .options(selectinload(PasswordResetToken.user))
            .where(PasswordResetToken.token_hash == token_hash)
        )
        result = await db.execute(stmt)
        prt = result.scalar_one_or_none()

        if not prt:
            return False, None, None, "Invalid or expired reset link."

        if prt.used_at is not None:
            return False, None, prt, "This reset link has already been used."

        now = datetime.now(UTC)
        if prt.expires_at.tzinfo is None:
            # Handle naive datetime from some DB drivers
            prt_expires = prt.expires_at.replace(tzinfo=UTC)
        else:
            prt_expires = prt.expires_at

        if prt_expires < now:
            return False, None, prt, "This reset link has expired. Please request a new one."

        return True, prt.user, prt, None

    @staticmethod
    async def reset_password_with_token(
        db: AsyncSession, token: str, new_password: str
    ) -> tuple[bool, str]:
        valid, user, prt, err_msg = await UserService.validate_password_reset_token(db, token)
        if not valid or not user or not prt:
            return False, err_msg or "Invalid reset token."

        user.hashed_password = hash_password(new_password)
        prt.used_at = datetime.now(UTC)
        await db.commit()
        return True, "Password reset successfully."

class TenantOwnerService:
    """
    Service managing platform user associations to tenant organizations.
    """
    @staticmethod
    async def add_owner(
        db: AsyncSession,
        user_id: uuid.UUID,
        tenant_id: uuid.UUID,
        role: str = "owner",
        permissions_override: dict[str, Any] | None = None,
        status: str = "active",
    ) -> TenantOwner:
        owner = TenantOwner(
            user_id=user_id,
            tenant_id=tenant_id,
            role=role,
            status=status,
            permissions_override=permissions_override,
        )
        db.add(owner)
        await db.flush()
        await db.refresh(owner)
        return owner

    @staticmethod
    async def get_owner(
        db: AsyncSession, user_id: uuid.UUID, tenant_id: uuid.UUID
    ) -> TenantOwner | None:
        stmt = select(TenantOwner).where(
            TenantOwner.user_id == user_id,
            TenantOwner.tenant_id == tenant_id,
            TenantOwner.deleted_at.is_(None),
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    # Backward compatibility aliases
    add_member = add_owner
    get_membership = get_owner


# Backward compatibility alias
MembershipService = TenantOwnerService
