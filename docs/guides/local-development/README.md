# Local Development Guide

This guide explains how to run HarnessForge locally with wildcard subdomain routing.

---

## Prerequisites
- Docker & Docker Compose
- Node.js 22+ & pnpm
- Python 3.12+ & uv

---

## 1. Configure Local DNS & Reverse Proxy
### Automatic Wildcard DNS (Recommended)
To automatically resolve `*.harness-forge.test` (and all other `.test` domains) to `127.0.0.1` without needing to modify `/etc/hosts` for every new tenant:
```bash
./scripts/local/setup-wildcard-dns.sh
```
This configures NetworkManager's `dnsmasq` plugin with `address=/.test/127.0.0.1`.

### Static Hosts Entry (Fallback)
If you prefer not to use NetworkManager dnsmasq, add baseline test domains to `/etc/hosts`:
```bash
./scripts/local/setup-hosts.sh
```
*Note: Without wildcard DNS, any new tenant created during onboarding (e.g. `[tenant].harness-forge.test`) will need to be added to `/etc/hosts` manually.*

### Host Nginx Bridge (Port 80)
If your host machine already runs system Nginx on port 80 (e.g. for other `.test` projects), bridge `*.harness-forge.test` to the Docker Nginx container (port 8085):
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
- **Backend API Health**: [http://demo.harness-forge.test/apis/v1/health](http://demo.harness-forge.test/apis/v1/health) (or `:8085/apis/v1/health`)
- **Interactive Swagger Docs**: [http://demo.harness-forge.test/docs](http://demo.harness-forge.test/docs) (or `:8085/docs`)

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
