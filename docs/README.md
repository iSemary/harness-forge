# HarnessForge Documentation

This directory contains architectural specifications and developer guides.

---

## Documentation Structure

```text
docs/
├── architecture/
│   ├── activity-logs/
│   │   └── README.md              # Immutable audit trail, schema diffs, ContextVar metadata, and audit UI
│   ├── media/
│   │   └── README.md              # File upload, magic-byte validation, SVG sanitization, and streaming
│   ├── multi-tenant/
│   │   └── README.md              # Multi-tenancy routing, DB schema, and security boundaries
│   └── rbac/
│       └── README.md              # Role-Based Access Control, permissions matrix, and route guards
├── custom-rag-engine/
│   └── readme.md                  # Custom RAG Engine, pgvector, HNSW, hybrid search, RRF, and UI
└── guides/
    └── local-development/
        └── README.md              # Local setup, DNS configuration, and development workflow
```

---

## Index

### 1. Architecture
- [Custom RAG Engine (Knowledge Base)](custom-rag-engine/readme.md): Production-grade Agent-scoped Knowledge Base combining `pgvector` HNSW dense vector search, PostgreSQL Full-Text Search, Reciprocal Rank Fusion (RRF), background ARQ async ingestion, token-budgeted runtime hooks, and Next.js Shadcn UI.
- [Activity Logs & Centric Audit Trail](architecture/activity-logs/README.md): Details the dual-scope audit system across tenant workspaces and landlord platform, ContextVar request metadata capture, 5-role RBAC with record-level fallback, sensitive field redaction, and Shadcn AI Analytics visual UI.
- [Media Management & File Storage](architecture/media/README.md): Details the centralized multi-tenant media module, magic-byte MIME detection, SVG sanitization, per-category size limits, 5-role RBAC, inline streaming delivery, and `<MediaUploader />` component.
- [Multi-Tenant Architecture](architecture/multi-tenant/README.md): Details the shared database, shared schema strategy with row-level `tenant_id` isolation, wildcard subdomain routing, and cookie session security.
- [Role-Based Access Control (RBAC)](architecture/rbac/README.md): Details the 5-role hierarchy, canonical `resource:action` permissions, tenant overrides, FastAPI dependency injection, and security models.

### 2. Developer Guides
- [Local Development Guide](guides/local-development/README.md): Step-by-step instructions for `/etc/hosts` DNS mapping, Nginx reverse proxy bridging, Docker Compose orchestration, and demo tenant seeding.
