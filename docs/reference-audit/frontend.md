# Reference Frontend Audit (`saas-dashboard/tenant-frontend`)

Source repository: `/home/abdelrahman/me/personal-projects/saas/saas-dashboard/tenant-frontend` (read-only).

---

## 1. Stack & Configuration
- **Framework:** Next.js `16.2.4` App Router (`package.json`, `src/app/`), React `19.2.4`, TypeScript `^5` (`tsconfig.json`).
- **Styling:** Tailwind CSS `^4` with `@tailwindcss/postcss` (`postcss.config.mjs`) and `tw-animate-css@^1.4.0`, configured via `@import "tailwindcss";`, `@import "tw-animate-css";`, and `@theme inline` in `src/app/globals.css`.
- **shadcn Setup (`components.json`):**
  - `style`: `"base-nova"` (`@base-ui/react@^1.4.1`, `radix-ui@^1.4.3`, `shadcn@^4.4.0`)
  - `baseColor`: `"neutral"`, `cssVariables`: `true`, `rsc`: `true`, `tsx`: `true`
  - `iconLibrary`: `"lucide"` (`lucide-react@^1.11.0`)
  - Aliases: `@/components`, `@/components/ui`, `@/lib`, `@/hooks`, `@/lib/utils`.
- **Fonts (`src/app/globals.css`):**
  - `--font-sans: ui-sans-serif, system-ui, sans-serif`
  - `--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`
  - `--font-heading: var(--font-sans)`
  - `body`: `font-family: var(--font-sans); letter-spacing: -0.01em;`.
- **Theme & Dark Mode:** `next-themes@^0.4.6` (`attribute="class"`), `@custom-variant dark (&:is(.dark *));` in `src/app/globals.css`, plus `data-accent` and `data-style-preset` / `data-surface-style` attributes on `<html>`.
- **Data Fetching & Client (`src/lib/api.ts`, `src/lib/api-single-flight.ts`):**
  - `axios@^1.15.2` with `createSingleFlightAdapter` deduplicating concurrent identical GET requests.
  - Response interceptor unwraps Laravel `ApiResponseEnvelope` (`{ status: "success", data, message, meta }`) into `response.data`, attaching `response.apiMessage` and `response.apiMeta`.
  - 401 interceptor triggers login redirect (skipping credential flows).
- **Forms, Validation, Tables, Charts, Toast, Command Palette:**
  - `react-hook-form@^7.73.1`, `@hookform/resolvers@^5.2.2`, `zod@^4.3.6`
  - `@tanstack/react-table@^8.21.3`
  - `recharts@^3.8.1`
  - `sonner@^2.0.7`
  - `cmdk@^1.1.1`
  - `date-fns@^4.1.0`

---

## 2. Design Tokens (`src/app/globals.css`)
- **Light (`:root`):**
  - `--background`: `oklch(1 0 0)`
  - `--foreground`: `oklch(0.145 0 0)`
  - `--card` / `--popover`: `oklch(1 0 0)` (`-foreground`: `oklch(0.145 0 0)`)
  - `--primary`: `oklch(0.347 0.15 261.1)`, `--primary-foreground`: `oklch(0.985 0 0)`
  - `--secondary` / `--muted` / `--accent`: `oklch(0.97 0 0)`, `--muted-foreground`: `oklch(0.556 0 0)`
  - `--border` / `--input`: `oklch(0.922 0 0)`, `--ring`: `oklch(0.708 0 0)`
  - `--destructive`: `oklch(0.577 0.245 27.325)`
  - Semantic status tokens: `--success` (`oklch(0.627 0.194 149.214)`), `--warning` (`oklch(0.769 0.188 70.08)`), `--info` (`oklch(0.546 0.245 262.881)`)
  - Sidebar tokens: `--sidebar` (`oklch(0.985 0 0)`), `--sidebar-foreground` (`oklch(0.145 0 0)`), `--sidebar-primary` (`oklch(0.347 0.15 261.1)`), `--sidebar-accent` (`oklch(0.97 0 0)`), `--sidebar-border` (`oklch(0.922 0 0)`).
