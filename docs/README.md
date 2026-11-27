# HarnessForge Documentation

This directory contains architectural specifications and developer guides.

---

## Documentation Structure

```text
docs/
├── architecture/
│   ├── multi-tenant/
│   │   └── README.md              # Multi-tenancy routing, DB schema, and security boundaries
│   └── rbac/
│       └── README.md              # Role-Based Access Control, permissions matrix, and route guards
└── guides/
    └── local-development/
        └── README.md              # Local setup, DNS configuration, and development workflow
```

---

## Index

### 1. Architecture
- [Multi-Tenant Architecture](architecture/multi-tenant/README.md): Details the shared database, shared schema strategy with row-level `tenant_id` isolation, wildcard subdomain routing, and cookie session security.
- [Role-Based Access Control (RBAC)](architecture/rbac/README.md): Details the 5-role hierarchy, canonical `resource:action` permissions, tenant overrides, FastAPI dependency injection, and security models.

### 2. Developer Guides
- [Local Development Guide](guides/local-development/README.md): Step-by-step instructions for `/etc/hosts` DNS mapping, Nginx reverse proxy bridging, Docker Compose orchestration, and demo tenant seeding.
