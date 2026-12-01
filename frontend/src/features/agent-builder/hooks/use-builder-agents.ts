"use client";

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  createBuilderAgent,
  fetchBuilderAgent,
  fetchBuilderAgents,
  fetchBuilderModels,
} from "../api";
import type {
  AgentSummary,
  AIModelItem,
  BuilderEdge,
  BuilderNode,
  WorkflowGraphPayload,
} from "../types";
import { hydrateGraph } from "../utils/graph";

interface UseBuilderAgentsOptions {
  setNodes: Dispatch<SetStateAction<BuilderNode[]>>;
  setEdges: Dispatch<SetStateAction<BuilderEdge[]>>;
  setHasUnsavedChanges: Dispatch<SetStateAction<boolean>>;
  serializeCurrentGraph: () => WorkflowGraphPayload;
}

export interface BuilderAgentsApi {
  loading: boolean;
  agents: AgentSummary[];
  selectedAgentId: string | null;
  models: AIModelItem[];
  selectAgent: (agentId: string) => Promise<void>;
  createAgent: (payload: { name: string; role: string; model: string }) => Promise<void>;
}

/**
 * Owns agent list / model loading, the initial workspace bootstrap (pick the
 * ?agentId= target or the first agent and hydrate its workflow graph), agent
 * switching and agent creation. Graph state itself lives in
 * useWorkflowGraph; this hook only writes into it via the setters passed in.
 */
export function useBuilderAgents({
  setNodes,
  setEdges,
  setHasUnsavedChanges,
  serializeCurrentGraph,
}: UseBuilderAgentsOptions): BuilderAgentsApi {
  const searchParams = useSearchParams();
  const initialAgentId = searchParams.get("agentId");

  const [loading, setLoading] = useState(true);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [models, setModels] = useState<AIModelItem[]>([]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAgentId]);

  const selectAgent = useCallback(
    async (agentId: string) => {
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
    },
    [setNodes, setEdges, setHasUnsavedChanges]
  );

  const createAgent = useCallback(
    async (payload: { name: string; role: string; model: string }) => {
      const created = await createBuilderAgent({
        ...payload,
        workflow_graph: serializeCurrentGraph(),
      });
      setAgents((prev) => [created, ...prev]);
      setSelectedAgentId(created.id);
      setHasUnsavedChanges(false);
      toast.success(`Created agent "${created.name}"`);
    },
    [serializeCurrentGraph, setHasUnsavedChanges]
  );

  return {
    loading,
    agents,
    selectedAgentId,
    models,
    selectAgent,
    createAgent,
  };
}
