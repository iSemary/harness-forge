"use client";

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/auth-context";
import { useI18n } from "@/context/i18n-context";
import { BuilderChatPane } from "./builder-chat-pane";
import { useBuilderAgents } from "./hooks/use-builder-agents";
import { useBuilderChat } from "./hooks/use-builder-chat";
import { useWorkflowGraph } from "./hooks/use-workflow-graph";
import { WorkflowCanvas } from "./workflow-canvas";

/**
 * Thin composition root for the agent builder. Graph state and node/edge
 * handlers live in useWorkflowGraph (+ utils/graph), agent loading/selection
 * in useBuilderAgents, and the copilot/test chat in useBuilderChat. This
 * component only wires the three together and renders the canvas + chat pane.
 */
export function AgentBuilderWorkspace() {
  const { t } = useI18n();
  const { hasPermission } = useAuth();

  const graph = useWorkflowGraph({ t });
  const agentsApi = useBuilderAgents({
    setNodes: graph.setNodes,
    setEdges: graph.setEdges,
    setHasUnsavedChanges: graph.setHasUnsavedChanges,
    serializeCurrentGraph: graph.serializeCurrentGraph,
  });
  const chat = useBuilderChat({
    nodes: graph.nodes,
    edges: graph.edges,
    setNodes: graph.setNodes,
    setEdges: graph.setEdges,
    setHasUnsavedChanges: graph.setHasUnsavedChanges,
    selectedAgentId: agentsApi.selectedAgentId,
    models: agentsApi.models,
  });

  const defaultModelId = agentsApi.models[0]?.model_id || "gpt-4o";

  if (agentsApi.loading) {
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
        agents={agentsApi.agents}
        selectedAgentId={agentsApi.selectedAgentId}
        onSelectAgent={agentsApi.selectAgent}
        onCreateAgent={agentsApi.createAgent}
        models={agentsApi.models}
        nodes={graph.nodes}
        edges={graph.edges}
        onNodesChange={graph.onNodesChange}
        onEdgesChange={graph.onEdgesChange}
        onConnect={graph.onConnect}
        onAddNode={(type, initialData) => graph.addNode(type, initialData, defaultModelId)}
        onUpdateNodeData={graph.updateNodeData}
        onDeleteNode={graph.deleteNode}
        onAutoLayout={graph.autoLayout}
        onSaveWorkflow={() => graph.saveWorkflow(agentsApi.selectedAgentId)}
        isSaving={graph.isSaving}
        hasUnsavedChanges={graph.hasUnsavedChanges}
        canUpdateAgent={hasPermission("agents:update")}
        canCreateAgent={hasPermission("agents:create")}
      />

      {/* Right Side: Dual-Mode Chat (Build Copilot / Test Runner) */}
      <BuilderChatPane
        mode={chat.chatMode}
        onModeChange={chat.setChatMode}
        messages={chat.messages}
        isRunning={chat.isRunning}
        onSendMessage={chat.sendMessage}
        onClearChat={() => chat.setMessages([])}
        byokKey={chat.byokKey}
        onByokKeyChange={chat.setByokKey}
      />
    </div>
  );
}
