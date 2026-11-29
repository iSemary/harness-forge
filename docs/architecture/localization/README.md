# Localization, RTL & Shared Utilities Architecture

HarnessForge implements a multi-tenant localization and shared utilities system. Platform-wide reference datasets (languages, translation dictionaries, AI model registries) are centralized in a dedicated `harnessforge_utilities` database, isolated from individual tenant databases (`harnessforge_demo`, `harnessforge_tenant_*`) and the landlord database (`harnessforge_landlord`).

---

## 1. System Architecture

```mermaid
flowchart TD
    subgraph Browser ["Client / Browser Layer"]
        SSR["Server-Side Render (SSR)"]
        ClientApp["Client React Hydration"]
        Cookie["hf_locale Cookie (ar / en / fr)"]
        LocalStore["localStorage (Catalog Cache)"]
    end

    subgraph Backend ["FastAPI Gateway (/apis/v1/)"]
        AuthMiddleware["Tenant & Auth Middleware"]
        LangRouter["/apis/v1/languages"]
        TransRouter["/apis/v1/translations"]
        ModelsRouter["/apis/v1/models"]
    end

    subgraph Storage ["Multi-Database PostgreSQL Layer"]
        LandlordDB[("harnessforge_landlord<br/>(Landlord Admins & Tenants Directory)")]
        TenantDB[("harnessforge_demo<br/>(Tenant Projects, Agents, Executions)")]
        UtilitiesDB[("harnessforge_utilities<br/>(Languages, Translations, AI Models, Catalog State)")]
    end

    Browser -->|"SSR Cookie Inspection"| SSR
    Cookie -.->|"lang=ar dir=rtl className='rtl'"| SSR
    ClientApp -->|"Fetch Catalog / Bundle"| TransRouter
    ClientApp -->|"Check Version"| TransRouter
    TransRouter -->|"Read Cache"| LocalStore

    LangRouter -->|"Read / Write (Landlord Only)"| UtilitiesDB
    TransRouter -->|"Read / Write (Landlord Only)"| UtilitiesDB
    ModelsRouter -->|"Read / Write (Landlord Only)"| UtilitiesDB

    AuthMiddleware -->|"Tenant Context Routing"| TenantDB
    AuthMiddleware -->|"Landlord Platform Routing"| LandlordDB
```

---

## 2. Multi-Database Isolation Architecture

HarnessForge establishes clean database isolation boundaries:

| Database | Ownership | Description | Access Rules |
| :--- | :--- | :--- | :--- |
| **`harnessforge_landlord`** | Platform Admin | Tenants fleet directory, platform super-admins, billing tiers, global telemetry | Landlord only |
| **`harnessforge_<tenant>`** | Isolated Tenant | Workspace projects, autonomous agents, execution traces, activity logs | Scoped to tenant subdomain |
| **`harnessforge_utilities`** | Global Shared | Languages (`en`, `ar`, `fr`), translation catalogs, AI model definitions, `catalog_state` | Landlord: Read/Write<br/>Tenants: Read-Only |

### Database Schemas in `harnessforge_utilities`:

1. **`languages`**:
   - `code`: ISO 639-1 language code (e.g., `en`, `ar`, `fr`). Primary key / unique.
   - `name`: English display name (e.g., `Arabic`).
   - `native_name`: Native script name (e.g., `العربية`).
   - `is_rtl`: Boolean flag indicating Right-to-Left orientation.
   - `is_default`: Boolean flag indicating platform fallback language.
   - `is_active`: Boolean flag controlling availability in UI switchers.

2. **`translations`**:
   - `group`: Functional feature namespace (e.g., `common`, `nav`, `dashboard`, `auth`, `activity_logs`).
   - `key`: Semantic identifier within the group (e.g., `save_changes`, `active`, `audit_trail_for`).
   - `language_code`: Foreign key referencing `languages.code`.
   - `value`: Translated localized string.

3. **`ai_models`**:
   - Shared registry of provider configurations (OpenAI, Anthropic, Google Gemini, DeepSeek), token pricing, context window limits, and capability tags.

4. **`catalog_state`**:
   - Holds a single row with `version` (UUID) and `updated_at`.
   - Mutated on any translation or language modification, driving client-side cache busting.

---

