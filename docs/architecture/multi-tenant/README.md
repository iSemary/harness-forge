# Multi-Tenancy Architecture

HarnessForge uses a **shared database, shared schema** architecture with strict row-level isolation and subdomain-based routing.

---

## 1. Subdomain Resolution & Nginx Routing

All incoming traffic reaches the reverse proxy (Nginx) listening on port 80:

- **Root Domain (`harness-forge.test`)**:
  - Serves the marketing and workspace onboarding frontend (`src/app/(marketing)`).
  - Handles cross-tenant admin operations.
- **Tenant Subdomains (`[subdomain].harness-forge.test`)**:
  - Automatically mapped by Nginx:
    - `/` -> Next.js frontend (`src/app/(app)`).
    - `/apis/*` -> FastAPI backend (versioned endpoints).
    - `/docs`, `/redoc`, `/openapi.json` -> Interactive API documentation.
    - `/health`, `/ready` -> Infrastructure probes.
  - Next.js middleware inspects `Host` header and attaches `x-tenant-slug` for Server Components.
  - FastAPI middleware and dependencies strictly resolve the tenant by slug from `Host` and verify membership.

---

## 2. Database Model Isolation

Every tenant-scoped table inherits from `TenantScopedMixin`:

```python
class TenantScopedMixin:
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
```

Tables scoped to tenants include:
- `projects`
- `agents`
- `executions`
- `deployments`
- `credentials`

Global tables:
- `tenants`
- `users`
- `memberships` (joins users and tenants with assigned roles)

---

## 3. Security Boundaries

1. **Host Header Validation**: Subdomains are strictly parsed and sanitized against RFC 1123 regex and reserved keyword blocklists (`api`, `admin`, `app`, `www`).
2. **FastAPI Dependency Enforcement**: Endpoints protected with `Depends(get_current_tenant_membership)` ensure that the authenticated user belongs to the requested tenant subdomain.
3. **Session Cookies**: Auth cookies use `SameSite=Lax` and wildcard domain `.harness-forge.test`, enabling seamless SSO across workspace subdomains while keeping tokens inaccessible to JavaScript.
