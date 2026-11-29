---
name: localization
description: Architectural, RTL, and Shared Utilities Specification for HarnessForge Multi-Tenant Localization (Next.js + FastAPI + Shared Utilities DB)
---

# Localization, RTL & Shared Utilities Architecture Specification

## 1. Shared Utilities Architecture (`harnessforge_utilities`)

HarnessForge separates platform-wide shared datasets from isolated tenant and landlord databases:
- **`harnessforge_utilities` database**: Contains global shared reference data:
  - `languages` (`id`, `code`, `name`, `native_name`, `is_rtl`, `is_default`, `is_active`, `created_at`, `updated_at`)
  - `translations` (`id`, `group`, `key`, `language_code`, `value`, `created_at`, `updated_at`)
  - `ai_models` (`model_id`, `name`, `provider`, `context_window`, `input_cost_per_1m`, `output_cost_per_1m`, `tier`, `capabilities`, `is_active`, `is_default`, `sort_order`)
  - `catalog_state` (`id`, `version`, `updated_at`) — single row holding global version UUID.
- **Access Control & RBAC**:
  - **Landlord Platform Admin**: Exclusive write permission to mutate languages, translations, and AI models via `/apis/v1/languages` and `/apis/v1/translations`.
  - **Tenant Workspaces**: Read-only access to `/apis/v1/languages` and `/apis/v1/translations/bundle/{code}`. Tenants never mutate the utilities database.
- **Cache Invalidation & Versioning**:
  - Any insert, update, or delete of languages or translations in `harnessforge_utilities` updates `CatalogState.version` to a new UUID.
  - Frontends cache translation bundles keyed by `hf_catalog_version_{locale}` in `localStorage`.
  - On mount, frontends check `/apis/v1/translations/version` against cached version; if mismatched, fresh translation bundles are fetched and cache is invalidated.

---

## 2. Server-Side SSR Hydration & Cookie Management

To prevent flash of unlocalized content (FOUC) and hydration mismatches during server rendering:
- **Cookie Convention**: `hf_locale` cookie (e.g. `en`, `ar`, `fr`) with `SameSite=Lax`, `Path=/`, and 1-year max age.
- **SSR Inspection (`frontend/src/app/layout.tsx`)**:
  ```tsx
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("hf_locale")?.value || "en";
  const locale = (["en", "ar", "fr"].includes(localeCookie) ? localeCookie : "en") as LocaleCode;
  const isRTL = locale === "ar";
  const dir = isRTL ? "rtl" : "ltr";

  <html lang={locale} dir={dir} className={cn(inter.variable, isRTL && "rtl")}>
  ```
- **Client Synchronization (`frontend/src/lib/i18n-cache.ts`)**:
  - `setStoredLocale(locale)` writes to `localStorage` AND sets `document.cookie = "hf_locale=...;path=/;max-age=31536000;SameSite=Lax"`.
  - Language switching in `<LanguageSwitcher />` updates stored locale, dispatches context update, and triggers seamless rerender.

---

## 3. RTL (Right-to-Left) Design Conventions

When `dir="rtl"` is active (e.g. Arabic `ar`):
1. **Logical CSS Properties**:
   - Always use Tailwind logical utility classes:
     - `ms-*` / `me-*` instead of `ml-*` / `mr-*`
     - `ps-*` / `pe-*` instead of `pl-*` / `pr-*`
     - `start-*` / `end-*` instead of `left-*` / `right-*`
     - `text-start` / `text-end` instead of `text-left` / `text-right`
     - `border-s-*` / `border-e-*` instead of `border-l-*` / `border-r-*`
2. **App Shell Sidebar**:
   - The dashboard sidebar must flip sides in RTL:
     `<Sidebar collapsible="icon" side={isRTL ? "right" : "left"}>`
3. **Directional Icons**:
   - Pagination chevrons (`ChevronLeft`, `ChevronRight`, `ChevronFirst`, `ChevronLast`) must reverse direction:
     `<ChevronLeft className="rtl:rotate-180" />`
     `<ChevronRight className="rtl:rotate-180" />`

---

## 4. Frontend Localization & Translation Conventions (`useI18n`)

- **Standard Hook**: Always consume translations via `const { t, locale, isRTL } = useI18n()`.
- **String Signature**: Always supply a fallback English string:
  `t("group.key", "Default English Fallback")`
- **Interpolation**:
  `t("common.showing_records", "Showing {start} to {end} of {total}", { start: 1, end: 10, total: 100 })`
- **Recently Opened Sidebar Tabs**:
  - Each item in `RecentPage` stores an optional `translationKey`.
  - When rendering recently opened tabs in `dashboard-shell.tsx`:
    `const label = recent.translationKey ? t(recent.translationKey, recent.label) : recent.label;`
- **TanStack DataTable Column Headers**:
  - Auto-translated in `data-table.tsx` via `t("common." + header.toLowerCase().replace(/\s+/g, "_"), header)`.
  - Explicit custom headers define `header: t("models.context_window", "Context Window")`.

---

## 5. Seeding & Catalog Management (`backend/app/modules/localization/catalog.py`)

- All core languages (`en`, `ar`, `fr`) and keys must be declared in `backend/app/modules/localization/catalog.py`.
- Seed into database via:
  `docker exec harnessforge_backend python scripts/utilities_seed.py`
- Whenever adding new keys or UI modules, declare entries in `catalog.py` under the appropriate group (`common`, `nav`, `dashboard`, `landlord`, `auth`, `models`, `languages`, `translations`, `projects`, `agents`, `executions`, `tenants`, `settings`, `activity_logs`).
