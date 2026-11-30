"use client";

import React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  Bot,
  CheckCircle2,
  Database,
  Flag,
  GitBranch,
  Play,
  SkipForward,
  Wrench,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProviderIcon } from "@/features/cloud-connectors/provider-icons";
import { cn } from "@/lib/utils";
import type {
  BuilderNodeData,
  ConditionNodeData,
  KnowledgeBaseNodeData,
  LlmNodeData,
  NodeRunStatus,
  OutputNodeData,
  ToolNodeData,
  TriggerNodeData,
} from "../types";

const STATUS_RING: Record<NodeRunStatus, string> = {
  idle: "",
  running: "ring-2 ring-primary ring-offset-2 ring-offset-background animate-pulse",
  completed: "ring-2 ring-emerald-500/80 ring-offset-1 ring-offset-background",
  skipped: "opacity-55 border-dashed",
  error: "ring-2 ring-destructive ring-offset-1 ring-offset-background",
};

function StatusBadge({ status, durationMs }: { status?: NodeRunStatus; durationMs?: number }) {
  if (!status || status === "idle") return null;
  if (status === "running") {
    return (
      <Badge variant="outline" className="h-5 px-1.5 text-[10px] border-primary/40 text-primary bg-primary/10">
        Running
      </Badge>
    );
  }
  if (status === "completed") {
    return (
      <Badge variant="outline" className="h-5 px-1.5 text-[10px] border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 gap-1 tabular-nums">
        <CheckCircle2 className="size-2.5" />
        {durationMs !== undefined ? `${durationMs}ms` : "Done"}
      </Badge>
    );
  }
  if (status === "skipped") {
    return (
      <Badge variant="outline" className="h-5 px-1.5 text-[10px] text-muted-foreground gap-1">
        <SkipForward className="size-2.5" />
        Skipped
      </Badge>
    );
  }
  return (
    <Badge variant="destructive" className="h-5 px-1.5 text-[10px] gap-1">
      <XCircle className="size-2.5" />
      Error
    </Badge>
  );
}

