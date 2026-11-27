# HarnessForge Documentation

This directory contains architectural specifications, architecture, and developer guides.

---

## Documentation Structure

```text
docs/
├── architecture/
│   └── multi-tenant/
│       └── README.md              # Multi-tenancy routing, DB schema, and security boundaries
└── guides/
    └── local-development/
        └── README.md              # Local setup, DNS configuration, and development workflow
```

---

## Index

### 1. Architecture
- [Multi-Tenant Architecture](architecture/multi-tenant/README.md): Details the shared database, shared schema strategy with row-level `tenant_id` isolation, wildcard subdomain routing, and cookie session security.

### 3. Developer Guides
- [Local Development Guide](guides/local-development/README.md): Step-by-step instructions for `/etc/hosts` DNS mapping, Nginx reverse proxy bridging, Docker Compose orchestration, and demo tenant seeding.
