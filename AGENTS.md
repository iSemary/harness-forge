# HarnessForge AI Agent Guidelines

This repository enforces strict architectural, security, and UI/UX conventions across all monorepo modules. Any AI agent or developer contributing to this codebase must adhere to the persistent skills defined in `.skills/`:

## 1. Frontend Development (`frontend/`)
- **MANDATORY**: Always read [`.skills/dashboard-ui/SKILL.md`](.skills/dashboard-ui/SKILL.md) and review [`.skills/dashboard-ui/templates.md`](.skills/dashboard-ui/templates.md) before creating, modifying, or styling any component, layout, or page in `frontend/`.
- Maintain the Shadcn AI Analytics visual standard: crisp 1px `#E4E4E7` borders (`border-zinc-200`), `#FAFAFA` canvas background, pure white surfaces, high-contrast dark CTAs (`bg-zinc-900`), strict typography rules (`tabular-nums`), and signature patterns (KPI cards with 30-40 segmented micro-bar pills, segmented filter toolbars).

## 2. Backend RBAC & Authorization (`backend/`)
- **MANDATORY**: Always read [`.skills/backend-rbac/SKILL.md`](.skills/backend-rbac/SKILL.md) and review [`.skills/backend-rbac/templates.md`](.skills/backend-rbac/templates.md) before adding or editing any backend API endpoint, service, or model.
- Strictly adhere to the 5-role hierarchy (`super_admin`, `admin`, `developer`, `project_manager`, `reviewer`).
- Every API endpoint in `backend/app/api/v1/` must declare an authorization dependency (`Depends(require_permission(...))` or `Depends(require_role(...))`) unless explicitly marked with `@public_endpoint`.
- Never check role strings directly in business logic - always evaluate granular permissions.

## 3. API Routing & Versioning (`backend/`, `frontend/`, `infrastructure/`)
- **MANDATORY**: Always read [`.skills/api-versioning/SKILL.md`](.skills/api-versioning/SKILL.md) and review [`.skills/api-versioning/templates.md`](.skills/api-versioning/templates.md) before adding API endpoints or consuming them from the frontend.
- All versioned feature endpoints must be mounted under `/apis/v1/` via `backend/app/api/v1/router.py`. Never mount feature routers directly onto `app` in `main.py` or use deprecated `/api/v1/` paths.
- Keep unversioned infrastructure probes (`/health`, `/ready`) at root.
- Ensure frontend API client calls use `/apis/v1/`.