- **Dark (`.dark`):**
  - `--background`: `oklch(0.145 0 0)`, `--foreground`: `oklch(0.985 0 0)`
  - `--card` / `--popover`: `oklch(0.205 0 0)`
  - `--primary`: `oklch(0.922 0 0)`, `--primary-foreground`: `oklch(0.205 0 0)`
  - `--secondary` / `--muted` / `--accent`: `oklch(0.269 0 0)`, `--muted-foreground`: `oklch(0.708 0 0)`
  - `--border`: `oklch(1 0 0 / 10%)`, `--input`: `oklch(1 0 0 / 15%)`, `--ring`: `oklch(0.556 0 0)`
  - `--destructive`: `oklch(0.704 0.191 22.216)`
  - `--sidebar`: `oklch(0.205 0 0)`, `--sidebar-primary`: `oklch(0.488 0.243 264.376)`, `--sidebar-border`: `oklch(1 0 0 / 10%)`.
- **Radius (`--radius: 0.625rem` = `10px`):**
  - `--radius-sm: calc(var(--radius) * 0.6)` (`6px`), `--radius-md: calc(var(--radius) * 0.8)` (`8px`), `--radius-lg: var(--radius)` (`10px`), `--radius-xl: calc(var(--radius) * 1.4)` (`14px`).
- **Control Heights & Focus:**
  - Form default inputs/buttons/selects: `h-8` (`32px`).
  - Toolbar & page-header action controls (`size="action"`): `h-9` (`36px`).
  - Focus rings: `focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50` (and `box-shadow: 0 0 0 2px var(--ring)` on raw form elements).

---

