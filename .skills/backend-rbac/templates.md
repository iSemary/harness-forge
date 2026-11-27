# Backend RBAC Templates & Code Patterns

Copy-pasteable patterns for route protection, service assertions, and Pytest verification complying with [`.skills/backend-rbac/SKILL.md`](SKILL.md).

---

## 1. Protecting a Versioned API Route

```python
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.security.permissions import Permission
from app.security.rbac import require_permission, CurrentActor

router = APIRouter()

@router.post("", status_code=status.HTTP_201_CREATED)
async def create_resource(
    payload: ResourceCreateSchema,
    actor: CurrentActor = Depends(require_permission(Permission.PROJECTS_CREATE)),
    db: AsyncSession = Depends(get_db),
):
    # actor.tenant_id is guaranteed valid and authorized
    return await ResourceService.create(db, tenant_id=actor.tenant_id, data=payload)
```

---

## 2. Gating Platform / Super Admin Endpoints

```python
from fastapi import APIRouter, Depends
from app.security.permissions import RoleEnum
from app.security.rbac import require_role, CurrentActor

router = APIRouter()

@router.get("/platform/system-metrics")
async def get_system_metrics(
    actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN)),
):
    return {"status": "ok", "actor": actor.email}
```

---

## 3. Service Layer Permission Assertion Helper

```python
from app.security.permissions import Permission
from app.security.rbac import CurrentActor
from app.core.exceptions import HarnessForgeException

class PermissionDeniedError(HarnessForgeException):
    pass

def assert_actor_permission(actor: CurrentActor, permission: Permission) -> None:
    if not actor.has_permission(permission):
        raise PermissionDeniedError(f"Actor '{actor.email}' lacks permission '{permission.value}'.")
```

---

## 4. Pytest RBAC 5-Role Matrix Test Template

```python
import pytest
from httpx import AsyncClient
from app.security.permissions import RoleEnum

@pytest.mark.parametrize(
    "role,expected_status",
    [
        (RoleEnum.SUPER_ADMIN, 201),
        (RoleEnum.ADMIN, 201),
        (RoleEnum.DEVELOPER, 201),
        (RoleEnum.PROJECT_MANAGER, 403),
        (RoleEnum.REVIEWER, 403),
    ],
)
@pytest.mark.asyncio
async def test_create_agent_rbac_matrix(client: AsyncClient, role: RoleEnum, expected_status: int):
    # Generate token for role on demo tenant
    token = create_test_token_for_role(role, tenant_slug="demo")
    response = await client.post(
        "/apis/v1/agents",
        headers={"Host": "demo.harness-forge.test", "Authorization": f"Bearer {token}"},
        json={"name": "Test Agent"},
    )
    assert response.status_code == expected_status
```
