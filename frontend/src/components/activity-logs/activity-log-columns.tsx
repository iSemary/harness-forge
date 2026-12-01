"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye } from "lucide-react";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { ActivityLogRow } from "@/lib/resources";
import {
  ACTIVITY_LOG_COLUMN_DEFS,
  formatEvent,
  getEventBadgeVariant,
  type ActivityLogColumnKind,
  type TranslateFn,
} from "./config";

/** One table cell rendered from a column def's kind — no per-column JSX in the view. */
function ActivityLogCell({
  kind,
  row,
  t,
  onInspect,
}: {
  kind: ActivityLogColumnKind;
  row: ActivityLogRow;
  t: TranslateFn;
  onInspect: (row: ActivityLogRow) => void;
}) {
  switch (kind) {
    case "id":
      return <CopyableId value={row.id.slice(0, 8)} copyValue={row.id} />;
    case "event": {
      const ev = row.event;
      return (
        <Badge
          variant="outline"
          size="sm"
          className={cn("font-medium tracking-tight", getEventBadgeVariant(ev))}
        >
          {formatEvent(ev)}
        </Badge>
      );
    }
    case "entity": {
      const type = row.auditable_type;
      const id = row.auditable_id;
      return (
        <div className="flex flex-col">
          <span className="text-xs font-medium text-foreground">{type}</span>
          {id && (
            <span className="font-mono text-[11px] text-muted-foreground truncate max-w-[130px]">
              {id.slice(0, 8)}…
            </span>
          )}
        </div>
      );
    }
    case "actor": {
      const name = row.actor_name;
      const email = row.actor_email;
      const initials = (name || email || "SY").slice(0, 2).toUpperCase();
      return (
        <div className="flex items-center gap-2">
          <Avatar className="size-6 text-[10px]">
            <AvatarFallback className="bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-foreground truncate max-w-[140px]">
              {name || email || "System"}
            </span>
            {name && email && (
              <span className="text-[11px] text-muted-foreground truncate max-w-[140px]">
                {email}
              </span>
            )}
          </div>
        </div>
      );
    }
    case "ip-url": {
      const ip = row.ip_address;
      const url = row.url;
      return (
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-[11px] text-foreground tabular-nums">
            {ip || "—"}
          </span>
          <span
            className="text-[11px] text-muted-foreground truncate max-w-[180px]"
            title={url || ""}
          >
            {url || "—"}
          </span>
        </div>
      );
    }
    case "timestamp":
      return (
        <span className="text-xs text-muted-foreground tabular-nums">
          <DateTimeCell value={row.created_at} />
        </span>
      );
    case "actions":
      return (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => onInspect(row)}
                aria-label={t(
                  "activity_logs.inspect_details",
                  "Inspect full activity details"
                )}
              >
                <Eye className="size-3.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" />
              </Button>
            }
          />
          <TooltipContent>
            {t("activity_logs.inspect_details", "Inspect full activity details")}
          </TooltipContent>
        </Tooltip>
      );
  }
}

/** Build the table columns from ACTIVITY_LOG_COLUMN_DEFS. */
export function buildActivityLogColumns(
  t: TranslateFn,
  onInspect: (row: ActivityLogRow) => void
): ColumnDef<ActivityLogRow>[] {
  return ACTIVITY_LOG_COLUMN_DEFS.map(
    (def): ColumnDef<ActivityLogRow> => ({
      id: def.id,
      ...(def.accessorKey ? { accessorKey: def.accessorKey } : {}),
      header: t(def.headerKey, def.headerFallback),
      ...(def.sortable ? { meta: { sortable: true } } : {}),
      cell: ({ row }) => (
        <ActivityLogCell
          kind={def.kind}
          row={row.original}
          t={t}
          onInspect={onInspect}
        />
      ),
    })
  );
}
