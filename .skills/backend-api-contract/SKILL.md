---
name: backend-api-contract
description: Backend API contract standards for HarnessForge — unified API response inheritance, field projection for list endpoints, repository pattern for data access, mandatory doc comments, and authorization rules.
---

# Backend API Contract Specification

This skill defines the mandatory API contract standards that every backend module, service, repository, and route in `backend/app/` must follow. It ensures consistent response shapes, frontend-friendly field projection, repository-based data access, complete documentation, and RBAC authorization.

---

## 1. Unified API Response Inheritance

All API responses inherit from a single solid base so the frontend can rely on a predictable envelope.

### Response hierarchy

```
BaseApiResponse (status, message)
├── ApiResponse<T>              (+ data: T | None)           → single-resource success
│   └── PaginatedApiResponse<T> (+ meta: PaginationMeta)     → paginated list success
└── ErrorApiResponse            (+ error: ApiError)          → error (4xx/5xx)
        ApiError { code: ErrorCode, message, field?, details? }
```

### Error codes (`ErrorCode` enum)

| Code | Meaning |
|------|---------|
| `not_found` | Resource does not exist |
| `validation_error` | Request validation failed |
| `unauthorized` | Authentication required |
| `forbidden` | Insufficient permissions |
| `bad_request` | Malformed request |
| `conflict` | Resource conflict (e.g. duplicate) |
| `unprocessable_entity` | Semantic validation failure |
| `internal_server_error` | Unexpected server error |
| `rate_limited` | Rate limit exceeded |

### Helper functions

- `api_success(data, message, status_code)` — returns a dict for 200 (FastAPI auto-serializes) or `JSONResponse` for non-200 success codes.
- `api_created(data, message)` — convenience for 201 Created.
- `api_paginated(items, total, page, per_page, message)` — paginated success envelope with `meta`.
- `api_error(message, status_code, code, errors, field, details)` — standardized error envelope with a structured `error` object containing `code`, `message`, `field`, and `details`.

All endpoints must return responses through these helpers; never return raw model instances or undocumented dicts directly.


## 2. Field Projection — Frontend-Needs-Only Responses

List endpoints must return **only** the attributes the frontend dashboard actually consumes. Large or unused fields (e.g. `workflow_graph` JSON, `deleted_at`, `system_prompt` on list views) must be excluded from list responses.

### Pattern: lean list schema vs full detail schema

For every entity with a list endpoint, define two schemas:

- `*ListResponse` — lean projection for `GET /{resource}` list views.
- `*Response` — full record for `GET /{resource}/{id}`, `POST`, and `PUT` endpoints.

### Agents example

**`AgentListResponse`** (used by `GET /apis/v1/agents`): `id`, `uuid`, `name`, `role`, `model`, `status`, `created_at`, `updated_at`.

**`AgentResponse`** (used by detail/create/update): all fields including `workflow_graph`, `system_prompt`, `temperature`, `deleted_at`.

`build_crud_router` accepts optional `list_schema` and `detail_schema`. When provided, the list endpoint uses `list_schema`; get/create/update/restore use `detail_schema`. Both default to `response_schema` for backward compatibility. This rule applies across all APIs.


## 3. Repository Pattern for Data Access

No service may contain raw SQLAlchemy queries. All data access must be delegated to a repository.

`app/repositories/base.py` defines `BaseRepository[ModelT]` extending `BaseCrudRepository`. It provides `list_paginated`, `get_by_id`, `create`, `update`, `soft_delete`, `bulk_soft_delete`, `restore`, `force_delete`, `count`, `exists`.

Per-module repositories live in `app/modules/{module}/repositories.py` (e.g. `RoleRepository`, `TenantUserRepository`, `UserRepository`, `TenantOwnerRepository`, `TenantRepository`, `MediaFileRepository`, `SqlAlchemyPlaygroundRepository`).

Services instantiate repositories as module-level singletons and delegate data access. Business logic stays in the service; SQL lives only in the repository.


## 4. Mandatory Doc Comments

Every public method on every service, repository, and endpoint function must have a docstring:

```python
    """One-sentence purpose.

    Args:
        arg_name: Description.

    Returns:
        Description of the return value.

    Raises:
        HTTPException: When/why it is raised.
    """
```

Required coverage: all service methods, all repository methods, all FastAPI route functions under `/apis/v1/`, all module-level helpers. Document `Args`, `Returns`, and `Raises` where applicable.


## 5. Authorization Rules

Every route under `/apis/v1/` must declare an authorization dependency unless marked `@public_endpoint`:

- `Depends(require_permission(Permission.RESOURCE_ACTION))`
- `Depends(require_role(RoleEnum.SUPER_ADMIN))`

Never check role strings in business logic — use `actor.has_permission(...)` / `actor.assert_permission(...)`. Tenant endpoints inject `db = Depends(get_request_db)`, never `get_db()`.


## 6. API Path Convention

All versioned feature endpoints mount under `/apis/v1/` via `backend/app/api/v1/router.py`. Never mount feature routers directly onto `app` in `main.py` or use deprecated `/api/v1/` paths. `/health`, `/ready` remain at root.


## 7. Backward Compatibility

- Existing helper names (`api_success`, `api_paginated`, `api_error`) are preserved.
- `list_schema`/`detail_schema` default to `response_schema` when not provided.
- Repository methods preserve prior service-call signatures.