function NodeShell({
  selected,
  status,
  durationMs,
  icon: Icon,
  iconClassName,
  typeLabel,
  title,
  children,
  hasTarget = true,
  hasSource = true,
}: {
  selected?: boolean;
  status?: NodeRunStatus;
  durationMs?: number;
  icon: React.ComponentType<{ className?: string }>;
  iconClassName: string;
  typeLabel: string;
  title: string;
  children?: React.ReactNode;
  hasTarget?: boolean;
  hasSource?: boolean;
}) {
  return (
    <div
      className={cn(
        "w-44 rounded-lg border bg-card text-card-foreground shadow-sm transition-all",
        selected ? "border-primary shadow-md" : "border-border/80 hover:border-border",
        STATUS_RING[status || "idle"]
      )}
    >
      {hasTarget && (
        <Handle
          type="target"
          position={Position.Left}
          className="!size-2 !border-[1.5px] !border-background !bg-muted-foreground"
        />
      )}

      <div className="flex items-center justify-between gap-1.5 border-b border-border/60 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className={cn("flex size-5 shrink-0 items-center justify-center rounded", iconClassName)}>
            <Icon className="size-3" />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground leading-none">
              {typeLabel}
            </p>
            <p className="truncate text-[11px] font-semibold text-foreground mt-0.5">{title}</p>
          </div>
        </div>
        <StatusBadge status={status} durationMs={durationMs} />
      </div>

      {children && <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground space-y-0.5">{children}</div>}

      {hasSource && (
        <Handle
          type="source"
          position={Position.Right}
          className="!size-2 !border-[1.5px] !border-background !bg-primary"
        />
      )}
    </div>
  );
}

export function TriggerNode({ data, selected }: NodeProps) {
  const d = data as TriggerNodeData;
  return (
    <NodeShell
      selected={selected}
      status={d.executionStatus}
      durationMs={d.executionDurationMs}
      icon={Play}
      iconClassName="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
      typeLabel="Trigger"
      title={d.label || "User Input"}
      hasTarget={false}
    >
      <div className="flex items-center justify-between">
        <span>Channel</span>
        <Badge variant="secondary" className="h-4 px-1.5 text-[10px] capitalize">
          {d.triggerType || "chat"}
        </Badge>
      </div>
    </NodeShell>
  );
}

export function LlmNode({ data, selected }: NodeProps) {
  const d = data as LlmNodeData;
  return (
    <NodeShell
      selected={selected}
      status={d.executionStatus}
      durationMs={d.executionDurationMs}
      icon={Bot}
      iconClassName="bg-primary/15 text-primary"
      typeLabel="LLM Agent"
      title={d.label || "Agent Reasoning"}
    >
      <div className="flex items-center justify-between gap-2">
        <span>Model</span>
        <span className="truncate font-mono text-[10px] text-foreground">{d.model || "gpt-4o"}</span>
      </div>
      {d.systemPrompt && (
        <p className="line-clamp-2 text-[10px] text-muted-foreground/90">{d.systemPrompt}</p>
      )}
    </NodeShell>
  );
}

export function KnowledgeBaseNode({ data, selected }: NodeProps) {
  const d = data as KnowledgeBaseNodeData;
  return (
    <NodeShell
      selected={selected}
      status={d.executionStatus}
      durationMs={d.executionDurationMs}
      icon={Database}
      iconClassName="bg-sky-500/15 text-sky-600 dark:text-sky-400"
      typeLabel="Knowledge Base"
      title={d.label || "RAG Retrieval"}
    >
      <div className="flex items-center justify-between">
        <span>Policy / Top-K</span>
        <span className="font-medium text-foreground tabular-nums">
          {d.ragPolicy || "auto"} · {d.topK ?? 5}
        </span>
      </div>
    </NodeShell>
  );
}

export function ConditionNode({ data, selected }: NodeProps) {
  const d = data as ConditionNodeData;
  return (
    <div
      className={cn(
        "w-44 rounded-lg border bg-card text-card-foreground shadow-sm transition-all relative",
        selected ? "border-primary shadow-md" : "border-border/80 hover:border-border",
        STATUS_RING[d.executionStatus || "idle"]
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!size-2 !border-[1.5px] !border-background !bg-muted-foreground"
      />
      <div className="flex items-center justify-between gap-1.5 border-b border-border/60 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="flex size-5 shrink-0 items-center justify-center rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <GitBranch className="size-3" />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground leading-none">
              Condition
            </p>
            <p className="truncate text-[11px] font-semibold text-foreground mt-0.5">
              {d.label || "Router"}
            </p>
          </div>
        </div>
        <StatusBadge status={d.executionStatus} durationMs={d.executionDurationMs} />
      </div>

      <div className="px-2.5 py-1.5 text-[10px] text-muted-foreground space-y-1">
        <div className="flex items-center justify-between gap-1.5">
          <span>Rule</span>
          <span className="truncate font-mono text-[9px] text-foreground">
            {d.operator || "contains"} &quot;{d.value || ""}&quot;
          </span>
        </div>
        <div className="flex items-center justify-between text-[9px] pt-0.5">
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">True ↗</span>
          <span className="text-muted-foreground font-medium">False ↘</span>
        </div>
      </div>

      <Handle
        id="true"
        type="source"
        position={Position.Right}
        style={{ top: "38%" }}
        className="!size-2 !border-[1.5px] !border-background !bg-emerald-500"
      />
      <Handle
        id="false"
        type="source"
        position={Position.Right}
        style={{ top: "74%" }}
        className="!size-2 !border-[1.5px] !border-background !bg-muted-foreground"
      />
    </div>
  );
}

export function ToolNode({ data, selected }: NodeProps) {
  const d = data as ToolNodeData;
  const ConnectorLogo = d.connectorProvider
    ? ({ className }: { className?: string }) => (
        <ProviderIcon provider={d.connectorProvider!} size={13} className={className} />
      )
    : Wrench;

  return (
    <NodeShell
      selected={selected}
      status={d.executionStatus}
      durationMs={d.executionDurationMs}
      icon={ConnectorLogo}
      iconClassName={
        d.connectorProvider
          ? "bg-muted/60"
          : "bg-violet-500/15 text-violet-600 dark:text-violet-400"
      }
      typeLabel={d.connectorProvider ? d.connectorProvider.replace("_", " ") : "Tool / HTTP"}
      title={d.label || "HTTP Action"}
    >
      <div className="flex items-center justify-between gap-2">
        <Badge variant="outline" className="h-4 px-1 text-[9px] font-mono">
          {d.method || "POST"}
        </Badge>
        <span className="truncate font-mono text-[10px] text-foreground">
          {d.url || "https://api.example.com"}
        </span>
      </div>
    </NodeShell>
  );
}

export function OutputNode({ data, selected }: NodeProps) {
  const d = data as OutputNodeData;
  return (
    <NodeShell
      selected={selected}
      status={d.executionStatus}
      durationMs={d.executionDurationMs}
      icon={Flag}
      iconClassName="bg-zinc-500/15 text-foreground"
      typeLabel="Output"
      title={d.label || "Final Response"}
      hasSource={false}
    >
      <div className="flex items-center justify-between">
        <span>Format</span>
        <Badge variant="secondary" className="h-4 px-1.5 text-[10px] uppercase">
          {d.format || "markdown"}
        </Badge>
      </div>
    </NodeShell>
  );
}

export const builderNodeTypes = {
  trigger: TriggerNode,
  llm: LlmNode,
  knowledge_base: KnowledgeBaseNode,
  condition: ConditionNode,
  tool: ToolNode,
  output: OutputNode,
};

export type AnyBuilderNodeData = BuilderNodeData;
