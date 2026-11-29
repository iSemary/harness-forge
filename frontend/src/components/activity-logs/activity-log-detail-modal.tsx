"use client";

import * as React from "react";
import { Code, Copy, GitCompare, Info } from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { ActivityLogChangesTable } from "@/components/activity-logs/activity-log-changes-table";
import { useI18n } from "@/context/i18n-context";
import type { ActivityLogRow } from "@/lib/resources";

export interface ActivityLogDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  log: ActivityLogRow | null;
}

export function ActivityLogDetailModal({
  open,
  onOpenChange,
  log,
}: ActivityLogDetailModalProps) {
  const { t } = useI18n();
  if (!log) return null;

  const rawPayload = JSON.stringify(log, null, 2);
  const metadata = {
    id: log.id,
    event: log.event,
    auditable_type: log.auditable_type,
    auditable_id: log.auditable_id,
    actor_name: log.actor_name,
    actor_email: log.actor_email,
    ip_address: log.ip_address,
    url: log.url,
    user_agent: log.user_agent,
    tenant_id: log.tenant_id,
    created_at: log.created_at,
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(label);
    } catch {
      toast.error("Failed to copy to clipboard.");
    }
  };

  const eventVariant =
    log.event.toLowerCase() === "created"
      ? "default"
      : log.event.toLowerCase() === "deleted" || log.event.toLowerCase() === "force_deleted"
      ? "destructive"
      : log.event.toLowerCase() === "updated"
      ? "secondary"
      : "outline";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent widthPreset="lg" className="flex flex-col gap-0 p-0 overflow-hidden">
        <SheetHeader className="p-6 pb-4 border-b border-border/80 bg-muted/20">
          <div className="flex items-center gap-2">
            <Badge variant={eventVariant} size="sm" className="uppercase font-mono text-[10px] tracking-wide">
              {log.event.replace("_", " ")}
            </Badge>
            <SheetTitle className="text-base font-bold">
              {t("activity_logs.details_title", "Activity Log Details")}
            </SheetTitle>
          </div>
          <SheetDescription className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span>{t("common.id", "Log ID")}:</span>
            <CopyableId value={log.id} copyValue={log.id} />
            <span>—</span>
            <span className="font-semibold text-foreground">{log.auditable_type}</span>
            <span className="font-mono text-muted-foreground text-[11px]">#{log.auditable_id?.slice(0, 8)}</span>
          </SheetDescription>
        </SheetHeader>

        <Tabs defaultValue="diff" className="flex min-h-0 flex-1 flex-col p-6 pt-4">
          <div className="flex items-center justify-between gap-3 pb-2">
            <TabsList className="h-8">
              <TabsTrigger value="diff" className="text-xs h-6 px-2.5 gap-1.5">
                <GitCompare className="size-3.5" />
                <span>{t("activity_logs.tab_changes", "Changes")}</span>
              </TabsTrigger>
              <TabsTrigger value="raw" className="text-xs h-6 px-2.5 gap-1.5">
                <Code className="size-3.5" />
                <span>{t("activity_logs.tab_raw", "Raw JSON")}</span>
              </TabsTrigger>
              <TabsTrigger value="meta" className="text-xs h-6 px-2.5 gap-1.5">
                <Info className="size-3.5" />
                <span>{t("activity_logs.tab_meta", "Metadata")}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 1: Diff Engine */}
          <TabsContent value="diff" className="mt-2 flex min-h-0 flex-1 flex-col space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Audited Properties
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() =>
                  void handleCopy(
                    JSON.stringify({ old_values: log.old_values, new_values: log.new_values }, null, 2),
                    "Changes copied to clipboard!"
                  )
                }
              >
                <Copy className="mr-1.5 size-3" />
                Copy Changes
              </Button>
            </div>
            <ActivityLogChangesTable oldValues={log.old_values} newValues={log.new_values} />
          </TabsContent>

          {/* TAB 2: Raw JSON */}
          <TabsContent value="raw" className="mt-2 flex min-h-0 flex-1 flex-col space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Complete Audit Payload
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => void handleCopy(rawPayload, "Full audit payload copied!")}
              >
                <Copy className="mr-1.5 size-3" />
                Copy Payload
              </Button>
            </div>
            <pre className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-muted/40 p-3.5 font-mono text-xs text-foreground">
              {rawPayload}
            </pre>
          </TabsContent>

          {/* TAB 3: Metadata */}
          <TabsContent value="meta" className="mt-2 flex min-h-0 flex-1 flex-col space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Request Context & Actor Telemetry
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => void handleCopy(JSON.stringify(metadata, null, 2), "Metadata copied!")}
              >
                <Copy className="mr-1.5 size-3" />
                Copy Metadata
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-border p-4 bg-muted/10 text-xs">
              <div className="space-y-1">
                <span className="text-muted-foreground font-medium">Actor / Causer:</span>
                <p className="font-semibold text-foreground text-sm">
                  {log.actor_name || (log.user?.name ?? "System")}
                </p>
                <p className="font-mono text-xs text-muted-foreground">{log.actor_email}</p>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground font-medium">Timestamp:</span>
                <p className="text-foreground text-sm">
                  <DateTimeCell value={log.created_at} />
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground font-medium">IP Address:</span>
                <p className="font-mono text-foreground">{log.ip_address || "—"}</p>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground font-medium">Tenant Organization:</span>
                <p className="font-mono text-foreground">{log.tenant_id ? log.tenant_id.slice(0, 8) : "Global / Landlord"}</p>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <span className="text-muted-foreground font-medium">Request URL:</span>
                <p className="font-mono text-foreground break-all bg-background p-2 rounded border border-border/60">
                  {log.url || "—"}
                </p>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <span className="text-muted-foreground font-medium">User Agent:</span>
                <p className="text-foreground break-all bg-background p-2 rounded border border-border/60 text-[11px]">
                  {log.user_agent || "—"}
                </p>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
