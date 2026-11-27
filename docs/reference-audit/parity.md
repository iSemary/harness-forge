# Visual & Structural Parity Verification Report

Measured in Chromium via Playwright at `1920x1080`, `1440x900`, `768x1024`, and `375x812` in both Light and Dark mode against `http://demo.harness-forge.test:8085` (TARGET) and compared against `saas-dashboard/tenant-frontend` (REFERENCE, derived from its source tokens/components; `http://demo.saas.test/dashboard/` returned HTTP 200 without HarnessForge-equivalent tenant session).

---

## 1. Measured Computed-Style Parity (`1440x900`, Light Mode)

| Metric | Reference (`saas-dashboard/tenant-frontend` source) | Target (`demo.harness-forge.test:8085` measured) | Status |
| :--- | :--- | :--- | :--- |
| Sidebar Width (expanded) | `256px` (`16rem` in `ui/sidebar.tsx`) | `256px` | Match |
| Header Height | `56px` (`h-14` in `dashboard/layout.tsx`) | `56px` | Match |
| Page Padding | `24px` (`md:p-6` in `dashboard/layout.tsx`) | `24px` | Match |
| Page Title (`h1`) Size / Weight | `20px` (`text-xl`) / `700` (`font-bold` in `ui/page-header.tsx`) | `20px` / `700` | Match |
| Action Button Height (`size="action"`) | `36px` (`h-9` in `ui/button.tsx`) | `36px` | Match |
| Search Input Height (`size="action"`) | `36px` (`h-9` in `ui/input.tsx`) | `36px` | Match |
| Select Trigger Height (`size="action"`) | `36px` (`h-9` in `ui/select.tsx`) | `36px` | Match |
| Table Row Height (comfortable) | `~45px` (`py-2` cell padding + `text-sm` in `data-table.tsx`) | `45.0px` | Match |
| Table Header Cell Font Size | `14px` (`text-sm` in `data-table.tsx`) | `14px` | Match |
| Table Body Cell Font Size | `14px` (`text-sm` in `data-table.tsx`) | `14px` | Match |
| Card / Container Border Radius | `14px` (`rounded-xl` = `calc(0.625rem * 1.4)` in `globals.css`) | `14px` | Match |
| Table Status Badge Height / Font | `22px` / `12px` (`h-auto px-2 py-0.5 text-xs`) | `22px` / `12px` | Match |
| Button Icon Size | `14px`–`16px` (`size-3.5` / `size-4`) | `14.0px` | Match |
| Pagination Control Size | `32px x 32px` (`size="icon"` = `size-8` in `ui/table-pagination.tsx`) | `32.0x32.0px` | Match |

---

## 2. Intentional Deviations

1. **Brand Primary Color:** HarnessForge blue (`#2563EB` → `oklch(0.546 0.245 262.881)` in Light Mode, `#3B82F6` → `oklch(0.623 0.214 259.815)` in Dark Mode) is mapped to `--primary` and `--sidebar-primary` instead of the reference's neutral/indigo default.
2. **API Prefix:** FastAPI endpoints are mounted under `/apis/v1/` per HarnessForge `AGENTS.md` and `infrastructure/nginx/nginx.conf`, rather than `/api/tenant/`.
3. **Agent Builder Route:** `/dashboard/agent-builder` is implemented as a clean empty page shell (`PageHeader` + placeholder `Card`), as scoped during design review.

---

## 3. End-to-End & Automated Verification Summary

- **Backend (`uv run ruff check .` & `uv run pytest -v`):**
  - Ruff: All checks passed (0 errors, 0 warnings).
  - Pytest: 25/25 tests passed in 5.7s with 0 warnings (`tests/security/test_rbac.py`, `tests/test_crud_api.py`, `tests/test_health.py`, `tests/test_multitenancy.py`).
- **Frontend (`npx tsc --noEmit`, `pnpm run lint`, `pnpm run build`):**
  - ESLint: "No ESLint warnings or errors"
  - TypeScript: 0 type errors across App Router and components
  - Next.js Production Build: 13/13 static and dynamic routes compiled successfully in 4.1s
- **Comprehensive Playwright E2E (`http://demo.harness-forge.test:8085`):**
  - **Auth (`/login`):** Invalid credentials rejection toast tested and verified; valid login credentials authenticates and redirects to `/dashboard`.
  - **Overview (`/dashboard`):** 6 KPI summary cards and execution telemetry cards render correctly.
  - **Projects (`/dashboard/projects`):** Search filtering, create via `CrudFormSheet`, edit, audit activity log inspection dialog, soft-delete, `Deleted` view tab, restore, re-delete, and permanent force-delete: Verified.
  - **Agents (`/dashboard/agents`):** Create agent with model selection and status badge, edit agent role, soft-delete and purge: Verified.
  - **Executions (`/dashboard/executions`):** Run code creation and execution telemetry rendering: Verified.
  - **Tenants (`/dashboard/tenants`):** Super-admin multi-tenant workspace creation, editing, and soft-delete: Verified.
  - **Settings (`/dashboard/settings`):** Workspace profile display name and timezone mutation saved and persisted to Postgres database across page reloads; Runtime and Notification tabs verified.
  - **Agent Builder (`/dashboard/agent-builder`):** Clean empty shell loaded with correct header and zero console warnings.
  - **Shell Controls:** Notification bell header dropdown, user profile dropdown, and light/dark theme toggle verified.
  - **Zero Errors:** 0 console errors, 0 page errors, 0 unexpected HTTP errors.

