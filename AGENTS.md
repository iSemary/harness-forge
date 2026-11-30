# HarnessForge AI Agent Guidelines

This repository enforces strict architectural, security, and UI/UX conventions across all monorepo modules. Any AI agent or developer contributing to this codebase must adhere to the persistent skills defined in `.skills/`:

## 1. Frontend Development (`frontend/`)
- **MANDATORY**: Always read [`.skills/dashboard-ui/SKILL.md`](.skills/dashboard-ui/SKILL.md) and review [`.skills/dashboard-ui/templates.md`](.skills/dashboard-ui/templates.md) before creating, modifying, or styling any component, layout, or page in `frontend/`.
- Maintain the Shadcn AI Analytics visual standard: crisp 1px `#E4E4E7` borders (`border-zinc-200`), `#FAFAFA` canvas background, pure white surfaces, high-contrast dark CTAs (`bg-zinc-900`), strict typography rules (`tabular-nums`), and signature patterns (KPI cards with 30-40 segmented micro-bar pills, segmented filter toolbars).

## 2. Backend RBAC & Authorization (`backend/`)
- **MANDATORY**: Always read [`.skills/backend-rbac/SKILL.md`](.skills/backend-rbac/SKILL.md) and review [`.skills/backend-rbac/templates.md`](.skills/backend-rbac/templates.md) before adding or editing any backend API endpoint, service, or model.
- Strictly adhere to the Spatie-style RBAC relational architecture (`roles`, `permissions`, `model_has_roles`, `role_has_permissions`, `model_has_permissions`) and 5-role hierarchy across BOTH Landlord and Tenant databases.
- Neither Landlord nor Tenant databases may ever contain a `memberships` table or `is_super_admin` column. Landlord manages workspace ownership via `tenant_owners` and assigns the `super_admin` role via `model_has_roles`. Tenant endpoints must inject `db: AsyncSession = Depends(get_request_db)`.
- Every API endpoint in `backend/app/api/v1/` must declare an authorization dependency (`Depends(require_permission(...))` or `Depends(require_role(...))`) unless explicitly marked with `@public_endpoint`.
- Never check role strings directly in business logic - always evaluate granular permissions.

## 3. API Routing & Versioning (`backend/`, `frontend/`, `infrastructure/`)
- **MANDATORY**: Always read [`.skills/api-versioning/SKILL.md`](.skills/api-versioning/SKILL.md) and review [`.skills/api-versioning/templates.md`](.skills/api-versioning/templates.md) before adding API endpoints or consuming them from the frontend.
- All versioned feature endpoints must be mounted under `/apis/v1/` via `backend/app/api/v1/router.py`. Never mount feature routers directly onto `app` in `main.py` or use deprecated `/api/v1/` paths.
- Keep unversioned infrastructure probes (`/health`, `/ready`) at root.
- Ensure frontend API client calls use `/apis/v1/`.

## 4. Media Management & File Storage (`backend/`, `frontend/`)
- **MANDATORY**: Always read [`.skills/media-management/SKILL.md`](.skills/media-management/SKILL.md) and review [`.skills/media-management/templates.md`](.skills/media-management/templates.md) before implementing or modifying file uploads, media storage, streaming content endpoints, or uploader UI components.
- In multi-database mode, tenant workspace media records MUST be stored directly in the tenant's database (`harnessforge_{tenant_slug}.media_files`) using `get_request_db()`. Never write tenant media records into `harnessforge_landlord`.
- Never trust client-provided `Content-Type` headers or file extensions alone — always enforce magic-byte inspection via `detect_mime_from_bytes()`.
- Enforce strict size limits by category (10MB photo, 50MB video, 20MB document) and sanitize all SVGs with XML element tree hardening and CSP sandbox headers.
- Media content endpoints must serve files with `content_disposition_type="inline"`.
- Use the `<MediaUploader />` component with `DotmSquare4` button spinners and handle image error fallbacks to the website logo.

