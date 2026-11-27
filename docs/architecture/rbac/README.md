# Role-Based Access Control (RBAC) Architecture

HarnessForge implements a multi-tenant Role-Based Access Control (RBAC) and authorization architecture designed to enforce least-privilege security across tenant boundaries and platform administration.

---

## 1. Core Principles

1. **Granular Permissions Over Role Strings**: Business logic and API endpoints evaluate granular permissions (`resource:action`) rather than raw role strings.
2. **Multi-Tenant Scoping**: Roles and permissions are evaluated in the context of the user's active tenant membership (`memberships.role`), while platform-level administration is governed by `users.is_super_admin`.
3. **Explicit Route Guarding**: Every feature endpoint mounted under `/apis/v1/` must declare an authorization dependency (`Depends(require_permission(...))` or `Depends(require_role(...))`) unless explicitly designated with `@public_endpoint`.
4. **Custom Overrides**: Organizations can customize individual membership capabilities using per-user grant/revoke overrides without altering the global role hierarchy.

---

## 2. The 5-Role Hierarchy

| Role | Scope | Description | Default Permissions Summary |
| :--- | :--- | :--- | :--- |
| **`super_admin`** | Platform | Global platform operator (`users.is_super_admin = True`). Bypasses tenant-level restrictions. | All canonical permissions (`ALL_PERMISSIONS`). |
| **`admin`** | Tenant | Full administrative control over the workspace and tenant members. | All tenant permissions: memberships, agents, projects, executions, analytics, and workspace settings. |
| **`developer`** | Tenant | Core builder. Builds, configures, and deploys agents and workflows. | Full CRUD on projects, agents, deployments, execution triggers, and credentials. |
| **`project_manager`** | Tenant | Operational lead. Monitors workflows, triggers runs, and reviews analytics. | Read-only access to agents/projects + permission to trigger/cancel executions and view analytics. |
| **`reviewer`** | Tenant | Read-only auditor or external collaborator (**Default assigned role**). | Strictly read-only access to agents, projects, and past execution logs. |

---

## 3. Canonical Permissions Matrix

All permissions follow standard `resource:action` naming.

### Permission Definitions

- **Tenants**: `tenants:read`, `tenants:manage`
- **Memberships**: `memberships:read`, `memberships:invite`, `memberships:manage`
- **Projects**: `projects:read`, `projects:create`, `projects:update`, `projects:delete`
- **Agents**: `agents:read`, `agents:create`, `agents:update`, `agents:delete`, `agents:deploy`
- **Executions**: `executions:read`, `executions:run`, `executions:cancel`
- **Analytics**: `analytics:read`
- **Settings**: `settings:read`, `settings:manage`

### Role-to-Permission Mapping