## 3. Catalog Versioning & Cache Busting

To maximize frontend performance and minimize database query volume:
1. **Catalog Versioning**:
   - Whenever a landlord admin updates, adds, or deletes languages or translations, `CatalogState.version` is updated with `str(uuid.uuid4())`.
2. **Client-Side Cache**:
   - Frontends cache translation bundles in `localStorage` under `hf_catalog_version_{locale}` and `hf_catalog_data_{locale}`.
3. **On-Mount Invalidation**:
   - On application mount, `i18n-context.tsx` polls `/apis/v1/translations/version`.
   - If the backend version matches the cached version, no payload is downloaded.
   - If the version differs or is absent, the client fetches `/apis/v1/translations/bundle/{code}`, updates `localStorage`, and triggers a context update without page reload.

---

## 4. Server-Side Rendering (SSR) Hydration & Cookie Management

HarnessForge eliminates Flash of Unstyled Content (FOUC) and Right-to-Left layout jumping during SSR:

### 1. Cookie Synchronization (`hf_locale`)
- The locale is persisted in both `localStorage` and a cookie named `hf_locale` (`SameSite=Lax`, `Path=/`, `max-age=31536000`).
- Switching languages via `<LanguageSwitcher />` immediately updates `document.cookie`.

### 2. SSR Root Layout (`frontend/src/app/layout.tsx`)
```tsx
const cookieStore = await cookies();
const localeCookie = cookieStore.get("hf_locale")?.value || "en";
const locale = (["en", "ar", "fr"].includes(localeCookie) ? localeCookie : "en") as LocaleCode;
const isRTL = locale === "ar";
const dir = isRTL ? "rtl" : "ltr";

return (
  <html lang={locale} dir={dir} className={cn(inter.variable, isRTL && "rtl")} suppressHydrationWarning>
    <body className="min-h-screen bg-background font-sans antialiased text-foreground">
      <I18nProvider initialLocale={locale}>
        {children}
      </I18nProvider>
    </body>
  </html>
);
```

---

## 5. Right-to-Left (RTL) Layout Standards

When Arabic (`ar`) is selected:
1. **Sidebar Orientation**:
   - The dashboard collapsible sidebar flips from left to right:
     `<Sidebar collapsible="icon" side={isRTL ? "right" : "left"}>`
2. **Directional Arrow & Chevron Flipping**:
   - All sequential and navigation chevrons rotate 180 degrees using Tailwind's `rtl:` variant:
     `<ChevronLeft className="rtl:rotate-180" />`
     `<ChevronRight className="rtl:rotate-180" />`
     `<ChevronFirst className="rtl:rotate-180" />`
     `<ChevronLast className="rtl:rotate-180" />`
3. **Logical CSS Spacing**:
   - Physical margin/padding (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`) are prohibited in shared components.
   - All layouts use logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`).

---

## 6. Frontend Translation Consumption (`useI18n`)

### Consuming Translations:
```tsx
const { t, locale, isRTL } = useI18n();

// Simple key lookup with English fallback
<h1>{t("dashboard.title", "Overview")}</h1>

// Parameterized variable interpolation
<p>{t("common.showing_records", "Showing {start} to {end} of {total}", { start: 1, end: 10, total: 50 })}</p>
```

### Recently Opened Sidebar Tabs:
- Recent tabs stored via `recordRecentPage(...)` retain an optional `translationKey` (e.g. `nav.models`, `nav.agents`, `nav.executions`).
- The sidebar dynamically resolves the translation key using `t(item.translationKey, item.label)`, ensuring seamless language transitions for recently visited pages.

### TanStack DataTable Headers:
- Column header strings are automatically localized via:
  `t("common." + header.toLowerCase().replace(/\s+/g, "_"), header)`
- Custom column headers explicitly declare `header: t("models.context_window", "Context Window")`.

---

## 7. Seeding & Catalog Expansion

To seed new languages, models, or translation keys:
1. Add dictionaries to `backend/app/modules/localization/catalog.py`.
2. Run database migration and seed:
   ```bash
   docker exec harnessforge_backend python scripts/utilities_seed.py
   ```
3. The script automatically creates missing tables in `harnessforge_utilities`, upserts translation keys, and bumps `CatalogState.version`.
