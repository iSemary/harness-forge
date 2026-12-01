"use client";

import type { ComponentType, ReactNode } from "react";
import { Activity, Calendar, FileEdit, Trash2 } from "lucide-react";
import type { ActivityLogStats } from "@/lib/resources";

/** Translate function from `useI18n()` — key plus English fallback. */
export type TranslateFn = (key: string, fallback?: string) => string;

export function formatEvent(event: string) {
  return event.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

export function getEventBadgeVariant(event: string) {
  const ev = event.toLowerCase();
  if (ev.includes("create") || ev.includes("register")) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  }
  if (ev.includes("update") || ev.includes("restore") || ev.includes("import")) {
    return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300";
  }
  if (ev.includes("delete") || ev.includes("destroy") || ev.includes("force")) {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300";
  }
  if (ev.includes("login_failed")) {
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300";
  }
  if (ev.includes("login") || ev.includes("password")) {
    return "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-950 dark:text-purple-300";
  }
  return "border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-300";
}

/**
 * Declarative schema for one KPI stat card. The KPI grid renders every card
 * from this schema — no per-card JSX anywhere.
 */
export interface ActivityLogKpiDef {
  key: string;
  labelKey: string;
  labelFallback: string;
  icon: ComponentType<{ className?: string }>;
  iconClassName: string;
  colorClass: string;
  value: (stats: ActivityLogStats) => number;
  progress: (stats: ActivityLogStats) => { value: number; max: number };
  description: (t: TranslateFn, stats: ActivityLogStats) => ReactNode;
}

export const ACTIVITY_LOG_KPI_DEFS: ActivityLogKpiDef[] = [
  {
    key: "total",
    labelKey: "activity_logs.total_events",
    labelFallback: "Total Events",
    icon: Activity,
    iconClassName: "size-4 text-zinc-500",
    colorClass: "bg-zinc-800 dark:bg-zinc-200",
    value: (stats) => stats.total,
    progress: (stats) => ({ value: stats.total > 0 ? 100 : 0, max: 100 }),
    description: (t) =>
      t("activity_logs.total_historical", "Total historical logged activities"),
  },
  {
    key: "today",
    labelKey: "activity_logs.today_events",
    labelFallback: "Today's Events",
    icon: Calendar,
    iconClassName: "size-4 text-emerald-500",
    colorClass: "bg-emerald-500",
    value: (stats) => stats.today,
    progress: (stats) => ({ value: stats.today, max: Math.max(stats.total, 1) }),
    description: (t) =>
      t("activity_logs.since_midnight", "Activity recorded since UTC midnight"),
  },
  {
    key: "created-updated",
    labelKey: "activity_logs.created_updated",
    labelFallback: "Created & Updated",
    icon: FileEdit,
    iconClassName: "size-4 text-blue-500",
    colorClass: "bg-blue-500",
    value: (stats) => stats.created + stats.updated,
    progress: (stats) => ({
      value: stats.created + stats.updated,
      max: Math.max(stats.total, 1),
    }),
    description: (t, stats) =>
      `${stats.created} ${t("common.create", "created")} · ${stats.updated} ${t("common.edit", "updated")}`,
  },
  {
    key: "deletions",
    labelKey: "activity_logs.deletions",
    labelFallback: "Deletions & Trashed",
    icon: Trash2,
    iconClassName: "size-4 text-rose-500",
    colorClass: "bg-rose-500",
    value: (stats) => stats.deleted,
    progress: (stats) => ({ value: stats.deleted, max: Math.max(stats.total, 1) }),
    description: (t) =>
      t("activity_logs.deletions_desc", "Soft deletes, cascades & purges"),
  },
];

/**
 * Declarative schema for one table column. The column builder renders every
 * cell from the column's `kind` — no per-column JSX in the view.
 */
export type ActivityLogColumnKind =
  | "id"
  | "event"
  | "entity"
  | "actor"
  | "ip-url"
  | "timestamp"
  | "actions";

export interface ActivityLogColumnDef {
  id: string;
  accessorKey?: string;
  headerKey: string;
  headerFallback: string;
  sortable?: boolean;
  kind: ActivityLogColumnKind;
}

export const ACTIVITY_LOG_COLUMN_DEFS: ActivityLogColumnDef[] = [
  {
    id: "id",
    accessorKey: "id",
    headerKey: "common.id",
    headerFallback: "ID",
    sortable: true,
    kind: "id",
  },
  {
    id: "event",
    accessorKey: "event",
    headerKey: "activity_logs.event",
    headerFallback: "Event",
    sortable: true,
    kind: "event",
  },
  {
    id: "auditable_type",
    accessorKey: "auditable_type",
    headerKey: "activity_logs.entity",
    headerFallback: "Entity",
    sortable: true,
    kind: "entity",
  },
  {
    id: "actor_email",
    accessorKey: "actor_email",
    headerKey: "activity_logs.actor",
    headerFallback: "Actor",
    sortable: true,
    kind: "actor",
  },
  {
    id: "ip_url",
    headerKey: "activity_logs.ip_url",
    headerFallback: "IP & URL",
    kind: "ip-url",
  },
  {
    id: "created_at",
    accessorKey: "created_at",
    headerKey: "common.created",
    headerFallback: "Timestamp",
    sortable: true,
    kind: "timestamp",
  },
  {
    id: "actions",
    headerKey: "common.actions",
    headerFallback: "Actions",
    kind: "actions",
  },
];

/**
 * Declarative schema for one filter-panel field. The filter bar renders every
 * field from this schema — no per-field JSX anywhere.
 */
export type ActivityLogFilterFieldKind = "multiselect" | "date";

export interface ActivityLogFilterFieldDef {
  key: "eventTypes" | "auditableTypes" | "dateFrom" | "dateTo";
  kind: ActivityLogFilterFieldKind;
  labelKey: string;
  labelFallback: string;
  /** Multiselect only: placeholder fallback (reuses the label key). */
  placeholderFallback?: string;
  /** Multiselect only: search-input placeholder fallback. */
  searchPlaceholderFallback?: string;
  /** Date only: input id for the label's htmlFor. */
  inputId?: string;
}

export const ACTIVITY_LOG_FILTER_FIELDS: ActivityLogFilterFieldDef[] = [
  {
    key: "eventTypes",
    kind: "multiselect",
    labelKey: "activity_logs.event_types",
    labelFallback: "Event Types",
    placeholderFallback: "All Event Types",
    searchPlaceholderFallback: "Search event types...",
  },
  {
    key: "auditableTypes",
    kind: "multiselect",
    labelKey: "activity_logs.entity_types",
    labelFallback: "Entity Types",
    placeholderFallback: "All Entity Types",
    searchPlaceholderFallback: "Search entity types...",
  },
  {
    key: "dateFrom",
    kind: "date",
    labelKey: "common.date_from",
    labelFallback: "Date From",
    inputId: "date-from",
  },
  {
    key: "dateTo",
    kind: "date",
    labelKey: "common.date_to",
    labelFallback: "Date To",
    inputId: "date-to",
  },
];
