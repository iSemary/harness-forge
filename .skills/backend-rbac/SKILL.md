---
name: backend-rbac
description: Production-grade multi-tenant Role-Based Access Control (RBAC) architecture and authorization rules for HarnessForge
---

# Backend Multi-Tenant RBAC Specification

This skill defines the authorization standards, 5-role hierarchy, permission matrix, and dependency rules for the FastAPI backend (`backend/app/`). Every new module, service, and API route must strictly enforce these guidelines.

---

## 1. 5-Role Hierarchy & Definitions

We strictly maintain 5 system roles:

1. **`super_admin`** (Platform Global Owner):
   - Unrestricted platform-level access across all tenants, system settings, and infrastructure.
   - Bypasses tenant permission checks (`is_super_admin=True`).
2. **`admin`** (Tenant / Workspace Owner):
   - Full control within their active tenant: tenant configuration, quotas/billing, team memberships/roles, credentials, projects, agents, executions, and deployments.
3. **`developer`** (Builder / Engineer):
   - Builds, edits, tests, and deploys agents, workflows, tools, and credentials within projects; triggers executions.
   - Cannot manage tenant billing/quotas, delete workspace, or invite owners.
4. **`project_manager`** (Operations / Product Manager):
   - Manages projects, views agents, triggers/monitors executions, reviews traces, views analytics, and invites team members.
   - Cannot modify custom agent code, secrets/credentials, or production deployment infrastructure.
5. **`reviewer`** (Auditor / QA / Read-Only):
   - Read-only access to projects, agents, execution logs/traces, and evaluation results; permission to comment on evaluations or execution reviews.
   - Cannot create, modify, delete, or deploy resources.

---

## 2. Canonical `resource:action` Permission Registry

All permissions follow the strict `resource:action` format:

```python
class Permission(str, Enum):
    # Tenants
    TENANTS_READ = "tenants:read"
    TENANTS_MANAGE = "tenants:manage"

    # Memberships
    MEMBERSHIPS_READ = "memberships:read"
    MEMBERSHIPS_INVITE = "memberships:invite"
    MEMBERSHIPS_MANAGE = "memberships:manage"

    # Projects
    PROJECTS_READ = "projects:read"
    PROJECTS_CREATE = "projects:create"
    PROJECTS_UPDATE = "projects:update"
    PROJECTS_DELETE = "projects:delete"

    # Agents
    AGENTS_READ = "agents:read"
    AGENTS_CREATE = "agents:create"
    AGENTS_UPDATE = "agents:update"
    AGENTS_DELETE = "agents:delete"
    AGENTS_DEPLOY = "agents:deploy"

    # Executions
    EXECUTIONS_READ = "executions:read"
    EXECUTIONS_RUN = "executions:run"
    EXECUTIONS_REVIEW = "executions:review"

    # Credentials
    CREDENTIALS_READ = "credentials:read"
    CREDENTIALS_MANAGE = "credentials:manage"
```

---

## 3. Mandatory Authorization Rules for New Features

1. **Explicit Route Guarding**: Every route in `backend/app/api/v1/` MUST declare an authorization dependency:
   - Specific permission: `actor: CurrentActor = Depends(require_permission(Permission.PROJECTS_CREATE))`
   - Platform role: `actor: CurrentActor = Depends(require_role(RoleEnum.SUPER_ADMIN))`
   - Unguarded routes are strictly forbidden unless decorated with `@public_endpoint`.
2. **Tenant Isolation Enforcement**: Tenant context is resolved via `get_current_actor` using the incoming subdomain (or `X-Tenant-ID` header fallback). The actor's role and permissions are evaluated against the resolved tenant unless `actor.is_super_admin` is true.
3. **Never Check Raw Role Strings in Services**: Never write `if user.role == "admin":` inside domain services. Always evaluate granular permissions via `actor.has_permission(Permission.RESOURCE_ACTION)` or `actor.assert_permission(Permission.RESOURCE_ACTION)`.
4. **Data Scoping**: Service queries must explicitly filter on `tenant_id=actor.tenant_id` to guarantee row-level data isolation across workspaces.
