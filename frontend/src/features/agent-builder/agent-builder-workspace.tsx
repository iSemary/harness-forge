"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
} from "@xyflow/react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/auth-context";
import { useI18n } from "@/context/i18n-context";
import {
  createBuilderAgent,
  fetchBuilderAgent,
  fetchBuilderAgents,
  fetchBuilderModels,
  runBuilderCopilot,
  runBuilderWorkflowTest,
  saveAgentWorkflow,
} from "./api";
import { BuilderChatPane } from "./builder-chat-pane";
import type {
  AgentSummary,
  AIModelItem,
  BuilderChatMessage,
  BuilderEdge,
  BuilderNode,
  BuilderNodeType,
  NodeRunStatus,
  WorkflowGraphPayload,
} from "./types";
import { WorkflowCanvas } from "./workflow-canvas";

const DEFAULT_NODES: BuilderNode[] = [
  {
    id: "trigger-1",
    type: "trigger",
    position: { x: 60, y: 180 },
    data: { label: "User Input", triggerType: "chat" },
  },
  {
    id: "llm-1",
    type: "llm",
    position: { x: 350, y: 180 },
    data: {
      label: "Primary Agent",
      model: "gpt-4o",
      systemPrompt: "You are a helpful AI assistant.",
      temperature: 0.2,
    },
  },
  {
    id: "output-1",
    type: "output",
    position: { x: 640, y: 180 },
    data: { label: "Final Response", format: "markdown" },
  },
];

const DEFAULT_EDGES: BuilderEdge[] = [
  { id: "edge-trigger-llm", source: "trigger-1", target: "llm-1" },
  { id: "edge-llm-output", source: "llm-1", target: "output-1" },
];

function serializeGraph(nodes: BuilderNode[], edges: BuilderEdge[]): WorkflowGraphPayload {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: (n.type || "llm") as BuilderNodeType,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      data: Object.fromEntries(
        Object.entries(n.data || {}).filter(
          ([k]) => k !== "executionStatus" && k !== "executionDurationMs"
        )
      ),
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
      label: typeof e.label === "string" ? e.label : null,
    })),
  };
}

function hydrateGraph(graph?: WorkflowGraphPayload | null): {
  nodes: BuilderNode[];
  edges: BuilderEdge[];
} {
  if (!graph || !Array.isArray(graph.nodes) || graph.nodes.length === 0) {
    return { nodes: DEFAULT_NODES, edges: DEFAULT_EDGES };
  }
  return {
    nodes: graph.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: n.position || { x: 0, y: 0 },
      data: (n.data || { label: n.type }) as BuilderNode["data"],
    })),
    edges: (graph.edges || []).map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
      label: e.label ?? undefined,
    })),
  };
}

