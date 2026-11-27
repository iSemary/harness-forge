"use client";

import * as React from "react";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { DateTimeCell } from "@/components/date-time-cell";
import { listActivityLogs, type ActivityLogRow } from "@/lib/resources";

export function ActivityLogButton({
  auditableType,
  auditableId,
  label = "Activity History",
}: {
  auditableType: string;
  auditableId: string;
  label?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [logs, setLogs] = React.useState<ActivityLogRow[]>([]);

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const data = await listActivityLogs(auditableType, auditableId);
      setLogs(data);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={label}
              onClick={() => void handleOpen()}
            >
              <History className="size-3.5" />
            </Button>
          }
        />
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent widthPreset="md">
          <SheetHeader>
            <SheetTitle>Activity History</SheetTitle>
            <SheetDescription>
              Audit trail for {auditableType} ({auditableId.slice(0, 8)}…)
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-6 space-y-3">
            {loading ? (
              <div className="space-y-3 py-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="rounded-lg border border-border/70 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-3.5 w-24" />
                    </div>
                    <Skeleton className="h-3.5 w-48" />
                  </div>
                ))}
              </div>
            ) : logs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">
                No activity recorded for this record yet.
              </p>
            ) : (
              logs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-border bg-card p-3.5 text-sm space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="h-auto px-2 py-0.5 text-xs capitalize">
                      {entry.event.replace("_", " ")}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      <DateTimeCell value={entry.created_at} />
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    By <span className="font-medium text-foreground">{entry.actor_email}</span>
                  </div>
                  {entry.new_values && Object.keys(entry.new_values).length > 0 && (
                    <pre className="rounded-md bg-muted/60 p-2 text-[11px] font-mono overflow-x-auto">
                      {JSON.stringify(entry.new_values, null, 2)}
                    </pre>
                  )}
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
