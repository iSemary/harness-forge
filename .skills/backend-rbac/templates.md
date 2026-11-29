# Backend RBAC Templates & Code Patterns

Copy-pasteable patterns for route protection, service assertions, tenant database isolation, and frontend permission checks complying with [`.skills/backend-rbac/SKILL.md`](SKILL.md).

---

## 1. Protecting a Versioned API Route (Tenant-Isolated)

```python
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_request_db
from app.security.permissions import Permission
from app.security.rbac import require_permission, CurrentActor

router = APIRouter()

@router.post("", status_code=status.HTTP_201_CREATED)
async def create_resource(
    payload: ResourceCreateSchema,
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_CREATE)),
    db: AsyncSession = Depends(get_request_db),
):
    # db is automatically bound to the calling tenant's isolated database
    # actor.permissions contains all dynamically resolved Spatie permissions
    return await ResourceService.create(db, actor=actor, data=payload)
```

---

## 2. Gating Platform / Super Admin Endpoints (Landlord Control Plane)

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

## 3. Protecting Role Deletion with Protected Guard

```python
@router.delete("/roles/{role_id}")
async def delete_role(
    role_id: uuid.UUID,
    actor: CurrentActor = Depends(require_permission(Permission.ROLES_MANAGE)),
    db: AsyncSession = Depends(get_request_db),
):
    role = await RoleService.get_by_id(db, role_id)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_protected:
        raise HTTPException(status_code=400, detail="System protected roles cannot be deleted.")
    
    await RoleService.delete(db, role_id)
    return api_success(message="Role deleted successfully")
```

---

## 4. Frontend Client Permission Hook (`usePermissions`)

```tsx
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";

export function AgentActionToolbar() {
  const { hasPermission, hasAllPermissions } = usePermissions();

  return (
    <div className="flex items-center gap-2">
      {hasPermission("agents:create") && (
        <Button size="action">Create Agent</Button>
      )}
      {hasAllPermissions("agents:deploy", "knowledge_base:manage") && (
        <Button size="action" variant="outline">Deploy Pipeline</Button>
      )}
    </div>
  );
}
```

---

## 5. Frontend Permission Matrix Component

```tsx
import { PermissionMatrix } from "@/components/permission-matrix";

<PermissionMatrix
  groupedPermissions={groupedData}
  selectedPermissionIds={selectedIds}
  onChange={setSelectedIds}
  readOnly={isProtectedRole}
/>
```

---

## 6. Pytest RBAC 5-Role Matrix Test Template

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
    token = create_test_token_for_role(role, tenant_slug="demo")
    response = await client.post(
        "/apis/v1/agents",
        headers={"Host": "demo.harness-forge.test", "Authorization": f"Bearer {token}"},
        json={"name": "Test Agent"},
    )
    assert response.status_code == expected_status
```
