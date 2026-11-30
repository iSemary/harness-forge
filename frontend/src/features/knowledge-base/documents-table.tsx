"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertCircle,
  CheckCircle2,
  File,
  FileCode,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { ActivityLogButton } from "@/components/activity-log-button";
import { DataTable } from "@/components/data-table";
import { DateTimeCell } from "@/components/date-time-cell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "@/context/i18n-context";
import { cn } from "@/lib/utils";
import type { PaginationMeta, TableParams } from "@/lib/resources";
import { knowledgeBaseApi } from "./api";
import type { KBDocumentRow } from "./types";

interface DocumentsTableProps {
  agentId: string;
  onOpenUpload: () => void;
  onOpenPlayground: () => void;
  onRefreshKPI?: () => void;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes === 0) return "—";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function getFileIcon(extension?: string | null) {
  const ext = (extension ?? "").toLowerCase().replace(/^\./, "");
  switch (ext) {
    case "pdf":
      return <FileText className="size-4 text-red-500 shrink-0" />;
    case "docx":
    case "doc":
      return <FileText className="size-4 text-blue-500 shrink-0" />;
    case "csv":
      return <FileSpreadsheet className="size-4 text-emerald-600 shrink-0" />;
    case "json":
      return <FileCode className="size-4 text-amber-500 shrink-0" />;
    case "md":
    case "txt":
      return <File className="size-4 text-zinc-500 shrink-0" />;
    default:
      return <File className="size-4 text-muted-foreground shrink-0" />;
  }
}

