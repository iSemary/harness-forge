"use client";

import { RefreshCw } from "lucide-react";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import type { WorkspaceConnectionRow } from "@/lib/resources";
import {
  CONNECTION_STATUS_BADGE_VARIANT,
  DETAIL_FIELDS,
  type DetailFieldDef,
} from "../config";

/** One dynamic renderer for every overview field — no per-field JSX. */
function DetailField({ def, conn }: { def: DetailFieldDef; conn: WorkspaceConnectionRow }) {
  const raw = conn[def.sourceKey];

  return (
    <div>
      <span className="text-muted-foreground block text-[11px]">{def.label}</span>
      {def.kind === "copyable-id" ? (
        <CopyableId value={String(raw).slice(0, 8)} copyValue={String(raw)} />
      ) : def.kind === "datetime" ? (
        raw ? (
          <DateTimeCell value={raw as string} />
        ) : (
          <span className="text-muted-foreground">—</span>
        )
      ) : raw ? (
        <DateTimeCell value={raw as string} />
      ) : (
        <span className="text-muted-foreground">Never</span>
      )}
    </div>
  );
}

interface StatusOverviewProps {
  conn: WorkspaceConnectionRow;
  isCheckingStatus: boolean;
  onCheckStatus: () => void;
  onReconnect: (conn: WorkspaceConnectionRow) => void;
}

export function StatusOverview({
  conn,
  isCheckingStatus,
  onCheckStatus,
  onReconnect,
}: StatusOverviewProps) {
  return (
    <div className="rounded-xl border border-border/80 bg-zinc-50/50 dark:bg-zinc-900/50 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{conn.display_name}</span>
          <Badge
            variant={CONNECTION_STATUS_BADGE_VARIANT[conn.status]}
            className="text-[10px] capitalize"
          >
            {conn.status.replace("_", " ")}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={onCheckStatus}
            disabled={isCheckingStatus}
          >
            {isCheckingStatus ? (
              <DotmSquare4 className="size-3.5" />
            ) : (
              <RefreshCw className="size-3" />
            )}
            <span>Check Status</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={() => onReconnect(conn)}
          >
            <span>Reconnect</span>
          </Button>
        </div>
      </div>

      {conn.last_error && (
        <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/40 dark:bg-red-950/30 text-[11px] text-red-700 dark:text-red-300">
          <span className="font-semibold">Last Error: </span>
          <span>{conn.last_error}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
        {DETAIL_FIELDS.map((def) => (
          <DetailField key={def.id} def={def} conn={conn} />
        ))}
      </div>
    </div>
  );
}
