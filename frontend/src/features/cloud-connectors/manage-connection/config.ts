"use client";

import type { ComponentType } from "react";
import type { VariantProps } from "class-variance-authority";
import { AlertCircle, CheckCircle2, Trash2, Unplug } from "lucide-react";
import { badgeVariants } from "@/components/ui/badge";
import type {
  ConnectorCapability,
  WorkspaceConnectionRow,
} from "@/lib/resources";

export type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];
export type SheetTabId = "details" | "capabilities" | "audit";
export type ActionMessageType = "success" | "error";

/**
 * Badge variant per connection status — replaces the nested ternary in the
 * status banner.
 */
export const CONNECTION_STATUS_BADGE_VARIANT: Record<
  WorkspaceConnectionRow["status"],
  BadgeVariant
> = {
  connected: "success",
  expired: "warning",
  error: "destructive",
  not_connected: "secondary",
};

/** Badge variant per capability risk level. */
export const CAPABILITY_RISK_BADGE_VARIANT: Record<
  ConnectorCapability["risk_level"],
  BadgeVariant
> = {
  admin: "destructive",
  write: "warning",
  read: "secondary",
};

/** Action-message banner styling + icon per message type. */
export const ACTION_MESSAGE_STYLE: Record<
  ActionMessageType,
  { className: string; icon: ComponentType<{ className?: string }> }
> = {
  success: {
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  error: {
    className:
      "border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300",
    icon: AlertCircle,
  },
};

export interface SheetTabDef {
  value: SheetTabId;
  /** i18n key, or null for a literal label. */
  labelKey: string | null;
  labelFallback: string;
  /** Append ` (N)` with the connector capability count. */
  showCapabilityCount?: boolean;
}

export const SHEET_TABS: SheetTabDef[] = [
  { value: "details", labelKey: null, labelFallback: "Connection Details" },
  {
    value: "capabilities",
    labelKey: "cloud_connectors.capabilities",
    labelFallback: "Agent Capabilities",
    showCapabilityCount: true,
  },
  {
    value: "audit",
    labelKey: "cloud_connectors.activity_history",
    labelFallback: "Activity History",
  },
];

export type DetailFieldKind = "copyable-id" | "datetime" | "datetime-or-never";

export interface DetailFieldDef {
  id: string;
  label: string;
  kind: DetailFieldKind;
  sourceKey: keyof WorkspaceConnectionRow;
}

/** The 2x2 overview grid — one dynamic renderer, no per-field JSX. */
export const DETAIL_FIELDS: DetailFieldDef[] = [
  { id: "connection-id", label: "Connection ID", kind: "copyable-id", sourceKey: "id" },
  { id: "workspace-id", label: "Workspace ID", kind: "copyable-id", sourceKey: "workspace_id" },
  { id: "connected-at", label: "Connected At", kind: "datetime", sourceKey: "connected_at" },
  { id: "last-used-at", label: "Last Runtime Usage", kind: "datetime-or-never", sourceKey: "last_used_at" },
];

export type DangerActionId = "disconnect" | "delete";

export interface DangerActionDef {
  id: DangerActionId;
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  buttonVariant: "outline" | "destructive";
  buttonClassName: string;
  labelKey: string;
  labelFallback: string;
}

/** The two destructive rows — one dynamic renderer, no per-action JSX. */
export const DANGER_ACTIONS: DangerActionDef[] = [
  {
    id: "disconnect",
    title: "Disconnect Integration",
    description: "Revokes authorization upstream and removes stored credentials.",
    icon: Unplug,
    buttonVariant: "outline",
    buttonClassName:
      "border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950 text-xs h-8",
    labelKey: "cloud_connectors.disconnect",
    labelFallback: "Disconnect",
  },
  {
    id: "delete",
    title: "Delete Connection Record",
    description: "Permanently wipes this connection and all associated metadata.",
    icon: Trash2,
    buttonVariant: "destructive",
    buttonClassName: "text-xs h-8",
    labelKey: "cloud_connectors.delete",
    labelFallback: "Delete",
  },
];

export type ConfirmDialogId = "disconnect" | "delete";

export interface ConfirmDialogDef {
  id: ConfirmDialogId;
  title: string;
  descriptionKey: string;
  descriptionFallback: string;
  confirmText: string;
}

export const CONFIRM_DIALOGS: ConfirmDialogDef[] = [
  {
    id: "disconnect",
    title: "Disconnect Integration",
    descriptionKey: "cloud_connectors.confirm_disconnect",
    descriptionFallback:
      "Are you sure you want to disconnect this integration? Stored credentials will be cleared and agents using this connector will no longer be able to invoke tools.",
    confirmText: "Disconnect",
  },
  {
    id: "delete",
    title: "Delete Connection Record",
    descriptionKey: "cloud_connectors.confirm_delete",
    descriptionFallback:
      "Are you sure you want to permanently delete this connection record? This action cannot be undone.",
    confirmText: "Delete",
  },
];
