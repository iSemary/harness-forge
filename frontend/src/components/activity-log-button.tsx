"use client";

import * as React from "react";
import { Copy, History, ExternalLink } from "lucide-react";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DateTimeCell } from "@/components/date-time-cell";
import { toast } from "sonner";
import { copyToClipboard } from "@/lib/utils";
import { computeAuditDiff } from "@/components/activity-logs/activity-log-changes-table";
import { ActivityLogDetailModal } from "@/components/activity-logs/activity-log-detail-modal";
import { useI18n } from "@/context/i18n-context";
import {
  listActivityLogsTable,
  type ActivityLogRow,
  type PaginatedResponse,
} from "@/lib/resources";

export type ActivityHistoryButtonProps = {
  auditableType: string;
  auditableId: string;
  label?: string;
  loadHistory?: (page: number) => Promise<PaginatedResponse<ActivityLogRow>>;
  onInspect?: (log: ActivityLogRow) => void;
  className?: string;
};

function formatEvent(event: string) {
  return event.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatValue(value: unknown): string {
  if (value === undefined) return "Not set";
  if (value === null) return "None";
  if (typeof value === "string") return value || "Empty";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function getEventBadgeVariant(event: string) {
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

function getChangedFields(log: ActivityLogRow) {
  const diffs = computeAuditDiff(log.old_values, log.new_values);
  return diffs.map((d) => ({
    key: d.displayLabel || d.key,
    oldValue: d.oldValue,
    newValue: d.newValue,
  }));
}

function getCopyText(log: ActivityLogRow, eventLabel: string) {
  const changes = getChangedFields(log)
    .map(({ key, oldValue, newValue }) => `${key}: ${formatValue(oldValue)} -> ${formatValue(newValue)}`)
    .join("\n");

  return [
    `${eventLabel} - ${new Date(log.created_at).toLocaleString()}`,
    `By: ${log.actor_name || log.actor_email || "System"}`,
    `IP: ${log.ip_address || "N/A"}`,
    `URL: ${log.url || "N/A"}`,
    changes || "No changed values recorded",
  ].join("\n");
}

export function ActivityLogTimeline({
  auditableType,
  auditableId,
  loadHistory,
  onInspect,
}: ActivityHistoryButtonProps) {
  const { t } = useI18n();
  const [logs, setLogs] = React.useState<ActivityLogRow[]>([]);
  const [page, setPage] = React.useState(0);
  const [lastPage, setLastPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [selectedLog, setSelectedLog] = React.useState<ActivityLogRow | null>(null);
  const loadingRef = React.useRef(false);

  const loadPage = React.useCallback(
    async (nextPage: number) => {
      if (loadingRef.current || (page > 0 && nextPage > lastPage)) return;
      loadingRef.current = true;
      setLoading(true);
      setError(false);
      try {
        const response = loadHistory
          ? await loadHistory(nextPage)
          : await listActivityLogsTable({
              page: nextPage,
              per_page: 10,
              auditable_type: auditableType,
              auditable_id: auditableId,
            });

        setLogs((current) =>
          nextPage === 1 ? response.data : [...current, ...response.data]
        );
        setPage(nextPage);
        setLastPage(response.meta.last_page);
      } catch {
        setError(true);
      } finally {
        loadingRef.current = false;
        setLoading(false);
      }
    },
    [auditableType, auditableId, loadHistory, page, lastPage]
  );

  React.useEffect(() => {
    void loadPage(1);
  }, [loadPage]);

  const loadMore = () => {
    if (page < lastPage && !loading) {
      void loadPage(page + 1);
    }
  };

  const handleInspect = (log: ActivityLogRow) => {
    if (onInspect) {
      onInspect(log);
    } else {
      setSelectedLog(log);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div
        className="min-h-0 flex-1 overflow-y-auto pr-2"
        onScroll={(event) => {
          const element = event.currentTarget;
          if (element.scrollTop + element.clientHeight >= element.scrollHeight - 60) {
            loadMore();
          }
        }}
      >
        {logs.length === 0 && !loading && !error && (
          <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
            <History className="size-8 stroke-[1.5] text-zinc-400 mb-2" />
            <p className="text-sm font-medium text-foreground">{t("activity_logs.no_activity", "No activity recorded")}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t("activity_logs.no_activity_desc", "Changes and audit events for this record will appear here.")}
            </p>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-destructive">{t("activity_logs.load_error", "Could not load activity history.")}</p>
            <Button variant="outline" size="sm" onClick={() => void loadPage(page || 1)}>
              {t("common.retry", "Retry")}
            </Button>
          </div>
        )}

        {logs.length > 0 && (
          <ol className="relative ml-3 border-l border-zinc-200 dark:border-zinc-800 pl-6 space-y-6 pt-2">
            {logs.map((log) => {
              const changedFields = getChangedFields(log);
              const eventLabel = formatEvent(log.event);
              const initials = (log.actor_name || log.actor_email || "SY")
                .slice(0, 2)
                .toUpperCase();

              return (
                <li key={log.id} className="relative group">
                  {/* Timeline bullet */}
                  <span className="absolute -left-7.75 top-1.5 size-2.5 rounded-full bg-zinc-900 ring-4 ring-background dark:bg-zinc-100" />

                  <div className="rounded-lg border border-zinc-200 bg-white p-3.5 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)] dark:border-zinc-800 dark:bg-zinc-950 space-y-2.5">
                    {/* Header: Event Badge + Copy + Time */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={`h-5 px-2 text-[11px] font-medium tracking-tight ${getEventBadgeVariant(
                            log.event
                          )}`}
                        >
                          {eventLabel}
                        </Badge>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`${t("activity_logs.copy_activity", "Copy activity")} (${eventLabel})`}
                                onClick={() =>
                                  void copyToClipboard(getCopyText(log, eventLabel)).then(
                                    (copied) =>
                                      copied
                                        ? toast.success(t("activity_logs.copied", "Activity copied to clipboard"))
                                        : toast.error(t("activity_logs.copy_failed", "Could not copy activity"))
                                  )
                                }
                              >
                                <Copy className="size-3 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" />
                              </Button>
                            }
                          />
                          <TooltipContent>{t("activity_logs.copy_activity", "Copy activity")}</TooltipContent>
                        </Tooltip>
                      </div>

                      <span className="text-xs text-muted-foreground tabular-nums">
                        <DateTimeCell value={log.created_at} />
                      </span>
                    </div>

                    {/* Actor Row */}
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Avatar className="size-5 text-[10px]">
                        <AvatarFallback className="bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 font-semibold">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <span>
                        <span className="font-medium text-foreground">
                          {log.actor_name || log.actor_email || "System"}
                        </span>
                        {log.actor_name && log.actor_email && (
                          <span className="ml-1 text-zinc-400">({log.actor_email})</span>
                        )}
                      </span>
                    </div>

                    {/* Diff Preview / Summary */}
                    {changedFields.length > 0 ? (
                      <details className="group/details rounded-md border border-zinc-200/80 bg-zinc-50/50 p-2 text-xs dark:border-zinc-800/80 dark:bg-zinc-900/30">
                        <summary className="cursor-pointer font-medium text-zinc-700 dark:text-zinc-300 hover:text-foreground flex items-center justify-between select-none">
                          <span>
                            {changedFields.length} {t("activity_logs.modified_fields", "modified fields")}
                          </span>
                          <span className="text-[11px] text-zinc-400 group-open/details:hidden">
                            {t("common.expand", "Expand")}
                          </span>
                        </summary>

                        <div className="mt-2.5 overflow-hidden rounded-md border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 dark:bg-zinc-900/60 dark:border-zinc-800 dark:text-zinc-400">
                              <tr>
                                <th className="px-2.5 py-1.5 font-medium">{t("activity_logs.property", "Property")}</th>
                                <th className="px-2.5 py-1.5 font-medium">{t("activity_logs.before", "Before")}</th>
                                <th className="px-2.5 py-1.5 font-medium">{t("activity_logs.after", "After")}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 font-mono text-[11px]">
                              {changedFields.map(({ key, oldValue, newValue }) => (
                                <tr key={key}>
                                  <td className="px-2.5 py-1.5 font-sans font-medium text-zinc-800 dark:text-zinc-200 align-top">
                                    {key}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-rose-700 dark:text-rose-400 align-top max-w-[140px] truncate">
                                    {formatValue(oldValue)}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-emerald-700 dark:text-emerald-400 align-top max-w-[140px] truncate">
                                    {formatValue(newValue)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    ) : null}

                    {/* Metadata & Inspect Link */}
                    <div className="flex items-center justify-between pt-1 border-t border-zinc-100 dark:border-zinc-800 text-[11px] text-muted-foreground">
                      <div className="flex items-center gap-3 tabular-nums">
                        {log.ip_address && <span>IP: {log.ip_address}</span>}
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="h-6 gap-1 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 px-1.5"
                        onClick={() => handleInspect(log)}
                      >
                        <ExternalLink className="size-3" />
                        {t("common.inspect", "Inspect")}
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {loading && (
          <div className="space-y-3 py-3 pl-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-lg border border-zinc-200/80 p-3.5 space-y-2 dark:border-zinc-800/80"
              >
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-3.5 w-24" />
                </div>
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        )}
      </div>

      {page < lastPage && !error && (
        <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <Button
            variant="outline"
            size="sm"
            className="w-full text-xs font-medium"
            onClick={loadMore}
            loading={loading}
          >
            {t("activity_logs.load_earlier", "Load earlier activity")}
          </Button>
        </div>
      )}

      {selectedLog && (
        <ActivityLogDetailModal
          open={Boolean(selectedLog)}
          onOpenChange={(isOpen) => {
            if (!isOpen) setSelectedLog(null);
          }}
          log={selectedLog}
        />
      )}
    </div>
  );
}

export function ActivityLogButton({
  auditableType,
  auditableId,
  label,
  loadHistory,
  onInspect,
  className,
}: ActivityHistoryButtonProps) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const displayLabel = label || t("activity_logs.title", "Activity History");

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={className}
              aria-label={displayLabel}
              onClick={() => setOpen(true)}
            >
              <History className="size-3.5" />
            </Button>
          }
        />
        <TooltipContent>{displayLabel}</TooltipContent>
      </Tooltip>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent widthPreset="lg" storageKey="hf_sheet_width_activity" className="flex flex-col">
          <SheetHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <SheetTitle className="text-base font-semibold tracking-tight text-foreground">
              {t("activity_logs.title", "Activity History")}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {t("activity_logs.audit_trail_for", "Audit trail for")}{" "}
              <span className="font-medium text-foreground">{auditableType}</span> ({auditableId.slice(0, 8)}…)
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 min-h-0 pt-4">
            <ActivityLogTimeline
              auditableType={auditableType}
              auditableId={auditableId}
              loadHistory={loadHistory}
              onInspect={onInspect}
            />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
