# HarnessForge Backend

FastAPI asynchronous backend for HarnessForge multi-tenant platform.

## Features
- Async SQLAlchemy 2.0 with asyncpg
- Alembic database migrations
- Strict Host header subdomain tenant resolution
- JWT authentication with HttpOnly cookie support
- Domain modules: Tenants, Memberships, Projects, Agents, Executions, Deployments, Credentials

## Running Locally
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
