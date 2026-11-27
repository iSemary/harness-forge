import uuid

import pytest
from fastapi import Depends, FastAPI
from httpx import ASGITransport, AsyncClient

from app.security.permissions import (
    ALL_PERMISSIONS,
    Permission,
    RoleEnum,
    resolve_permissions,
)
from app.security.rbac import (
    CurrentActor,
    get_current_actor,
    public_endpoint,
    require_permission,
    require_role,
)


# 1. Unit Tests for Permissions and Role Resolution
def test_super_admin_has_all_permissions():
    perms = resolve_permissions(RoleEnum.SUPER_ADMIN, is_super_admin=True)
    assert perms == ALL_PERMISSIONS
    assert Permission.TENANTS_MANAGE in perms
    assert Permission.AGENTS_DEPLOY in perms


def test_admin_permissions():
    perms = resolve_permissions(RoleEnum.ADMIN)
    assert Permission.TENANTS_MANAGE in perms
    assert Permission.MEMBERSHIPS_MANAGE in perms
    assert Permission.PROJECTS_CREATE in perms
    assert Permission.AGENTS_DEPLOY in perms
    assert Permission.CREDENTIALS_MANAGE in perms


def test_developer_permissions():
    perms = resolve_permissions(RoleEnum.DEVELOPER)
    assert Permission.AGENTS_CREATE in perms
    assert Permission.AGENTS_DEPLOY in perms
    assert Permission.EXECUTIONS_RUN in perms
    assert Permission.CREDENTIALS_MANAGE in perms
    # Forbidden for developer
    assert Permission.TENANTS_MANAGE not in perms
    assert Permission.MEMBERSHIPS_MANAGE not in perms
    assert Permission.PROJECTS_DELETE not in perms


def test_project_manager_permissions():
    perms = resolve_permissions(RoleEnum.PROJECT_MANAGER)
    assert Permission.PROJECTS_CREATE in perms
    assert Permission.PROJECTS_DELETE in perms
    assert Permission.MEMBERSHIPS_INVITE in perms
    assert Permission.EXECUTIONS_REVIEW in perms
    # Forbidden for PM
    assert Permission.AGENTS_CREATE not in perms
    assert Permission.AGENTS_DEPLOY not in perms
    assert Permission.CREDENTIALS_MANAGE not in perms


def test_reviewer_permissions():
    perms = resolve_permissions(RoleEnum.REVIEWER)
    assert Permission.PROJECTS_READ in perms
    assert Permission.AGENTS_READ in perms
    assert Permission.EXECUTIONS_READ in perms
    assert Permission.EXECUTIONS_REVIEW in perms
    # Forbidden for reviewer
    assert Permission.PROJECTS_CREATE not in perms
    assert Permission.AGENTS_CREATE not in perms
    assert Permission.EXECUTIONS_RUN not in perms
    assert Permission.TENANTS_MANAGE not in perms


def test_permissions_override_grant_and_revoke():
    # Grant an extra permission to reviewer
    overrides = {
        "grant": ["projects:create"],
        "revoke": ["executions:review"],
    }
    perms = resolve_permissions(RoleEnum.REVIEWER, overrides=overrides)
    assert Permission.PROJECTS_CREATE in perms
    assert Permission.EXECUTIONS_REVIEW not in perms


def test_current_actor_methods():
    actor = CurrentActor(
        user_id=uuid.uuid4(),
        email="dev@harness-forge.test",
        is_super_admin=False,
        role=RoleEnum.DEVELOPER,
        tenant_id=uuid.uuid4(),
        tenant_slug="demo",
        permissions=frozenset({Permission.AGENTS_CREATE}),
    )
    assert actor.has_permission(Permission.AGENTS_CREATE) is True
    assert actor.has_permission("agents:create") is True
    assert actor.has_permission(Permission.AGENTS_DELETE) is False


# 2. Integration Tests: Protected Route Execution with Dependencies
test_app = FastAPI()

@test_app.get("/public")
@public_endpoint
async def public_route():
    return {"message": "public"}

@test_app.get("/guarded-deploy")
async def guarded_deploy(actor: CurrentActor = Depends(require_permission(Permission.AGENTS_DEPLOY))):
    return {"status": "deployed", "actor": actor.email}

@test_app.get("/guarded-super-admin")
async def guarded_super_admin(actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN))):
    return {"status": "platform", "actor": actor.email}


@pytest.mark.parametrize(
    "role,is_super_admin,expected_status",
    [
        (RoleEnum.SUPER_ADMIN, True, 200),
        (RoleEnum.ADMIN, False, 200),
        (RoleEnum.DEVELOPER, False, 200),
        (RoleEnum.PROJECT_MANAGER, False, 403),
        (RoleEnum.REVIEWER, False, 403),
    ],
)
@pytest.mark.asyncio
async def test_require_permission_matrix(role: RoleEnum, is_super_admin: bool, expected_status: int):
    actor = CurrentActor(
        user_id=uuid.uuid4(),
        email=f"{role.value}@harness-forge.test",
        is_super_admin=is_super_admin,
        role=role,
        tenant_id=uuid.uuid4(),
        tenant_slug="demo",
        permissions=resolve_permissions(role, is_super_admin=is_super_admin),
    )

    test_app.dependency_overrides[get_current_actor] = lambda: actor

    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        response = await ac.get("/guarded-deploy")
        assert response.status_code == expected_status

    test_app.dependency_overrides.clear()