export function DocumentsTable({
  agentId,
  onOpenUpload,
  onOpenPlayground,
  onRefreshKPI,
}: DocumentsTableProps) {
  const { t } = useI18n();

  const [documents, setDocuments] = useState<KBDocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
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
    sortBy: "created_at",
    sortDirection: "desc",
  });

  const [reindexingIds, setReindexingIds] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<KBDocumentRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch documents callback
  const fetchDocuments = useCallback(
    async (showLoading = true) => {
      if (showLoading) setLoading(true);
      try {
        const params: TableParams = {
          page: tableQuery.page,
          per_page: tableQuery.perPage,
          search: tableQuery.search || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          sort_by: tableQuery.sortBy || undefined,
          sort_direction: tableQuery.sortDirection,
        };
        const res = await knowledgeBaseApi.listDocuments(agentId, params);
        setDocuments(res.data);
        setMeta(res.meta);
      } catch (err: any) {
        toast.error(err?.message || t("knowledge_base.fetch_failed", "Failed to load documents"));
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [agentId, tableQuery, statusFilter, t]
  );

  useEffect(() => {
    fetchDocuments(true);
  }, [fetchDocuments]);

  // Check if any documents are currently in pending or processing state
  const hasActiveJobs = useMemo(() => {
    return documents.some((doc) => doc.status === "pending" || doc.status === "processing");
  }, [documents]);

  // Auto-polling interval: poll every 3 seconds only while active jobs are running
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const prevHasActiveJobsRef = useRef(false);

  useEffect(() => {
    if (hasActiveJobs) {
      prevHasActiveJobsRef.current = true;
      pollIntervalRef.current = setInterval(() => {
        fetchDocuments(false);
        onRefreshKPI?.();
      }, 3000);
    } else {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      // If we just transitioned from active jobs to all complete, refresh KPI one last time
      if (prevHasActiveJobsRef.current) {
        prevHasActiveJobsRef.current = false;
        onRefreshKPI?.();
      }
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [hasActiveJobs, fetchDocuments, onRefreshKPI]);

  // Handle single document reindex
  const handleReindex = useCallback(
    async (doc: KBDocumentRow) => {
      setReindexingIds((prev) => new Set(prev).add(doc.id));
      try {
        await knowledgeBaseApi.reindexDocument(agentId, doc.id);
        toast.success(
          t("knowledge_base.reindex_started", `Re-indexing started for "${doc.file_name}"`)
        );
        await fetchDocuments(false);
        onRefreshKPI?.();
      } catch (err: any) {
        toast.error(err?.message || t("knowledge_base.reindex_failed", "Failed to start re-indexing"));
      } finally {
        setReindexingIds((prev) => {
          const next = new Set(prev);
          next.delete(doc.id);
          return next;
        });
      }
    },
    [agentId, t, fetchDocuments, onRefreshKPI]
  );

  // Handle single document delete
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await knowledgeBaseApi.deleteDocument(agentId, deleteTarget.id);
      toast.success(
        t("knowledge_base.document_deleted", `Removed "${deleteTarget.file_name}" from Knowledge Base`)
      );
      setDeleteTarget(null);
      await fetchDocuments(false);
      onRefreshKPI?.();
    } catch (err: any) {
      toast.error(err?.message || t("knowledge_base.delete_failed", "Failed to delete document"));
    } finally {
      setIsDeleting(false);
    }
  };

  // TanStack Table Column Definitions
  const columns = useMemo<ColumnDef<KBDocumentRow>[]>(
    () => [
      {
        accessorKey: "file_name",
        header: t("knowledge_base.file_name", "File Name"),
        meta: { label: "File Name" },
        cell: ({ row }) => {
          const doc = row.original;
          return (
            <div className="flex items-center gap-2.5 min-w-[200px]">
              {getFileIcon(doc.extension)}
              <div className="flex flex-col min-w-0">
                <span className="font-medium text-xs text-foreground truncate max-w-[280px]">
                  {doc.file_name}
                </span>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {formatBytes(doc.file_size)}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        header: t("knowledge_base.status", "Status"),
        meta: { label: "Status" },
        cell: ({ row }) => {
          const status = row.original.status;
          const errorMsg = row.original.error_message;

          if (status === "indexed") {
            return (
              <Badge
                variant="outline"
                size="sm"
                className="border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 gap-1 text-[10px] h-5"
              >
                <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                {t("knowledge_base.status_indexed", "Indexed")}
              </Badge>
            );
          }

          if (status === "processing") {
            return (
              <Badge
                variant="outline"
                size="sm"
                className="border-amber-500/30 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 gap-1.5 text-[10px] h-5"
              >
                <DotmSquare4 size={10} dotSize={2} color="currentColor" />
                {t("knowledge_base.status_processing", "Processing")}
              </Badge>
            );
          }

          if (status === "pending") {
            return (
              <Badge
                variant="outline"
                size="sm"
                className="border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 gap-1.5 text-[10px] h-5"
              >
                <DotmSquare4 size={10} dotSize={2} color="currentColor" />
                {t("knowledge_base.status_pending", "Pending")}
              </Badge>
            );
          }

          return (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Badge
                    variant="destructive"
                    size="sm"
                    className="gap-1 text-[10px] h-5 cursor-help"
                  >
                    <AlertCircle className="size-3" />
                    {t("knowledge_base.status_failed", "Failed")}
                  </Badge>
                }
              />
              <TooltipContent className="max-w-xs text-xs">
                {errorMsg || t("knowledge_base.unknown_error", "An error occurred during ingestion")}
              </TooltipContent>
            </Tooltip>
          );
        },
      },
      {
        accessorKey: "embedding_model_name",
        header: t("knowledge_base.embedding_model", "Embedding Model"),
        meta: { label: "Embedding Model" },
        cell: ({ row }) => {
          const modelName = row.original.embedding_model_name;

          if (!modelName) {
            return <span className="text-muted-foreground text-xs">—</span>;
          }

          return (
            <Badge
              variant="outline"
              size="sm"
              className="font-normal text-[11px] text-foreground bg-muted/40 border-border/80 max-w-[200px] truncate"
              title={modelName}
            >
              {modelName}
            </Badge>
          );
        },
      },
      {
        accessorKey: "chunk_count",
        header: t("knowledge_base.chunks", "Chunks"),
        meta: { label: "Chunks" },
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-foreground">
            {row.original.chunk_count.toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "token_count",
        header: t("knowledge_base.tokens", "Tokens"),
        meta: { label: "Tokens" },
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {row.original.token_count.toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "indexed_at",
        header: t("knowledge_base.indexed_at", "Indexed At"),
        meta: { label: "Indexed At" },
        cell: ({ row }) => (
          <DateTimeCell value={row.original.indexed_at || row.original.created_at} />
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const doc = row.original;
          const isReindexing = reindexingIds.has(doc.id);

          return (
            <div className="flex items-center justify-end gap-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={isReindexing || doc.status === "processing"}
                      onClick={() => handleReindex(doc)}
                      aria-label={t("knowledge_base.reindex", "Re-index document")}
                    >
                      <RotateCcw className={cn("size-3.5", isReindexing && "animate-spin")} />
                    </Button>
                  }
                />
                <TooltipContent>
                  {t("knowledge_base.reindex", "Re-index document")}
                </TooltipContent>
              </Tooltip>

              <ActivityLogButton
                auditableType="KBDocument"
                auditableId={doc.id}
              />

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(doc)}
                      aria-label={t("common.delete", "Delete")}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  }
                />
                <TooltipContent>{t("common.delete", "Delete")}</TooltipContent>
              </Tooltip>
            </div>
          );
        },
      },
    ],
    [t, reindexingIds, handleReindex]
  );

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={documents}
        loading={loading}
        serverSide={true}
        meta={meta}
        searchable={true}
        searchValue={tableQuery.search}
        onTableChange={(params) => {
          setTableQuery({
            page: params.page,
            perPage: params.perPage,
            search: params.search,
            sortBy: params.sortBy,
            sortDirection: params.sortDirection,
          });
        }}
        onRefresh={() => {
          fetchDocuments(true);
          onRefreshKPI?.();
        }}
        toolbarFilters={
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val ?? "all");
                setTableQuery((prev) => ({ ...prev, page: 1 }));
              }}
            >
              <SelectTrigger size="sm" className="h-9 w-[130px] text-xs">
                <SelectValue placeholder={t("knowledge_base.all_status", "All Statuses")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("knowledge_base.all_status", "All Statuses")}</SelectItem>
                <SelectItem value="indexed">{t("knowledge_base.status_indexed", "Indexed")}</SelectItem>
                <SelectItem value="processing">{t("knowledge_base.status_processing", "Processing")}</SelectItem>
                <SelectItem value="pending">{t("knowledge_base.status_pending", "Pending")}</SelectItem>
                <SelectItem value="failed">{t("knowledge_base.status_failed", "Failed")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
        toolbarActions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="action"
              onClick={onOpenPlayground}
            >
              <Sparkles className="size-4 me-1.5 text-zinc-500" />
              {t("knowledge_base.test_retrieval", "Test Retrieval")}
            </Button>
            <Button
              type="button"
              variant="dark"
              size="action"
              onClick={onOpenUpload}
            >
              <Upload className="size-4 me-1.5" />
              {t("knowledge_base.upload_documents", "Upload Documents")}
            </Button>
          </div>
        }
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t("knowledge_base.delete_doc_title", "Delete Knowledge Base Document")}
        description={t(
          "knowledge_base.delete_doc_desc",
          `Are you sure you want to remove "${deleteTarget?.file_name}" from this agent's knowledge base? All generated vector chunks will be permanently removed.`
        )}
        onConfirm={handleDelete}
        confirmText={t("common.delete", "Delete")}
        loading={isDeleting}
      />
    </div>
  );
}
