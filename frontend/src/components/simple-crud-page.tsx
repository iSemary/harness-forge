"use client";

import * as React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Bookmark, BookmarkPlus, FileUp, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ActivityLogButton } from "@/components/activity-log-button";
import { CrudFormSheet, type CrudFormState } from "@/components/crud-form-sheet";
import type { SimpleCRUDConfig } from "@/components/crud-types";
import { DataTable } from "@/components/data-table";
import { ImportSheet } from "@/components/import-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { TableFilterFields } from "@/components/ui/table-filter-fields";
import {
  TableFilters,
  TableFiltersPanel,
  TableFiltersTrigger,
  countActiveTableFilters,
} from "@/components/ui/table-filters";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/context/auth-context";
import { useI18n } from "@/context/i18n-context";
import { errorMessage, validationErrors } from "@/lib/error-copy";
import type { PaginationMeta, TableParams } from "@/lib/resources";
import {
  createSavedViewId,
  readSavedViews,
  writeSavedViews,
  type SavedTableView,
} from "@/lib/table-preferences";

export function SimpleCRUDPage<T extends { uuid: string }>({
  config,
}: {
  config: SimpleCRUDConfig<T>;
}) {
  const { hasPermission } = useAuth();
  const { t } = useI18n();
  const serverSide = config.serverSide ?? true;
  const trashEnabled = config.restoreFn != null;

  const canCreate = config.enableCreate !== false && hasPermission(config.createPermission);
  const canEdit = config.updateFn != null && hasPermission(config.editPermission);
  const canDelete = config.deleteFn != null && hasPermission(config.deletePermission);
  const canRestore = config.restoreFn != null && hasPermission(config.restorePermission);
  const canForceDelete = config.forceDeleteFn != null && hasPermission(config.forceDeletePermission);
  const canImport = config.importCsvFn != null && hasPermission(config.importPermission);
  const canExport = config.exportPermission ? hasPermission(config.exportPermission) : true;

  const [showDeleted, setShowDeleted] = useState(false);
  const [rows, setRows] = useState<T[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [tableQuery, setTableQuery] = useState<{
    page: number;
    perPage: number;
    search: string;
    sortBy: string | null;
    sortDirection: "asc" | "desc";
  }>({
    page: 1,
    perPage: 10,
    search: "",
    sortBy: null,
    sortDirection: "desc",
  });

  // Selection & bulk delete
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Single delete / force delete
  const [deleteTarget, setDeleteTarget] = useState<T | null>(null);
  const [forceDeleteTarget, setForceDeleteTarget] = useState<T | null>(null);

  // Import sheet
  const [importOpen, setImportOpen] = useState(false);

  // Saved views
  const [savedViews, setSavedViews] = useState<SavedTableView[]>(() =>
    readSavedViews(config.persistenceKey)
  );
  const [viewName, setViewName] = useState("");

  // Create / Edit sheet state
  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<T | null>(null);
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formSubmitting, setFormSubmitting] = useState(false);

  const load = useCallback(
    async (override?: Partial<TableParams>) => {
      setLoading(true);
      setError(null);
      try {
        const params: TableParams = {
          page: tableQuery.page,
          per_page: tableQuery.perPage,
          search: tableQuery.search || undefined,
          sort_by: tableQuery.sortBy,
          sort_direction: tableQuery.sortDirection,
          ...(trashEnabled ? { trashed: showDeleted ? "only" : "without" } : {}),
          ...filterValues,
          ...override,
        };
        const res = await config.listFn(params);
        setRows(res.data);
        setMeta(res.meta);
        setHasLoaded(true);
      } catch (err) {
        setError(errorMessage(err, "Failed to load records"));
        setHasLoaded(true);
      } finally {
        setLoading(false);
      }
    },
    [config, tableQuery, trashEnabled, showDeleted, filterValues]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = useCallback(() => {
    const defaults: Record<string, unknown> = {};
    for (const f of config.fields) {
      defaults[f.name] = f.defaultValue ?? (f.type === "switch" ? true : "");
    }
    setEditingRow(null);
    setFormValues(defaults);
    setFormErrors({});
    setFormOpen(true);
  }, [config.fields]);

  const openEdit = useCallback(
    (row: T) => {
      const initial: Record<string, unknown> = {};
      for (const f of config.fields) {
        initial[f.name] = (row as Record<string, unknown>)[f.name] ?? "";
      }
      setEditingRow(row);
      setFormValues(initial);
      setFormErrors({});
      setFormOpen(true);
    },
    [config.fields]
  );

  const handleFormSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (config.validate) {
        const errs = config.validate(formValues, Boolean(editingRow));
        if (Object.keys(errs).length > 0) {
          setFormErrors(errs);
          return;
        }
      }
      setFormSubmitting(true);
      setFormErrors({});
      try {
        if (editingRow && config.updateFn) {
          await config.updateFn(editingRow.uuid, formValues);
          toast.success(`${config.title} updated`);
        } else if (!editingRow && config.createFn) {
          await config.createFn(formValues);
          toast.success(`${config.title} created`);
        }
        setFormOpen(false);
        await load();
      } catch (err) {
        const fieldErrs = validationErrors(err);
        if (Object.keys(fieldErrs).length > 0) {
          setFormErrors(fieldErrs);
        }
        toast.error(errorMessage(err, "Failed to save record"));
      } finally {
        setFormSubmitting(false);
      }
    },
    [config, editingRow, formValues, load]
  );

  const crudFormState: CrudFormState = {
    open: formOpen,
    isEditing: Boolean(editingRow),
    values: formValues,
    errors: formErrors,
    submitting: formSubmitting,
    setOpen: setFormOpen,
    setValue: (name, value) => {
      setFormValues((prev) => ({ ...prev, [name]: value }));
      setFormErrors((prev) => {
        if (!prev[name]) return prev;
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    },
    submit: handleFormSubmit,
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget || !config.deleteFn) return;
    await config.deleteFn(deleteTarget.uuid);
    toast.success(t("common.record_deleted", "Moved to Deleted"));
    await load();
  };

  const handleRestore = useCallback(
    async (row: T) => {
      if (!config.restoreFn) return;
      try {
        await config.restoreFn(row.uuid);
        toast.success(t("common.record_restored", "Record restored"));
        await load();
      } catch (err) {
        toast.error(errorMessage(err, "Failed to restore record"));
      }
    },
    [config, load, t]
  );

  const handleForceDeleteConfirm = async () => {
    if (!forceDeleteTarget || !config.forceDeleteFn) return;
    await config.forceDeleteFn(forceDeleteTarget.uuid);
    toast.success(t("common.record_permanently_deleted", "Record permanently deleted"));
    await load();
  };

  const handleBulkDeleteConfirm = async () => {
    if (!config.bulkDeleteFn || selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await config.bulkDeleteFn(selectedIds);
      toast.success(
        `${t("common.delete", "Deleted")} ${selectedIds.length} ${t("common.selected_records", "record(s)")}`
      );
      setSelectedIds([]);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Bulk delete failed"));
    } finally {
      setBulkBusy(false);
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilterValues((prev) => {
      const next = { ...prev };
      if (!value) delete next[key];
      else next[key] = value;
      return next;
    });
    setTableQuery((prev) => ({ ...prev, page: 1 }));
  };

  const clearFilters = () => {
    setFilterValues({});
    setTableQuery((prev) => ({ ...prev, page: 1, search: "" }));
  };

  const saveCurrentView = () => {
    if (!viewName.trim()) return;
    const next: SavedTableView[] = [
      ...savedViews,
      {
        id: createSavedViewId(),
        name: viewName.trim(),
        filters: filterValues,
        search: tableQuery.search,
        pageSize: tableQuery.perPage,
      },
    ];
    setSavedViews(next);
    writeSavedViews(config.persistenceKey, next);
    setViewName("");
    toast.success("View saved");
  };

  const applyView = (view: SavedTableView) => {
    const nextFilters: Record<string, string> = {};
    for (const [k, v] of Object.entries(view.filters ?? {})) {
      if (typeof v === "string" && v) nextFilters[k] = v;
    }
    setFilterValues(nextFilters);
    setTableQuery((prev) => ({
      ...prev,
      page: 1,
      search: view.search ?? "",
      perPage: view.pageSize ?? prev.perPage,
    }));
  };

  const deleteView = (id: string) => {
    const next = savedViews.filter((v) => v.id !== id);
    setSavedViews(next);
    writeSavedViews(config.persistenceKey, next);
  };

  const columnsWithActions = useMemo<Array<ColumnDef<T>>>(() => {
    const hasActions =
      Boolean(config.auditableType) ||
      Boolean(config.rowActions) ||
      (!showDeleted && (canEdit || canDelete)) ||
      (showDeleted && (canRestore || canForceDelete));

    if (!hasActions) return config.columns;

    return [
      ...config.columns,
      {
        id: "actions",
        header: "Actions",
        meta: { sortable: false, label: "Actions" },
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center gap-1">
              {config.auditableType ? (
                <ActivityLogButton auditableType={config.auditableType} auditableId={item.uuid} />
              ) : null}
              {config.rowActions?.(item)}
              {!showDeleted ? (
                <>
                  {canEdit ? (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("common.edit", "Edit")}
                            onClick={() => openEdit(item)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        }
                      />
                      <TooltipContent>{t("common.edit", "Edit")}</TooltipContent>
                    </Tooltip>
                  ) : null}
                  {canDelete ? (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("common.delete", "Delete")}
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        }
                      />
                      <TooltipContent>{t("common.delete", "Delete")}</TooltipContent>
                    </Tooltip>
                  ) : null}
                </>
              ) : (
                <>
                  {canRestore ? (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("common.restore", "Restore")}
                            onClick={() => void handleRestore(item)}
                          >
                            <RotateCcw className="size-3.5" />
                          </Button>
                        }
                      />
                      <TooltipContent>{t("common.restore", "Restore")}</TooltipContent>
                    </Tooltip>
                  ) : null}
                  {canForceDelete ? (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("common.delete_permanently", "Delete permanently")}
                            className="text-destructive hover:text-destructive"
                            onClick={() => setForceDeleteTarget(item)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        }
                      />
                      <TooltipContent>{t("common.delete_permanently", "Delete permanently")}</TooltipContent>
                    </Tooltip>
                  ) : null}
                </>
              )}
            </div>
          );
        },
      },
    ];
  }, [
    config,
    showDeleted,
    canEdit,
    canDelete,
    canRestore,
    canForceDelete,
    openEdit,
    handleRestore,
    t,
  ]);

  const activeFilterChips = useMemo(() => {
    const defs = config.filters ?? [];
    return Object.entries(filterValues)
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => {
        const def = defs.find((d) => d.key === k);
        const optLabel = def?.options?.find((o) => o.value === v)?.label ?? v;
        return {
          key: k,
          label: `${def?.label ?? k}: ${optLabel}`,
          onRemove: () => handleFilterChange(k, ""),
        };
      });
  }, [config.filters, filterValues]);

  const rowSelectionEnabled = !showDeleted && canDelete && config.bulkDeleteFn != null;

  if (loading && !hasLoaded) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-20 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-9 w-64 rounded-md" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-24 rounded-md" />
            <Skeleton className="size-9 rounded-md" />
          </div>
        </div>
        <div className="rounded-lg border border-border/70 bg-background p-4 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-border/40 last:border-b-0">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const headerActions = (
    <>
      <TableFiltersTrigger />
      {canImport ? (
        <Button type="button" variant="outline" size="action" onClick={() => setImportOpen(true)}>
          <FileUp />
          {t("common.import", "Import")}
        </Button>
      ) : null}
      {trashEnabled ? (
        <Button
          type="button"
          variant={showDeleted ? "default" : "outline"}
          size="action"
          aria-pressed={showDeleted}
          onClick={() => {
            setShowDeleted((prev) => !prev);
            setTableQuery((prev) => ({ ...prev, page: 1 }));
          }}
        >
          <RotateCcw />
          {showDeleted ? t("common.back", "Back to list") : t("common.delete", "Deleted")}
        </Button>
      ) : null}
      {!showDeleted && canCreate ? (
        <Button type="button" size="action" onClick={openCreate}>
          <Plus />
          {config.createLabel
            ? t(
                `common.new_${config.persistenceKey.endsWith("s") ? config.persistenceKey.slice(0, -1) : config.persistenceKey}`,
                config.createLabel
              )
            : t("common.create", "Create")}
        </Button>
      ) : null}
    </>
  );

  const viewsControl = (
    <details className="relative">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-lg border border-border/70 bg-background px-3 text-sm hover:bg-muted">
        <Bookmark className="size-4" />
        {t("common.views", "Views")}
      </summary>
      <div className="absolute end-0 z-50 mt-1 w-72 rounded-md border border-border/70 bg-popover p-2 shadow-md">
        <div className="max-h-56 space-y-1 overflow-y-auto">
          {savedViews.length === 0 ? (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">{t("common.no_saved_views", "No saved views yet")}</p>
          ) : (
            savedViews.map((view) => (
              <div key={view.id} className="flex items-center gap-1">
                <button
                  type="button"
                  className="flex-1 truncate rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                  onClick={() => applyView(view)}
                >
                  {view.name}
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common.delete", "Delete")}
                  onClick={() => deleteView(view.id)}
                >
                  <X className="size-4" />
                </Button>
              </div>
            ))
          )}
        </div>
        <div className="mt-2 flex items-center gap-2 border-t border-border/70 pt-2">
          <Input
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            placeholder={t("common.view_name", "View name")}
            aria-label={t("common.view_name", "View name")}
            size="action"
            className="flex-1"
          />
          <Button
            type="button"
            variant="outline"
            size="action"
            disabled={!viewName.trim()}
            onClick={saveCurrentView}
          >
            <BookmarkPlus />
            {t("common.save", "Save")}
          </Button>
        </div>
      </div>
    </details>
  );

  return (
    <TableFilters
      available={(config.filters?.length ?? 0) > 0}
      activeCount={countActiveTableFilters(filterValues)}
    >
      <div className="space-y-4">
        <PageHeader
          icon={config.icon}
          title={t(`nav.${config.persistenceKey}`, config.title)}
          subtitle={t(`${config.persistenceKey}.subtitle`, config.subtitle)}
          actions={headerActions}
        />

        {(config.filters?.length ?? 0) > 0 ? (
          <TableFiltersPanel>
            <TableFilterFields
              definitions={config.filters ?? []}
              values={filterValues}
              onValueChange={handleFilterChange}
            />
          </TableFiltersPanel>
        ) : null}

        <DataTable
          columns={columnsWithActions}
          data={rows}
          toolbarPrefix={viewsControl}
          enableExport={canExport}
          searchable={true}
          exportFileName={config.exportFileName ?? config.persistenceKey}
          onServerExportCsv={
            config.exportCsvFn
              ? () =>
                  config.exportCsvFn!({
                    search: tableQuery.search || undefined,
                    sort_by: tableQuery.sortBy,
                    sort_direction: tableQuery.sortDirection,
                    ...(trashEnabled ? { trashed: showDeleted ? "only" : "without" } : {}),
                    ...filterValues,
                  })
              : undefined
          }
          enableRowSelection={rowSelectionEnabled}
          onSelectedRowsChange={setSelectedIds}
          onBulkDelete={rowSelectionEnabled ? () => setBulkDeleteConfirmOpen(true) : undefined}
          bulkDeleteLoading={bulkBusy}
          filterSummary={
            activeFilterChips.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="text-muted-foreground">Active filters:</span>
                {activeFilterChips.map((chip) => (
                  <Badge
                    key={chip.key}
                    variant="secondary"
                    className="inline-flex h-auto items-center gap-1 py-0.5 px-2 font-normal"
                  >
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                      aria-label={`Remove ${chip.label}`}
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  {t("common.clear_filters", "Clear Filters")}
                </Button>
              </div>
            ) : undefined
          }
          error={error}
          onRetry={() => void load()}
          onClearFilters={clearFilters}
          emptyStateAction={
            !showDeleted && canCreate ? (
              <Button type="button" size="action" onClick={openCreate}>
                <Plus />
                {config.createLabel ?? t("common.create", "Create")}
              </Button>
            ) : undefined
          }
          persistenceKey={config.persistenceKey}
          serverSide={serverSide}
          meta={meta}
          loading={loading}
          onTableChange={(params) => setTableQuery(params)}
          onRefresh={() => void load()}
        />

        <CrudFormSheet config={config} state={crudFormState} />

        <ConfirmDialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title={`${t("common.delete", "Delete")} ${t(`nav.${config.persistenceKey}`, config.title)}`}
          description={t(
            "common.delete_confirm_desc",
            "Are you sure you want to move this record to Deleted? You can restore it later."
          )}
          confirmText={t("common.delete", "Delete")}
          onConfirm={handleDeleteConfirm}
        />

        <ConfirmDialog
          open={forceDeleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) setForceDeleteTarget(null);
          }}
          title={t("common.permanently_delete_record", "Permanently delete record")}
          description={t(
            "common.permanently_delete_desc",
            "This action cannot be undone. This record will be permanently removed."
          )}
          confirmText={t("common.delete_permanently", "Delete permanently")}
          onConfirm={handleForceDeleteConfirm}
        />

        <ConfirmDialog
          open={bulkDeleteConfirmOpen}
          onOpenChange={setBulkDeleteConfirmOpen}
          title={`${t("common.delete", "Delete")} ${selectedIds.length} ${t("common.selected_records", "selected record(s)")}`}
          description={t("common.bulk_delete_desc", "Selected records will be moved to Deleted.")}
          confirmText={t("common.delete_selected", "Delete Selected")}
          loading={bulkBusy}
          onConfirm={handleBulkDeleteConfirm}
        />

        {config.importCsvFn ? (
          <ImportSheet
            open={importOpen}
            onOpenChange={setImportOpen}
            title={config.title}
            onImport={config.importCsvFn}
            onSuccess={() => void load()}
          />
        ) : null}
      </div>
    </TableFilters>
  );
}
