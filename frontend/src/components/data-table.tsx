"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ColumnDef,
  ColumnFiltersState,
  PaginationState,
  RowSelectionState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  AlignJustify,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Inbox,
  RefreshCw,
  RotateCcw,
  Search,
  TableProperties,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TablePagination } from "@/components/ui/table-pagination";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CopyableId } from "@/components/copyable-id";
import { DateTimeCell } from "@/components/date-time-cell";
import { isDateTimeValue } from "@/lib/datetime";
import { readTablePreferences, writeTablePreferences, type TableDensity } from "@/lib/table-preferences";
import type { PaginationMeta } from "@/lib/resources";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";

export interface TableColumnMeta {
  sortable?: boolean;
  label?: string;
  copyable?: boolean;
}

export interface DataTableProps<TData extends { uuid?: string; id?: string }> {
  columns: Array<ColumnDef<TData>>;
  data: TData[];
  toolbarFilters?: ReactNode;
  filterSummary?: ReactNode;
  toolbarActions?: ReactNode;
  toolbarPrefix?: ReactNode;
  onRefresh?: () => void | Promise<void>;
  enableExport?: boolean;
  searchable?: boolean;
  exportFileName?: string;
  onServerExportCsv?: () => Promise<Blob>;
  enableRowSelection?: boolean;
  onSelectedRowsChange?: (selectedIds: string[]) => void;
  onBulkDelete?: (selectedIds: string[]) => void | Promise<void>;
  bulkDeleteLoading?: boolean;
  error?: string | null;
  onRetry?: () => void | Promise<void>;
  onClearFilters?: () => void;
  emptyStateAction?: ReactNode;
  enableDensityToggle?: boolean;
  persistenceKey?: string;
  initialPageSize?: number;
  serverSide?: boolean;
  meta?: PaginationMeta | null;
  loading?: boolean;
  searchValue?: string;
  onTableChange?: (params: {
    page: number;
    perPage: number;
    search: string;
    sortBy: string | null;
    sortDirection: "asc" | "desc";
  }) => void;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export function DataTable<TData extends { uuid?: string; id?: string }>({
  columns,
  data,
  toolbarFilters,
  filterSummary,
  toolbarActions,
  toolbarPrefix,
  onRefresh,
  enableExport = true,
  searchable = true,
  exportFileName = "export",
  onServerExportCsv,
  enableRowSelection = false,
  onSelectedRowsChange,
  onBulkDelete,
  bulkDeleteLoading = false,
  error,
  onRetry,
  onClearFilters,
  emptyStateAction,
  enableDensityToggle = true,
  persistenceKey,
  initialPageSize = 10,
  serverSide = false,
  meta,
  loading = false,
  searchValue,
  onTableChange,
}: DataTableProps<TData>) {
  const { t } = useI18n();
  const initialPrefs = useMemo(() => readTablePreferences(persistenceKey), [persistenceKey]);
  const [density, setDensity] = useState<TableDensity>(initialPrefs.density ?? "comfortable");
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(
    initialPrefs.columnVisibility ?? {}
  );
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState(searchValue ?? "");
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: meta ? Math.max(0, meta.current_page - 1) : 0,
    pageSize: meta?.per_page ?? initialPrefs.pageSize ?? initialPageSize,
  });

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headerCheckboxRef = useRef<HTMLInputElement | null>(null);
  const isFirstRender = useRef(true);

  const currentPage = meta?.current_page;
  const perPage = meta?.per_page;
  useEffect(() => {
    if (currentPage !== undefined && perPage !== undefined) {
      setPagination((prev) => ({
        pageIndex: Math.max(0, currentPage - 1),
        pageSize: perPage || prev.pageSize,
      }));
    }
  }, [currentPage, perPage]);

  useEffect(() => {
    if (!persistenceKey) return;
    writeTablePreferences(persistenceKey, {
      density,
      columnVisibility,
      pageSize: pagination.pageSize,
    });
  }, [persistenceKey, density, columnVisibility, pagination.pageSize]);

  useEffect(() => {
    if (!serverSide || !onTableChange) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      onTableChange({
        page: 1,
        perPage: pagination.pageSize,
        search: globalFilter.trim(),
        sortBy: sorting[0]?.id ?? null,
        sortDirection: sorting[0]?.desc ? "desc" : "asc",
      });
    }, 300);
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globalFilter]);

  const table = useReactTable({
    data,
    columns,
    getRowId: (row, index) => String(row.uuid ?? row.id ?? index),
    state: {
      sorting,
      columnFilters,
      globalFilter: serverSide ? undefined : globalFilter,
      columnVisibility,
      rowSelection,
      pagination,
    },
    manualPagination: serverSide,
    manualSorting: serverSide,
    manualFiltering: serverSide,
    pageCount: serverSide && meta ? Math.max(1, meta.last_page) : undefined,
    enableRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: serverSide ? undefined : getSortedRowModel(),
    getFilteredRowModel: serverSide ? undefined : getFilteredRowModel(),
    getPaginationRowModel: serverSide ? undefined : getPaginationRowModel(),
  });

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((k) => rowSelection[k]),
    [rowSelection]
  );
  const selectedCount = selectedIds.length;

  useEffect(() => {
    onSelectedRowsChange?.(selectedIds);
  }, [selectedIds, onSelectedRowsChange]);

  useEffect(() => {
    setRowSelection({});
  }, [data]);

  const allPageRowsSelected = table.getIsAllPageRowsSelected();
  const somePageRowsSelected = table.getIsSomePageRowsSelected();

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = !allPageRowsSelected && somePageRowsSelected;
    }
  }, [allPageRowsSelected, somePageRowsSelected]);

  const emitServerChange = (next: {
    page?: number;
    perPage?: number;
    sortBy?: string | null;
    sortDirection?: "asc" | "desc";
  }) => {
    if (!serverSide || !onTableChange) return;
    onTableChange({
      page: next.page ?? pagination.pageIndex + 1,
      perPage: next.perPage ?? pagination.pageSize,
      search: globalFilter.trim(),
      sortBy: next.sortBy !== undefined ? next.sortBy : sorting[0]?.id ?? null,
      sortDirection: next.sortDirection ?? (sorting[0]?.desc ? "desc" : "asc"),
    });
  };

  const handleServerSort = (colId: string) => {
    const current = sorting.find((s) => s.id === colId);
    const nextDesc = current ? !current.desc : false;
    const nextSorting: SortingState = [{ id: colId, desc: nextDesc }];
    setSorting(nextSorting);
    emitServerChange({
      page: 1,
      sortBy: colId,
      sortDirection: nextDesc ? "desc" : "asc",
    });
  };

  const goToPage = (pageIndex: number) => {
    const clamped = Math.max(0, Math.min(pageCount - 1, pageIndex));
    setPagination((prev) => ({ ...prev, pageIndex: clamped }));
    emitServerChange({ page: clamped + 1 });
  };

  const handleExportCsv = async () => {
    try {
      if (onServerExportCsv) {
        const blob = await onServerExportCsv();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${exportFileName}-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        return;
      }
      const visibleCols = table
        .getAllLeafColumns()
        .filter((c) => c.getIsVisible() && c.id !== "select" && c.id !== "actions");
      const headers = visibleCols.map((c) => c.id);
      const rows = table.getRowModel().rows.map((r) =>
        headers.map((h) => JSON.stringify(r.getValue(h) ?? "")).join(",")
      );
      const csv = [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${exportFileName}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to export CSV");
    }
  };

  const totalRows = serverSide && meta ? meta.total : table.getFilteredRowModel().rows.length;
  const pageCount = serverSide && meta ? Math.max(1, meta.last_page) : Math.max(1, table.getPageCount());
  const canPrevious = pagination.pageIndex > 0;
  const canNext = pagination.pageIndex + 1 < pageCount;
  const fromRow = totalRows > 0 ? pagination.pageIndex * pagination.pageSize + 1 : 0;
  const toRow = Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalRows);

  const cellPadding = density === "compact" ? "px-3 py-1" : "px-3 py-2";
  const headerPadding = density === "compact" ? "px-3 py-1.5" : "px-3 py-2";
  const filtersActive = globalFilter.trim() !== "" || columnFilters.length > 0;

  return (
    <TooltipProvider delay={300}>
      <div className="space-y-3">
        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
          >
            <span className="flex items-center gap-2 text-destructive">
              <TriangleAlert className="size-4 shrink-0" />
              {error}
            </span>
            {onRetry ? (
              <Button type="button" variant="outline" size="action" onClick={() => void onRetry()}>
                <RefreshCw />
                Try again
              </Button>
            ) : null}
          </div>
        ) : null}

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {searchable && (
            <div className="relative flex-1 min-w-56 max-w-md">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={globalFilter}
                onChange={(e) => {
                  setGlobalFilter(e.target.value);
                  setPagination((p) => ({ ...p, pageIndex: 0 }));
                }}
                placeholder={t("common.search", "Search...")}
                aria-label={t("common.search", "Search...")}
                size="action"
                className="ps-9 pe-3"
              />
            </div>
          )}

          {toolbarFilters ? <div className="flex flex-wrap items-center gap-2">{toolbarFilters}</div> : null}

          <div className="flex flex-wrap items-center gap-2 ms-auto">
            {toolbarPrefix ? <div className="flex items-center gap-2">{toolbarPrefix}</div> : null}

            <Select
              value={String(pagination.pageSize)}
              onValueChange={(val) => {
                const newPerPage = Number(val);
                setPagination({ pageIndex: 0, pageSize: newPerPage });
                emitServerChange({ page: 1, perPage: newPerPage });
              }}
            >
              <SelectTrigger size="action" aria-label="Rows per page" className="min-w-20">
                <SelectValue>{String(pagination.pageSize)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((opt) => (
                  <SelectItem key={opt} value={String(opt)}>
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {enableRowSelection && onBulkDelete && selectedCount > 0 ? (
              <Button
                type="button"
                variant="destructive"
                size="action"
                onClick={() => void onBulkDelete(selectedIds)}
                loading={bulkDeleteLoading}
                disabled={bulkDeleteLoading}
              >
                <Trash2 />
                {t("common.bulk_delete", "Delete Selected")}
              </Button>
            ) : null}

            {enableDensityToggle ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      aria-label={t("common.density", "Row density")}
                      aria-pressed={density === "compact"}
                      onClick={() => setDensity((c) => (c === "compact" ? "comfortable" : "compact"))}
                    >
                      <AlignJustify className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>
                  {density === "compact" ? t("common.comfortable", "Comfortable rows") : t("common.compact", "Compact rows")}
                </TooltipContent>
              </Tooltip>
            ) : null}

            <details className="relative rounded-md border border-border/70 bg-background">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <summary
                      aria-label={t("common.columns", "Columns")}
                      className="flex cursor-pointer list-none items-center justify-center h-9 w-9 hover:bg-muted rounded-md transition-colors"
                    >
                      <TableProperties className="size-4" />
                    </summary>
                  }
                />
                <TooltipContent>{t("common.columns", "Columns")}</TooltipContent>
              </Tooltip>
              <div className="absolute end-0 z-50 mt-1 w-56 rounded-md border border-border/70 bg-popover p-2 shadow-md">
                <div className="max-h-72 space-y-1 overflow-y-auto">
                  {table
                    .getAllLeafColumns()
                    .filter((c) => c.id !== "actions" && c.id !== "select")
                    .map((column) => {
                      const colMeta = column.columnDef.meta as TableColumnMeta | undefined;
                      const rawLabel =
                        colMeta?.label ??
                        (typeof column.columnDef.header === "string"
                          ? column.columnDef.header
                          : column.id);
                      const label = typeof rawLabel === "string"
                        ? t(`common.${rawLabel.toLowerCase().replace(/\s+/g, "_")}`, rawLabel)
                        : rawLabel;
                      return (
                        <label
                          key={column.id}
                          className="flex items-center gap-2 px-2 py-1.5 hover:bg-muted rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={column.getIsVisible()}
                            onChange={column.getToggleVisibilityHandler()}
                          />
                          <span className="text-sm">{label}</span>
                        </label>
                      );
                    })}
                </div>
                <div className="mt-2 border-t border-border/70 pt-2">
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-start text-sm text-muted-foreground hover:bg-muted"
                    onClick={() => setColumnVisibility({})}
                  >
                    <RotateCcw className="size-3.5" />
                    {t("common.reset_columns", "Reset columns")}
                  </button>
                </div>
              </div>
            </details>

            {enableExport ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      aria-label={t("common.export", "Export CSV")}
                      onClick={() => void handleExportCsv()}
                    >
                      <Download className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>{t("common.export", "Export CSV")}</TooltipContent>
              </Tooltip>
            ) : null}

            {onRefresh ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      onClick={() => void onRefresh()}
                      loading={loading}
                      aria-label={t("common.refresh", "Refresh")}
                    >
                      <RefreshCw className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>{t("common.refresh", "Refresh")}</TooltipContent>
              </Tooltip>
            ) : null}

            {toolbarActions}
          </div>
        </div>

        {filterSummary ? <div data-slot="table-filter-summary">{filterSummary}</div> : null}

        {/* Top Pagination + Summary */}
        <TablePagination
          pageIndex={pagination.pageIndex}
          pageCount={pageCount}
          canPrevious={canPrevious}
          canNext={canNext}
          onFirst={() => goToPage(0)}
          onPrevious={() => goToPage(pagination.pageIndex - 1)}
          onNext={() => goToPage(pagination.pageIndex + 1)}
          onLast={() => goToPage(pageCount - 1)}
          onPageChange={goToPage}
          summary={
            <span className="inline-flex flex-wrap gap-x-3 tabular-nums">
              <span data-slot="table-record-range">
                {t("common.showing", "Showing")} {fromRow}–{toRow} {t("common.of", "of")} {totalRows} {t("common.records", "records")}
              </span>
              {selectedCount > 0 && <span>{t("common.selected", "Selected")}: {selectedCount}</span>}
            </span>
          }
        />

        {/* Table */}
        <div className="relative overflow-x-auto rounded-lg border border-border/70 bg-background">
          {loading && table.getRowModel().rows.length > 0 && (
            <div className="absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden bg-primary/15">
              <div className="h-full w-full animate-pulse bg-primary" />
            </div>
          )}
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 z-10 bg-muted">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {enableRowSelection && (
                    <th className={cn(headerPadding, "text-start w-10")}>
                      <input
                        ref={headerCheckboxRef}
                        type="checkbox"
                        checked={allPageRowsSelected}
                        onChange={table.getToggleAllPageRowsSelectedHandler()}
                        aria-label="Select all rows on this page"
                      />
                    </th>
                  )}
                  {headerGroup.headers.map((header) => {
                    const colMeta = header.column.columnDef.meta as TableColumnMeta | undefined;
                    const isSortable = colMeta?.sortable !== false && header.column.getCanSort();
                    const sorted = header.column.getIsSorted();
                    const onSort = serverSide
                      ? () => handleServerSort(header.column.id)
                      : header.column.getToggleSortingHandler();

                    const headerRaw = header.column.columnDef.header;
                    const renderedHeader = typeof headerRaw === "string"
                      ? t(`common.${headerRaw.toLowerCase().replace(/\s+/g, "_")}`, headerRaw)
                      : flexRender(headerRaw, header.getContext());

                    return (
                      <th
                        key={header.id}
                        scope="col"
                        className={cn(
                          headerPadding,
                          "text-start font-medium text-foreground whitespace-nowrap border-b border-border/70"
                        )}
                      >
                        {header.isPlaceholder ? null : isSortable ? (
                          <button
                            type="button"
                            onClick={onSort}
                            className="inline-flex items-center gap-1.5 font-medium hover:text-primary transition-colors"
                          >
                            {renderedHeader}
                            {sorted === "asc" ? (
                              <ArrowUp className="size-3.5 text-primary" />
                            ) : sorted === "desc" ? (
                              <ArrowDown className="size-3.5 text-primary" />
                            ) : (
                              <ArrowUpDown className="size-3.5 text-muted-foreground/60" />
                            )}
                          </button>
                        ) : (
                          renderedHeader
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.length === 0 ? (
                loading ? (
                  Array.from({ length: 5 }).map((_, rIdx) => (
                    <tr key={`skeleton-row-${rIdx}`} className="border-b border-border/60 last:border-b-0">
                      {enableRowSelection && (
                        <td className={cn(cellPadding, "w-10")}>
                          <Skeleton className="size-4 rounded" />
                        </td>
                      )}
                      {columns.map((_, cIdx) => (
                        <td key={`skeleton-cell-${cIdx}`} className={cn(cellPadding)}>
                          <Skeleton className="h-4 w-full max-w-[140px] rounded" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={columns.length + (enableRowSelection ? 1 : 0)}
                      className="py-12 text-center text-muted-foreground"
                    >
                      <div className="flex flex-col items-center justify-center gap-3">
                        <Inbox className="size-9 text-muted-foreground/50" />
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-foreground">
                            {filtersActive
                              ? t("common.no_matching_records", "No matching records")
                              : t("common.no_records_found", "No records found")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {filtersActive
                              ? "Try adjusting your search or filter criteria."
                              : "Create a new record to get started."}
                          </p>
                        </div>
                        {filtersActive && onClearFilters ? (
                          <Button type="button" variant="outline" size="action" onClick={onClearFilters}>
                            {t("common.clear_filters", "Clear Filters")}
                          </Button>
                        ) : (
                          emptyStateAction
                        )}
                      </div>
                    </td>
                  </tr>
                )
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    data-state={row.getIsSelected() ? "selected" : undefined}
                    className="border-b border-border/60 last:border-b-0 transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                  >
                    {enableRowSelection && (
                      <td className={cn(cellPadding, "w-10")}>
                        <input
                          type="checkbox"
                          checked={row.getIsSelected()}
                          onChange={row.getToggleSelectedHandler()}
                          aria-label={`Select row ${row.id}`}
                        />
                      </td>
                    )}
                    {row.getVisibleCells().map((cell) => {
                      const colMeta = cell.column.columnDef.meta as TableColumnMeta | undefined;
                      const raw = cell.getValue();
                      const hasCustomCell = Boolean(cell.column.columnDef.cell);

                      return (
                        <td key={cell.id} className={cn(cellPadding, "align-middle whitespace-nowrap")}>
                          {hasCustomCell ? (
                            flexRender(cell.column.columnDef.cell, cell.getContext())
                          ) : colMeta?.copyable ? (
                            <CopyableId value={raw} />
                          ) : isDateTimeValue(raw) ? (
                            <DateTimeCell value={raw} />
                          ) : (
                            flexRender(cell.column.columnDef.cell, cell.getContext())
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Pagination */}
        <TablePagination
          pageIndex={pagination.pageIndex}
          pageCount={pageCount}
          canPrevious={canPrevious}
          canNext={canNext}
          onFirst={() => goToPage(0)}
          onPrevious={() => goToPage(pagination.pageIndex - 1)}
          onNext={() => goToPage(pagination.pageIndex + 1)}
          onLast={() => goToPage(pageCount - 1)}
          onPageChange={goToPage}
        />
      </div>
    </TooltipProvider>
  );
}
