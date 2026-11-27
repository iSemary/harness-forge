---
name: dashboard-ui
description: UI/UX Design System Specification for HarnessForge Frontend Dashboard Shell and Feature Components
---

# Dashboard UI Design System Specification

This skill documents the visual, structural, and interaction design system for HarnessForge (`frontend/`). All current and future frontend components, layouts, and feature views must strictly follow these rules.

---

## 1. Color Palette & Tokens

The design system defaults to a crisp, high-density Light Mode aesthetic with full Dark Mode support via CSS variables (`class` based). Chrome remains monochrome, with color reserved strictly for data indicators.

### Surface & Background Tokens
- **Canvas / App Background**: `#FAFAFA` / `#F8F9FA` (`bg-zinc-50/50` or `var(--background)`).
- **Cards & Sidebar Surface**: Pure White `#FFFFFF` (`bg-white` or `var(--card)`).
- **Hairline Borders**: `1px solid #E4E4E7` (`border-zinc-200` or `var(--border)`).
- **Elevation**: Minimal/flat elevation (`shadow-none` or `shadow-2xs` / `shadow-xs`). Never use heavy drop shadows.

### Typography & Text Tokens
- **Primary Text**: `#09090B` (`text-zinc-950` or `var(--foreground)`).
- **Muted / Subtitle Text**: `#71717A` (`text-zinc-500` or `var(--muted-foreground)`).
- **Hairline Dividers**: `border-zinc-100` / `border-zinc-200`.

### Accent & Semantic Status Colors
Color is used with restraint to communicate metric state, volume, and efficiency:
- **Emerald / Green** (`#10B981` / `emerald-500`): Positive metric growth, active status dots, high volume.
  - Outline Badge: `border-emerald-200 text-emerald-700 bg-emerald-50/50 rounded-full text-[10px]`.
- **Amber / Orange** (`#F59E0B` / `amber-500`): Warning states, latency alerts, in-progress executions.
- **Blue** (`#2563EB` / `blue-600`): Quotas, target completions, efficiency goals.
- **High-Contrast Dark** (`#18181B` / `zinc-900`): Primary action buttons (`bg-zinc-900 text-white hover:bg-zinc-800`), active segmented toggles, key command triggers.

---

## 2. Layout & Shell Architecture

### Collapsible Left Sidebar (`240px`–`260px` width)
- **Brand Header**: Top section with product mark, name (`HarnessForge`), and tenant badge/status.
- **Command Search Trigger**: Quick search input (`Search... ⌘K`) styled with subtle border and keyboard shortcut chip.
- **Categorized Navigation**: Grouped under small uppercase labels (`text-xs font-semibold text-zinc-400 tracking-wider`).
- **Active Navigation Item**: Pill-shaped background (`bg-zinc-100 text-zinc-950 font-medium rounded-lg`).
- **Subtle Badges**: Pill outline badges (e.g. `New` in `border-emerald-200 text-emerald-700 bg-emerald-50/50`).
- **Collapsible State**: Expands to `250px` on desktop, collapses to `64px` icon-rail mode or drawer on mobile.

### Top Header Bar (`h-14`)
- Left section contains sidebar collapse trigger button and workspace/tenant switcher pill dropdown (`HarnessForge Workspace` with emerald online dot).
- Right section contains utility icons: search, notification bell, theme toggle, and user avatar.
- Bordered with subtle bottom hairline `border-b border-zinc-200`.

---

## 3. Signature Component Patterns

### A. KPI Metric Cards
- Container: `rounded-xl` (`12px`), `p-5`, crisp `1px` border (`border-zinc-200`), pure white surface (`bg-white`).
- Header: Title (`text-sm font-medium text-zinc-600`) + muted subtitle.
- Metric: Large bold figure (`text-2xl font-bold tracking-tight tabular-nums`) paired inline with muted target context (e.g. `of 5,000,000`).
- **Segmented Pill Progress Bar**: 30–40 vertical rounded micro-bars (`h-2.5 w-1.5 rounded-full`) indicating completed progress in semantic color (emerald/blue/amber) against muted track `#E4E4E7`.

### B. Filter & Action Toolbars
- Segmented pill tab switcher: Container `bg-zinc-100 p-1 rounded-lg`, with active white pill `bg-white text-zinc-950 shadow-xs font-medium` for timeframes (`Last 24 hours`, `Last 7 days`, `Last 30 days`).
- Square icon calendar / date range button.
- High-contrast solid action button (`bg-zinc-900 text-white hover:bg-zinc-800 rounded-lg text-sm font-medium`).

### C. Data Visualization Cards
- Clean header with title, subtitle, inline legend indicators, and right-aligned pill toggles (`Tokens | Cost`) + timeframe selector.
- Subtle horizontal dashed grid lines (`stroke-zinc-200`), rounded bar caps, zero visual clutter.

### D. Ranked Horizontal Progress Lists
- Proportional grey pill bars (`bg-zinc-100 rounded-md`) indicating rank or volume.
- Left-aligned icon or flag + label, right-aligned `tabular-nums` count and percentage.

---

## 4. Typography & Spacing Rules

1. **Tabular Numbers**: Always specify `tabular-nums` on any numbers, metrics, currency, percentages, and table columns.
2. **Whitespace**: Use consistent grid spacing (`gap-4` or `gap-6`) and comfortable card padding (`p-5` or `p-6`).
3. **Hairlines Over Shadows**: Rely on `1px solid #E4E4E7` borders rather than heavy elevation or drop shadows.
4. **Icons**: Use `lucide-react` icons sized `h-4 w-4` or `h-5 w-5` with `stroke-width={1.75}`.
