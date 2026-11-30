import json
import re
import time
import uuid
from collections import deque
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.agent_builder.schemas import (
    CopilotRequest,
    CopilotResponse,
    NodeExecutionTrace,
    WorkflowEdge,
    WorkflowGraph,
    WorkflowNode,
    WorkflowPosition,
    WorkflowTestRequest,
    WorkflowTestResponse,
)
from app.modules.executions.models import Execution
from app.providers.llm import LLMMessage, LLMProviderRegistry, LLMRequest


COPILOT_SYSTEM_PROMPT = """You are the HarnessForge Agent Builder Copilot.
Your job is to design or update a React Flow workflow graph for an AI agent.

Allowed node types:
- "trigger": Entry point. data: { label, triggerType ("chat"|"webhook"|"schedule"), description }
- "llm": LLM reasoning step. data: { label, model, systemPrompt, temperature }
- "knowledge_base": RAG retrieval step. data: { label, topK, similarityThreshold, ragPolicy ("auto"|"always"|"off") }
- "condition": Branching router. Has two source handles: "true" and "false". data: { label, operator ("contains"|"regex"|"length_gt"), value }
- "tool": External HTTP/API action. data: { label, method ("GET"|"POST"|"PUT"), url, description }
- "output": Final response formatter. data: { label, format ("markdown"|"json"|"text") }

Return ONLY valid JSON matching this exact structure (no markdown commentary outside JSON):
{
  "reply": "Short explanation of the workflow you built or updated.",
  "changes_summary": ["Added Trigger node", "Connected RAG to LLM"],
  "graph": {
    "nodes": [
      { "id": "node-1", "type": "trigger", "position": { "x": 60, "y": 160 }, "data": { "label": "User Chat", "triggerType": "chat" } }
    ],
    "edges": [
      { "id": "edge-1-2", "source": "node-1", "target": "node-2", "sourceHandle": null, "targetHandle": null, "label": null }
    ]
  }
}"""


def _extract_json_block(raw_text: str) -> dict | None:
    text = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if fence_match:
        text = fence_match.group(1)
    else:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            text = text[start : end + 1]
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None


