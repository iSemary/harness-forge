"""
Registered domain models across Landlord, Utilities, and Tenant databases.
"""
from app.core.database import Base, LandlordBase, TenantBase, UtilitiesBase
from app.modules.agents.models import Agent
from app.modules.audit.models import ActivityLog
from app.modules.cloud_connectors.models import Connector, WorkspaceConnection
from app.modules.executions.models import Execution
from app.modules.knowledge_base.models import KBChunk, KBDocument, KnowledgeBase
from app.modules.localization.models import CatalogState, Language, Translation
from app.modules.media.models import MediaFile
from app.modules.memberships.models import Membership, PasswordResetToken, User
from app.modules.models.models import AIModel
from app.modules.notifications.models import Notification
from app.modules.playground.infrastructure.models import PlaygroundMessage, PlaygroundSession
from app.modules.projects.models import Project
from app.modules.roles.landlord_models import (
    LandlordModelHasPermission,
    LandlordModelHasRole,
    LandlordPermission,
    LandlordRole,
    LandlordRoleHasPermission,
)
from app.modules.roles.models import (
    ModelHasPermission,
    ModelHasRole,
    Permission,
    Role,
    RoleHasPermission,
)
from app.modules.tenants.models import Tenant, TenantOwner
from app.modules.tenants.tenant_models import (
    TenantActivityLog,
    TenantMediaFile,
    TenantPasswordResetToken,
    TenantUser,
)

__all__ = [
    # Bases
    "Base",
    "LandlordBase",
    "UtilitiesBase",
    "TenantBase",
    # Landlord
    "Tenant",
    "TenantOwner",
    "User",
    "Membership",  # Compatibility alias for TenantOwner
    "PasswordResetToken",
    "MediaFile",
    "ActivityLog",
    "LandlordRole",
    "LandlordPermission",
    "LandlordRoleHasPermission",
    "LandlordModelHasRole",
    "LandlordModelHasPermission",
    # Utilities
    "CatalogState",
    "Language",
    "Translation",
    "AIModel",
    "Connector",
    # Tenant
    "Role",
    "Permission",
    "RoleHasPermission",
    "ModelHasRole",
    "ModelHasPermission",
    "TenantUser",
    "TenantPasswordResetToken",
    "TenantMediaFile",
    "TenantActivityLog",
    "Project",
    "Agent",
    "Execution",
    "Notification",
    "KnowledgeBase",
    "KBDocument",
    "KBChunk",
    "PlaygroundSession",
    "PlaygroundMessage",
    "WorkspaceConnection",
]
