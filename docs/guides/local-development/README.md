# Local Development Guide

This guide explains how to run HarnessForge locally with wildcard subdomain routing.

---

## Prerequisites
- Docker & Docker Compose
- Node.js 22+ & pnpm
- Python 3.12+ & uv

---

## 1. Configure Local DNS & Reverse Proxy
Add the test domains to `/etc/hosts`:
```bash
./scripts/local/setup-hosts.sh
```

If your host machine already runs system Nginx on port 80 (for other `.test` projects), bridge the domain to the container:
```bash
./scripts/local/setup-nginx.sh
```

---

## 2. Start Services via Docker Compose
To start the stack (PostgreSQL on 5435, Backend on 8001, Frontend on 3000, Nginx on 8085):
```bash
docker compose up -d
```

---

## 3. Seed Demo Tenant & Admin User
```bash
docker compose exec backend python scripts/seed.py
```

---

## 4. Local Access URLs
- **Onboarding**: [http://harness-forge.test](http://harness-forge.test) (or `:8085`)
- **Demo Workspace**: [http://demo.harness-forge.test](http://demo.harness-forge.test) (or `:8085`)
- **Backend API Health**: [http://demo.harness-forge.test/api/v1/health](http://demo.harness-forge.test/api/v1/health) (or `:8085/api/v1/health`)
- **Interactive Swagger Docs**: [http://demo.harness-forge.test/api/docs](http://demo.harness-forge.test/api/docs) (or `:8085/api/docs`)

---

## 5. Running Backend Standalone (for testing)
```bash
cd backend
source .venv/bin/activate
pytest
```

---

## 6. Running Frontend Standalone
```bash
cd frontend
pnpm dev
```
