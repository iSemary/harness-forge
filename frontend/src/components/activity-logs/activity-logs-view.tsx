"use client";

import * as React from "react";
import { Activity, Download } from "lucide-react";
import { toast } from "sonner";

import { DataTable } from "@/components/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import {
  TableFilters,
  TableFiltersPanel,
  TableFiltersTrigger,
} from "@/components/ui/table-filters";

import { ActivityLogDetailModal } from "@/components/activity-logs/activity-log-detail-modal";
import { ActivityLogFilterBar } from "@/components/activity-logs/activity-log-filter-bar";
import { ActivityLogKpiCards } from "@/components/activity-logs/activity-log-kpi-cards";
import { buildActivityLogColumns } from "@/components/activity-logs/activity-log-columns";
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

  const activeFilterCount =
    selectedEventTypes.length +
    selectedAuditableTypes.length +
    (dateFrom || dateTo ? 1 : 0);

  // Table Columns
  const columns = React.useMemo(
    () => buildActivityLogColumns(t, setSelectedLog),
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
        <ActivityLogKpiCards stats={stats} statsLoading={statsLoading} t={t} />

        {/* Table Filters Panel and DataTable */}
        <div className="space-y-4">
          <TableFiltersPanel>
            <ActivityLogFilterBar
              t={t}
              eventTypes={eventTypes}
              auditableTypes={auditableTypes}
              selectedEventTypes={selectedEventTypes}
              selectedAuditableTypes={selectedAuditableTypes}
              dateFrom={dateFrom}
              dateTo={dateTo}
              search={search}
              onSelectedEventTypesChange={(vals) => {
                setSelectedEventTypes(vals);
                setPage(1);
              }}
              onSelectedAuditableTypesChange={(vals) => {
                setSelectedAuditableTypes(vals);
                setPage(1);
              }}
              onDateFromChange={(value) => {
                setDateFrom(value);
                setPage(1);
              }}
              onDateToChange={(value) => {
                setDateTo(value);
                setPage(1);
              }}
              onRemoveEventType={(value) =>
                setSelectedEventTypes((prev) => prev.filter((v) => v !== value))
              }
              onRemoveAuditableType={(value) =>
                setSelectedAuditableTypes((prev) =>
                  prev.filter((v) => v !== value)
                )
              }
              onClearDates={() => {
                setDateFrom("");
                setDateTo("");
              }}
              onClearFilters={clearFilters}
            />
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
