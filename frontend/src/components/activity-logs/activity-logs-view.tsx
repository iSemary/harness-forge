"use client";

import * as React from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Popover } from "@base-ui/react/popover";
import {
  Activity,
  Calendar,
  Check,
  ChevronDown,
  Download,
  Eye,
  FileEdit,
  History,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { DataTable } from "@/components/data-table";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SegmentedProgress } from "@/components/ui/segmented-progress";
import {
  TableFilters,
  TableFiltersPanel,
  TableFiltersTrigger,
} from "@/components/ui/table-filters";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { ActivityLogDetailModal } from "@/components/activity-logs/activity-log-detail-modal";
import { useI18n } from "@/context/i18n-context";
import {
  listActivityLogsTable,
  getActivityLogStats,
  getActivityLogEventTypes,
  getActivityLogAuditableTypes,
  exportActivityLogs,
  listLandlordActivityLogs,
  getLandlordActivityLogStats,
  getLandlordActivityLogEventTypes,
  getLandlordActivityLogAuditableTypes,
  exportLandlordActivityLogs,
  type ActivityLogRow,
  type ActivityLogStats,
  type ActivityLogFacetOption,
  type PaginationMeta,
  type TableParams,
} from "@/lib/resources";
import { cn } from "@/lib/utils";

