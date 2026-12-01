"use client";

import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import {
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import { toast } from "sonner";
import { saveAgentWorkflow } from "../api";
import type {
  BuilderEdge,
  BuilderNode,
  BuilderNodeType,
  WorkflowGraphPayload,
} from "../types";
import {
  autoLayoutNodes,
  buildNodeDefaults,
  DEFAULT_EDGES,
  DEFAULT_NODES,
  serializeGraph,
} from "../utils/graph";

interface UseWorkflowGraphOptions {
  t: (key: string, fallback?: string) => string;
}

export interface WorkflowGraphApi {
  nodes: BuilderNode[];
  edges: BuilderEdge[];
  setNodes: Dispatch<SetStateAction<BuilderNode[]>>;
  setEdges: Dispatch<SetStateAction<BuilderEdge[]>>;
  onNodesChange: OnNodesChange<BuilderNode>;
  onEdgesChange: OnEdgesChange<BuilderEdge>;
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: Dispatch<SetStateAction<boolean>>;
  isSaving: boolean;
  serializeCurrentGraph: () => WorkflowGraphPayload;
  onConnect: (connection: Connection) => void;
  addNode: (
    type: BuilderNodeType,
    initialData: Record<string, unknown> | undefined,
    defaultModelId: string
  ) => void;
  updateNodeData: (nodeId: string, patch: Record<string, unknown>) => void;
  deleteNode: (nodeId: string) => void;
  autoLayout: () => void;
  saveWorkflow: (agentId: string | null) => Promise<void>;
}

/**
 * Owns the React Flow graph state (nodes/edges, dirty flag, saving) and the
 * node/edge mutation handlers plus auto-layout and save. Agent identity and
 * the default model id are supplied by the caller at call time so this hook
 * stays independent of the agent-loading hook.
 */
export function useWorkflowGraph({ t }: UseWorkflowGraphOptions): WorkflowGraphApi {
  const [nodes, setNodes, onNodesChange] = useNodesState<BuilderNode>(DEFAULT_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState<BuilderEdge>(DEFAULT_EDGES);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const serializeCurrentGraph = useCallback(
    () => serializeGraph(nodes, edges),
    [nodes, edges]
  );

  const onConnect = useCallback((connection: Connection) => {
    setEdges((eds) => addEdge(connection, eds));
    setHasUnsavedChanges(true);
  }, []);

  const addNode = useCallback(
    (
      type: BuilderNodeType,
      initialData: Record<string, unknown> | undefined,
      defaultModelId: string
    ) => {
      const id = `${type}-${Date.now().toString(36)}`;
      const maxX = nodes.reduce((acc, n) => Math.max(acc, n.position.x), 60);

      const newNode: BuilderNode = {
        id,
        type,
        position: { x: maxX + 220, y: 180 },
        data: { ...buildNodeDefaults(type, defaultModelId), ...(initialData || {}) } as BuilderNode["data"],
      };
      setNodes((prev) => [...prev, newNode]);
      setHasUnsavedChanges(true);
    },
    [nodes]
  );

  const updateNodeData = useCallback((nodeId: string, patch: Record<string, unknown>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n))
    );
    setHasUnsavedChanges(true);
  }, []);

  const deleteNode = useCallback((nodeId: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setHasUnsavedChanges(true);
  }, []);

  const autoLayout = useCallback(() => {
    setNodes(autoLayoutNodes(nodes, edges));
    setHasUnsavedChanges(true);
  }, [nodes, edges]);

  const saveWorkflow = useCallback(
    async (agentId: string | null) => {
      if (!agentId) return;
      setIsSaving(true);
      try {
        await saveAgentWorkflow(agentId, serializeGraph(nodes, edges));
        setHasUnsavedChanges(false);
        toast.success(t("agent_builder.saved", "Workflow saved"));
      } catch {
        toast.error("Failed to save workflow");
      } finally {
        setIsSaving(false);
      }
    },
    [nodes, edges, t]
  );

  return {
    nodes,
    edges,
    setNodes,
    setEdges,
    onNodesChange,
    onEdgesChange,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    isSaving,
    serializeCurrentGraph,
    onConnect,
    addNode,
    updateNodeData,
    deleteNode,
    autoLayout,
    saveWorkflow,
  };
}
