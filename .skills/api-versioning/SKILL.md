---
name: api-versioning
description: API Versioning and Routing Architecture Standards (/apis/v1/) for HarnessForge
---

# API Versioning & Routing Architecture Specification

This skill documents the centralized version prefix rules, decoupled router architecture, and resource naming conventions across HarnessForge (`backend/`, `frontend/`, `infrastructure/`).

---

## 1. Centralized Version Prefix Rules

1. **Strict `/apis/v1/` Prefix**:
   - All versioned feature endpoints must resolve under the `/apis/v1/` prefix:
     - `settings.API_BASE_PREFIX = "/apis"`
     - `settings.API_V1_PREFIX = "/apis/v1"`
   - Examples:
     - `http://demo.harness-forge.test/apis/v1/health`
     - `http://demo.harness-forge.test/apis/v1/auth/login`
     - `http://demo.harness-forge.test/apis/v1/tenants/current`
     - `http://demo.harness-forge.test/apis/v1/projects`
     - `http://demo.harness-forge.test/apis/v1/agents`
     - `http://demo.harness-forge.test/apis/v1/executions`
   - **Deprecated Pattern**: Never use `/api/v1/` or unversioned feature paths.
2. **Root Infrastructure Probes**:
   - Orchestration, load balancer, and container readiness probes are mounted unversioned at root:
     - `GET /health`: Liveness probe
     - `GET /ready`: Readiness probe
3. **OpenAPI Documentation**:
   - Interactive Swagger and ReDoc documentation are exposed at:
     - Swagger UI: `/docs`
     - ReDoc: `/redoc`
     - OpenAPI Schema: `/openapi.json`

---

## 2. Decoupled Architecture for Version Scalability

To allow seamless introduction of future API versions (e.g., `/apis/v2/`):

- **Domain Logic is Version-Agnostic (`backend/app/modules/<feature>/`)**:
  - SQLAlchemy models, database repositories, and service business logic live strictly inside `backend/app/modules/<feature>/service.py`.
  - Services must never depend on version-specific HTTP request/response schemas or HTTP status codes.
- **HTTP Routing & DTOs are Version-Specific (`backend/app/api/v1/`)**:
  - Request and response Pydantic DTOs, parameter parsers, and HTTP route handlers live in `backend/app/api/v1/endpoints/<feature>.py`.
  - Introducing `v2` in the future simply requires creating `backend/app/api/v2/` without altering or duplicating core domain models and services.
- **Centralized Aggregator (`backend/app/api/v1/router.py`)**:
  - All v1 endpoints are registered on `api_v1_router = APIRouter()`.
  - `main.py` only mounts `app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)`. Never mount module routers directly onto `app`.

---

## 3. URL & Resource Naming Conventions

- **Plural Kebab-Case**: Resource collection routes must use plural kebab-case nouns:
  - `/apis/v1/agent-blueprints`
  - `/apis/v1/execution-traces`
- **Standard HTTP Verbs**:
  - `GET /apis/v1/<resources>`: List items (200 OK)
  - `GET /apis/v1/<resources>/{id}`: Retrieve item (200 OK)
  - `POST /apis/v1/<resources>`: Create item (201 Created)
  - `PUT /apis/v1/<resources>/{id}`: Replace item (200 OK)
  - `PATCH /apis/v1/<resources>/{id}`: Partial update (200 OK)
  - `DELETE /apis/v1/<resources>/{id}`: Delete item (204 No Content)
- **Frontend Client Sync Rule**:
  - Frontend API clients (`frontend/src/lib/api-client.ts`) must configure base path `/apis/v1/`.
