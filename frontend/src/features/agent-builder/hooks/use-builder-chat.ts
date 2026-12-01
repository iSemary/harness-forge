"use client";

import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";
import { runBuilderCopilot, runBuilderWorkflowTest } from "../api";
import type {
  AIModelItem,
  BuilderChatMessage,
  BuilderEdge,
  BuilderNode,
  NodeRunStatus,
} from "../types";
import { hydrateGraph, serializeGraph } from "../utils/graph";

export type BuilderChatMode = "build" | "test";

interface UseBuilderChatOptions {
  nodes: BuilderNode[];
  edges: BuilderEdge[];
  setNodes: Dispatch<SetStateAction<BuilderNode[]>>;
  setEdges: Dispatch<SetStateAction<BuilderEdge[]>>;
  setHasUnsavedChanges: Dispatch<SetStateAction<boolean>>;
  selectedAgentId: string | null;
  models: AIModelItem[];
}

export interface BuilderChatApi {
  chatMode: BuilderChatMode;
  setChatMode: Dispatch<SetStateAction<BuilderChatMode>>;
  messages: BuilderChatMessage[];
  setMessages: Dispatch<SetStateAction<BuilderChatMessage[]>>;
  isRunning: boolean;
  byokKey: string;
  setByokKey: Dispatch<SetStateAction<string>>;
  sendMessage: (prompt: string) => Promise<void>;
}

/**
 * Owns the dual-mode (build copilot / test runner) chat state and the send
 * handler: build mode asks the copilot for a new graph, test mode runs the
 * workflow and paints per-node execution statuses. Graph state is written
 * via the setters passed in from useWorkflowGraph.
 */
export function useBuilderChat({
  nodes,
  edges,
  setNodes,
  setEdges,
  setHasUnsavedChanges,
  selectedAgentId,
  models,
}: UseBuilderChatOptions): BuilderChatApi {
  const [chatMode, setChatMode] = useState<BuilderChatMode>("build");
  const [messages, setMessages] = useState<BuilderChatMessage[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [byokKey, setByokKey] = useState("");

  const sendMessage = useCallback(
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
    [chatMode, messages, selectedAgentId, nodes, edges, models, byokKey, setNodes, setEdges, setHasUnsavedChanges]
  );

  return {
    chatMode,
    setChatMode,
    messages,
    setMessages,
    isRunning,
    byokKey,
    setByokKey,
    sendMessage,
  };
}
