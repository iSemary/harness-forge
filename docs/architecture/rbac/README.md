# Role-Based Access Control (RBAC) Architecture

HarnessForge implements a high-granularity, multi-tenant Role-Based Access Control (RBAC) architecture patterned after the proven Spatie RBAC model. It enforces least-privilege security across tenant boundaries, eliminates hardcoded authorization strings, and empowers workspace administrators with custom role management and an interactive Permission Matrix.

---

## 1. Architectural Foundations

1. **Spatie Relational Tables**: Permissions and roles are stored in first-class relational tables (`roles`, `permissions`, `role_has_permissions`, `model_has_roles`, `model_has_permissions`) across BOTH the landlord database (`harnessforge_landlord`) and tenant databases (`harnessforge_{tenant_slug}`).
2. **Strict Multi-Database Independence**:
   - **No `memberships` table in any database**: In the landlord database, workspace associations are tracked via `tenant_owners` (`id`, `tenant_id`, `user_id`, `role`, `status`, `permissions_override`, timestamps, `deleted_at`). Within tenant databases, each workspace manages its team directly via `users` (`TenantUser`).
   - **No `is_super_admin` column in `users` in any database**: The `super_admin` status is determined purely by role assignment in `model_has_roles`. The `User.is_super_admin` property dynamically checks `any(r.name == 'super_admin' for r in self.roles)` to preserve API backwards compatibility.
3. **Dynamic Resolution**: Actor permissions are computed dynamically on each request by aggregating permissions across all active assigned roles from `model_has_roles` and unioning with any direct overrides in `model_has_permissions`.
4. **Protected System Roles**: Core default roles (such as `super_admin` and `admin`) are marked `is_protected=True` and cannot be deleted or renamed.
5. **Granular Route Guarding**: All API feature routes mounted under `/apis/v1/` declare explicit FastAPI authorization dependencies (`Depends(require_permission(...))` or `Depends(require_role(...))`).

