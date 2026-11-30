# Agent Playground Architecture & Studio

## 1. Overview

The **Agent Playground** provides workspace developers and reviewers with an interactive studio in the Agent Details page (`/dashboard/agents/{id}?tab=playground`) to test, tune, and evaluate AI agents in multi-turn conversations.

Key highlights:
- **Default Opened Tab**: Promoted as the first and default opened tab when inspecting an AI agent.
- **SSE Streaming with the Adapter Pattern**: Supports real-time streaming from **OpenAI**, **Google Gemini**, and **Anthropic**, automatically falling back to a **Local Simulated RAG-Grounded Adapter** when server keys are not configured.
- **Smart Conditional RAG Gating**: Uses a domain policy (`auto`, `always`, `off`) to skip retrieval on small-talk / greetings and gate injection based on cosine similarity (`dense_similarity >= 0.25`) or top keyword rank.
- **Tenant-Scoped Persistence & Telemetry**: Persists chat sessions and messages in `playground_sessions` and `playground_messages` inside the tenant database (`harnessforge_{tenant_slug}`), linking turns to `executions` (`trigger_type="playground"`).
- **Prompt & Model Overrides**: Allows real-time draft adjustments to system instructions, model, temperature, and top-k, with a **"Save to Agent"** CTA guarded by `agents:update`.

---

## 2. Domain-Driven Design (DDD) Layers

```
backend/app/
├── providers/llm/                          # LLM Adapter Pattern Layer
│   ├── base.py                             # LLMProviderAdapter ABC, LLMRequest, LLMStreamChunk
│   ├── adapters.py                         # OpenAI, Gemini, Anthropic, LocalSimulatedRAGAdapter
│   └── factory.py                          # LLMProviderRegistry (Key resolution + fallback)
├── modules/playground/
│   ├── domain/                             # Pure Domain Layer
│   │   └── entities.py                     # SmartRAGGatePolicy, PromptAssembler, Value Objects
│   ├── infrastructure/                     # Persistence & Repository Layer
│   │   ├── models.py                       # PlaygroundSession & PlaygroundMessage (TenantBase)
│   │   └── repository.py                   # SqlAlchemyPlaygroundRepository
│   └── application/                        # Orchestration & Use Cases Layer
│       ├── schemas.py                      # Request/Response Pydantic DTOs
│       └── service.py                      # PlaygroundApplicationService (stream_turn, CRUD)
└── api/v1/endpoints/playground.py          # Presentation / REST + SSE Streaming Endpoints
```

---

## 3. API Endpoints

Mounted under `/apis/v1/agents/{agent_id}/playground`:

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/sessions` | `executions:read` | List chat sessions for agent |
| `POST` | `/sessions` | `executions:run` | Create new session thread |
| `GET` | `/sessions/{id}` | `executions:read` | Fetch session detail + messages |
| `PATCH` | `/sessions/{id}` | `executions:run` | Rename or update session config |
| `DELETE` | `/sessions/{id}` | `executions:run` | Soft-delete session thread |
| `POST` | `/sessions/{id}/clear` | `executions:run` | Clear messages in thread |
| `POST` | `/sessions/{id}/turns/stream` | `executions:run` | Stream chat turn via SSE (`text/event-stream`) |
| `POST` | `/save-overrides` | `agents:update` | Save tuned model/prompt to Agent entity |

---

## 4. Frontend 3-Pane Studio UI

Located in `frontend/src/features/playground/`:
1. **Left Sidebar (`session-sidebar.tsx`)**: Thread list, "+ New Chat", inline renaming, message counts, delete confirmation.
2. **Center Chat Pane (`chat-pane.tsx`)**: Agent identity header, live/simulated badge, RAG mode indicator, markdown bubbles with clickable citation tags `[1]`, token/latency/cost footer, auto-growing composer with `DotmSquare4`.
3. **Right Context Inspector (`context-inspector.tsx`)**:
   - **Context / RAG**: RAG gating decision banner, retrieved citations list with expandable chunks, RAG mode / Top-K / Hybrid Alpha sliders.
   - **Prompt & Model**: Model selector, temperature & token limits, system prompt editor, optional session BYOK key, "Save to Agent" CTA.
   - **Telemetry**: Full assembled prompt preview, tokens breakdown, latency, cost, and link to execution run.