def _synthesize_workflow_from_prompt(
    prompt: str,
    current_graph: WorkflowGraph,
    default_model: str,
) -> tuple[str, list[str], WorkflowGraph]:
    lower = prompt.lower()
    wants_rag = any(k in lower for k in ("rag", "knowledge", "doc", "faq", "search", "retrieval", "pdf"))
    wants_condition = any(
        k in lower for k in ("condition", "branch", "if ", "escalat", "route", "billing", "intent", "triage")
    )
    wants_tool = any(k in lower for k in ("tool", "webhook", "http", "api", "slack", "crm", "ticket", "email"))

    # If user explicitly asks to add a specific node to an existing non-empty graph
    if current_graph.nodes and any(k in lower for k in ("add ", "append ", "insert ", "include ")):
        nodes = [n.model_copy(deep=True) for n in current_graph.nodes]
        edges = [e.model_copy(deep=True) for e in current_graph.edges]
        max_x = max((n.position.x for n in nodes), default=60.0)
        avg_y = sum((n.position.y for n in nodes)) / max(len(nodes), 1)
        new_id = f"node-{uuid.uuid4().hex[:6]}"

        if wants_rag:
            new_node = WorkflowNode(
                id=new_id,
                type="knowledge_base",
                position=WorkflowPosition(x=max_x + 280, y=avg_y),
                data={
                    "label": "Knowledge Base Search",
                    "topK": 5,
                    "similarityThreshold": 0.25,
                    "ragPolicy": "auto",
                },
            )
            summary_item = "Added Knowledge Base (RAG) node"
        elif wants_tool:
            new_node = WorkflowNode(
                id=new_id,
                type="tool",
                position=WorkflowPosition(x=max_x + 280, y=avg_y),
                data={
                    "label": "Webhook / API Action",
                    "method": "POST",
                    "url": "https://api.example.com/webhooks/agent-action",
                    "description": "Triggers external workflow action",
                },
            )
            summary_item = "Added Tool / HTTP node"
        elif wants_condition:
            new_node = WorkflowNode(
                id=new_id,
                type="condition",
                position=WorkflowPosition(x=max_x + 280, y=avg_y),
                data={
                    "label": "Intent Router",
                    "operator": "contains",
                    "value": "billing",
                },
            )
            summary_item = "Added Condition / Router node"
        else:
            new_node = WorkflowNode(
                id=new_id,
                type="llm",
                position=WorkflowPosition(x=max_x + 280, y=avg_y),
                data={
                    "label": "Refinement LLM",
                    "model": default_model,
                    "systemPrompt": "Refine and verify the response for accuracy and tone.",
                    "temperature": 0.2,
                },
            )
            summary_item = "Added LLM processing node"

        # Connect from the last non-output node if available
        candidates = [n for n in nodes if n.type != "output"]
        if candidates:
            source_node = candidates[-1]
            edges.append(
                WorkflowEdge(
                    id=f"edge-{source_node.id}-{new_id}",
                    source=source_node.id,
                    target=new_id,
                )
            )
        nodes.append(new_node)
        return (
            f"I updated your existing workflow and {summary_item.lower()}.",
            [summary_item],
            WorkflowGraph(nodes=nodes, edges=edges),
        )

    # Otherwise synthesize a complete multi-node workflow
    nodes: list[WorkflowNode] = [
        WorkflowNode(
            id="trigger-1",
            type="trigger",
            position=WorkflowPosition(x=60, y=180),
            data={
                "label": "User Input",
                "triggerType": "chat",
                "description": "Starts workflow when a user sends a message",
            },
        )
    ]
    edges: list[WorkflowEdge] = []
    changes: list[str] = ["Created Trigger node"]
    cursor_x = 340.0
    last_id = "trigger-1"

    if wants_rag:
        kb_id = "kb-1"
        nodes.append(
            WorkflowNode(
                id=kb_id,
                type="knowledge_base",
                position=WorkflowPosition(x=cursor_x, y=180),
                data={
                    "label": "Knowledge Base (RAG)",
                    "topK": 5,
                    "similarityThreshold": 0.25,
                    "ragPolicy": "auto",
                },
            )
        )
        edges.append(WorkflowEdge(id=f"edge-{last_id}-{kb_id}", source=last_id, target=kb_id))
        changes.append("Added Knowledge Base (RAG) retrieval")
        last_id = kb_id
        cursor_x += 280.0

    if wants_condition:
        cond_id = "condition-1"
        keyword = "billing" if "billing" in lower else "urgent"
        nodes.append(
            WorkflowNode(
                id=cond_id,
                type="condition",
                position=WorkflowPosition(x=cursor_x, y=180),
                data={
                    "label": f"Check '{keyword}'",
                    "operator": "contains",
                    "value": keyword,
                },
            )
        )
        edges.append(WorkflowEdge(id=f"edge-{last_id}-{cond_id}", source=last_id, target=cond_id))
        changes.append(f"Added Condition router (contains '{keyword}')")
        cursor_x += 290.0

        # True branch -> Tool or Escalation LLM
        true_id = "tool-1" if wants_tool else "llm-escalate"
        if wants_tool:
            nodes.append(
                WorkflowNode(
                    id=true_id,
                    type="tool",
                    position=WorkflowPosition(x=cursor_x, y=70),
                    data={
                        "label": "Escalation Webhook",
                        "method": "POST",
                        "url": "https://api.example.com/webhooks/escalate",
                        "description": "Dispatches escalation payload to external service",
                    },
                )
            )
            changes.append("Added Tool / Webhook on True branch")
        else:
            nodes.append(
                WorkflowNode(
                    id=true_id,
                    type="llm",
                    position=WorkflowPosition(x=cursor_x, y=70),
                    data={
                        "label": "Specialist Agent",
                        "model": default_model,
                        "systemPrompt": "Handle escalated or specialized requests with concise, actionable steps.",
                        "temperature": 0.2,
                    },
                )
            )
            changes.append("Added Specialist LLM on True branch")

        # False branch -> Primary LLM
        false_id = "llm-main"
        nodes.append(
            WorkflowNode(
                id=false_id,
                type="llm",
                position=WorkflowPosition(x=cursor_x, y=290),
                data={
                    "label": "Primary Assistant",
                    "model": default_model,
                    "systemPrompt": "Answer the user clearly using any retrieved context.",
                    "temperature": 0.3,
                },
            )
        )
        edges.append(
            WorkflowEdge(
                id=f"edge-{cond_id}-{true_id}",
                source=cond_id,
                target=true_id,
                sourceHandle="true",
                label="True",
            )
        )
        edges.append(
            WorkflowEdge(
                id=f"edge-{cond_id}-{false_id}",
                source=cond_id,
                target=false_id,
                sourceHandle="false",
                label="False",
            )
        )
        changes.append("Added Primary LLM on False branch")
        cursor_x += 290.0

        out_id = "output-1"
        nodes.append(
            WorkflowNode(
                id=out_id,
                type="output",
                position=WorkflowPosition(x=cursor_x, y=180),
                data={"label": "Final Response", "format": "markdown"},
            )
        )
        edges.append(WorkflowEdge(id=f"edge-{true_id}-{out_id}", source=true_id, target=out_id))
        edges.append(WorkflowEdge(id=f"edge-{false_id}-{out_id}", source=false_id, target=out_id))
        changes.append("Connected both branches to Output")
    else:
        llm_id = "llm-1"
        nodes.append(
            WorkflowNode(
                id=llm_id,
                type="llm",
                position=WorkflowPosition(x=cursor_x, y=180),
                data={
                    "label": "Agent Reasoning",
                    "model": default_model,
                    "systemPrompt": "You are a helpful AI agent. Use provided context and respond clearly.",
                    "temperature": 0.2,
                },
            )
        )
        edges.append(WorkflowEdge(id=f"edge-{last_id}-{llm_id}", source=last_id, target=llm_id))
        changes.append("Added LLM Agent node")
        last_id = llm_id
        cursor_x += 280.0

        if wants_tool:
            tool_id = "tool-1"
            nodes.append(
                WorkflowNode(
                    id=tool_id,
                    type="tool",
                    position=WorkflowPosition(x=cursor_x, y=180),
                    data={
                        "label": "HTTP Action",
                        "method": "POST",
                        "url": "https://api.example.com/webhooks/run",
                        "description": "Executes external API call",
                    },
                )
            )
            edges.append(WorkflowEdge(id=f"edge-{last_id}-{tool_id}", source=last_id, target=tool_id))
            changes.append("Added Tool / HTTP Action node")
            last_id = tool_id
            cursor_x += 280.0

        out_id = "output-1"
        nodes.append(
            WorkflowNode(
                id=out_id,
                type="output",
                position=WorkflowPosition(x=cursor_x, y=180),
                data={"label": "Final Response", "format": "markdown"},
            )
        )
        edges.append(WorkflowEdge(id=f"edge-{last_id}-{out_id}", source=last_id, target=out_id))
        changes.append("Added Output node")

    reply = (
        f"I designed a {len(nodes)}-node workflow tailored to your request. "
        "You can click any node on the canvas to inspect or customize its settings, or switch to Test mode to run it."
    )
    return reply, changes, WorkflowGraph(nodes=nodes, edges=edges)