## 5. Activity Logs & Centric Audit Trail (`backend/`, `frontend/`)
- **MANDATORY**: Always read [`.skills/activity-logs/SKILL.md`](.skills/activity-logs/SKILL.md) and review [`.skills/activity-logs/templates.md`](.skills/activity-logs/templates.md) before implementing, modifying, or querying activity logs, schema diffs, or audit interfaces.
- Record all entity mutations and tenant setting updates with diffs via `record_activity(...)`, auto-redacting sensitive credential fields.
- Request context (`ip_address`, `user_agent`, `url`) must be populated via `current_request_meta` ContextVar.
- Protect endpoints with `activity_logs:read` and `activity_logs:export`, allowing developer record-level access when holding underlying entity read permissions.
- Maintain the unified `/dashboard/activity-logs` view across both tenant workspaces and the landlord portal, complete with 4 segmented pill KPI cards, popover multi-select filters, and 3-tab inspection modals.

## 6. Localization, RTL & Shared Utilities (`backend/`, `frontend/`)
- **MANDATORY**: Always read [`.skills/localization/SKILL.md`](.skills/localization/SKILL.md) and review [`.skills/localization/templates.md`](.skills/localization/templates.md) before adding or modifying any translation dictionaries, language controls, RTL components, or shared utility datasets.
- Global reference datasets (`languages`, `translations`, `ai_models`, `catalog_state`) reside exclusively in `harnessforge_utilities`. Landlord holds exclusive write permissions; tenant workspaces access these in read-only mode.
- Any mutation to languages or translations must invalidate the cache by bumping `CatalogState.version` to a new UUID.
- Frontends must enforce server-side SSR hydration via `hf_locale` cookie (`lang={locale} dir={dir} className={cn(..., isRTL && "rtl")}`).
- All user-visible strings must be consumed through `t("group.key", "English Fallback")` with `useI18n()`. Never hardcode user-facing strings.
- Strictly adhere to RTL conventions: flip sidebars (`side={isRTL ? "right" : "left"}`), rotate directional navigation chevrons (`rtl:rotate-180`), use logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), and dynamically translate recently opened sidebar tabs.
## 7. Agent Playground & LLM Execution (`backend/`, `frontend/`)
- All LLM completion execution must adhere to the **Adapter Pattern** via `app.providers.llm.LLMProviderRegistry`, streaming normalized chunks (`LLMStreamChunk`) from OpenAI, Gemini, or Anthropic, and seamlessly falling back to `LocalSimulatedRAGAdapter` when API keys are unconfigured.
- Never persist raw API keys (`X-LLM-API-Key`, `byok_key`) to database records or activity audit logs.
- Playground multi-turn chat sessions and messages must be tenant-isolated in `harnessforge_{tenant_slug}.playground_sessions` and `harnessforge_{tenant_slug}.playground_messages` using `get_request_db()`.
- Each chat completion turn must log an `Execution` record with `trigger_type="playground"` to capture token counts, latency, and costs in workspace telemetry.
- Evaluate conditional RAG gating via `SmartRAGGatePolicy` (`auto`, `always`, `off`), ensuring casual greetings skip retrieval while related questions inject grounded chunks with cosine similarity metrics (`dense_similarity >= 0.25`).
- The Playground tab must remain the default opened tab on the Agent Details page (`/dashboard/agents/[id]?tab=playground`).

## 8. Agent Builder & Visual Workflow Studio (`backend/`, `frontend/`)
- The `/dashboard/agent-builder` route uses a split-pane layout: `@xyflow/react` workflow canvas on the left (`WorkflowCanvas` + compact Node Inspector) and dual-mode `Build (Copilot)` / `Test (Runner)` chat on the right (`BuilderChatPane`).
- Workflows are persisted on `Agent.workflow_graph` (`JSON` column in `harnessforge_{tenant_slug}.agents`) and support 6 node types: `trigger`, `llm`, `knowledge_base`, `condition`, `tool`, and `output`.
- Copilot (`POST /apis/v1/agent-builder/copilot`, `agents:update`) and Test Runner (`POST /apis/v1/agent-builder/test`, `executions:run`) must use `LLMProviderRegistry` with `X-LLM-API-Key` BYOK support and never persist raw API keys.