export function AgentBuilderWorkspace() {
  const { t } = useI18n();
  const { hasPermission } = useAuth();
  const searchParams = useSearchParams();
  const initialAgentId = searchParams.get("agentId");

  const [loading, setLoading] = useState(true);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [models, setModels] = useState<AIModelItem[]>([]);
  const [nodes, setNodes, handleNodesChangeBase] = useNodesState<BuilderNode>(DEFAULT_NODES);
  const [edges, setEdges, handleEdgesChangeBase] = useEdgesState<BuilderEdge>(DEFAULT_EDGES);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [chatMode, setChatMode] = useState<"build" | "test">("build");
  const [messages, setMessages] = useState<BuilderChatMessage[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [byokKey, setByokKey] = useState("");

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [agentList, modelList] = await Promise.all([
          fetchBuilderAgents(),
          fetchBuilderModels(),
        ]);
        if (!active) return;
        setAgents(agentList);
        setModels(modelList);

        const targetId =
          initialAgentId && agentList.some((a) => a.id === initialAgentId)
            ? initialAgentId
            : agentList[0]?.id ?? null;

        if (targetId) {
          setSelectedAgentId(targetId);
          const detail = await fetchBuilderAgent(targetId);
          if (!active) return;
          const hydrated = hydrateGraph(detail.workflow_graph);
          setNodes(hydrated.nodes);
          setEdges(hydrated.edges);
        }
      } catch {
        toast.error("Failed to load Agent Builder workspace");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [initialAgentId]);

  const handleSelectAgent = useCallback(async (agentId: string) => {
    setSelectedAgentId(agentId);
    try {
      const detail = await fetchBuilderAgent(agentId);
      const hydrated = hydrateGraph(detail.workflow_graph);
      setNodes(hydrated.nodes);
      setEdges(hydrated.edges);
      setHasUnsavedChanges(false);
    } catch {
      toast.error("Failed to load agent workflow");
    }
  }, []);

  const handleCreateAgent = useCallback(
    async (payload: { name: string; role: string; model: string }) => {
      const created = await createBuilderAgent({
        ...payload,
        workflow_graph: serializeGraph(nodes, edges),
      });
      setAgents((prev) => [created, ...prev]);
      setSelectedAgentId(created.id);
      setHasUnsavedChanges(false);
      toast.success(`Created agent "${created.name}"`);
    },
    [nodes, edges]
  );

  const onNodesChange = handleNodesChangeBase;
  const onEdgesChange = handleEdgesChangeBase;

  const onConnect = useCallback((connection: Connection) => {
    setEdges((eds) => addEdge(connection, eds));
    setHasUnsavedChanges(true);
  }, []);

  const handleAddNode = useCallback(
    (type: BuilderNodeType, initialData?: Record<string, unknown>) => {
      const id = `${type}-${Date.now().toString(36)}`;
      const maxX = nodes.reduce((acc, n) => Math.max(acc, n.position.x), 60);
      const defaults: Record<BuilderNodeType, BuilderNode["data"]> = {
        trigger: { label: "User Input", triggerType: "chat" },
        llm: {
          label: "LLM Step",
          model: models[0]?.model_id || "gpt-4o",
          systemPrompt: "You are a helpful AI assistant.",
          temperature: 0.2,
        },
        knowledge_base: {
          label: "Knowledge Base",
          topK: 5,
          similarityThreshold: 0.25,
          ragPolicy: "auto",
        },
        condition: { label: "Condition", operator: "contains", value: "billing" },
        tool: {
          label: "HTTP Tool",
          method: "POST",
          url: "https://api.example.com/webhook",
        },
        output: { label: "Final Response", format: "markdown" },
      };

      const newNode: BuilderNode = {
        id,
        type,
        position: { x: maxX + 220, y: 180 },
        data: { ...defaults[type], ...(initialData || {}) } as BuilderNode["data"],
      };
      setNodes((prev) => [...prev, newNode]);
      setHasUnsavedChanges(true);
    },
    [nodes, models]
  );

  const handleUpdateNodeData = useCallback((nodeId: string, patch: Record<string, unknown>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n))
    );
    setHasUnsavedChanges(true);
  }, []);

  const handleDeleteNode = useCallback((nodeId: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setHasUnsavedChanges(true);
  }, []);

  const handleAutoLayout = useCallback(() => {
    // Simple topological left-to-right BFS layering
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();
    nodes.forEach((n) => {
      inDegree.set(n.id, 0);
      adj.set(n.id, []);
    });
    edges.forEach((e) => {
      if (adj.has(e.source) && inDegree.has(e.target)) {
        adj.get(e.source)!.push(e.target);
        inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
      }
    });

    const queue: string[] = [];
    inDegree.forEach((deg, id) => {
      if (deg === 0) queue.push(id);
    });
    const layers = new Map<string, number>();
    queue.forEach((id) => layers.set(id, 0));

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const layer = layers.get(curr) ?? 0;
      for (const nxt of adj.get(curr) || []) {
        layers.set(nxt, Math.max(layers.get(nxt) ?? 0, layer + 1));
        inDegree.set(nxt, (inDegree.get(nxt) ?? 1) - 1);
        if ((inDegree.get(nxt) ?? 0) <= 0) {
          queue.push(nxt);
        }
      }
    }

    const byLayer = new Map<number, BuilderNode[]>();
    nodes.forEach((n) => {
      const l = layers.get(n.id) ?? 0;
      if (!byLayer.has(l)) byLayer.set(l, []);
      byLayer.get(l)!.push(n);
    });

    setNodes((prev) =>
      prev.map((n) => {
        const l = layers.get(n.id) ?? 0;
        const group = byLayer.get(l) || [n];
        const idx = group.findIndex((item) => item.id === n.id);
        return {
          ...n,
          position: {
            x: 60 + l * 290,
            y: 80 + idx * 160,
          },
        };
      })
    );
    setHasUnsavedChanges(true);
  }, [nodes, edges]);

  const handleSaveWorkflow = useCallback(async () => {
    if (!selectedAgentId) return;
    setIsSaving(true);
    try {
      await saveAgentWorkflow(selectedAgentId, serializeGraph(nodes, edges));
      setHasUnsavedChanges(false);
      toast.success(t("agent_builder.saved", "Workflow saved"));
    } catch {
      toast.error("Failed to save workflow");
    } finally {
      setIsSaving(false);
    }
  }, [selectedAgentId, nodes, edges, t]);

  const handleSendMessage = useCallback(
    async (prompt: string) => {
      const userMsg: BuilderChatMessage = {
        id: `msg-${Date.now()}-u`,
        role: "user",
        mode: chatMode,
        content: prompt,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsRunning(true);

      const history = messages
        .filter((m) => m.mode === chatMode)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      try {
        if (chatMode === "build") {
          const res = await runBuilderCopilot(
            {
              agent_id: selectedAgentId,
              prompt,
              current_graph: serializeGraph(nodes, edges),
              history,
              model: models[0]?.model_id || "gpt-4o",
            },
            byokKey
          );

          const hydrated = hydrateGraph(res.graph);
          setNodes(hydrated.nodes);
          setEdges(hydrated.edges);
          setHasUnsavedChanges(true);

          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-a`,
              role: "assistant",
              mode: "build",
              content: res.reply,
              changesSummary: res.changes_summary,
              providerMode: res.provider_mode,
              createdAt: new Date().toISOString(),
            },
          ]);
        } else {
          // Reset node statuses to running before executing
          setNodes((prev) =>
            prev.map((n) => ({
              ...n,
              data: { ...n.data, executionStatus: "running" as NodeRunStatus },
            }))
          );

          const res = await runBuilderWorkflowTest(
            {
              agent_id: selectedAgentId,
              prompt,
              graph: serializeGraph(nodes, edges),
              history,
              model: models[0]?.model_id || "gpt-4o",
            },
            byokKey
          );

          const traceMap = new Map(res.traces.map((tr) => [tr.node_id, tr]));
          setNodes((prev) =>
            prev.map((n) => {
              const tr = traceMap.get(n.id);
              return {
                ...n,
                data: {
                  ...n.data,
                  executionStatus: tr ? tr.status : ("idle" as NodeRunStatus),
                  executionDurationMs: tr?.duration_ms,
                },
              };
            })
          );

          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-a`,
              role: "assistant",
              mode: "test",
              content: res.reply,
              traces: res.traces,
              providerMode: res.provider_mode,
              totalDurationMs: res.total_duration_ms,
              tokensUsed: res.tokens_used,
              createdAt: new Date().toISOString(),
            },
          ]);
        }
      } catch {
        toast.error(
          chatMode === "build"
            ? "Copilot failed to update workflow"
            : "Workflow test execution failed"
        );
        setNodes((prev) =>
          prev.map((n) => ({
            ...n,
            data: { ...n.data, executionStatus: "idle" as NodeRunStatus },
          }))
        );
      } finally {
        setIsRunning(false);
      }
    },
    [chatMode, messages, selectedAgentId, nodes, edges, models, byokKey]
  );

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-4 min-h-[580px]">
        <Skeleton className="h-[580px] w-full rounded-xl" />
        <Skeleton className="h-[580px] w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] xl:grid-cols-[1fr_440px] gap-4 h-[calc(100vh-13rem)] min-h-[580px]">
      {/* Left Side: React Flow Workflow Canvas */}
      <WorkflowCanvas
        agents={agents}
        selectedAgentId={selectedAgentId}
        onSelectAgent={handleSelectAgent}
        onCreateAgent={handleCreateAgent}
        models={models}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onAddNode={handleAddNode}
        onUpdateNodeData={handleUpdateNodeData}
        onDeleteNode={handleDeleteNode}
        onAutoLayout={handleAutoLayout}
        onSaveWorkflow={handleSaveWorkflow}
        isSaving={isSaving}
        hasUnsavedChanges={hasUnsavedChanges}
        canUpdateAgent={hasPermission("agents:update")}
        canCreateAgent={hasPermission("agents:create")}
      />

      {/* Right Side: Dual-Mode Chat (Build Copilot / Test Runner) */}
      <BuilderChatPane
        mode={chatMode}
        onModeChange={setChatMode}
        messages={messages}
        isRunning={isRunning}
        onSendMessage={handleSendMessage}
        onClearChat={() => setMessages([])}
        byokKey={byokKey}
        onByokKeyChange={setByokKey}
      />
    </div>
  );
}