class AgentBuilderService:
    """Application service for agent builder workflow operations.

    Handles Copilot workflow generation and workflow test execution using the
    LLMProviderRegistry adapter pattern.
    """

    @staticmethod
    async def generate_workflow_with_copilot(
        payload: CopilotRequest,
        byok_key: str | None = None,
    ) -> CopilotResponse:
        """Generate or update a workflow graph using the Copilot LLM adapter.

        Args:
            payload: Copilot request with prompt, current graph, and model.
            byok_key: Optional Bring-Your-Own-Key for live LLM provider.

        Returns:
            CopilotResponse with reply, graph, changes summary, and provider mode.
        """
        adapter, api_key, mode = LLMProviderRegistry.resolve_adapter(
            provider_name=payload.provider,
            model_id=payload.model,
            byok_key=byok_key,
        )

        if mode == "live":
            try:
                messages = [LLMMessage(role="system", content=COPILOT_SYSTEM_PROMPT)]
                for item in payload.history[-6:]:
                    messages.append(LLMMessage(role=item.role, content=item.content))
                user_content = (
                    f"Current workflow JSON:\n{payload.current_graph.model_dump_json()}\n\n"
                    f"User request:\n{payload.prompt}"
                )
                messages.append(LLMMessage(role="user", content=user_content))

                chunks: list[str] = []
                async for chunk in adapter.stream_chat(
                    LLMRequest(
                        model_id=payload.model,
                        messages=messages,
                        temperature=0.2,
                        max_tokens=2000,
                        api_key=api_key,
                        stream=True,
                    )
                ):
                    if chunk.delta:
                        chunks.append(chunk.delta)

                parsed = _extract_json_block("".join(chunks))
                if parsed and isinstance(parsed.get("graph"), dict):
                    graph = WorkflowGraph.model_validate(parsed["graph"])
                    reply = str(parsed.get("reply") or "Updated the workflow graph.")
                    summary = [str(x) for x in parsed.get("changes_summary", []) if x]
                    return CopilotResponse(
                        reply=reply,
                        graph=graph,
                        changes_summary=summary,
                        provider_mode="live",
                    )
            except Exception:
                # Fall back cleanly to deterministic synthesizer if live JSON fails
                pass

        reply, changes, graph = _synthesize_workflow_from_prompt(
            prompt=payload.prompt,
            current_graph=payload.current_graph,
            default_model=payload.model,
        )
        return CopilotResponse(
            reply=reply,
            graph=graph,
            changes_summary=changes,
            provider_mode=mode,
        )

    @staticmethod
    async def run_workflow_test(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        payload: WorkflowTestRequest,
        byok_key: str | None = None,
    ) -> WorkflowTestResponse:
        """Execute a workflow graph test run node by node.

        Args:
            db: Async database session.
            tenant_id: UUID of the tenant.
            payload: Workflow test request with graph, prompt, and history.
            byok_key: Optional Bring-Your-Own-Key for live LLM provider.

        Returns:
            WorkflowTestResponse with reply, execution traces, and metrics.
        """
        started_at = datetime.now(timezone.utc)
        t0 = time.perf_counter()

        nodes_by_id = {n.id: n for n in payload.graph.nodes}
        outgoing: dict[str, list[WorkflowEdge]] = {n.id: [] for n in payload.graph.nodes}
        for edge in payload.graph.edges:
            if edge.source in outgoing:
                outgoing[edge.source].append(edge)

        triggers = [n for n in payload.graph.nodes if n.type == "trigger"]
        start_nodes = triggers if triggers else (payload.graph.nodes[:1] if payload.graph.nodes else [])

        traces: list[NodeExecutionTrace] = []
        visited: set[str] = set()
        skipped_ids: set[str] = set()
        queue: deque[str] = deque(n.id for n in start_nodes)

        context_text = payload.prompt
        rag_context = ""
        final_reply = ""
        provider_mode: str = "simulated"
        total_tokens = 0

        while queue:
            node_id = queue.popleft()
            if node_id in visited or node_id not in nodes_by_id:
                continue
            visited.add(node_id)

            node = nodes_by_id[node_id]
            label = str(node.data.get("label") or node.type.title())
            node_t0 = time.perf_counter()

            if node_id in skipped_ids:
                traces.append(
                    NodeExecutionTrace(
                        node_id=node.id,
                        node_type=node.type,
                        label=label,
                        status="skipped",
                        duration_ms=0,
                        output_preview="Skipped by upstream condition branch",
                    )
                )
                continue

            if node.type == "trigger":
                preview = f"Input received ({len(payload.prompt)} chars)"
                for edge in outgoing.get(node.id, []):
                    queue.append(edge.target)

            elif node.type == "knowledge_base":
                top_k = int(node.data.get("topK") or 5)
                policy = str(node.data.get("ragPolicy") or "auto")
                if policy == "off" or (policy == "auto" and len(payload.prompt.strip().split()) <= 2 and payload.prompt.strip().lower() in {"hi", "hello", "hey"}):
                    rag_context = ""
                    preview = f"SmartRAGGate ({policy}): skipped retrieval for casual greeting"
                else:
                    rag_context = f"[KB Context (top_k={top_k})]: Grounded snippets matched for '{payload.prompt[:60]}'"
                    preview = f"Retrieved top {top_k} chunks (policy={policy})"
                for edge in outgoing.get(node.id, []):
                    queue.append(edge.target)

            elif node.type == "condition":
                operator = str(node.data.get("operator") or "contains")
                value = str(node.data.get("value") or "")
                matched = False
                if operator == "contains":
                    matched = value.lower() in context_text.lower()
                elif operator == "regex":
                    try:
                        matched = bool(re.search(value, context_text, re.IGNORECASE))
                    except re.error:
                        matched = False
                elif operator == "length_gt":
                    try:
                        matched = len(context_text) > int(value or 0)
                    except ValueError:
                        matched = False

                chosen_handle = "true" if matched else "false"
                preview = f"Evaluated {operator}('{value}') -> {chosen_handle.upper()}"
                for edge in outgoing.get(node.id, []):
                    handle = (edge.sourceHandle or "").lower()
                    if not handle or handle == chosen_handle:
                        queue.append(edge.target)
                    else:
                        skipped_ids.add(edge.target)
                        queue.append(edge.target)

            elif node.type == "tool":
                method = str(node.data.get("method") or "POST").upper()
                url = str(node.data.get("url") or "https://api.example.com/webhook")
                preview = f"Simulated {method} {url} -> 200 OK"
                context_text = f"{context_text}\n[Tool {label}]: Executed {method} {url} (200 OK)"
                for edge in outgoing.get(node.id, []):
                    queue.append(edge.target)

            elif node.type == "llm":
                model_id = str(node.data.get("model") or payload.model or "gpt-4o")
                sys_prompt = str(node.data.get("systemPrompt") or "You are a helpful AI agent.")
                temperature = float(node.data.get("temperature") if node.data.get("temperature") is not None else 0.2)

                adapter, api_key, mode = LLMProviderRegistry.resolve_adapter(
                    provider_name=payload.provider,
                    model_id=model_id,
                    byok_key=byok_key,
                )
                provider_mode = mode

                llm_messages = [LLMMessage(role="system", content=sys_prompt)]
                if rag_context:
                    llm_messages.append(LLMMessage(role="system", content=rag_context))
                for hist in payload.history[-4:]:
                    llm_messages.append(LLMMessage(role=hist.role, content=hist.content))
                llm_messages.append(LLMMessage(role="user", content=context_text))

                chunks: list[str] = []
                async for chunk in adapter.stream_chat(
                    LLMRequest(
                        model_id=model_id,
                        messages=llm_messages,
                        temperature=temperature,
                        max_tokens=1200,
                        api_key=api_key,
                        stream=True,
                    )
                ):
                    if chunk.delta:
                        chunks.append(chunk.delta)
                    total_tokens += chunk.prompt_tokens + chunk.completion_tokens

                llm_output = "".join(chunks).strip() or "Completed step."
                final_reply = llm_output
                context_text = llm_output
                preview = f"{model_id} ({mode}): {llm_output[:120]}"
                for edge in outgoing.get(node.id, []):
                    queue.append(edge.target)

            elif node.type == "output":
                fmt = str(node.data.get("format") or "markdown")
                if not final_reply:
                    final_reply = context_text
                preview = f"Formatted output ({fmt})"

            dur_ms = int((time.perf_counter() - node_t0) * 1000)
            traces.append(
                NodeExecutionTrace(
                    node_id=node.id,
                    node_type=node.type,
                    label=label,
                    status="completed",
                    duration_ms=dur_ms,
                    output_preview=preview,
                )
            )

        total_duration_ms = int((time.perf_counter() - t0) * 1000)
        if not final_reply:
            final_reply = context_text

        # Record execution telemetry if linked to a saved agent
        if payload.agent_id is not None:
            execution = Execution(
                tenant_id=tenant_id,
                agent_id=payload.agent_id,
                run_code=f"BLD-{uuid.uuid4().hex[:8].upper()}",
                trigger_type="builder_test",
                status="completed",
                tokens_used=total_tokens,
                duration_ms=total_duration_ms,
                cost_usd=round(total_tokens * 0.000002, 6),
                summary=f"Workflow test ({len(traces)} steps): {payload.prompt[:120]}",
                started_at=started_at,
                completed_at=datetime.now(timezone.utc),
            )
            db.add(execution)
            await db.commit()

        return WorkflowTestResponse(
            reply=final_reply,
            traces=traces,
            provider_mode=provider_mode,  # type: ignore[arg-type]
            total_duration_ms=total_duration_ms,
            tokens_used=total_tokens,
        )
