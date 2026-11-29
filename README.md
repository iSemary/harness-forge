# HarnessForge

An open-source platform for designing, building, running, and deploying AI agent harnesses with visual workflows, code-first customization, and self-hosted execution.

---

- [Architecture Highlights](#architecture-highlights)
- [Directory Structure](#directory-structure)
- [Quickstart](#quickstart)
    - [1. Local Domain & Reverse Proxy Setup](#1-local-domain--reverse-proxy-setup)
    - [2. Start the Stack with Docker Compose](#2-start-the-stack-with-docker-compose)
    - [3. Seed Demo Data](#3-seed-demo-data)
    - [4. Verify in Browser](#4-verify-in-browser)
- [Quality Assurance & Verification](#quality-assurance--verification)
- [Documentation Index](#documentation-index)

---

## Architecture Highlights

- **Multi-Tenancy**: Shared database, shared schema with row-level `tenant_id` scoping.
- **Subdomain Routing**:
  - `http://harness-forge.test/`: Public landing page and tenant onboarding portal.
  - `http://[tenant].harness-forge.test/`: Tenant-scoped workspace dashboard (e.g. `demo.harness-forge.test`).
  - `http://[tenant].harness-forge.test/apis/`: FastAPI backend with strict `Host` header tenant resolution.
- **Reverse Proxy**: Nginx orchestrates frontend and API routing seamlessly, avoiding cross-origin / CORS friction.

---

## Directory Structure

```text
harnessforge/
├── frontend/                     # Next.js + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── app/                  # App Router: (marketing) and (app) route groups
│   │   ├── components/           # Reusable UI primitives and layout
│   │   ├── features/             # Feature-first domain modules
│   │   ├── hooks/                # Custom React hooks
│   │   └── lib/                  # Utilities and API client
│   └── next.config.ts
├── backend/                      # FastAPI + SQLAlchemy 2.0 (asyncpg) + Alembic
│   ├── app/
│   │   ├── api/v1/               # Versioned REST endpoints
│   │   ├── core/                 # Config, async database, security
│   │   ├── modules/              # Modular domain services (tenants, memberships, etc.)
│   │   ├── security/             # Tenant context & subdomain extraction
│   │   └── main.py               # FastAPI application
│   ├── tests/                    # Pytest test suite
│   └── alembic/                  # Database migrations
├── infrastructure/
│   ├── docker/                   # Dockerfiles
│   ├── nginx/                    # Nginx reverse proxy configuration
│   └── scripts/                  # Development scripts
├── docs/                         # Architecture and guide docs
├── examples/                     # Agent definition examples
├── scripts/                      # Setup scripts
└── docker-compose.yml
```

---

## Quickstart

### 1. Local Domain & Reverse Proxy Setup
For automatic wildcard subdomain resolution across all newly registered tenants (`*.harness-forge.test`), configure local wildcard DNS:
```bash
./scripts/local/setup-wildcard-dns.sh
```

Or add baseline static entries to `/etc/hosts`:
```bash
./scripts/local/setup-hosts.sh
```

If you run a system Nginx on port 80 (e.g. for other `.test` projects), bridge it to the container:
```bash
./scripts/local/setup-nginx.sh
```

### 2. Start the Stack with Docker Compose
```bash
docker compose up -d
```

### 3. Seed Demo Data
```bash
docker compose exec backend python scripts/seed.py
```

### 4. Verify in Browser
- **Via Host Nginx (Port 80)**:
  - Public Landing / Onboarding: [http://harness-forge.test](http://harness-forge.test)
  - Demo Tenant Dashboard: [http://demo.harness-forge.test](http://demo.harness-forge.test)
  - Health API: [http://demo.harness-forge.test/apis/v1/health](http://demo.harness-forge.test/apis/v1/health)
  - Interactive Docs: [http://demo.harness-forge.test/docs](http://demo.harness-forge.test/docs)
- **Direct Container Access (Port 8085)**:
  - Demo Tenant Dashboard: [http://demo.harness-forge.test:8085](http://demo.harness-forge.test:8085)
  - Health API: [http://demo.harness-forge.test:8085/apis/v1/health](http://demo.harness-forge.test:8085/apis/v1/health)
  - Interactive Docs: [http://demo.harness-forge.test:8085/docs](http://demo.harness-forge.test:8085/docs)

---

## Quality Assurance & Verification

- **Backend Automated Tests**:
  ```bash
  cd backend && source .venv/bin/activate && pytest
  ```
- **Frontend Production Build**:
  ```bash
  cd frontend && pnpm build
  ```

---

## Documentation Index

- [Documentation Overview](docs/README.md)
- [Multi-Tenancy Architecture](docs/architecture/multi-tenant/README.md)
- [Role-Based Access Control (RBAC)](docs/architecture/rbac/README.md)
- [Local Development Guide](docs/guides/local-development/README.md)