```
┌────────────────────────────────────────────────────────────────────────┐
│                   SPATIE RBAC ARCHITECTURE (LANDLORD & TENANT)         │
│                                                                        │
│   ┌───────────────┐         ┌───────────────────────────┐              │
│   │     users     │◄───────┤      model_has_roles      │              │
│   └───────┬───────┘         └─────────────┬─────────────┘              │
│           │                               │                            │
│           │                               ▼                            │
│           │                     ┌───────────────────┐                  │
│           │                     │       roles       │                  │
│           │                     └─────────┬─────────┘                  │
│           │                               │                            │
│           ▼                               │                            │
│   ┌───────────────────────────┐           ▼                            │
│   │   model_has_permissions   │    ┌───────────────────────────┐       │
│   └─────────────┬─────────────┘    │   role_has_permissions   │       │
│                 │                  └─────────────┬─────────────┘       │
│                 ▼                                │                     │
│           ┌──────────────────────────────────────┴────────┐            │
│           │                  permissions                  │            │
│           └───────────────────────────────────────────────┘            │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. The 5 System Roles

| Role | Scope | Protection | Description | Default Capabilities Summary |
| :--- | :--- | :---: | :--- | :--- |
| **`super_admin`** | Landlord Platform | Protected | Global platform administrator (assigned `super_admin` role in Landlord `model_has_roles`). Bypasses tenant permission checks. | Unrestricted access across all landlord operations and tenant workspaces (`ALL_PERMISSIONS`). |
| **`admin`** | Tenant Workspace | Protected | Primary workspace owner / organization administrator. | Full administrative control: manage team members, roles & permissions, agents, knowledge bases, media, and activity logs. |
| **`developer`** | Tenant Workspace | Configurable | Builder / engineer creating and integrating AI agents. | Full CRUD on agents, knowledge base attachments, projects, execution runs, and media uploads. Cannot delete roles or manage workspace members. |
| **`project_manager`** | Tenant Workspace | Configurable | Operational manager monitoring workflows and agent runs. | Full read access across workspace assets + permissions to trigger/cancel executions and upload media. |
| **`reviewer`** | Tenant Workspace | Configurable | Auditor / QA / Read-only viewer (**Default role for new users**). | Strictly read-only access to agents, knowledge base documents, executions, projects, and media. Cannot mutate workspace state. |

---

## 3. Canonical Permissions Catalog

All permissions follow the strict `resource:action` convention and are grouped into 8 canonical modules:

| Module | Permission | Identifier | Description |
| :--- | :--- | :--- | :--- |
| **Knowledge Base** | `KNOWLEDGE_BASE_READ` | `knowledge_base:read` | View knowledge base configuration, KPIs, and search queries |
| | `KNOWLEDGE_BASE_MANAGE` | `knowledge_base:manage` | Configure embeddings, chunking, search mode, and index maintenance |
| | `KNOWLEDGE_BASE_UPLOAD` | `knowledge_base:upload` | Attach and upload documents to agent knowledge bases |
| | `KNOWLEDGE_BASE_DELETE` | `knowledge_base:delete` | Detach and delete indexed documents from knowledge bases |
| **Agents** | `AGENTS_READ` | `agents:read` | View agents and configurations |
| | `AGENTS_CREATE` | `agents:create` | Create new AI agents |
| | `AGENTS_UPDATE` | `agents:update` | Modify agent prompts, tools, and configurations |
| | `AGENTS_DELETE` | `agents:delete` | Delete existing agents |
| | `AGENTS_DEPLOY` | `agents:deploy` | Deploy agents to production environments |
| **Projects** | `PROJECTS_READ` | `projects:read` | View projects |
| | `PROJECTS_CREATE` | `projects:create` | Create new projects |
| | `PROJECTS_UPDATE` | `projects:update` | Edit projects |
| | `PROJECTS_DELETE` | `projects:delete` | Delete projects |
| **Executions** | `EXECUTIONS_READ` | `executions:read` | View execution runs and output traces |
| | `EXECUTIONS_RUN` | `executions:run` | Trigger new execution runs |
| | `EXECUTIONS_CANCEL` | `executions:cancel` | Cancel active execution runs |
| **Media** | `MEDIA_READ` | `media:read` | View and preview uploaded media files |
| | `MEDIA_UPLOAD` | `media:upload` | Upload images, documents, and media |
| | `MEDIA_DELETE` | `media:delete` | Delete uploaded media assets |
| **Roles & Permissions** | `ROLES_READ` | `roles:read` | View roles, permissions catalog, and permission matrix |
| | `ROLES_MANAGE` | `roles:manage` | Create, edit, and delete custom roles and sync permissions |
| **Users** | `USERS_READ` | `users:read` | View workspace team members and their assigned roles |
| | `USERS_MANAGE` | `users:manage` | Invite, edit, assign roles, or deactivate team members |
| **Activity Logs** | `ACTIVITY_LOGS_READ` | `activity_logs:read` | View immutable audit trail logs and schema diffs |

---

## 4. Tenant Database Models & Schema

The RBAC tables inherit from `TenantBase` (`backend/app/modules/roles/models.py`):

### 1. `roles` Table
- `id` (`UUID`, Primary Key, default `uuid4`)
- `name` (`VARCHAR(255)`, Not Null, partial unique index `WHERE deleted_at IS NULL`)
- `guard_name` (`VARCHAR(64)`, default `'web'`, Not Null)
- `description` (`VARCHAR(500)`, Nullable)
- `is_protected` (`BOOLEAN`, default `False`, Not Null)
- `created_at`, `updated_at`, `deleted_at` (`TIMESTAMPTZ`)

### 2. `permissions` Table
- `id` (`UUID`, Primary Key, default `uuid4`)
- `name` (`VARCHAR(255)`, Unique, Not Null)
- `guard_name` (`VARCHAR(64)`, default `'web'`, Not Null)
- `module` (`VARCHAR(128)`, Indexed, Not Null)
- `display_name` (`VARCHAR(255)`, Nullable)
- `description` (`VARCHAR(500)`, Nullable)
- `created_at`, `updated_at` (`TIMESTAMPTZ`)

### 3. `role_has_permissions` Table (Pivot)
- `role_id` (`UUID`, Foreign Key `roles.id` ON DELETE CASCADE, Composite PK)
- `permission_id` (`UUID`, Foreign Key `permissions.id` ON DELETE CASCADE, Composite PK)

### 4. `model_has_roles` Table (Pivot)
- `role_id` (`UUID`, Foreign Key `roles.id` ON DELETE CASCADE, Composite PK)
- `model_type` (`VARCHAR(128)`, default `'User'`, Composite PK)
- `model_id` (`UUID`, Indexed, Composite PK)

### 5. `model_has_permissions` Table (Pivot)
- `permission_id` (`UUID`, Foreign Key `permissions.id` ON DELETE CASCADE, Composite PK)
- `model_type` (`VARCHAR(128)`, default `'User'`, Composite PK)
- `model_id` (`UUID`, Indexed, Composite PK)

---

## 5. Backend Authorization Architecture

The authorization layer lives in `backend/app/security/` and provides modular FastAPI dependencies.

### Dynamic Actor Resolution (`get_current_actor`)
```python
# 1. Platform Super Admin (Landlord)
if user.is_super_admin:
    return CurrentActor(
        user=user,
        role=RoleEnum.SUPER_ADMIN,
        permissions=ALL_PERMISSIONS,
        is_super_admin=True,
    )

