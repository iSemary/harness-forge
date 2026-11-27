---
name: dashboard-ui
description: Reference-Aligned UI/UX Design System Specification for HarnessForge Frontend Dashboard (Tailwind v4 + shadcn base-nova)
---

# Dashboard UI Design System Specification

This skill documents the visual, structural, and interaction design system for HarnessForge (`frontend/`), aligned with the `saas` reference (`base-nova` + Tailwind CSS v4 + OKLCH tokens). All dashboard pages, shells, and feature components must follow these rules.

---

## 1. Stack & Token Architecture (`frontend/src/app/globals.css`)

- **Framework:** Next.js App Router + Tailwind CSS v4 (`@tailwindcss/postcss`, `@theme inline`) + `tw-animate-css` + `shadcn` `base-nova` (`@base-ui/react`).
- **Color Tokens (OKLCH):**
  - **Light Mode (Default for `(app)/dashboard`):**
    - `--background`: `oklch(1 0 0)` | `--foreground`: `oklch(0.145 0 0)`
    - `--card` / `--popover`: `oklch(1 0 0)`
    - `--border` / `--input`: `oklch(0.922 0 0)`
    - `--muted` / `--secondary` / `--accent`: `oklch(0.97 0 0)` | `--muted-foreground`: `oklch(0.556 0 0)`
    - `--primary` (HarnessForge Blue `#2563EB`): `oklch(0.546 0.245 262.881)` | `--primary-foreground`: `oklch(0.985 0 0)`
    - `--sidebar`: `oklch(0.985 0 0)` | `--sidebar-border`: `oklch(0.922 0 0)` | `--sidebar-primary`: `oklch(0.546 0.245 262.881)`
  - **Dark Mode (`.dark` class):**
    - `--background`: `oklch(0.145 0 0)` | `--foreground`: `oklch(0.985 0 0)`
    - `--card` / `--popover`: `oklch(0.205 0 0)`
    - `--border`: `oklch(1 0 0 / 10%)` | `--input`: `oklch(1 0 0 / 15%)`
    - `--primary` (HarnessForge Blue `#3B82F6`): `oklch(0.623 0.214 259.815)`
    - `--sidebar`: `oklch(0.205 0 0)` | `--sidebar-border`: `oklch(1 0 0 / 10%)`
  - **Semantic Status Tokens:** `--success`, `--warning`, `--info`, `--destructive`.
- **Radius (`--radius: 0.625rem`):** `--radius-sm` (`6px`), `--radius-md` (`8px`), `--radius-lg` (`10px`), `--radius-xl` (`14px`).
- **Control Heights:**
  - Default form controls (`Button`, `Input`, `SelectTrigger`): `h-8` (`32px`).
  - Toolbar & `PageHeader` action controls (`size="action"`): `h-9` (`36px`).
  - Icon buttons: `size="icon"` (`32px`), `size="icon-sm"` (`28px`), `size="icon-lg"` (`36px`).
- **Typography:**
  - `body`: `font-sans` (`ui-sans-serif, system-ui, sans-serif`), `letter-spacing: -0.01em`.
  - Always apply `tabular-nums` on IDs, counts, pagination ranges, durations, token counts, and timestamps.

---

## 2. App Shell (`frontend/src/components/layout/dashboard-shell.tsx`, `ui/sidebar.tsx`)

- **Sidebar (`collapsible="icon"`):**
  - Expanded width `16rem` (`256px`), collapsed icon-rail width `3rem` (`48px`), mobile Sheet width `18rem`.
  - Top `SidebarHeader`: `h-14` (`56px`) with `border-b border-sidebar-border` and brand mark + workspace title.
  - Sections: `Recently Opened` + uppercase `SidebarGroupLabel` sections (`Main`, `Workspace`, `Administration`) with `SidebarMenuButton` (`isActive`, `tooltip`).
  - `SidebarFooter`: `UserNavMenu` (`variant="sidebar"`) + Logout / Quick Command action buttons (`size="action"`).
- **Sticky Top Header (`h-14`):**
  - Left: `SidebarTrigger` + quick `+ New Project` action (`size="action"`).
  - Center: Global search trigger (`⌘K`) opening `DashboardCommandPalette`.
  - Right: `LanguageSwitcher`, `ThemeToggleIcon`, `NotificationHeaderMenu` (unread badge), `UserNavMenu` (`variant="header"`).
- **Content Container & FAB:**
  - Outer padding `p-4 md:p-6`, inner card `rounded-xl border border-border/80 bg-card p-4 shadow-sm md:p-6`.
  - Bottom footer + floating quick-command button (`fixed bottom-5 end-5`).

---

## 3. Canonical List Page & DataTable Pattern (`SimpleCRUDPage` + `DataTable`)

Every list page (`/dashboard/projects`, `/dashboard/agents`, `/dashboard/executions`, `/dashboard/tenants`) uses `SimpleCRUDPage<T>`:
1. **`PageHeader`:** Auto-derived breadcrumbs, primary icon, `text-xl font-bold tracking-tight` title, `text-xs text-muted-foreground` subtitle, and right-aligned `size="action"` buttons: `Filters` (`TableFiltersTrigger`), `Import`, `Deleted` toggle, `+ New <Resource>`.
2. **Filter Panel & Chips:** Collapsible `TableFiltersPanel` + active filter chips with `Clear Filters`.
3. **`DataTable`:**
   - Toolbar: left search input (`size="action"`), right controls (`Views` saved-views dropdown, per-page `Select`, conditional `Delete Selected`, density toggle, column visibility dropdown, CSV export, refresh).
   - Top & bottom `TablePagination` (`Showing X–Y of N records` above table).
   - Table wrapper `rounded-lg border border-border/70 bg-background` with sticky `bg-muted` header, `px-3 py-2` comfortable / `px-3 py-1` compact cell padding, `CopyableId`, `DateTimeCell`, status `Badge`, and row actions (`ActivityLogButton`, Edit, Delete / Restore / Force Delete).
4. **Sheets & Dialogs:** `CrudFormSheet` for create/edit, `ConfirmDialog` for delete/bulk-delete/force-delete, `ImportSheet` for CSV import.

---

## 4. Do / Don't Rules

- **DO** use `size="action"` on all `PageHeader` and `DataTable` toolbar controls so heights align at `36px`.
- **DO** use `SimpleCRUDPage` + `DataTable` + `CrudFormSheet` for all resource list pages.
- **DO** gate create/edit/delete/restore/import actions with `hasPermission("resource:action")`.
- **DO** use `Skeleton` (`@/components/ui/skeleton`) for page, table, and card loading states, and `DotmSquare4` (`@/components/ui/dotm-square-4`) for button loading states.
- **DO** use `api` (`src/lib/api.ts`) so `/apis/v1` baseURL, `X-Tenant-Slug`, single-flight GET dedupe, and envelope unwrapping work automatically.
- **DON'T** use spinning cube loaders or unstyled spinners — use Skeleton loaders for surfaces and `DotmSquare4` for buttons.
- **DON'T** hardcode hex colors or raw Tailwind `bg-zinc-*` / `shadow-glow` on dashboard surfaces — use semantic CSS tokens (`bg-card`, `border-border`, `text-muted-foreground`, `bg-primary`).
- **DON'T** put query-param `?view=` switching on `/dashboard` — each section owns its App Router path under `/dashboard/*`.
