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
from app.modules.memberships.repositories import TenantOwnerRepository, UserRepository
from app.modules.memberships.schemas import UserCreate
from app.modules.roles.landlord_models import LandlordModelHasRole, LandlordRole
from app.modules.tenants.models import TenantOwner

_user_repo = UserRepository()
_tenant_owner_repo = TenantOwnerRepository()


class UserService:
    """Application service for landlord user operations.

    Delegates data access to UserRepository.
    Business logic (authentication, password reset, role assignment) lives here.
    """

    @staticmethod
    def _hash_token(token: str) -> str:
        """Hash a plain-text token using SHA-256.

        Args:
            token: Raw token string.

        Returns:
            Hex-encoded SHA-256 hash.
        """
        return hashlib.sha256(token.encode("utf-8")).hexdigest()

    @classmethod
    async def get_by_email(
        cls,
        db: AsyncSession,
        email: str,
    ) -> User | None:
        """Retrieve a user by email with roles and tenant ownerships loaded.

        Args:
            db: Async database session.
            email: Email address to look up.

        Returns:
            User instance if found, None otherwise.
        """
        return await _user_repo.get_by_email_with_roles(db, email)

    @classmethod
    async def get_by_id(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
    ) -> User | None:
        """Retrieve a user by ID.

        Args:
            db: Async database session.
            user_id: UUID of the user to fetch.

        Returns:
            User instance if found, None otherwise.
        """
        return await _user_repo.get_by_id(db, user_id)

    @classmethod
    async def create(
        cls,
        db: AsyncSession,
        data: UserCreate,
        is_super_admin: bool = False,
    ) -> User:
        """Create a new landlord user with optional super admin role assignment.

        Args:
            db: Async database session.
            data: User creation payload.
            is_super_admin: Whether to assign the super_admin role.

        Returns:
            Created User instance.
        """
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

    @classmethod
    async def authenticate(
        cls,
        db: AsyncSession,
        email: str,
        password: str,
    ) -> User | None:
        """Authenticate a user by email and password.

        Args:
            db: Async database session.
            email: User's email address.
            password: Plain-text password to verify.

        Returns:
            User instance if authentication succeeds, None otherwise.
        """
        user = await cls.get_by_email(db, email)
        if not user or not user.is_active:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user

    @classmethod
    async def create_password_reset_token(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        expires_minutes: int = 60,
    ) -> str:
        """Create a password reset token for a user.

        Args:
            db: Async database session.
            user_id: UUID of the user.
            expires_minutes: Token validity in minutes.

        Returns:
            Raw (unhashed) reset token to send to the user.
        """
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

    @classmethod
    async def validate_password_reset_token(
        cls,
        db: AsyncSession,
        token: str,
    ) -> tuple[bool, User | None, PasswordResetToken | None, str | None]:
        """Validate a password reset token.

        Args:
            db: Async database session.
            token: Raw reset token string.

        Returns:
            Tuple of (is_valid, user, token_record, error_message).
        """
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

    @classmethod
    async def reset_password_with_token(
        cls,
        db: AsyncSession,
        token: str,
        new_password: str,
    ) -> tuple[bool, str]:
        """Reset a user's password using a valid reset token.

        Args:
            db: Async database session.
            token: Raw reset token string.
            new_password: New plain-text password.

        Returns:
            Tuple of (success, message).
        """
        valid, user, prt, err_msg = await cls.validate_password_reset_token(db, token)
        if not valid or not user or not prt:
            return False, err_msg or "Invalid reset token."

        user.hashed_password = hash_password(new_password)
        prt.used_at = datetime.now(UTC)
        await db.commit()
        return True, "Password reset successfully."

class TenantOwnerService:
    """Service managing platform user associations to tenant organizations.

    Delegates data access to TenantOwnerRepository.
    """

    @classmethod
    async def add_owner(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        tenant_id: uuid.UUID,
        role: str = "owner",
        permissions_override: dict[str, Any] | None = None,
        status: str = "active",
    ) -> TenantOwner:
        """Associate a user with a tenant as an owner.

        Args:
            db: Async database session.
            user_id: UUID of the user.
            tenant_id: UUID of the tenant.
            role: Owner role within the tenant.
            permissions_override: Optional permission overrides.
            status: Ownership status.

        Returns:
            Created TenantOwner instance.
        """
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

    @classmethod
    async def get_owner(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        tenant_id: uuid.UUID,
    ) -> TenantOwner | None:
        """Retrieve an active tenant owner association by user and tenant.

        Args:
            db: Async database session.
            user_id: UUID of the user.
            tenant_id: UUID of the tenant.

        Returns:
            TenantOwner instance if found, None otherwise.
        """
        return await _tenant_owner_repo.get_owner(db, user_id, tenant_id)

    # Backward compatibility aliases
    add_member = add_owner
    get_membership = get_owner


# Backward compatibility alias
MembershipService = TenantOwnerService
