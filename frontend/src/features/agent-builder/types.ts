import type { Edge, Node } from "@xyflow/react";

export type BuilderNodeType =
  | "trigger"
  | "llm"
  | "knowledge_base"
  | "condition"
  | "tool"
  | "output";

export type NodeRunStatus = "idle" | "running" | "completed" | "skipped" | "error";

export interface BaseBuilderNodeData extends Record<string, unknown> {
  label: string;
  description?: string;
  executionStatus?: NodeRunStatus;
  executionDurationMs?: number;
}

export interface TriggerNodeData extends BaseBuilderNodeData {
  triggerType?: "chat" | "webhook" | "schedule";
}

export interface LlmNodeData extends BaseBuilderNodeData {
  model?: string;
  systemPrompt?: string;
  temperature?: number;
}

export interface KnowledgeBaseNodeData extends BaseBuilderNodeData {
  topK?: number;
  similarityThreshold?: number;
  ragPolicy?: "auto" | "always" | "off";
}

export interface ConditionNodeData extends BaseBuilderNodeData {
  operator?: "contains" | "regex" | "length_gt";
  value?: string;
}

export interface ToolNodeData extends BaseBuilderNodeData {
  method?: "GET" | "POST" | "PUT";
  url?: string;
  connectorProvider?: string;
}

export interface OutputNodeData extends BaseBuilderNodeData {
  format?: "markdown" | "json" | "text";
}

export type BuilderNodeData =
  | TriggerNodeData
  | LlmNodeData
  | KnowledgeBaseNodeData
  | ConditionNodeData
  | ToolNodeData
  | OutputNodeData;

export type BuilderNode = Node<BuilderNodeData, BuilderNodeType>;
export type BuilderEdge = Edge;

export interface WorkflowGraphPayload {
  nodes: Array<{
    id: string;
    type: BuilderNodeType;
    position: { x: number; y: number };
    data: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
    label?: string | null;
  }>;
  viewport?: { x: number; y: number; zoom: number } | null;
}

export interface AgentSummary {
  id: string;
  name: string;
  role: string;
  model: string;
  status: "active" | "draft" | "inactive";
  system_prompt: string | null;
  temperature: number;
  workflow_graph: WorkflowGraphPayload | null;
}

export interface AIModelItem {
  model_id: string;
  name: string;
  provider: string;
}

export interface CopilotResponsePayload {
  reply: string;
  graph: WorkflowGraphPayload;
  changes_summary: string[];
  provider_mode: "live" | "simulated";
}

export interface NodeExecutionTrace {
  node_id: string;
  node_type: BuilderNodeType;
  label: string;
  status: "completed" | "skipped" | "error";
  duration_ms: number;
  output_preview: string;
  error?: string | null;
}

export interface WorkflowTestResponsePayload {
  reply: string;
  traces: NodeExecutionTrace[];
  provider_mode: "live" | "simulated";
  total_duration_ms: number;
  tokens_used: number;
}

export interface BuilderChatMessage {
  id: string;
  role: "user" | "assistant";
  mode: "build" | "test";
  content: string;
  changesSummary?: string[];
  traces?: NodeExecutionTrace[];
  providerMode?: "live" | "simulated";
  totalDurationMs?: number;
  tokensUsed?: number;
  createdAt: string;
}
