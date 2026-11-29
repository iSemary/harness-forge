# Activity Logs & Centric Audit Trail Architecture

HarnessForge implements a production-grade, immutable activity logging and audit trail system. It records entity mutations, system settings changes, and authentication events with automatic request context capture, schema diffing, and dual-scoped visualization across both tenant workspaces and the landlord platform.

---

## 1. System Overview

The activity logs architecture delivers:
1. **Centric Dual-Scope Ingestion & Access**: Unified audit capture supporting both tenant workspaces (`/apis/v1/activity-logs`) and the platform landlord portal (`/apis/v1/landlord/activity-logs`).
2. **Context-Aware Metadata Ingestion**: ASGI middleware leverages Python's `contextvars` to automatically inject client IP addresses (resolving `X-Forwarded-For`, `X-Real-IP`, and proxy hops), User-Agent headers, and request URLs into all mutation events without manual handler threading.
3. **5-Role Granular RBAC & Entity Fallback**: Global access governed by `activity_logs:read` and `activity_logs:export`, with progressive entity-level fallback granting developers audit history for resources they hold read permissions for (e.g., `Project`, `Agent`, `Execution`).
4. **Comprehensive Audit Coverage**: Automatic diff generation for all CRUD entities, sensitive credential redaction, tenant configuration snapshots, and authentication lifecycle auditing (`login`, `login_failed`, `register`, `password_reset`).
5. **Shadcn AI Analytics Visual Interface**: A dedicated interface mounted at `/dashboard/activity-logs` featuring 4 top KPI cards with 36-segmented micro-bar pills, popover multi-select filters, server-side pagination, CSV export, a 3-tab slideover inspection modal, and an embedded timeline component (`ActivityLogTimeline`).

```mermaid
flowchart TD
    subgraph Client ["Client / User Layer"]
        TenantUI["Tenant Workspace (/dashboard/activity-logs)"]
        LandlordUI["Landlord Portal (/dashboard/activity-logs)"]
        TimelineComp["<ActivityLogTimeline /> (Entity Row Action)"]
    end

    subgraph Middleware ["FastAPI Middleware Layer"]
        TenantCtx["tenant_context_middleware"]
        MetaResolver["Resolve Client IP, User-Agent, URL"]
        ContextVarStore["current_request_meta (ContextVar)"]
    end

    subgraph API ["Gateway & FastAPI Router (/apis/v1/)"]
        TenantRouter["/activity-logs (Endpoints)"]
        LandlordRouter["/landlord/activity-logs (Endpoints)"]
        CRUDMutation["CRUD Router / Auth / Settings / Media"]
    end

    subgraph Core ["Audit Service Layer"]
        AuditService["ActivityLogService"]
        DiffEngine["computeAuditDiff() / Redaction"]
        AuditRecorder["record_activity()"]
    end

    subgraph Storage ["PostgreSQL Database"]
        ActivityTable[("activity_logs Table")]
        IdxTenant[("idx_activity_logs_tenant_created")]
        IdxAuditable[("idx_activity_logs_auditable")]
    end

    TenantUI -->|"HTTP GET"| TenantRouter
    LandlordUI -->|"HTTP GET"| LandlordRouter
    TimelineComp -->|"Scoped Query"| TenantRouter
    
    CRUDMutation -->|"Incoming Request"| TenantCtx
    TenantCtx --> MetaResolver
    MetaResolver --> ContextVarStore
    
    CRUDMutation -->|"Entity Mutation"| AuditRecorder
    ContextVarStore -.->|"Auto-inject Context"| AuditRecorder
    AuditRecorder --> DiffEngine
    DiffEngine -->|"Insert Log"| ActivityTable
    
    TenantRouter --> AuditService
    LandlordRouter --> AuditService
    AuditService -->|"Query with Filters"| ActivityTable
```

---

## 2. Data Model & Database Schema

The `activity_logs` table provides an immutable record of all platform interactions:

```sql
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE, -- NULL for platform landlord operations
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_email VARCHAR(255) NOT NULL,
    actor_name VARCHAR(255),
    event VARCHAR(64) NOT NULL,                               -- 'created', 'updated', 'deleted', 'login', etc.
    auditable_type VARCHAR(64) NOT NULL,                      -- 'Project', 'Agent', 'TenantSettings', 'Auth'
    auditable_id VARCHAR(64) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),                                   -- IPv4 or IPv6
    user_agent TEXT,
    url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Essential Indexes
- `idx_activity_logs_tenant_created`: `(tenant_id, created_at DESC)` – primary index for tenant workspace streams.
- `idx_activity_logs_auditable`: `(auditable_type, auditable_id, created_at DESC)` – enables sub-millisecond timeline queries.
- `idx_activity_logs_event`: `(event)` – accelerates multi-select event filtering.
- `idx_activity_logs_created_at`: `(created_at DESC)` – powers platform landlord chronological pagination.

---

## 3. Request Metadata & ContextVar Architecture

To capture security attributes without polluting service method signatures, `tenant_context_middleware` in `backend/app/main.py` extracts request metadata and stores it in an execution-safe `ContextVar`:

```python
# backend/app/security/tenant_context.py
current_request_meta: ContextVar[dict[str, str | None]] = ContextVar(
    "current_request_meta", default={}
)
```

### Client IP Resolution Priority
1. `X-Forwarded-For`: Parses comma-separated proxies and extracts the leftmost client IP.
2. `X-Real-IP`: Evaluates single proxy forwarding header.
3. `request.client.host`: Direct socket connection address.

When `record_activity(...)` is executed, any omitted `ip_address`, `user_agent`, or `url` parameters automatically resolve from `current_request_meta.get()`.

---

## 4. RBAC Permissions Matrix & Entity Fallback

Activity logs are secured using granular permissions:

| System Role | `activity_logs:read` | `activity_logs:export` | Scoped Entity Audit Timeline |
|---|:---:|:---:|:---:|
| **`super_admin`** | Yes (Global & Tenant) | Yes (Global & Tenant) | Yes |
| **`admin`** | Yes (Tenant) | Yes (Tenant) | Yes |
| **`project_manager`** | Yes (Tenant) | No | Yes |
| **`reviewer`** | Yes (Tenant) | No | Yes |
| **`developer`** | No (Global Table) | No | Yes (Scoped to entity if holding entity read permission) |

### Entity Fallback Logic
When a user lacks `activity_logs:read` but requests audit entries for a specific record (`auditable_type` + `auditable_id`), access is granted if the user holds that entity's canonical read permission:
- `Project` -> requires `projects:read`
- `Agent` -> requires `agents:read`
- `Execution` -> requires `executions:read`
- `MediaFile` -> requires `media:read`
- `TenantSettings` -> requires `settings:read`

---

## 5. Audit Coverage & Credential Redaction

### 1. CRUD Entity Mutations
All core entities managed by `crud_router.py` automatically emit activity logs with `old_values` and `new_values` for:
- `created`
- `updated` (with property diffs)
- `deleted` (soft delete)
- `restored`
- `force_deleted` (permanent purge)
- `imported` (CSV bulk imports)

### 2. Tenant Settings Updates
`PUT /settings` captures the complete configuration delta, storing previous and new settings dictionaries in `old_values` and `new_values`.

### 3. Authentication Lifecycle Events
`backend/app/api/v1/endpoints/auth.py` records:
- `login`: Successful login with user ID and email.
- `login_failed`: Failed login attempt with client IP and target email.
- `register`: New user registration.
- `password_reset`: Password reset events.

### 4. Sensitive Field Redaction
`record_activity(...)` automatically redacts sensitive fields from `old_values` and `new_values`. Keys matching patterns such as `*password*`, `*token*`, `*secret*`, `*key*`, `*credential*`, `*auth*`, `*hash*`, and `*salt*` are replaced with `"[REDACTED]"`.

---

## 6. Frontend UI/UX Standards

The frontend audit architecture complies strictly with `.skills/dashboard-ui/SKILL.md`:

### 1. Unified Page (`/dashboard/activity-logs`)
- Rendered by `ActivityLogsView`, accepting `portal?: "tenant" | "landlord"`.
- 4 Top KPI cards displaying **Total Events**, **Today's Events**, **Created & Updated**, and **Deletions & Trashed**.
- 36-segmented micro-bar progress pills (`SegmentedProgress`) displaying proportions.
- Server-side sorting, pagination, and search.

### 2. Segmented Filter Toolbar
- Filter panel toggled via `TableFiltersTrigger` showing active filter counts.
- Popover multi-select dropdowns for Event Types and Entity Types using `@base-ui/react/popover`.
- Date range filtering (`date_from`, `date_to`).
- Active filter badge chips with one-click dismiss.

### 3. Slideover Inspection Modal (`ActivityLogDetailModal`)
- **Changes Tab**: Visual property diff table with Added (`+`), Removed (`-`), and Modified badges, plus a side-by-side split JSON viewer.
- **Raw JSON Tab**: Formatted, one-click copyable audit payload.
- **Metadata Tab**: Security forensics detailing Client IP, User-Agent, Request URL, Actor Details, and timestamps.

### 4. Per-Record Timeline (`ActivityLogButton` / `ActivityLogTimeline`)
- Embedded in table action menus across all entity CRUD pages.
- Progressive 10-item pagination with "Load earlier activity".
- Color-coded event badges and inline diff previews.

---

## 7. API Reference

### Tenant Endpoints (`/apis/v1/activity-logs`)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/` | `activity_logs:read` (or entity fallback) | Paginated audit log list |
| `GET` | `/statistics` | `activity_logs:read` | Aggregated KPI stats (total, today, created, updated, deleted) |
| `GET` | `/event-types` | `activity_logs:read` | Unique event type facets for filtering |
| `GET` | `/auditable-types` | `activity_logs:read` | Unique entity type facets for filtering |
| `GET` | `/export` | `activity_logs:export` | Export filtered logs as CSV |

### Landlord Endpoints (`/apis/v1/landlord/activity-logs`)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/` | `super_admin` | Global cross-tenant audit log list |
| `GET` | `/statistics` | `super_admin` | Global platform KPI stats |
| `GET` | `/event-types` | `super_admin` | Global event type facets |
| `GET` | `/auditable-types` | `super_admin` | Global entity type facets |
| `GET` | `/export` | `super_admin` | Export global audit logs as CSV |
