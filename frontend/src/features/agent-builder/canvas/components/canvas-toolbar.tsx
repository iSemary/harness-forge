"use client";

import { LayoutGrid, Maximize2, Plus, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { ProviderIcon } from "@/features/cloud-connectors/provider-icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/context/i18n-context";
import { CONNECTOR_PALETTE, NODE_PALETTE } from "../config";
import type {
  AgentSummary,
  BuilderNodeType,
} from "../../types";

interface CanvasToolbarProps {
  agents: AgentSummary[];
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
  canCreateAgent: boolean;
  onCreateAgentClick: () => void;
  hasUnsavedChanges: boolean;
  onAddNode: (type: BuilderNodeType, initialData?: Record<string, unknown>) => void;
  onAutoLayout: () => void;
  onFitView: () => void;
  onSaveWorkflow: () => Promise<void>;
  isSaving: boolean;
  canUpdateAgent: boolean;
}

/**
 * Canvas toolbar: agent picker, New Agent, unsaved badge, palette-driven
 * Add Node dropdown (NODE_PALETTE + CONNECTOR_PALETTE), Auto Layout,
 * Fit View and Save Workflow. All state lives in the shell — this
 * component only renders controls and forwards clicks.
 */
export function CanvasToolbar({
  agents,
  selectedAgentId,
  onSelectAgent,
  canCreateAgent,
  onCreateAgentClick,
  hasUnsavedChanges,
  onAddNode,
  onAutoLayout,
  onFitView,
  onSaveWorkflow,
  isSaving,
  canUpdateAgent,
}: CanvasToolbarProps) {
  const { t } = useI18n();

  return (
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
            onClick={onCreateAgentClick}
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
          onClick={onAutoLayout}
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
          onClick={onFitView}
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
  );
}