## 3. shadcn Customization & Composite Components (`src/components/`)
- **`src/components/ui/button.tsx`:** Uses `@base-ui/react/button`. Adds `size="action"` (`h-9 gap-1 px-2.5`) for page headers/toolbars, `size="icon"` (`size-8`), `size="icon-lg"` (`size-9`), plus `loading`, `loadingText`, and `autoLoading` props rendering `CubeSpinner` and disabling clicks while async `onClick` is pending.
- **`src/components/ui/input.tsx`:** Uses `@base-ui/react/input`. Adds `size?: "default" | "action"` (`h-8` vs `h-9`) and built-in password visibility toggle (`Eye`/`EyeOff`).
- **`src/components/ui/select.tsx`:** Uses `@base-ui/react/select`. Automatically derives `{ label, value }` `items` from JSX `<SelectItem>` children (`deriveSelectItems`) so `SelectValue` renders human labels rather than raw IDs; `SelectTrigger` supports `size="default" | "action"`.
- **`src/components/ui/badge.tsx`:** Uses `@base-ui/react/use-render`. Styled as pill `rounded-4xl h-8 px-3 py-1 text-sm` (compact badges inside tables override with `h-auto px-2 py-0.5 text-xs` or `variant="secondary"|"outline"|"destructive"`).
- **`src/components/ui/card.tsx`:** `rounded-xl bg-card py-4 ring-1 ring-foreground/10` with `size="default" | "sm"`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`.
- **`src/components/ui/page-header.tsx`:** Auto-derives breadcrumbs from `pathname`, renders optional primary-colored icon (`size-7` with subtitle, `size-6` without), `text-xl font-bold tracking-tight` title, `text-xs text-muted-foreground` subtitle, right-aligned `actions` cluster, and optional `tabs`.
- **`src/components/ui/table.tsx` & `table-pagination.tsx` & `table-filters.tsx`:**
  - `TableHead`: `h-10 px-2 text-left align-middle font-medium whitespace-nowrap`
  - `TablePagination`: First/Previous/numbered pages/Next/Last (`size="icon"` buttons), left summary slot (`Showing X–Y of N records`).
  - `TableFilters`: Context provider decoupling `TableFiltersTrigger` (in `PageHeader` actions) from `TableFiltersPanel` (`rounded-lg border border-border bg-card p-4`).
- **Composite Components:** `simple-crud-page.tsx`, `data-table.tsx`, `crud-form-sheet.tsx`, `crud-types.ts`, `detail-sheet.tsx`, `copyable-id.tsx`, `date-time-cell.tsx`, `confirm-dialog.tsx`, `activity-logs/activity-log-button.tsx`, `import/import-sheet.tsx`, `bulk-actions/*`, `dashboard-command-palette.tsx`, `notification-header-menu.tsx`, `language-switcher.tsx`, `theme-toggle-icon.tsx`, `user-nav-menu.tsx`.

---

## 4. App Shell (`src/app/dashboard/layout.tsx`, `src/components/ui/sidebar.tsx`)
- **Sidebar (`collapsible="icon"`):**
  - Expanded default width `256px` (`16rem`), resizable (`160px–460px`), icon-rail collapsed width `48px` (`3rem`), mobile sheet width `18rem`.
  - Top `SidebarHeader`: `h-14` (`56px`) with `border-b border-sidebar-border`, brand avatar (`size-8 rounded-lg`) + workspace/tenant title.
  - `SidebarContent`: `MasterSidebar` / `SidebarFavorites` / `SidebarRecentPages` (tracked via `RecentPagesTracker`), followed by uppercase `SidebarGroupLabel` (`text-xs font-semibold uppercase tracking-wide text-muted-foreground`) and `SidebarMenuButton` items (`isActive` + tooltip when collapsed + optional `NavDot`).
  - `SidebarFooter`: `UserNavMenu` (`variant="sidebar"`) + Logout/Lock action row (`size="action"`).
- **Top Header (`<header>` inside `<SidebarInset>`):**
  - Height `h-14` (`56px`), `border-b border-border bg-background/95 px-4 backdrop-blur`.
  - Left: `SidebarTrigger` + optional quick-action button (`size="action"`).
  - Center: Global Search pill button (`h-9 max-w-[26rem]`, `⌘+K` / `Ctrl+K` kbd chip) opening `DashboardCommandPalette`.
  - Right: `LanguageSwitcher`, `ThemeToggleIcon`, `NotificationHeaderMenu` (bell with unread badge), `UserNavMenu` (`variant="header"`).
- **Content Container:**
  - Outer padded area `p-4 md:p-6`, inner card container `flex-1 rounded-xl border border-border/80 bg-card p-4 shadow-sm md:p-6`.
  - Bottom `AppFooter` + optional floating action / prompt bar (`WorkspacePromptBar`).

---

## 5. Page Patterns & DataTable (`src/components/simple-crud-page.tsx`, `src/components/data-table.tsx`, `src/app/dashboard/modules/pos/tags/page.tsx`)
- **List Page Layout (`SimpleCRUDPage`):**
  1. `PageHeader` with breadcrumbs, title, subtitle, and right actions: `TableFiltersTrigger` (`Filters`), `Import` (`outline`, `size="action"`), `Deleted` toggle (`outline`/`default`, `size="action"`), primary `+ New <Resource>` (`default`, `size="action"`).
  2. Collapsible `TableFiltersPanel` (e.g., `type`, `status`, `date_from`, `date_to`) + active filter chips with `Clear Filters`.
  3. `DataTable`:
     - Toolbar row: left search input (`size="action"`, `ps-9`), right controls: `Views` dropdown (`toolbarPrefix`), per-page `Select` (`10, 25, 50, 100`), conditional `Delete Selected` (`destructive`, `size="action"`), density toggle (`AlignJustify`, `size="icon-lg"`), column visibility dropdown (`TableProperties`), export CSV/XLSX buttons (`size="icon-lg"`), refresh button (`RefreshCw`, `size="icon-lg"`).
     - Top `TablePagination` with `Showing X–Y of N records` summary.
     - Bordered table (`rounded-lg border border-border/70 bg-background`), sticky `bg-muted` `<thead>`, `px-3 py-2` comfortable / `px-3 py-1` compact cell padding, sortable headers (`ArrowUpDown`/`ArrowUp`/`ArrowDown`), selection checkboxes, `CopyableId` cells, `DateTimeCell` (`YYYY-MM-DD h:mm am/pm` + full timestamp tooltip), badge cells, and row actions (`ActivityLogButton` history icon, Edit pencil, Delete/Restore/Force-delete).
     - Bottom `TablePagination` (empty start slot, controls right-aligned).
  4. `CrudFormSheet` (side sheet for create/edit), `ConfirmDialog` (delete / bulk-delete / force-delete), `ImportSheet`.
- **Overview (`src/app/dashboard/page.tsx`) & Settings (`src/app/dashboard/settings/page.tsx`) & Login (`src/components/login-shell.tsx`):**
  - Overview uses `PageHeader` + quick actions bar + KPI bento cards + Recharts visualizations + recent items cards.
  - Settings uses `PageHeader` + underline/pill `Tabs` + `Card` sections with `Label`, `Input`, `Select`, `Switch`, and primary Save action.