function formatEvent(event: string) {
  return event.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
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

interface MultiSelectProps {
  label: string;
  options: ActivityLogFacetOption[];
  selected: string[];
  placeholder: string;
  searchPlaceholder: string;
  onChange: (values: string[]) => void;
}

function FilterMultiSelect({
  label,
  options,
  selected,
  placeholder,
  searchPlaceholder,
  onChange,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)
    );
  }, [options, search]);

  const toggleOption = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((s) => s !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  return (
    <div className="flex flex-col gap-1.5 min-w-[200px]">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          type="button"
          className="flex h-9 w-full items-center justify-between rounded-lg border border-input bg-background px-3 py-1 text-xs text-foreground shadow-xs transition-colors hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="truncate">
            {selected.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              <span className="font-medium text-foreground">
                {selected.length} selected
              </span>
            )}
          </span>
          <ChevronDown className="size-3.5 opacity-60 ml-2 shrink-0" />
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Positioner
            side="bottom"
            align="start"
            sideOffset={4}
            className="isolate z-[100] outline-none"
          >
            <Popover.Popup className="w-64 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none">
              <div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-1.5">
                <Search className="size-3.5 shrink-0 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs placeholder:text-muted-foreground outline-none"
                  autoFocus
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="text-muted-foreground hover:text-foreground rounded p-0.5"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>

              <div className="max-h-52 overflow-y-auto p-1 space-y-0.5 text-xs">
                {filtered.length === 0 ? (
                  <div className="py-4 text-center text-xs text-muted-foreground">
                    No options found
                  </div>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = selected.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleOption(opt.value)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted",
                          isSelected && "bg-muted/70 font-medium text-foreground"
                        )}
                      >
                        <span className="truncate">{opt.label}</span>
                        {isSelected && (
                          <Check className="size-3.5 shrink-0 text-zinc-900 dark:text-zinc-100" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

export function ActivityLogsView({
  portal = "tenant",
}: {
  portal?: "tenant" | "landlord";
}) {
  const isLandlord = portal === "landlord";
  const { t } = useI18n();

  // Data & State
  const [rows, setRows] = React.useState<ActivityLogRow[]>([]);
  const [meta, setMeta] = React.useState<PaginationMeta | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [statsLoading, setStatsLoading] = React.useState(true);
  const [stats, setStats] = React.useState<ActivityLogStats>({
    total: 0,
    today: 0,
    created: 0,
    updated: 0,
    deleted: 0,
  });

  // Facet Options
  const [eventTypes, setEventTypes] = React.useState<ActivityLogFacetOption[]>([]);
  const [auditableTypes, setAuditableTypes] = React.useState<ActivityLogFacetOption[]>([]);

  // Filters & Query State
  const [page, setPage] = React.useState(1);
  const [perPage, setPerPage] = React.useState(10);
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState<string | null>(null);
  const [sortDirection, setSortDirection] = React.useState<"asc" | "desc">("desc");

  const [selectedEventTypes, setSelectedEventTypes] = React.useState<string[]>([]);
  const [selectedAuditableTypes, setSelectedAuditableTypes] = React.useState<string[]>([]);
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");

  const [isExporting, setIsExporting] = React.useState(false);
  const [selectedLog, setSelectedLog] = React.useState<ActivityLogRow | null>(null);

  // Fetch Facets
  React.useEffect(() => {
    let active = true;
    const fetchFacets = async () => {
      try {
        const [evs, auds] = await Promise.all([
          isLandlord ? getLandlordActivityLogEventTypes() : getActivityLogEventTypes(),
          isLandlord ? getLandlordActivityLogAuditableTypes() : getActivityLogAuditableTypes(),
        ]);
        if (active) {
          setEventTypes(evs);
          setAuditableTypes(auds);
        }
      } catch (err) {
        console.error("Failed to fetch activity log facet options:", err);
      }
    };
    void fetchFacets();
    return () => {
      active = false;
    };
  }, [isLandlord]);

  // Build Filter Params
  const filterParams = React.useMemo<TableParams>(() => {
    const p: TableParams = {
      page,
      per_page: perPage,
      search: search.trim() || undefined,
      sort_by: sortBy || undefined,
      sort_direction: sortDirection,
    };
    if (selectedEventTypes.length > 0) {
      p.event_type = selectedEventTypes;
    }
    if (selectedAuditableTypes.length > 0) {
      p.auditable_type = selectedAuditableTypes;
    }
    if (dateFrom) {
      p.date_from = dateFrom;
    }
    if (dateTo) {
      p.date_to = dateTo;
    }
    return p;
  }, [page, perPage, search, sortBy, sortDirection, selectedEventTypes, selectedAuditableTypes, dateFrom, dateTo]);

  // Fetch Stats
  const fetchStats = React.useCallback(async () => {
    try {
      setStatsLoading(true);
      const data = isLandlord
        ? await getLandlordActivityLogStats(filterParams)
        : await getActivityLogStats(filterParams);
      setStats(data);
    } catch (err) {
      console.error("Failed to load activity log statistics:", err);
    } finally {
      setStatsLoading(false);
    }
  }, [isLandlord, filterParams]);

  // Fetch Table Data
  const fetchData = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = isLandlord
        ? await listLandlordActivityLogs(filterParams)
        : await listActivityLogsTable(filterParams);
      setRows(result.data);
      setMeta(result.meta);
    } catch (err: unknown) {
      console.error("Failed to load activity logs:", err);
      const axiosErr = err as { response?: { data?: { message?: string; detail?: string } }; message?: string };
      const msg =
        axiosErr?.response?.data?.message ||
        axiosErr?.response?.data?.detail ||
        axiosErr?.message ||
        "Failed to load activity logs.";
      setError(msg);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [isLandlord, filterParams]);

  React.useEffect(() => {
    void fetchData();
    void fetchStats();
  }, [fetchData, fetchStats]);

  // Export CSV Handler
  const handleExport = async (): Promise<Blob> => {
    try {
      setIsExporting(true);
      const blob = isLandlord
        ? await exportLandlordActivityLogs(filterParams)
        : await exportActivityLogs(filterParams);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${isLandlord ? "global" : "tenant"}-activity-logs-${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("Activity logs exported successfully");
      return blob;
    } catch (err) {
      console.error("Failed to export activity logs:", err);
      toast.error("Failed to export activity logs. Please try again.");
      throw err;
    } finally {
      setIsExporting(false);
    }
  };

  const clearFilters = () => {
    setSelectedEventTypes([]);
    setSelectedAuditableTypes([]);
    setDateFrom("");
    setDateTo("");
    setSearch("");
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    selectedEventTypes.length > 0 ||
      selectedAuditableTypes.length > 0 ||
      dateFrom ||
      dateTo ||
      search.trim()
  );

  const activeFilterCount =
    selectedEventTypes.length +
    selectedAuditableTypes.length +
    (dateFrom || dateTo ? 1 : 0);

  // Table Columns
  const columns = React.useMemo<ColumnDef<ActivityLogRow>[]>(
    () => [
      {
        id: "id",
        accessorKey: "id",
        header: t("common.id", "ID"),
        meta: { sortable: true },
        cell: ({ row }) => (
          <CopyableId value={row.original.id.slice(0, 8)} copyValue={row.original.id} />
        ),
      },
      {
        id: "event",
        accessorKey: "event",
        header: t("activity_logs.event", "Event"),
        meta: { sortable: true },
        cell: ({ row }) => {
          const ev = row.original.event;
          return (
            <Badge
              variant="outline"
              size="sm"
              className={cn("font-medium tracking-tight", getEventBadgeVariant(ev))}
            >
              {formatEvent(ev)}
            </Badge>
          );
        },
      },
      {
        id: "auditable_type",
        accessorKey: "auditable_type",
        header: t("activity_logs.entity", "Entity"),
        meta: { sortable: true },
        cell: ({ row }) => {
          const type = row.original.auditable_type;
          const id = row.original.auditable_id;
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
        },
      },
      {
        id: "actor_email",
        accessorKey: "actor_email",
        header: t("activity_logs.actor", "Actor"),
        meta: { sortable: true },
        cell: ({ row }) => {
          const name = row.original.actor_name;
          const email = row.original.actor_email;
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
        },
      },
      {
        id: "ip_url",
        header: t("activity_logs.ip_url", "IP & URL"),
        cell: ({ row }) => {
          const ip = row.original.ip_address;
          const url = row.original.url;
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
        },
      },
      {
        id: "created_at",
        accessorKey: "created_at",
        header: t("common.created", "Timestamp"),
        meta: { sortable: true },
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            <DateTimeCell value={row.original.created_at} />
          </span>
        ),
      },
      {
        id: "actions",
        header: t("common.actions", "Actions"),
        cell: ({ row }) => (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setSelectedLog(row.original)}
                  aria-label={t("activity_logs.inspect_details", "Inspect full activity details")}
                >
                  <Eye className="size-3.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" />
                </Button>
              }
            />
            <TooltipContent>{t("activity_logs.inspect_details", "Inspect full activity details")}</TooltipContent>
          </Tooltip>
        ),
      },
    ],
    [t]
  );

  return (
    <TableFilters activeCount={activeFilterCount} available={true}>
      <div className="space-y-6">
        {/* Page Header */}
        <PageHeader
          icon={Activity}
          title={
            isLandlord
              ? t("activity_logs.global_title", "Global Activity Logs")
              : t("nav.activity_logs", "Activity Logs")
          }
          subtitle={
            isLandlord
              ? t(
                  "activity_logs.global_subtitle",
                  "Unified immutable audit trail across all tenants and platform operations."
                )
              : t(
                  "activity_logs.subtitle",
                  "Audit trail of entity changes, tenant modifications, and security actions."
                )
          }
          actions={
            <div className="flex items-center gap-2">
              <TableFiltersTrigger />
              <Button
                variant="outline"
                size="action"
                onClick={() => void handleExport()}
                loading={isExporting}
              >
                <Download className="size-4" />
                <span>{t("common.export_csv", "Export CSV")}</span>
              </Button>
            </div>
          }
        />

        {/* KPI Stats Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Events */}
          <Card size="sm" className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)]">
            <CardContent className="space-y-2 pt-3 pb-3">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t("activity_logs.total_events", "Total Events")}</span>
                <Activity className="size-4 text-zinc-500" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {statsLoading ? "—" : stats.total.toLocaleString()}
              </div>
              <SegmentedProgress
                value={stats.total > 0 ? 100 : 0}
                max={100}
                segments={36}
                colorClass="bg-zinc-800 dark:bg-zinc-200"
              />
              <p className="text-[11px] text-muted-foreground">
                {t("activity_logs.total_historical", "Total historical logged activities")}
              </p>
            </CardContent>
          </Card>

          {/* Today's Events */}
          <Card size="sm" className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)]">
            <CardContent className="space-y-2 pt-3 pb-3">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t("activity_logs.today_events", "Today's Events")}</span>
                <Calendar className="size-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {statsLoading ? "—" : stats.today.toLocaleString()}
              </div>
              <SegmentedProgress
                value={stats.today}
                max={Math.max(stats.total, 1)}
                segments={36}
                colorClass="bg-emerald-500"
              />
              <p className="text-[11px] text-muted-foreground">
                {t("activity_logs.since_midnight", "Activity recorded since UTC midnight")}
              </p>
            </CardContent>
          </Card>

          {/* Modifications (Created + Updated) */}
          <Card size="sm" className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)]">
            <CardContent className="space-y-2 pt-3 pb-3">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t("activity_logs.created_updated", "Created & Updated")}</span>
                <FileEdit className="size-4 text-blue-500" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {statsLoading
                  ? "—"
                  : (stats.created + stats.updated).toLocaleString()}
              </div>
              <SegmentedProgress
                value={stats.created + stats.updated}
                max={Math.max(stats.total, 1)}
                segments={36}
                colorClass="bg-blue-500"
              />
              <p className="text-[11px] text-muted-foreground">
                {stats.created} {t("common.create", "created")} · {stats.updated} {t("common.edit", "updated")}
              </p>
            </CardContent>
          </Card>

          {/* Deletions & Security Alerts */}
          <Card size="sm" className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 shadow-[0_1px_3px_0_rgb(0_0_0_/_0.04)]">
            <CardContent className="space-y-2 pt-3 pb-3">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t("activity_logs.deletions", "Deletions & Trashed")}</span>
                <Trash2 className="size-4 text-rose-500" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {statsLoading ? "—" : stats.deleted.toLocaleString()}
              </div>
              <SegmentedProgress
                value={stats.deleted}
                max={Math.max(stats.total, 1)}
                segments={36}
                colorClass="bg-rose-500"
              />
              <p className="text-[11px] text-muted-foreground">
                {t("activity_logs.deletions_desc", "Soft deletes, cascades & purges")}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Table Filters Panel and DataTable */}
        <div className="space-y-4">
          <TableFiltersPanel>
            <div className="flex flex-wrap items-end gap-3">
              {/* Event Types MultiSelect */}
              <FilterMultiSelect
                label={t("activity_logs.event_types", "Event Types")}
                options={eventTypes}
                selected={selectedEventTypes}
                placeholder={t("activity_logs.event_types", "All Event Types")}
                searchPlaceholder={t("common.search", "Search event types...")}
                onChange={(vals) => {
                  setSelectedEventTypes(vals);
                  setPage(1);
                }}
              />

              {/* Entity Types MultiSelect */}
              <FilterMultiSelect
                label={t("activity_logs.entity_types", "Entity Types")}
                options={auditableTypes}
                selected={selectedAuditableTypes}
                placeholder={t("activity_logs.entity_types", "All Entity Types")}
                searchPlaceholder={t("common.search", "Search entity types...")}
                onChange={(vals) => {
                  setSelectedAuditableTypes(vals);
                  setPage(1);
                }}
              />

              {/* Date From */}
              <div className="flex flex-col gap-1.5 min-w-[150px]">
                <Label htmlFor="date-from" className="text-xs font-medium text-muted-foreground">
                  {t("common.date_from", "Date From")}
                </Label>
                <Input
                  id="date-from"
                  type="date"
                  size="action"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              {/* Date To */}
              <div className="flex flex-col gap-1.5 min-w-[150px]">
                <Label htmlFor="date-to" className="text-xs font-medium text-muted-foreground">
                  {t("common.date_to", "Date To")}
                </Label>
                <Input
                  id="date-to"
                  type="date"
                  size="action"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              {/* Clear Filters */}
              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="action"
                  onClick={clearFilters}
                  className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-3.5" />
                  <span>{t("common.clear_filters", "Clear Filters")}</span>
                </Button>
              )}
            </div>

            {/* Active Filter Chips */}
            {hasActiveFilters && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <span className="text-[11px] font-medium text-muted-foreground mr-1">
                  {t("common.filter", "Active Filters:")}
                </span>
                {selectedEventTypes.map((ev) => (
                  <Badge
                    key={`ev-${ev}`}
                    variant="secondary"
                    size="sm"
                    className="gap-1 font-normal"
                  >
                    <span>Event: {formatEvent(ev)}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedEventTypes((prev) => prev.filter((v) => v !== ev))
                      }
                      className="rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}

                {selectedAuditableTypes.map((type) => (
                  <Badge
                    key={`type-${type}`}
                    variant="secondary"
                    size="sm"
                    className="gap-1 font-normal"
                  >
                    <span>Entity: {type}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedAuditableTypes((prev) =>
                          prev.filter((v) => v !== type)
                        )
                      }
                      className="rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}

                {(dateFrom || dateTo) && (
                  <Badge
                    variant="secondary"
                    size="sm"
                    className="gap-1 font-normal"
                  >
                    <span>
                      Date: {dateFrom || "Start"} to {dateTo || "Now"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDateFrom("");
                        setDateTo("");
                      }}
                      className="rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                )}
              </div>
            )}
          </TableFiltersPanel>

          {/* DataTable */}
          <DataTable
            columns={columns}
            data={rows}
            serverSide={true}
            meta={meta}
            loading={loading}
            error={error}
            onRetry={() => {
              void fetchData();
              void fetchStats();
            }}
            searchValue={search}
            onTableChange={(params) => {
              setPage(params.page);
              setPerPage(params.perPage);
              setSearch(params.search);
              setSortBy(params.sortBy);
              setSortDirection(params.sortDirection);
            }}
            onRefresh={() => {
              void fetchData();
              void fetchStats();
            }}
            onClearFilters={clearFilters}
            enableExport={true}
            exportFileName={isLandlord ? "global-activity-logs" : "activity-logs"}
            onServerExportCsv={handleExport}
            persistenceKey={`hf_tbl_activity_logs_${portal}`}
          />
        </div>

        {/* Slideover Detail Modal */}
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
    </TableFilters>
  );
}