| Permission | `super_admin` | `admin` | `developer` | `project_manager` | `reviewer` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `tenants:read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `tenants:manage` | ✓ | ✓ | - | - | - |
| `memberships:read` | ✓ | ✓ | ✓ | ✓ | - |
| `memberships:invite` | ✓ | ✓ | - | - | - |
| `memberships:manage` | ✓ | ✓ | - | - | - |
| `projects:read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `projects:create` | ✓ | ✓ | ✓ | - | - |
| `projects:update` | ✓ | ✓ | ✓ | - | - |
| `projects:delete` | ✓ | ✓ | ✓ | - | - |
| `agents:read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `agents:create` | ✓ | ✓ | ✓ | - | - |
| `agents:update` | ✓ | ✓ | ✓ | - | - |
| `agents:delete` | ✓ | ✓ | ✓ | - | - |
| `agents:deploy` | ✓ | ✓ | ✓ | - | - |
| `executions:read` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `executions:run` | ✓ | ✓ | ✓ | ✓ | - |
| `executions:cancel` | ✓ | ✓ | ✓ | ✓ | - |
| `analytics:read` | ✓ | ✓ | ✓ | ✓ | - |
| `settings:read` | ✓ | ✓ | ✓ | ✓ | - |
| `settings:manage` | ✓ | ✓ | - | - | - |

---

## 4. Custom Tenant Permission Overrides

Tenant administrators can fine-tune access by granting additional capabilities or revoking standard role permissions for specific members.

Overrides are stored in `memberships.permissions_override` as JSON:

```json
{
  "grant": ["agents:deploy"],
  "revoke": ["agents:delete"]
}
```

### Resolution Logic (`resolve_permissions`)

Active actor permissions are calculated dynamically:

$$\text{Effective Permissions} = (\text{Base Role Permissions} \cup \text{Grants}) \setminus \text{Revocations}$$

```python
def resolve_permissions(
    role: RoleEnum,
    is_super_admin: bool = False,
    overrides: dict[str, list[str]] | None = None,
) -> frozenset[Permission]:
    if is_super_admin:
        return ALL_PERMISSIONS

    perms = set(ROLE_PERMISSIONS.get(role, set()))
    if overrides:
        for grant in overrides.get("grant", []):
            try:
                perms.add(Permission(grant))
            except ValueError:
                pass
        for revoke in overrides.get("revoke", []):
            try:
                perms.discard(Permission(revoke))
            except ValueError:
                pass

    return frozenset(perms)
```

---

## 5. Backend Authorization Architecture

The authorization layer lives in `backend/app/security/` and exposes modular FastAPI dependencies.

### Key Components

- **`CurrentActor`** (`app/security/rbac.py`):
  Authenticated identity context encapsulating:
  - `user`: Authenticated `User` ORM instance.
  - `membership`: Active `Membership` instance for the current tenant.
  - `role`: Effective `RoleEnum`.
  - `permissions`: Resolved `frozenset[Permission]`.
  - `is_super_admin`: Boolean flag.

### Route Guard Patterns

#### 1. Enforcing Granular Permissions (Recommended)

```python
from fastapi import APIRouter, Depends
from app.security.rbac import CurrentActor, require_permission
from app.security.permissions import Permission

router = APIRouter()

@router.post("/deploy")
async def deploy_agent(
    agent_id: str,
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_DEPLOY)),
):
    return {"status": "deployed", "operator": actor.email}
```

#### 2. Enforcing Minimum Roles

```python
from app.security.rbac import CurrentActor, require_role
from app.security.permissions import RoleEnum

@router.delete("/workspace")
async def delete_workspace(
    actor: CurrentActor = Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN)),
):
    return {"status": "deleted"}
```

#### 3. Public / Unauthenticated Endpoints

```python
from app.security.rbac import public_endpoint

@router.get("/status")
@public_endpoint
async def public_service_status():
    return {"status": "online"}
```

---

## 6. Database Models & Schema

The RBAC state is persisted in PostgreSQL:

### `users` Table
- `is_super_admin` (`Boolean`, default `False`): Platform-level super admin flag.

### `memberships` Table
- `role` (`String(50)`, default `'reviewer'`): Assigned role from `RoleEnum`.
- `permissions_override` (`JSON`, nullable `True`): Granular `grant` and `revoke` lists.
- Unique constraint on `(user_id, tenant_id)`.

Alembic migration: `0002_rbac_roles_and_super_admin.py`.

---

## 7. Testing & Quality Assurance

The RBAC implementation is covered by automated unit and integration tests in `backend/tests/security/test_rbac.py`:

- **Role Inheritance**: Confirms correct base permissions across all 5 roles.
- **Permission Matrix**: Asserts HTTP 200 vs HTTP 403 on protected routes for each role.
- **Overrides**: Verifies explicit `grant` elevates access and `revoke` denies access.
- **Super Admin Bypass**: Confirms super admins retain access to all resources regardless of workspace role.

Run the test suite:
```bash
docker compose exec backend pytest tests/security/test_rbac.py
```
