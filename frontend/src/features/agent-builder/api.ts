import api from "@/lib/api";
import type {
  AgentSummary,
  AIModelItem,
  CopilotResponsePayload,
  WorkflowGraphPayload,
  WorkflowTestResponsePayload,
} from "./types";

export async function fetchBuilderAgents(): Promise<AgentSummary[]> {
  const res = await api.get<AgentSummary[]>("/agents", {
    params: { per_page: 100 },
  });
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchBuilderAgent(agentId: string): Promise<AgentSummary> {
  const res = await api.get<AgentSummary>(`/agents/${agentId}`);
  return res.data;
}

export async function createBuilderAgent(payload: {
  name: string;
  role: string;
  model: string;
  workflow_graph?: WorkflowGraphPayload | null;
}): Promise<AgentSummary> {
  const res = await api.post<AgentSummary>("/agents", {
    ...payload,
    status: "active",
    temperature: 0.2,
  });
  return res.data;
}

export async function saveAgentWorkflow(
  agentId: string,
  workflowGraph: WorkflowGraphPayload
): Promise<AgentSummary> {
  const res = await api.patch<AgentSummary>(`/agents/${agentId}`, {
    workflow_graph: workflowGraph,
  });
  return res.data;
}

export async function fetchBuilderModels(): Promise<AIModelItem[]> {
  try {
    const res = await api.get<AIModelItem[]>("/models", {
      params: { per_page: 50 },
    });
    return Array.isArray(res.data) ? res.data : [];
  } catch {
    return [
      { model_id: "gpt-4o", name: "GPT-4o", provider: "openai" },
      { model_id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", provider: "google" },
      { model_id: "claude-3-7-sonnet", name: "Claude 3.7 Sonnet", provider: "anthropic" },
    ];
  }
}

export async function runBuilderCopilot(
  payload: {
    agent_id?: string | null;
    prompt: string;
    current_graph: WorkflowGraphPayload;
    history: Array<{ role: "user" | "assistant"; content: string }>;
    model?: string;
    provider?: string | null;
  },
  byokKey?: string
): Promise<CopilotResponsePayload> {
  const headers: Record<string, string> = {};
  if (byokKey?.trim()) {
    headers["X-LLM-API-Key"] = byokKey.trim();
  }
  const res = await api.post<CopilotResponsePayload>("/agent-builder/copilot", payload, {
    headers,
  });
  return res.data;
}

export async function runBuilderWorkflowTest(
  payload: {
    agent_id?: string | null;
    prompt: string;
    graph: WorkflowGraphPayload;
    history: Array<{ role: "user" | "assistant"; content: string }>;
    model?: string;
    provider?: string | null;
  },
  byokKey?: string
): Promise<WorkflowTestResponsePayload> {
  const headers: Record<string, string> = {};
  if (byokKey?.trim()) {
    headers["X-LLM-API-Key"] = byokKey.trim();
  }
  const res = await api.post<WorkflowTestResponsePayload>("/agent-builder/test", payload, {
    headers,
  });
  return res.data;
}
