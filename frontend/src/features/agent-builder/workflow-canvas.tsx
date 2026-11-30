"use client";

import React, { useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Bot,
  Database,
  Flag,
  GitBranch,
  LayoutGrid,
  Maximize2,
  Play,
  Plus,
  Save,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProviderIcon } from "@/features/cloud-connectors/provider-icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";
import { builderNodeTypes } from "./nodes/workflow-nodes";
import type {
  AgentSummary,
  AIModelItem,
  BuilderEdge,
  BuilderNode,
  BuilderNodeType,
} from "./types";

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

const NODE_PALETTE: Array<{
  type: BuilderNodeType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: "trigger", label: "Trigger / Start", icon: Play },
  { type: "llm", label: "LLM / Agent", icon: Bot },
  { type: "knowledge_base", label: "Knowledge Base (RAG)", icon: Database },
  { type: "condition", label: "Condition / Router", icon: GitBranch },
  { type: "tool", label: "Tool / HTTP Action", icon: Wrench },
  { type: "output", label: "Output / End", icon: Flag },
];

const CONNECTOR_PALETTE: Array<{
  provider: string;
  label: string;
  method: "GET" | "POST";
  url: string;
}> = [
  {
    provider: "slack",
    label: "Slack",
    method: "POST",
    url: "https://slack.com/api/chat.postMessage",
  },
  {
    provider: "google_calendar",
    label: "Google Calendar",
    method: "POST",
    url: "https://www.googleapis.com/calendar/v3/calendars/primary/events",
  },
  {
    provider: "github",
    label: "GitHub",
    method: "POST",
    url: "https://api.github.com/repos/owner/repo/issues",
  },
  {
    provider: "discord",
    label: "Discord",
    method: "POST",
    url: "https://discord.com/api/webhooks/...",
  },
  {
    provider: "gitlab",
    label: "GitLab",
    method: "POST",
    url: "https://gitlab.com/api/v4/projects",
  },
];

