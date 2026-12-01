"use client";

import React, { useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  type Connection,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { builderNodeTypes } from "./nodes/workflow-nodes";
import type {
  AgentSummary,
  AIModelItem,
  BuilderEdge,
  BuilderNode,
  BuilderNodeType,
} from "./types";
import { CanvasToolbar } from "./canvas/components/canvas-toolbar";
import { CreateAgentDialog } from "./canvas/components/create-agent-dialog";
import { FitViewHelper } from "./canvas/components/fit-view-helper";
import { NodeInspector } from "./canvas/components/node-inspector";

interface WorkflowCanvasProps {
  agents: AgentSummary[];
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
  onCreateAgent: (payload: { name: string; role: string; model: string }) => Promise<void>;
  models: AIModelItem[];
  nodes: BuilderNode[];
  edges: BuilderEdge[];
  onNodesChange: OnNodesChange<BuilderNode>;
  onEdgesChange: OnEdgesChange<BuilderEdge>;
  onConnect: (connection: Connection) => void;
  onAddNode: (type: BuilderNodeType, initialData?: Record<string, unknown>) => void;
  onUpdateNodeData: (nodeId: string, patch: Record<string, unknown>) => void;
  onDeleteNode: (nodeId: string) => void;
  onAutoLayout: () => void;
  onSaveWorkflow: () => Promise<void>;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  canUpdateAgent: boolean;
  canCreateAgent: boolean;
}

/**
 * Thin shell for the agent-builder canvas. It owns only the canvas-level
 * state (selected node, fit-view trigger, create dialog) and composes the
 * palette/config-driven pieces in ./canvas/: CanvasToolbar, NodeInspector,
 * CreateAgentDialog and FitViewHelper. All field/palette definitions live
 * in ./canvas/config.ts, rendered dynamically — no per-node-type JSX here.
 */
export function WorkflowCanvas({
  agents,
  selectedAgentId,
  onSelectAgent,
  onCreateAgent,
  models,
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onAddNode,
  onUpdateNodeData,
  onDeleteNode,
  onAutoLayout,
  onSaveWorkflow,
  isSaving,
  hasUnsavedChanges,
  canUpdateAgent,
  canCreateAgent,
}: WorkflowCanvasProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  return (
    <div className="flex flex-col h-full min-h-[560px] rounded-xl border border-border/80 bg-card shadow-sm overflow-hidden">
      <CanvasToolbar
        agents={agents}
        selectedAgentId={selectedAgentId}
        onSelectAgent={onSelectAgent}
        canCreateAgent={canCreateAgent}
        onCreateAgentClick={() => setCreateOpen(true)}
        hasUnsavedChanges={hasUnsavedChanges}
        onAddNode={onAddNode}
        onAutoLayout={() => {
          onAutoLayout();
          setFitTrigger((c) => c + 1);
        }}
        onFitView={() => setFitTrigger((c) => c + 1)}
        onSaveWorkflow={onSaveWorkflow}
        isSaving={isSaving}
        canUpdateAgent={canUpdateAgent}
      />

      {/* React Flow Canvas + Compact Inspector */}
      <div className="relative flex-1 min-h-[480px] bg-background">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={builderNodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, node) => setSelectedNodeId(node.id)}
          onPaneClick={() => setSelectedNodeId(null)}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          proOptions={{ hideAttribution: true }}
          className="bg-background"
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1} className="opacity-40" />
          <Controls className="!bg-card !border-border !shadow-sm [&>button]:!bg-card [&>button]:!border-border [&>button]:!text-foreground" />
          <FitViewHelper triggerCount={fitTrigger} />
        </ReactFlow>

        <NodeInspector
          node={selectedNode}
          models={models}
          onUpdateNodeData={onUpdateNodeData}
          onDeleteNode={onDeleteNode}
          onClose={() => setSelectedNodeId(null)}
        />
      </div>

      <CreateAgentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        models={models}
        onCreateAgent={onCreateAgent}
      />
    </div>
  );
}
