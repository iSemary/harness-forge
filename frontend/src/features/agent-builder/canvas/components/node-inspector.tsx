"use client";

import { Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";
import { COMMON_LABEL_FIELD, INSPECTOR_FIELDS } from "../config";
import type { AIModelItem, BuilderNode } from "../../types";
import { DynamicInspectorField } from "./inspector-field";

interface NodeInspectorProps {
  node: BuilderNode | null;
  models: AIModelItem[];
  onUpdateNodeData: (nodeId: string, patch: Record<string, unknown>) => void;
  onDeleteNode: (nodeId: string) => void;
  onClose: () => void;
}

/**
 * Compact node inspector docked inside the canvas. All fields come from
 * INSPECTOR_FIELDS in config.ts — the common label field plus the schema for
 * this node's type, rendered through DynamicInspectorField. There are no
 * per-type branches here; adding a node type or field is a config change.
 */
export function NodeInspector({
  node,
  models,
  onUpdateNodeData,
  onDeleteNode,
  onClose,
}: NodeInspectorProps) {
  const { t } = useI18n();
  if (!node) return null;

  const fields = [
    COMMON_LABEL_FIELD,
    ...(node.type ? INSPECTOR_FIELDS[node.type] : []),
  ];

  return (
    <div
      className={cn(
        "absolute top-3 end-3 z-20 w-72 max-h-[calc(100%-24px)] overflow-y-auto rounded-xl border border-border bg-card/95 backdrop-blur-sm shadow-lg"
      )}
    >
      <div className="flex items-center justify-between border-b border-border/70 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-[10px] uppercase">
            {node.type}
          </Badge>
          <span className="text-xs font-semibold text-foreground">
            {t("agent_builder.node_inspector", "Node Inspector")}
          </span>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onClose}>
          <X className="size-3.5" />
        </Button>
      </div>

      <div className="p-3 space-y-3 text-xs">
        {fields.map((field) => (
          <DynamicInspectorField
            key={field.key}
            field={field}
            value={node.data[field.key]}
            models={models}
            onChange={(patch) => onUpdateNodeData(node.id, patch)}
          />
        ))}

        <div className="pt-2 border-t border-border/60">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="w-full h-8 text-xs gap-1.5"
            onClick={() => {
              onDeleteNode(node.id);
              onClose();
            }}
          >
            <Trash2 className="size-3.5" />
            <span>{t("agent_builder.delete_node", "Delete Node")}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