function FitViewHelper({ triggerCount }: { triggerCount: number }) {
  const { fitView } = useReactFlow();
  React.useEffect(() => {
    if (triggerCount > 0) {
      const id = window.setTimeout(() => fitView({ padding: 0.2, duration: 250 }), 60);
      return () => window.clearTimeout(id);
    }
  }, [fitView, triggerCount]);
  return null;
}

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
  const { t } = useI18n();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("Autonomous Workflow Agent");
  const [newModel, setNewModel] = useState(models[0]?.model_id || "gpt-4o");
  const [isCreating, setIsCreating] = useState(false);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setIsCreating(true);
    try {
      await onCreateAgent({
        name: newName.trim(),
        role: newRole.trim() || "Workflow Agent",
        model: newModel || "gpt-4o",
      });
      setCreateOpen(false);
      setNewName("");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-[560px] rounded-xl border border-border/80 bg-card shadow-sm overflow-hidden">
      {/* Canvas Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <Select
            value={selectedAgentId || ""}
            onValueChange={(val) => {
              if (val) onSelectAgent(val);
            }}
          >
            <SelectTrigger className="h-9 w-52 bg-background text-xs">
              <SelectValue placeholder={t("agent_builder.select_agent", "Select Agent")} />
            </SelectTrigger>
            <SelectContent>
              {agents.map((a) => (
                <SelectItem key={a.id} value={a.id} className="text-xs">
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {canCreateAgent && (
            <Button
              type="button"
              variant="outline"
              size="action"
              onClick={() => setCreateOpen(true)}
              className="gap-1.5"
            >
              <Plus className="size-3.5" />
              <span className="hidden sm:inline">{t("agent_builder.new_agent", "New Agent")}</span>
            </Button>
          )}

          {hasUnsavedChanges && (
            <Badge variant="outline" className="h-6 text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10">
              {t("agent_builder.unsaved_changes", "Unsaved changes")}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" variant="outline" size="action" className="gap-1.5" />}
            >
              <Plus className="size-3.5" />
              <span>{t("agent_builder.add_node", "Add Node")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Core Nodes
              </DropdownMenuLabel>
              {NODE_PALETTE.map((item) => {
                const Icon = item.icon;
                return (
                  <DropdownMenuItem
                    key={item.type}
                    onClick={() => onAddNode(item.type)}
                    className="gap-2 text-xs cursor-pointer"
                  >
                    <Icon className="size-3.5 text-muted-foreground" />
                    <span>{item.label}</span>
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Connectors
              </DropdownMenuLabel>
              {CONNECTOR_PALETTE.map((conn) => (
                <DropdownMenuItem
                  key={conn.provider}
                  onClick={() =>
                    onAddNode("tool", {
                      label: conn.label,
                      connectorProvider: conn.provider,
                      method: conn.method,
                      url: conn.url,
                    })
                  }
                  className="gap-2 text-xs cursor-pointer"
                >
                  <ProviderIcon provider={conn.provider} size={14} />
                  <span>{conn.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            variant="outline"
            size="action"
            onClick={() => {
              onAutoLayout();
              setFitTrigger((c) => c + 1);
            }}
            title={t("agent_builder.auto_layout", "Auto Layout")}
            className="gap-1.5"
          >
            <LayoutGrid className="size-3.5" />
            <span className="hidden xl:inline">{t("agent_builder.auto_layout", "Auto Layout")}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            onClick={() => setFitTrigger((c) => c + 1)}
            title={t("agent_builder.fit_view", "Fit View")}
          >
            <Maximize2 className="size-3.5" />
          </Button>

          {canUpdateAgent && (
            <Button
              type="button"
              size="action"
              onClick={onSaveWorkflow}
              disabled={isSaving || !selectedAgentId}
              className="gap-1.5"
            >
              {isSaving ? <DotmSquare4 className="size-3.5" /> : <Save className="size-3.5" />}
              <span>{t("agent_builder.save_workflow", "Save Workflow")}</span>
            </Button>
          )}
        </div>
      </div>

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
          <MiniMap
            pannable
            zoomable
            className="!bg-card/90 !border !border-border !rounded-lg !shadow-sm hidden sm:block"
          />
          <FitViewHelper triggerCount={fitTrigger} />
        </ReactFlow>

        {/* Compact Node Inspector Panel (docked inside left canvas) */}
        {selectedNode && (
          <div
            className={cn(
              "absolute top-3 end-3 z-20 w-72 max-h-[calc(100%-24px)] overflow-y-auto rounded-xl border border-border bg-card/95 backdrop-blur-sm shadow-lg"
            )}
          >
            <div className="flex items-center justify-between border-b border-border/70 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-[10px] uppercase">
                  {selectedNode.type}
                </Badge>
                <span className="text-xs font-semibold text-foreground">
                  {t("agent_builder.node_inspector", "Node Inspector")}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setSelectedNodeId(null)}
              >
                <X className="size-3.5" />
              </Button>
            </div>

            <div className="p-3 space-y-3 text-xs">
              <div className="space-y-1">
                <Label className="text-[11px]">Label</Label>
                <Input
                  value={String(selectedNode.data.label || "")}
                  onChange={(e) =>
                    onUpdateNodeData(selectedNode.id, { label: e.target.value })
                  }
                  className="h-8 text-xs"
                />
              </div>

              {selectedNode.type === "trigger" && (
                <div className="space-y-1">
                  <Label className="text-[11px]">Trigger Channel</Label>
                  <Select
                    value={String(selectedNode.data.triggerType || "chat")}
                    onValueChange={(v) =>
                      onUpdateNodeData(selectedNode.id, { triggerType: v })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="chat">User Chat</SelectItem>
                      <SelectItem value="webhook">Webhook</SelectItem>
                      <SelectItem value="schedule">Schedule</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {selectedNode.type === "llm" && (
                <>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Model</Label>
                    <Select
                      value={String(selectedNode.data.model || "gpt-4o")}
                      onValueChange={(v) => onUpdateNodeData(selectedNode.id, { model: v })}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {models.map((m) => (
                          <SelectItem key={m.model_id} value={m.model_id} className="text-xs">
                            {m.name} ({m.model_id})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px]">Temperature</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="2"
                      value={Number(selectedNode.data.temperature ?? 0.2)}
                      onChange={(e) =>
                        onUpdateNodeData(selectedNode.id, {
                          temperature: Number.parseFloat(e.target.value) || 0,
                        })
                      }
                      className="h-8 text-xs tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px]">System Prompt</Label>
                    <Textarea
                      rows={4}
                      value={String(selectedNode.data.systemPrompt || "")}
                      onChange={(e) =>
                        onUpdateNodeData(selectedNode.id, { systemPrompt: e.target.value })
                      }
                      className="text-xs resize-none"
                    />
                  </div>
                </>
              )}

              {selectedNode.type === "knowledge_base" && (
                <>
                  <div className="space-y-1">
                    <Label className="text-[11px]">RAG Policy</Label>
                    <Select
                      value={String(selectedNode.data.ragPolicy || "auto")}
                      onValueChange={(v) =>
                        onUpdateNodeData(selectedNode.id, { ragPolicy: v })
                      }
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Auto (SmartRAGGate)</SelectItem>
                        <SelectItem value="always">Always Retrieve</SelectItem>
                        <SelectItem value="off">Off</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Top-K Chunks</Label>
                    <Input
                      type="number"
                      min="1"
                      max="20"
                      value={Number(selectedNode.data.topK ?? 5)}
                      onChange={(e) =>
                        onUpdateNodeData(selectedNode.id, {
                          topK: Number.parseInt(e.target.value, 10) || 5,
                        })
                      }
                      className="h-8 text-xs tabular-nums"
                    />
                  </div>
                </>
              )}

              {selectedNode.type === "condition" && (
                <>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Operator</Label>
                    <Select
                      value={String(selectedNode.data.operator || "contains")}
                      onValueChange={(v) =>
                        onUpdateNodeData(selectedNode.id, { operator: v })
                      }
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="contains">Contains text</SelectItem>
                        <SelectItem value="regex">Matches regex</SelectItem>
                        <SelectItem value="length_gt">Length greater than</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Match Value</Label>
                    <Input
                      value={String(selectedNode.data.value || "")}
                      onChange={(e) =>
                        onUpdateNodeData(selectedNode.id, { value: e.target.value })
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                </>
              )}

              {selectedNode.type === "tool" && (
                <>
                  <div className="space-y-1">
                    <Label className="text-[11px]">HTTP Method</Label>
                    <Select
                      value={String(selectedNode.data.method || "POST")}
                      onValueChange={(v) =>
                        onUpdateNodeData(selectedNode.id, { method: v })
                      }
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GET">GET</SelectItem>
                        <SelectItem value="POST">POST</SelectItem>
                        <SelectItem value="PUT">PUT</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Endpoint URL</Label>
                    <Input
                      value={String(selectedNode.data.url || "")}
                      onChange={(e) =>
                        onUpdateNodeData(selectedNode.id, { url: e.target.value })
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                </>
              )}

              {selectedNode.type === "output" && (
                <div className="space-y-1">
                  <Label className="text-[11px]">Output Format</Label>
                  <Select
                    value={String(selectedNode.data.format || "markdown")}
                    onValueChange={(v) =>
                      onUpdateNodeData(selectedNode.id, { format: v })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="markdown">Markdown</SelectItem>
                      <SelectItem value="json">JSON</SelectItem>
                      <SelectItem value="text">Plain Text</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="pt-2 border-t border-border/60">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="w-full h-8 text-xs gap-1.5"
                  onClick={() => {
                    onDeleteNode(selectedNode.id);
                    setSelectedNodeId(null);
                  }}
                >
                  <Trash2 className="size-3.5" />
                  <span>{t("agent_builder.delete_node", "Delete Node")}</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Create Agent Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("agent_builder.new_agent", "New Agent")}</DialogTitle>
            <DialogDescription>
              Create a new agent to persist and test this visual workflow.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="builder-agent-name">Name</Label>
              <Input
                id="builder-agent-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Support Triage Agent"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="builder-agent-role">Role</Label>
              <Input
                id="builder-agent-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                placeholder="e.g. Customer Support"
              />
            </div>
            <div className="space-y-1">
              <Label>Default Model</Label>
              <Select value={newModel} onValueChange={(v) => v && setNewModel(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {models.map((m) => (
                    <SelectItem key={m.model_id} value={m.model_id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                {t("common.cancel", "Cancel")}
              </Button>
              <Button type="submit" disabled={isCreating || !newName.trim()} className="gap-1.5">
                {isCreating && <DotmSquare4 className="size-3.5" />}
                <span>{t("common.create", "Create")}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
