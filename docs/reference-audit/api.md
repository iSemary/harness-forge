# Reference Backend API Audit (`saas-dashboard/backend`)

Source repository: `/home/abdelrahman/me/personal-projects/saas/saas-dashboard/backend` (read-only).

---

## 1. Route Organization & URL Conventions
- **Shared API routes:** `routes/api.php` (`/api/*`) for bootstrap, bulk actions, imports, webhooks, health.
- **Tenant & Landlord surfaces:** `routes/api/tenant.php` (`/api/tenant/*`), `routes/api/landlord.php` (`/api/landlord/*`), plus module-scoped route files such as `modules/POS/Presentation/Routes/api.php` (`/api/tenant/pos/*`).
- **Middleware stacks (example `modules/POS/Presentation/Routes/api.php#L40-L43`):**
  `['auth:api', 'tenant_roles', 'brand.scope', 'branch.scope', 'throttle:60,1']`
- **Canonical CRUD URL pattern (example: Tags, `modules/POS/Presentation/Routes/api.php#L135-L143`):**
  - `GET /tags` → `index` (paginated list or `all=1` / `per_page=-1`)
  - `POST /tags` → `store` (`201 Created`)
  - `PUT /tags/{id}` → `update` (`200 OK`)
  - `DELETE /tags/{id}` → `destroy` (soft delete, `200 OK`)
  - `POST /tags/bulk-delete` → `bulkDelete` (`200 OK`, body: `{ "ids": [...] }`)
  - `POST /tags/{id}/restore` → `restore` (`200 OK`)
  - `DELETE /tags/{id}/force` → `forceDelete` (`200 OK` if trashed, `422` if not trashed)

---

## 2. Layered Architecture
1. **Routes (`Presentation/Routes/api.php`):** Declares HTTP verbs, URL paths, route names, and middleware.
2. **FormRequests (`Presentation/Http/Requests/StoreTagRequest.php`, `app/Http/Requests/TableListRequest.php`):** Validates/normalizes input before controller execution; prohibits spoofed tenant/brand/branch IDs.
3. **Controllers (`Presentation/Http/Controllers/Api/TagApiController.php`):** Thin HTTP adapters using `ApiResponseEnvelope`. Delegates to Service and formats output via API Resource.
4. **Services (`Application/Services/TagService.php`):** Orchestrates domain actions and passes actor/user context (`created_by`).
5. **Repositories (`Infrastructure/Persistence/TagRepository.php` extending `App\Repositories\BaseRepository`):** Builds Eloquent queries, applies search/filters/date ranges/trashed scope, whitelists sortable columns, and executes CRUD.
6. **Models (`Domain/Entities/Tag.php`):** Eloquent models with `SoftDeletes` and audit traits.
7. **Resources (`Http/Resources/TagResource.php` extending `BaseResource`):** Explicit field projection (`id`, `uuid`, domain fields, ISO dates `created_at`, `updated_at`, `deleted_at`).

---

## 3. Response & Error Contract (`app/Http/Controllers/ApiResponseEnvelope.php`)
- **Success (single item / action):**
  ```json
  {
    "status": "success",
    "data": { ... },
    "message": "Created successfully"
  }
  ```
- **Paginated list (`apiPaginated`):**
  ```json
  {
    "status": "success",
    "data": [ ... ],
    "message": "",
    "meta": {
      "current_page": 1,
      "last_page": 5,
      "per_page": 10,
      "total": 48
    }
  }
  ```
  When `per_page=-1` / `all=1`, `apiPaginated` returns the same envelope with `current_page: 1`, `last_page: 1`, `per_page: <count>`, `total: <count>`.
- **Error (`apiError` / `Handler.php`):**
  ```json
  {
    "status": "error",
    "data": null,
    "message": "Validation failed",
    "errors": { "field": ["Error message"] }
  }
  ```
- **Status codes:** `200` (GET/PUT/DELETE/restore/bulk-delete), `201` (POST create), `401` (unauthenticated), `403` (unauthorized/missing permission), `404` (not found), `422` (validation error or force-delete on non-trashed record), `429` (rate limited), `500` (server error).
- **Casing & formats:** `snake_case` field names, ISO-8601 timestamps, UUIDs alongside integer IDs where applicable (`uuid` used by frontend `SimpleCRUDPage<T extends { uuid: string }>`).

---

## 4. List Query Contract (`app/Http/Requests/TableListRequest.php`)
- `page` (int, default `1`, min `1`)
- `per_page` (int `1..100`, default `10`; sentinels `-1`, `0`, `"all"`, or `all=1` return all records; values > 100 clamp to `100`, < 1 clamp to `1`)
- `search` (string, max `255`)
- `sort_by` (string, whitelisted per repository)
- `sort_direction` (`"asc" | "desc"`, default `"asc"` in `TableListRequest`, `"desc"` fallback in `TagRepository`)
- `trashed` (`"without" | "with" | "only"`, default `"without"`)
- `date_from`, `date_to` (date strings applied to `created_at`)
- `filters[...]` or root-level filter keys (`status`, `type`, `priority`, etc.; root wins over nested `filters`).

---

## 5. Cross-Cutting Capabilities
- **Soft Deletes:** `deleted_at` column; `trashed=only` lists trash; `POST /{id}/restore` restores; `DELETE /{id}/force` permanently deletes only when already soft-deleted (else `422`).
- **Bulk Actions:** `POST /{resource}/bulk-delete` with `{ ids: [...] }`.
- **Audit History:** `AuditResource.php` + `/activity-logs` queried by `auditable_type` and `auditable_id` for row-level history drawer.
- **Auth & Permissions:** Passport Bearer/cookie auth; `/me` returns user profile + `roles` + flat `permissions` string array so frontend `hasPerm(...)` gates UI actions.
- **Tenancy:** Multi-tenant isolation resolved by subdomain / request context; tenant-scoped queries never trust client-supplied `tenant_id`.

---

## 6. HarnessForge Adaptation Notes
- **URL Prefix:** Per HarnessForge `AGENTS.md` and `infrastructure/nginx/nginx.conf`, all versioned endpoints live under `/apis/v1/` (e.g. `/apis/v1/projects`, `/apis/v1/agents`, `/apis/v1/executions`, `/apis/v1/tenants`, `/apis/v1/settings`, `/apis/v1/activity-logs`, `/apis/v1/notifications`).
- **Python Mapping:**
  - `TableListRequest` → FastAPI `TableListParams` dependency (`app/core/query.py`)
  - `ApiResponseEnvelope` → Pydantic/JSON helpers `api_success`, `api_paginated`, `api_error` (`app/core/response.py`) + global FastAPI exception handlers
  - `BaseRepository` + `SoftDeletes` → `SoftDeleteMixin` + `BaseCrudRepository` / `BaseCrudService` (`app/core/crud.py`)
  - `FormRequest` → Pydantic v2 `Create` / `Update` / `BulkDelete` schemas
  - `TagResource` → Pydantic v2 `Response` models