# 2. Tenant Workspace User
# Query user's assigned roles from model_has_roles joined with roles & role_has_permissions
stmt = (
    select(Role)
    .join(ModelHasRole, ModelHasRole.role_id == Role.id)
    .options(selectinload(Role.permissions))
    .where(
        ModelHasRole.model_id == user.id,
        ModelHasRole.model_type == "User",
        Role.deleted_at.is_(None),
    )
)
user_roles = (await tenant_db.execute(stmt)).scalars().all()

# Aggregate granted permissions from roles + direct user overrides
granted_perms = set()
for r in user_roles:
    for p in r.permissions:
        granted_perms.add(Permission(p.name))

return CurrentActor(
    user=user,
    role=primary_role,
    permissions=frozenset(granted_perms),
    is_super_admin=False,
)
```

### Route Guard Patterns
```python
from fastapi import APIRouter, Depends
from app.security.permissions import Permission
from app.security.rbac import CurrentActor, require_permission

router = APIRouter()

@router.post("", status_code=201)
async def create_agent(
    payload: AgentCreate,
    actor: CurrentActor = Depends(require_permission(Permission.AGENTS_CREATE)),
):
    ...
```

---

## 6. Frontend Roles & Permissions UI

Built strictly according to [`.skills/dashboard-ui/SKILL.md`](../../../.skills/dashboard-ui/SKILL.md):

### 1. Interactive Permission Matrix (`<PermissionMatrix />`)
Located at [`frontend/src/components/permission-matrix.tsx`](../../../frontend/src/components/permission-matrix.tsx):
- Tabbed navigation across all 8 modules.
- Search input with real-time filtering across display names, identifiers, and descriptions.
- "Select All" toggle per module category.
- Read-only preview preset for inspecting assigned permissions on existing roles.

### 2. Roles Management Page (`/dashboard/roles`)
Located at [`frontend/src/app/(app)/dashboard/roles/page.tsx`](../../../frontend/src/app/(app)/dashboard/roles/page.tsx):
- 4 segmented pill KPI cards: *Total Roles*, *Custom Roles*, *Protected Roles*, *Permissions Catalog*.
- Searchable DataTable with Name, Guard, Description, Permissions Count badge, and Row Actions (View, Edit, Delete).
- Slide-over sheet (`RoleFormSheet`) embedding `<PermissionMatrix />` for role creation and editing.
- Protection guard preventing deletion of system roles (`admin`).

### 3. Team Members Page (`/dashboard/users`)
Located at [`frontend/src/features/users/tenant-users-view.tsx`](../../../frontend/src/features/users/tenant-users-view.tsx):
- 4 segmented pill KPI cards: *Total Members*, *Active Members*, *Admins*, *Other Roles*.
- Member directory with Status badges and Role badges.
- Slide-over sheet for inviting and editing members with multi-role assignment.

### 4. Client Permissions Hook (`usePermissions`)
Located at [`frontend/src/hooks/use-permissions.ts`](../../../frontend/src/hooks/use-permissions.ts):
```ts
const { hasPermission, hasAllPermissions, permissions } = usePermissions();

if (hasPermission("agents:create")) {
  // Render create button
}
```

---

## 7. Automated Testing & Verification

1. **Pytest RBAC Suite** (`backend/tests/security/test_rbac.py`):
   - Verifies canonical permissions across all 5 standard roles.
   - Asserts HTTP 200 vs HTTP 403 on protected routes.
   - Verifies super admin bypass on landlord platform.
2. **Roles API Suite** (`backend/tests/test_roles_api.py`):
   - Tests Role CRUD, permission sync in `role_has_permissions`, and protected role deletion guards.
3. **End-to-End Verification** (`backend/scripts/verify_demo_and_landlord.py`):
   - Automated end-to-end testing across `http://harness-forge.test` and `http://demo.harness-forge.test`.
