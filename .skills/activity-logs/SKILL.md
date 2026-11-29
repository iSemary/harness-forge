---
name: activity-logs
description: Production-grade immutable multi-tenant activity logging, schema diffing, security metadata capture, and Shadcn AI Analytics audit UI for HarnessForge
---

# Activity Logs & Audit Trail Specification

This skill defines the architectural, security, database, and UI/UX conventions for immutable activity logging, automatic request context capture, schema diffing, and audit interfaces across tenant workspaces and the landlord platform.

---

## 1. Architecture & Dual-Scope Routing

Activity logging in HarnessForge is centralized and accessible across both tenant workspaces and the platform landlord portal.

### Routing Standards
- **Tenant Scope:** Mounted at `/apis/v1/activity-logs` via `backend/app/api/v1/endpoints/activity_logs.py`. Scoped to the caller's active tenant (`tenant_id`).
- **Landlord Scope:** Mounted at `/apis/v1/landlord/activity-logs` via `backend/app/api/v1/endpoints/landlord.py`. Global cross-tenant visibility restricted strictly to `super_admin`.
- **Frontend Paths:** Both scopes use the unified `/dashboard/activity-logs` route. Legacy `/dashboard/audit-logs` routes must permanently 307/client-redirect to `/dashboard/activity-logs`.

---

## 2. Database Schema & Indexing (`activity_logs`)

All events are recorded in the `activity_logs` table:

```sql
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE, -- NULL for platform/landlord events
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
- `idx_activity_logs_tenant_created`: `(tenant_id, created_at DESC)`
- `idx_activity_logs_auditable`: `(auditable_type, auditable_id, created_at DESC)`
- `idx_activity_logs_event`: `(event)`
- `idx_activity_logs_created_at`: `(created_at DESC)`

---

## 3. Request Metadata Capture & ContextVar

Security metadata (`ip_address`, `user_agent`, `url`) is automatically captured via ASGI middleware using Python's `contextvars`:

```python
# backend/app/security/tenant_context.py
current_request_meta: ContextVar[dict[str, str | None]] = ContextVar(
    "current_request_meta", default={}
)
```

### IP Resolution Rules
1. Check `X-Forwarded-For` header (split by comma and extract first client IP).
2. Fall back to `X-Real-IP`.
3. Fall back to `request.client.host`.

In `record_activity(...)`, if metadata arguments are omitted, the function automatically populates them from `current_request_meta.get()`.

---

## 4. RBAC Permissions & Record-Level Fallback

Audit logs are strictly gated by canonical permissions:

| System Role | `activity_logs:read` | `activity_logs:export` | Record-Level Audit History |
|---|:---:|:---:|:---:|
| **`super_admin`** | Yes (Global) | Yes (Global) | Yes |
| **`admin`** | Yes (Tenant) | Yes (Tenant) | Yes |
| **`project_manager`** | Yes (Tenant) | No | Yes |
| **`reviewer`** | Yes (Tenant) | No | Yes |
| **`developer`** | No (Global Table) | No | Yes (Scoped to entity if holding entity read permission) |

### Entity Fallback Logic
If an actor lacks `activity_logs:read` but requests audit history scoped to a specific entity (`auditable_type` and `auditable_id`), access is granted if they hold that entity's canonical read permission:
- `Project` -> requires `projects:read`
- `Agent` -> requires `agents:read`
- `Execution` -> requires `executions:read`
- `MediaFile` -> requires `media:read`
- `TenantSettings` -> requires `settings:read`

---

## 5. Audit Coverage & Sensitive Field Redaction

### Audit Scope
1. **CRUD Entities:** All mutations on `Project`, `Agent`, `Execution`, `Tenant`, `AIModel`, and `MediaFile` (`created`, `updated`, `deleted`, `restored`, `force_deleted`, `imported`).
2. **Settings Mutations:** `PUT /settings` captures full property diffs of tenant configuration.
3. **Authentication Lifecycle:** Authentication attempts (`login`, `login_failed`, `register`, `password_reset`).

### Sensitive Field Redaction
`record_activity(...)` must redact sensitive fields from `old_values` and `new_values`:
- Keys matching: `*password*`, `*token*`, `*secret*`, `*key*`, `*cred*`, `*auth*`, `*hash*`, `*salt*`.
- Redacted value string: `"[REDACTED]"`.

---

## 6. Frontend UI/UX Standards

Activity Log views must strictly comply with `.skills/dashboard-ui/SKILL.md`:

1. **KPI Statistics Cards:**
   - 4 summary cards: *Total Events*, *Today's Events*, *Created & Updated*, *Deletions & Trashed*.
   - 36-segmented micro-bar pills (`SegmentedProgress` or `SegmentedPillProgress`).
   - Monospace tabular figures (`tabular-nums font-bold`).
2. **Segmented Filter Toolbar:**
   - `TableFilters` and `TableFiltersPanel` integration.
   - Popover multi-selects for *Event Types* and *Entity Types* using `@base-ui/react/popover`.
   - Native date inputs (`Date From`, `Date To`).
   - Removable active filter chips bar.
3. **Diff Inspection Engine:**
   - Visual side-by-side or unified diff comparison via `computeAuditDiff(oldValues, newValues)`.
   - Value formatting: JSON pretty-printing, boolean/null semantics, syntax badges.
   - 3-tab slideover modal: `Changes`, `Raw JSON`, `Metadata`.
4. **Per-Record Timeline Component:**
   - `<ActivityLogTimeline auditableType={...} auditableId={...} />`
   - Progressive 10-item pagination with "Load earlier activity".
   - Color-coded badges by event family (green for create, blue for update, rose for delete, purple for auth).
   - One-click copy activity details to clipboard.
