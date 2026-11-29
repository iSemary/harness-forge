---
name: backend-rbac
description: Production-grade multi-tenant Spatie-style Role-Based Access Control (RBAC) architecture, database models, and authorization rules for HarnessForge
---

# Backend Multi-Tenant RBAC Specification

This skill defines the authorization standards, 5-role hierarchy, Spatie-style relational tables, canonical permissions catalog, and FastAPI dependency injection rules (`backend/app/`). Every new module, service, and API route must strictly enforce these guidelines.

---

## 1. 5-Role Hierarchy & Definitions

We strictly maintain 5 system roles:

1. **`super_admin`** (Platform Global Owner):
   - Unrestricted platform-level access across all tenants, system settings, and infrastructure (`is_super_admin=True`).
   - Exists exclusively in the landlord control plane (`harnessforge_landlord`). Bypasses tenant permission checks.
2. **`admin`** (Tenant / Workspace Owner):
   - Full administrative control within the active tenant: team members, custom roles, permissions matrix, credentials, projects, agents, knowledge bases, and deployments.
   - Protected system role (`is_protected=True`) that cannot be deleted or renamed.
3. **`developer`** (Builder / Engineer):
   - Builds, edits, tests, and deploys agents, knowledge bases, workflows, and projects; triggers executions.
   - Cannot manage tenant billing, delete the workspace, delete roles, or invite workspace admins.
4. **`project_manager`** (Operations / Product Manager):
   - Manages projects, views agents/knowledge bases, triggers/monitors executions, reviews traces, views analytics, and invites team members.
   - Cannot modify custom agent code, secrets/credentials, or production deployment infrastructure.
5. **`reviewer`** (Auditor / QA / Read-Only):
   - Read-only access to projects, agents, knowledge base documents, media, and execution logs/traces.
   - Cannot create, modify, delete, or deploy resources.

---

## 2. Spatie-Style Relational Database Architecture

Both Landlord (`harnessforge_landlord`) and Tenant (`harnessforge_{tenant_slug}`) databases strictly follow the Spatie RBAC relational schema:

1. **`roles`**: `id` (UUID), `name` (String, partial unique index `WHERE deleted_at IS NULL`), `guard_name` (default `'web'`), `description`, `is_protected` (Boolean), timestamps, soft delete (`deleted_at`).
2. **`permissions`**: `id` (UUID), `name` (String, unique), `guard_name`, `module` (indexed), `display_name`, `description`.
3. **`role_has_permissions`**: Composite pivot table linking `role_id` to `permission_id` (foreign keys with `ON DELETE CASCADE`).
4. **`model_has_roles`**: Polymorphic pivot table linking users to roles (`role_id`, `model_type="User"`, `model_id`).
5. **`model_has_permissions`**: Polymorphic pivot table for direct user permission overrides (`permission_id`, `model_type="User"`, `model_id`).

### Strict Multi-Database Isolation Rules:
- **No `memberships` table in any database**:
  - In Landlord DB, tenant organization associations are managed via `tenant_owners` (`id`, `tenant_id`, `user_id`, `role`, `status`, `permissions_override`, timestamps, `deleted_at`).
  - In Tenant DBs, users are directly managed in the workspace's `users` table (`TenantUser`).
- **No `is_super_admin` column in `users` in any database**:
  - Neither `harnessforge_landlord.users` nor `harnessforge_{tenant_slug}.users` contains an `is_super_admin` column.
  - A super admin is defined by having the `super_admin` role assigned in `model_has_roles`. The `User.is_super_admin` model property dynamically resolves `any(r.name == 'super_admin' for r in self.roles)` for API contract backwards compatibility.

---

## 3. Canonical `resource:action` Permissions Catalog

All permissions follow the strict `resource:action` format across 8 core modules:

```python
class Permission(str, Enum):
    # Knowledge Base
    KNOWLEDGE_BASE_READ = "knowledge_base:read"
    KNOWLEDGE_BASE_MANAGE = "knowledge_base:manage"
    KNOWLEDGE_BASE_UPLOAD = "knowledge_base:upload"
    KNOWLEDGE_BASE_DELETE = "knowledge_base:delete"

    # Agents
    AGENTS_READ = "agents:read"
    AGENTS_CREATE = "agents:create"
    AGENTS_UPDATE = "agents:update"
    AGENTS_DELETE = "agents:delete"
    AGENTS_DEPLOY = "agents:deploy"

    # Projects
    PROJECTS_READ = "projects:read"
    PROJECTS_CREATE = "projects:create"
    PROJECTS_UPDATE = "projects:update"
    PROJECTS_DELETE = "projects:delete"

    # Executions
    EXECUTIONS_READ = "executions:read"
    EXECUTIONS_RUN = "executions:run"
    EXECUTIONS_CANCEL = "executions:cancel"

    # Media
    MEDIA_READ = "media:read"
    MEDIA_UPLOAD = "media:upload"
    MEDIA_DELETE = "media:delete"

    # Roles & Permissions
    ROLES_READ = "roles:read"
    ROLES_MANAGE = "roles:manage"

    # Users / Team Members
    USERS_READ = "users:read"
    USERS_MANAGE = "users:manage"

    # Activity Logs
    ACTIVITY_LOGS_READ = "activity_logs:read"
```

---

## 4. Mandatory Authorization Rules for New Features

1. **Explicit Route Guarding**: Every route mounted under `/apis/v1/` MUST declare an authorization dependency:
   - Specific permission: `actor: CurrentActor = Depends(require_permission(Permission.PROJECTS_CREATE))`
   - Platform super admin role: `actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN))`
   - Unguarded routes are strictly forbidden unless explicitly marked with `@public_endpoint`.
2. **Dynamic Permission Evaluation**: `get_current_actor` dynamically aggregates permissions from all assigned roles in `model_has_roles` + direct overrides in `model_has_permissions`.
3. **Never Check Role Strings in Domain Services**: Never write `if user.role == "admin":` inside domain services. Always evaluate granular permissions via `actor.has_permission(Permission.RESOURCE_ACTION)` or `actor.assert_permission(Permission.RESOURCE_ACTION)`.
4. **Tenant Database Isolation**:
   - Routes operating on tenant workspaces MUST inject `db: AsyncSession = Depends(get_request_db)`.
   - Never inject `get_db()` in tenant workspace endpoints, as `get_db()` resolves to the landlord database.
5. **Protected Role Safeguard**: Service methods must reject deletion or deactivation of roles where `is_protected=True` (raising HTTP 400 or HTTP 409).
