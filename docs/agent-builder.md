# Agent Builder Visual Workflow Studio

The **Agent Builder** (`/dashboard/agent-builder`) is a split-pane visual workflow studio for designing, editing, and testing multi-step AI agent workflows.

## Architecture

- **Left Pane (`WorkflowCanvas`)**: Interactive `@xyflow/react` canvas supporting 6 node types:
  - `trigger`: Entry point (`chat`, `webhook`, `schedule`)
  - `llm`: LLM reasoning step (`model`, `systemPrompt`, `temperature`)
  - `knowledge_base`: RAG retrieval step (`ragPolicy`, `topK`)
  - `condition`: Branching router with `true` and `false` source handles (`contains`, `regex`, `length_gt`)
  - `tool`: External HTTP/API action (`method`, `url`)
  - `output`: Final response formatter (`markdown`, `json`, `text`)
- **Compact Node Inspector**: Clicking any node opens an inline inspector panel inside the left canvas pane without hiding the right-side chat.
- **Right Pane (`BuilderChatPane`)**: Dual-mode chat with a segmented mode toggle:
  - **Build (Copilot)**: Natural language workflow generation and editing via `POST /apis/v1/agent-builder/copilot` (uses `LLMProviderRegistry` with deterministic fallback when no API key is configured).
  - **Test (Runner)**: Step-by-step workflow execution via `POST /apis/v1/agent-builder/test`, highlighting active/completed/skipped nodes on the canvas and recording `Execution` telemetry (`trigger_type="builder_test"`).

## Persistence

Workflows are stored on the tenant `Agent` record (`agents.workflow_graph` JSON column) and can be saved directly from the builder or opened via `/dashboard/agent-builder?agentId=<uuid>`.
